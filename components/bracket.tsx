"use client";
import Link from "next/link";
import type { Match } from "@/lib/types";
import { STAGE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveMatch } from "./realtime-matches";
import { LiveBadge } from "./live-badge";
import { TeamBadge } from "./team-badge";

const ORDER = ["round_of_32", "round_of_16", "quarter_final", "semi_final", "final"] as const;

/** Knockout bracket; winners are pushed forward automatically by the database trigger. */
export function Bracket({ matches }: { matches: Match[] }) {
  const rounds = ORDER.map((stage) => ({ stage, list: matches.filter((m) => m.stage === stage).sort((a, b) => (a.bracket_position ?? 0) - (b.bracket_position ?? 0)) })).filter((r) => r.list.length);
  const third = matches.find((m) => m.stage === "third_place");
  if (!rounds.length) return null;
  return (
    <div className="no-scrollbar -mx-4 overflow-x-auto px-4">
      <ol className="flex min-w-max gap-6" aria-label="Knockout bracket">
        {rounds.map((r) => (
          <li key={r.stage} className="flex w-60 flex-col">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{STAGE_LABEL[r.stage]}</h4>
            <ul className="flex flex-1 flex-col justify-around gap-3">
              {r.list.map((m) => <BracketMatch key={m.id} match={m} />)}
              {r.stage === "final" && third ? (
                <li className="mt-6 list-none">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Bronze medal</h4>
                  <BracketMatch match={third} />
                </li>
              ) : null}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

function BracketMatch({ match }: { match: Match }) {
  const m = useLiveMatch(match);
  const d = m.score?.display;
  const done = m.status === "completed" || m.status === "walkover";
  const line = (side: "home" | "away") => {
    const t = side === "home" ? m.home : m.away;
    const won = done && t && m.winner_team_id === t.id;
    return (
      <div className={cn("flex items-center gap-2 px-2.5 py-1.5", done && !won && "opacity-55")}>
        <TeamBadge college={t?.college} size="sm" />
        <span className={cn("flex-1 truncate text-sm", won ? "font-black" : "font-medium")}>{t?.name ?? "TBD"}</span>
        <span className="font-display font-black tabular-nums">{m.status !== "scheduled" ? (d?.[side] ?? (side === "home" ? m.home_score : m.away_score)) : ""}</span>
      </div>
    );
  };
  return (
    <li className="list-none">
      <Link href={`/matches/${m.id}`} className={cn("block divide-y overflow-hidden rounded-lg border bg-card hover:border-primary/60", m.status === "live" && "border-live/60")}>
        {m.status === "live" ? <div className="px-2.5 py-1"><LiveBadge /></div> : null}
        {line("home")}
        {line("away")}
      </Link>
    </li>
  );
}
