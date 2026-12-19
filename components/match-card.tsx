"use client";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { useLiveMatch } from "./realtime-matches";
import { DelayedPlate, LiveBadge, ResultPlate, WalkoverPlate } from "./live-badge";
import { ScoreNumber } from "./score-number";
import { SportIcon } from "./sport-icon";
import { TeamBadge } from "./team-badge";
import { MatchClock } from "./match-clock";
import { MinutesUntil } from "./countdown";
import { useNow } from "@/hooks/use-now";
import { fmtTime, STAGE_LABEL } from "@/lib/format";
import { templateOf, type Match } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Status by plate shape and a word, so it reads even when a college colour shares the hue. */
export function MatchStatusPill({ match, countdown }: { match: Match; countdown?: boolean }) {
  const now = useNow();
  switch (match.status) {
    case "live":
      return <LiveBadge detail={<MatchClock clock={match.clock} template={templateOf(match)} />} />;
    case "delayed":
      return <DelayedPlate>Delayed{match.status_note ? `, ${match.status_note}` : ""}</DelayedPlate>;
    case "completed":
      return <ResultPlate />;
    case "walkover":
      return <WalkoverPlate />;
    case "cancelled":
      return <span className="text-[13px] font-bold text-muted-foreground line-through decoration-2">Cancelled</span>;
    default: {
      const ms = now == null ? null : Date.parse(match.scheduled_at) - now;
      return (
        <span className="inline-flex items-baseline gap-2">
          <span className="font-display text-[17px] leading-none">{fmtTime(match.scheduled_at)}</span>
          {countdown && ms != null && ms > 0 && ms < 3 * 3600_000 ? (
            <MinutesUntil to={match.scheduled_at} className="text-[13px] font-semibold text-muted-foreground" />
          ) : null}
        </span>
      );
    }
  }
}

export function matchLabel(m: Match) {
  return [m.category?.name, m.title ?? STAGE_LABEL[m.stage]].filter(Boolean).join(", ");
}

/** A score is set big only when it is a number-like value; "Yet to bat" and similar stay at text size. */
const isNumeric = (v: unknown) => typeof v === "number" || (typeof v === "string" && /^[\d\s/().½–-]+$/.test(v));

/**
 * One match as a full-width row. Lists wrap rows in `ruled` so rows are divided by
 * rules rather than floating as cards.
 */
export function MatchCard({ match: initial, countdown, compact }: { match: Match; countdown?: boolean; compact?: boolean }) {
  const m = useLiveMatch(initial);
  const sport = m.category?.sport;
  const d = m.score?.display;
  const finished = m.status === "completed" || m.status === "walkover";
  const started = m.status !== "scheduled" && m.status !== "cancelled";
  const headToHead = Boolean(m.home_team_id || m.away_team_id);
  const template = templateOf(m);
  /** In set sports the small number is the current set/game score: box it, like a TV scorebug. */
  const boxedSub = template === "sets" || template === "tennis" || template === "frames";

  const row = (side: "home" | "away") => {
    const team = side === "home" ? m.home : m.away;
    const score = d ? d[side] : side === "home" ? m.home_score : m.away_score;
    const sub = d ? (side === "home" ? d.homeSub : d.awaySub) : undefined;
    const won = finished && m.winner_team_id && team?.id === m.winner_team_id;
    const lost = finished && m.winner_team_id && team && team.id !== m.winner_team_id;
    return (
      <div className="flex min-h-10 items-center gap-2.5">
        <TeamBadge college={team?.college} size="md" />
        <span className={cn("min-w-0 flex-1 truncate text-lg font-bold leading-tight", lost && "font-semibold text-muted-foreground")}>
          {team?.name ?? "To be decided"}
          {won ? <span className="sr-only"> (winner)</span> : null}
        </span>
        {started && sub ? (
          boxedSub ? (
            <span className="min-w-7 shrink-0 rounded-[3px] border-2 border-strong px-1 text-center font-score text-xl leading-6" aria-label={`${sub} in this set`}>
              {sub}
            </span>
          ) : (
            <span className="shrink-0 text-sm font-medium text-muted-foreground">{sub}</span>
          )
        ) : null}
        {started ? (
          isNumeric(score) ? (
            <ScoreNumber value={score} className={cn("min-w-9 text-right font-score text-[40px]", lost && "text-muted-foreground")} />
          ) : (
            <span className="shrink-0 text-right text-[15px] font-semibold text-muted-foreground">{score}</span>
          )
        ) : null}
      </div>
    );
  };

  const meta =
    m.status === "live" || m.status === "delayed" ? d?.detail : finished ? m.result_summary : null;

  return (
    <Link
      href={`/matches/${m.id}`}
      className="group block bg-card px-4 py-3 hover:bg-accent/60 focus-visible:relative focus-visible:z-10"
      aria-label={`${sport?.name ?? ""}, ${matchLabel(m)}: ${m.home?.name ?? m.title ?? "To be decided"} versus ${m.away?.name ?? "to be decided"}, ${m.status}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <MatchStatusPill match={m} countdown={countdown} />
        <span className="flex min-w-0 items-center gap-1.5 text-sm">
          {sport ? <SportIcon icon={sport.icon} /> : null}
          <span className="truncate">
            <span className="font-semibold">{sport?.name}</span>
            <span className="text-muted-foreground"> {matchLabel(m)}</span>
          </span>
        </span>
      </div>
      {headToHead ? (
        <div>
          {row("home")}
          {row("away")}
        </div>
      ) : (
        <div className="py-1 text-lg font-bold">{m.title ?? STAGE_LABEL[m.stage]}</div>
      )}
      {!compact && (meta || m.venue) ? (
        <div className="mt-1 flex items-center justify-between gap-3 text-sm font-medium text-muted-foreground">
          <span className="min-w-0 truncate">{meta}</span>
          {m.venue ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {m.venue.short_name ?? m.venue.name}
            </span>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
}

/** Ruled list of match rows; two columns on wide screens. */
export function MatchList({ matches, countdown, className }: { matches: Match[]; countdown?: boolean; className?: string }) {
  return (
    <div className={cn("ruled -mx-4 sm:mx-0 sm:border-x lg:grid-cols-2", className)}>
      {matches.map((m) => (
        <MatchCard key={m.id} match={m} countdown={countdown} />
      ))}
    </div>
  );
}
