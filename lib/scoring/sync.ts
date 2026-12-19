import type { Match } from "../types";
import type { DescribeContext, ScoreEvent } from "./types";
import { project, withoutApplied, type Op, type ScorerEvent, type WireOp } from "./queue";

export interface ScoringState {
  rev: string;
  match: Partial<Match>;
  events: ScorerEvent[];
}
export type SyncReply =
  | { result: "ok"; rev: string; ids: Record<string, number>; updated_at: string }
  | ({ result: "conflict" | "closed" } & ScoringState);
export interface SyncRequest {
  rev: string;
  ops: WireOp[];
  score: { state: unknown; display: unknown } | null;
  home: number | null;
  away: number | null;
}

/** offline: retried automatically. The others wait for the scorer. */
export type Problem = { kind: "offline" | "signin" | "closed" | "rejected"; message: string };
export class SyncError extends Error {
  constructor(public kind: "offline" | "signin" | "rejected", message: string) {
    super(message);
  }
}

export interface SyncSnapshot {
  match: Match;
  /** saved, non-undone events, oldest first */
  base: ScorerEvent[];
  rev: string;
  ops: Op[];
  sending: boolean;
  problem: Problem | null;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const BATCH = 50;

/**
 * Keeps taps on the phone until the server has them. Taps are stored before they are sent,
 * sent in order, and retried when the connection returns.
 */
export class ScoreSync {
  private snap: SyncSnapshot;
  private readonly initial: SyncSnapshot;
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private fails = 0;
  private store: Store | null = null;

  constructor(match: Match, state: ScoringState, private ctx: DescribeContext, private post: (r: SyncRequest) => Promise<SyncReply>) {
    this.snap = { match: { ...match, ...state.match }, base: state.events.filter((e) => !e.undone), rev: state.rev, ops: [], sending: false, problem: null };
    this.initial = this.snap;
  }

  getSnapshot = () => this.snap;
  getServerSnapshot = () => this.initial;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };

  private set(p: Partial<SyncSnapshot>) {
    const ops = p.ops && p.ops !== this.snap.ops;
    this.snap = { ...this.snap, ...p };
    if (ops) this.persist();
    this.listeners.forEach((l) => l());
  }

  private get key() {
    return `arena-score:${this.snap.match.id}`;
  }

  private persist() {
    try {
      if (this.snap.ops.length) this.store?.setItem(this.key, JSON.stringify(this.snap.ops));
      else this.store?.removeItem(this.key);
    } catch {
      // storage full or blocked: the taps are still in memory
    }
  }

  /** Pick up taps left over from an earlier visit, and start sending. */
  start(store: Store | null) {
    this.store = store;
    try {
      const saved = JSON.parse(store?.getItem(this.key) ?? "[]") as Op[];
      const have = new Set(this.snap.ops.map((o) => o.id));
      const extra = saved.filter((o) => !have.has(o.id)).map((o) => ({ ...o, attempted: true }));
      if (extra.length) this.set({ ops: withoutApplied([...extra, ...this.snap.ops], this.snap.base) });
    } catch {
      // unreadable: ignore
    }
    void this.flush();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  tap(ev: ScoreEvent) {
    this.add({ id: crypto.randomUUID(), kind: "event", at: new Date().toISOString(), ev });
  }

  undoLast() {
    const { base, ops, match } = this.snap;
    const last = project(match, base, ops, this.ctx).events.at(-1);
    if (!last) return;
    // never sent: just forget it. Once tried, the server may have it, so undo it there.
    if (last.id < 0 && ops.some((o) => o.id === last.client_id && !o.attempted)) {
      return this.set({ ops: ops.filter((o) => o.id !== last.client_id) });
    }
    const target = last.client_id ? { client_id: last.client_id } : { id: last.id };
    this.add({ id: crypto.randomUUID(), kind: "undo", at: new Date().toISOString(), target });
  }

  private add(op: Op) {
    this.set({ ops: [...this.snap.ops, op] });
    if (this.snap.problem?.kind !== "closed") void this.flush();
  }

  /** Give up on taps that can no longer be saved. */
  discard() {
    this.set({ ops: [], problem: null });
  }

  /** Take the server's word for everything, keeping any taps still waiting. */
  adopt(state: ScoringState) {
    this.set({
      match: { ...this.snap.match, ...state.match },
      base: state.events.filter((e) => !e.undone),
      rev: state.rev,
      ops: withoutApplied(this.snap.ops, state.events),
    });
  }

  /** Send everything waiting. Resolves when the queue is empty or sending has to wait. */
  flush(): Promise<void> {
    if (!this.snap.ops.length) return this.running ?? Promise.resolve();
    this.running ??= this.send();
    return this.running;
  }

  private async send() {
    this.stop();
    let conflicts = 0;
    while (this.snap.ops.length) {
      const ids = new Set(this.snap.ops.slice(0, BATCH).map((o) => o.id));
      this.set({ sending: true, ops: this.snap.ops.map((o) => (ids.has(o.id) ? { ...o, attempted: true } : o)) });
      const { match, base, rev } = this.snap;
      const p = project(match, base, this.snap.ops.filter((o) => ids.has(o.id)), this.ctx);
      try {
        const r = await this.post({
          rev,
          ops: p.wire,
          score: p.score ? { state: p.score.state, display: p.score.display } : null,
          home: p.score?.totals[0] ?? null,
          away: p.score?.totals[1] ?? null,
        });
        this.fails = 0;
        if (r.result === "ok") {
          conflicts = 0;
          this.set({
            rev: r.rev,
            base: p.events.map((e) => (e.id < 0 ? { ...e, id: r.ids[e.client_id!] ?? e.id } : e)),
            match: p.score
              ? { ...this.snap.match, score: { state: p.score.state, display: p.score.display }, home_score: p.score.totals[0], away_score: p.score.totals[1], updated_at: r.updated_at }
              : this.snap.match,
            ops: this.snap.ops.filter((o) => !ids.has(o.id)),
            problem: null,
          });
          continue;
        }
        this.adopt(r);
        if (r.result === "closed") {
          if (this.snap.ops.length) this.set({ problem: { kind: "closed", message: "This match is no longer live" } });
          break;
        }
        // someone else scored at the same moment: go again on top of theirs
        if (++conflicts > 8) throw new SyncError("offline", "Another scorer is busy on this match");
      } catch (e) {
        const err = e instanceof SyncError ? e : new SyncError("offline", "No connection");
        this.set({ problem: { kind: err.kind, message: err.message } });
        if (err.kind === "offline") {
          this.fails++;
          this.timer = setTimeout(() => void this.flush(), Math.min(15_000, 1000 * 2 ** this.fails));
        }
        break;
      }
    }
    this.running = null; // in the same step as leaving the loop, so a tap can't slip in between
    this.set({ sending: false, ...(this.snap.ops.length ? {} : { problem: null }) });
  }
}
