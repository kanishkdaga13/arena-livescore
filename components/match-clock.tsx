"use client";
import { useNow } from "@/hooks/use-now";
import type { MatchClock as Clock } from "@/lib/types";
import type { ScoringTemplate } from "@/lib/scoring/types";
import { periodName } from "@/lib/scoring";

export function clockSeconds(clock: Clock, now = Date.now()) {
  const base = clock.base_seconds ?? 0;
  if (!clock.running || !clock.started_at) return base;
  return base + Math.max(0, Math.floor((now - Date.parse(clock.started_at)) / 1000));
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Running match clock computed client-side from {base_seconds, started_at}; costs no network. */
export function MatchClock({ clock, template, className }: { clock: Clock; template: ScoringTemplate; className?: string }) {
  const now = useNow();
  if (!clock.period && !clock.base_seconds) return null;
  const s = now == null ? clock.base_seconds ?? 0 : clockSeconds(clock, now);
  const showClock = template === "goals" || template === "basketball" || template === "kabaddi";
  return (
    <span className={className} aria-live="off">
      {clock.period ? <span className="capitalize">{periodName(template, clock.period)}</span> : null}
      {showClock ? <span className="ml-1.5 font-mono tabular-nums">{template === "goals" ? `${Math.floor(s / 60) + 1}'` : mmss(s)}</span> : null}
    </span>
  );
}
