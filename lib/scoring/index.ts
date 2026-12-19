import { basketball } from "./basketball";
import { chess } from "./chess";
import { cricket } from "./cricket";
import { frames } from "./frames";
import { goals } from "./goals";
import { kabaddi } from "./kabaddi";
import { points } from "./points";
import { sets } from "./sets";
import { tennis } from "./tennis";
import type { DescribeContext, Display, Engine, ScoreEvent, ScoringTemplate, TemplateConfig } from "./types";

export * from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each engine has its own state type
export const ENGINES: Partial<Record<ScoringTemplate, Engine<any>>> = {
  cricket,
  goals,
  basketball,
  sets,
  tennis,
  kabaddi,
  chess,
  frames,
  points,
};

export const isHeadToHead = (t: ScoringTemplate) => t in ENGINES;
export const isIndividual = (t: ScoringTemplate) => t === "race" || t === "field" || t === "lifting";

export const TEMPLATE_LABELS: Record<ScoringTemplate, string> = {
  cricket: "Cricket (runs, wickets, overs)",
  goals: "Goals (football, hockey)",
  basketball: "Basketball (quarters, points, fouls)",
  sets: "Rally-point sets (volleyball, badminton, TT, squash)",
  tennis: "Tennis (points, games, sets)",
  kabaddi: "Kabaddi (raid, tackle, all-out points)",
  race: "Timed race (lower is better)",
  field: "Measured event (higher is better)",
  chess: "Chess boards",
  lifting: "Powerlifting (squat, bench, deadlift)",
  frames: "Frames, boards or rubbers (snooker, pool, carrom, team ties)",
  points: "Points race (frisbee, kho kho, generic)",
};

/** Events that every template understands; they never change the score. */
export const GENERIC_EVENTS = ["note", "period_start", "period_end", "status", "highlight"] as const;

export interface Replay {
  state: unknown;
  display: Display;
  totals: [number, number];
}

/** Rebuild score state from the full (non-undone) event list. Event-sourced so undo is trivial. */
export function replay(template: ScoringTemplate, config: TemplateConfig, events: ScoreEvent[]): Replay | null {
  const engine = ENGINES[template];
  if (!engine) return null;
  let state = engine.init(config);
  for (const ev of events) state = engine.apply(state, ev, config);
  return { state, display: engine.display(state, config), totals: engine.totals(state) };
}

/** Describe an event for the play-by-play feed, given the state *after* the event. */
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function describeEvent(
  template: ScoringTemplate,
  ev: ScoreEvent,
  ctx: DescribeContext,
  stateAfter: unknown,
): { text: string; isKey: boolean } {
  const p = ev.payload ?? {};
  switch (ev.type) {
    case "note":
      return { text: String(p.text ?? ""), isKey: Boolean(p.key) };
    case "period_start":
      return { text: cap(`${periodName(template, ev.period ?? 1)} under way`), isKey: (ev.period ?? 1) === 1 };
    case "period_end":
      return { text: `End of ${periodName(template, ev.period ?? 1)}`, isKey: false };
    case "status":
      return { text: String(p.text ?? `Match ${p.status}`), isKey: true };
  }
  const engine = ENGINES[template];
  const d = engine?.describe(ev, ctx, stateAfter);
  return d ?? { text: ev.type.replace(/_/g, " "), isKey: false };
}

export function periodName(template: ScoringTemplate, n: number) {
  if (template === "basketball") return n <= 4 ? `Q${n}` : `OT${n - 4}`;
  if (template === "goals" || template === "kabaddi" || template === "points") return n === 1 ? "first half" : n === 2 ? "second half" : `extra time ${n - 2}`;
  if (template === "cricket") return `innings ${n}`;
  if (template === "sets" || template === "tennis") return `set ${n}`;
  return `period ${n}`;
}
