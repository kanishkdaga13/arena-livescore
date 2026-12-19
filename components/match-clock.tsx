"use client";
import { useNow } from "@/hooks/use-now";
import { configOf, templateOf, type Match, type MatchClock as Clock } from "@/lib/types";
import type { ScoringTemplate } from "@/lib/scoring/types";
import { periodName } from "@/lib/scoring";

export function clockSeconds(clock: Clock, now = Date.now()) {
  const base = clock.base_seconds ?? 0;
  if (!clock.running || !clock.started_at) return base;
  return base + Math.max(0, Math.floor((now - Date.parse(clock.started_at)) / 1000));
}

const sentence = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** Plates are small: "first half" becomes "1st half". */
const short = (t: string) => t.replace(/^first /, "1st ").replace(/^second /, "2nd ");
/** Frame, board and heat sports have no meaningful running period. */
const NO_PERIOD = new Set<ScoringTemplate>(["frames", "chess", "race", "field", "lifting"]);

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * What the clock reads. Past the end of the period it stays at full time with a plus,
 * as on a scoreboard, so a clock nobody paused never shows minute 637.
 */
export function clockLabel(template: ScoringTemplate, seconds: number, period: number, periodMinutes?: number): string {
  const limit = periodMinutes ? period * periodMinutes : null;
  if (limit && seconds >= limit * 60) return template === "goals" ? `${limit}+'` : `${mmss(limit * 60)}+`;
  return template === "goals" ? `${Math.floor(seconds / 60) + 1}'` : mmss(seconds);
}

/** Running match clock computed client-side from {base_seconds, started_at}; costs no network. */
export function MatchClock({ match, className }: { match: Match; className?: string }) {
  const { clock } = match;
  const template = templateOf(match);
  const now = useNow();
  if ((!clock.period && !clock.base_seconds) || NO_PERIOD.has(template)) return null;
  const s = now == null ? clock.base_seconds ?? 0 : clockSeconds(clock, now);
  const showClock = template === "goals" || template === "basketball" || template === "kabaddi";
  return (
    <span className={className} aria-live="off">
      {clock.period ? <span>{sentence(short(periodName(template, clock.period)))}</span> : null}
      {showClock ? <span className="ml-1.5 tabular-nums">{clockLabel(template, s, clock.period ?? 1, Number(configOf(match).period_minutes) || undefined)}</span> : null}
    </span>
  );
}
