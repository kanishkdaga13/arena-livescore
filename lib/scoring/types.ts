export type Side = "home" | "away";

export type ScoringTemplate =
  | "cricket"
  | "goals"
  | "basketball"
  | "sets"
  | "tennis"
  | "kabaddi"
  | "race"
  | "field"
  | "chess"
  | "lifting"
  | "frames"
  | "points";

/** An event as stored in match_events (only the fields engines care about). */
export interface ScoreEvent {
  type: string;
  side?: Side | null;
  player_id?: string | null;
  period?: number | null;
  clock_seconds?: number | null;
  payload?: Record<string, unknown> | null;
}

export interface Display {
  /** Headline score for each side, e.g. "145/6" or "2" */
  home: string;
  away: string;
  /** Secondary line, e.g. "18.2 ov" or "25-21, 18-25, 7-5" */
  detail?: string;
  homeSub?: string;
  awaySub?: string;
}

export interface MatchOutcome {
  winner: Side | null;
  draw: boolean;
  summary: string;
}

export interface DescribeContext {
  homeName: string;
  awayName: string;
  playerName: (id: string | null | undefined) => string | null;
}

export type TemplateConfig = Record<string, unknown>;

export interface Engine<S = unknown> {
  init(config: TemplateConfig): S;
  apply(state: S, ev: ScoreEvent, config: TemplateConfig): S;
  display(state: S, config: TemplateConfig): Display;
  totals(state: S): [number, number];
  /** Suggested result once the engine considers the contest decided (or when forced at full time). */
  outcome(state: S, config: TemplateConfig, ctx: DescribeContext, force?: boolean): MatchOutcome | null;
  describe(ev: ScoreEvent, ctx: DescribeContext, state: S): { text: string; isKey: boolean } | null;
}

export const sideName = (side: Side | null | undefined, ctx: DescribeContext) =>
  side === "home" ? ctx.homeName : side === "away" ? ctx.awayName : "";

export const other = (s: Side): Side => (s === "home" ? "away" : "home");

export const num = (v: unknown, fallback: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
