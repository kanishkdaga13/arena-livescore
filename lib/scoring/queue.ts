import type { Match, MatchEvent } from "../types";
import { configOf, templateOf } from "../types";
import { ENGINES, describeEvent, replay, type DescribeContext, type Replay, type ScoreEvent } from "./index";

/** An event as the scorer's phone holds it. Unsent taps have a negative id. */
export type ScorerEvent = MatchEvent & { client_id?: string | null };

/** One thing the scorer did. `id` is made on the phone, so a resend is never counted twice. */
export type Op =
  | { id: string; kind: "event"; at: string; attempted?: boolean; ev: ScoreEvent }
  | { id: string; kind: "undo"; at: string; attempted?: boolean; target: { id?: number; client_id?: string } };

export type WireOp =
  | { id: string; kind: "undo"; target_id: number | null; target_client_id: string | null }
  | {
      id: string; kind: "event"; at: string; type: string; side: "home" | "away" | null; player_id: string | null;
      payload: Record<string, unknown>; period: number | null; clock_seconds: number | null; description: string; is_key: boolean;
    };

const isTarget = (e: ScorerEvent, t: { id?: number; client_id?: string }) =>
  (t.client_id != null && e.client_id === t.client_id) || (t.id != null && e.id === t.id);

/** The event list and score once `ops` are applied on top of the saved, non-undone events. */
export function project(match: Match, base: ScorerEvent[], ops: Op[], ctx: DescribeContext): { events: ScorerEvent[]; score: Replay | null; wire: WireOp[] } {
  const template = templateOf(match);
  const config = configOf(match);
  const engine = ENGINES[template];
  let events = [...base];
  const wire: WireOp[] = [];
  const stateOf = () => events.reduce((s, e) => engine?.apply(s, e, config), engine?.init(config));
  let state = ops.length ? stateOf() : undefined;

  ops.forEach((op, i) => {
    if (op.kind === "undo") {
      events = events.filter((e) => !isTarget(e, op.target));
      state = stateOf();
      wire.push({ id: op.id, kind: "undo", target_id: op.target.id ?? null, target_client_id: op.target.client_id ?? null });
      return;
    }
    if (engine) state = engine.apply(state, op.ev, config);
    const d = describeEvent(template, op.ev, ctx, state);
    const row = {
      type: op.ev.type,
      side: op.ev.side ?? null,
      player_id: op.ev.player_id ?? null,
      payload: op.ev.payload ?? {},
      period: op.ev.period ?? null,
      clock_seconds: op.ev.clock_seconds ?? null,
      description: d.text,
      is_key: d.isKey,
    };
    wire.push({ id: op.id, kind: "event", at: op.at, ...row });
    events.push({ ...row, id: -1 - i, client_id: op.id, match_id: match.id, undone: false, created_at: op.at });
  });
  return { events, score: replay(template, config, events), wire };
}

/** Taps the server already has (the reply was lost, or the target is already undone) must not be sent again. */
export function withoutApplied(ops: Op[], serverEvents: ScorerEvent[]): Op[] {
  return ops.filter((op) =>
    op.kind === "event"
      ? !serverEvents.some((e) => e.client_id === op.id)
      : !serverEvents.some((e) => isTarget(e, op.target) && e.undone),
  );
}
