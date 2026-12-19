import { describe, expect, it, vi } from "vitest";
import { ScoreSync, SyncError, type ScoringState, type SyncReply, type SyncRequest } from "@/lib/scoring/sync";
import type { ScorerEvent } from "@/lib/scoring/queue";
import type { Match } from "@/lib/types";

const match = { id: "m1", status: "live", clock: {}, score: {}, category: { scoring_template: "goals", config: {}, sport: { scoring_template: "goals", config: {} } } } as unknown as Match;
const ctx = { homeName: "Home", awayName: "Away", playerName: () => null };
const goal = (side: "home" | "away") => ({ type: "goal", side });
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

/** Behaves like apply_score_ops in the database. */
class Server {
  events: ScorerEvent[] = [];
  score: unknown = null;
  status = "live";
  online = true;
  loseReply = false;
  calls = 0;
  get rev() {
    return `${this.events.at(-1)?.id ?? 0}.${this.events.filter((e) => e.undone).length}`;
  }
  state = (): ScoringState => ({ rev: this.rev, match: { score: this.score as Match["score"] ?? {} }, events: structuredClone(this.events) });
  post = async (r: SyncRequest): Promise<SyncReply> => {
    this.calls++;
    if (!this.online) throw new SyncError("offline", "No connection");
    if (r.rev !== this.rev) return { result: "conflict", ...this.state() };
    if (this.status !== "live") return { result: "closed", ...this.state() };
    const ids: Record<string, number> = {};
    for (const op of r.ops) {
      if (op.kind === "undo") {
        for (const e of this.events) if (e.id === op.target_id || (op.target_client_id && e.client_id === op.target_client_id)) e.undone = true;
      } else {
        const id = (this.events.at(-1)?.id ?? 0) + 1;
        ids[op.id] = id;
        this.events.push({ ...op, id, client_id: op.id, match_id: "m1", undone: false, created_at: op.at } as unknown as ScorerEvent);
      }
    }
    this.score = r.score;
    if (this.loseReply) {
      this.loseReply = false;
      throw new SyncError("offline", "No connection");
    }
    return { result: "ok", rev: this.rev, ids, updated_at: "" };
  };
  live = () => this.events.filter((e) => !e.undone);
  display = () => (this.score as { display: { home: string; away: string } }).display;
}
const phone = (s: Server, store = memory()) => {
  const sync = new ScoreSync(match, s.state(), ctx, s.post);
  sync.start(store);
  return sync;
};

describe("score sync", () => {
  it("sends a tap in one request", async () => {
    const s = new Server();
    const p = phone(s);
    p.tap(goal("home"));
    await p.flush();
    expect(s.calls).toBe(1);
    expect(s.display()).toMatchObject({ home: "1", away: "0" });
    expect(p.getSnapshot()).toMatchObject({ ops: [], sending: false, problem: null });
  });
  it("keeps taps made offline, even across a reload, and sends them in order", async () => {
    const s = new Server();
    const store = memory();
    const p = phone(s, store);
    s.online = false;
    p.tap(goal("home"));
    p.tap(goal("away"));
    await p.flush();
    p.tap(goal("home"));
    await p.flush();
    expect(p.getSnapshot().problem?.kind).toBe("offline");
    p.stop();
    s.online = true;
    const again = phone(s, store);
    await again.flush();
    expect(s.live().map((e) => e.side)).toEqual(["home", "away", "home"]);
    expect(s.display()).toMatchObject({ home: "2", away: "1" });
    expect(store.getItem("arena-score:m1")).toBeNull();
  });
  it("never counts a tap twice when the reply is lost", async () => {
    const s = new Server();
    const p = phone(s);
    s.loseReply = true;
    p.tap(goal("home"));
    await p.flush();
    expect(p.getSnapshot().ops).toHaveLength(1);
    await p.flush();
    expect(s.live()).toHaveLength(1);
    expect(p.getSnapshot().ops).toHaveLength(0);
  });
  it("undoes a tap whose reply was lost", async () => {
    const s = new Server();
    const p = phone(s);
    s.loseReply = true;
    p.tap(goal("home"));
    await p.flush();
    p.undoLast();
    await p.flush();
    expect(s.live()).toHaveLength(0);
    expect(s.display()).toMatchObject({ home: "0" });
  });
  it("forgets an unsent tap on undo, and undoes saved ones on the server", async () => {
    const s = new Server();
    const p = phone(s);
    p.tap(goal("home"));
    await p.flush();
    s.online = false;
    p.tap(goal("away"));
    await p.flush();
    p.undoLast();
    p.undoLast();
    s.online = true;
    await p.flush();
    await p.flush();
    expect(s.live()).toHaveLength(0);
    p.stop();
  });
  it("keeps both scorers' taps", async () => {
    const s = new Server();
    const [a, b] = [phone(s), phone(s)];
    a.tap(goal("home"));
    b.tap(goal("away"));
    b.tap(goal("home"));
    await Promise.all([a.flush(), b.flush()]);
    expect(s.live()).toHaveLength(3);
    expect(s.display()).toMatchObject({ home: "2", away: "1" });
  });
  it("holds taps when the match has ended, until they are discarded", async () => {
    const s = new Server();
    const p = phone(s);
    s.status = "completed";
    p.tap(goal("home"));
    await p.flush();
    expect(p.getSnapshot()).toMatchObject({ problem: { kind: "closed" }, ops: [{}] });
    p.discard();
    expect(p.getSnapshot()).toMatchObject({ problem: null, ops: [] });
  });
  it("retries by itself", async () => {
    vi.useFakeTimers();
    const s = new Server();
    const p = phone(s);
    s.online = false;
    p.tap(goal("home"));
    await p.flush();
    s.online = true;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(s.live()).toHaveLength(1);
    vi.useRealTimers();
  });
});
