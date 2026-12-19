"use client";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { useLiveMatch } from "./realtime-matches";
import { LiveBadge } from "./live-badge";
import { ScoreNumber } from "./score-number";
import { SportChip } from "./sport-icon";
import { TeamBadge } from "./team-badge";
import { MatchClock } from "./match-clock";
import { Countdown } from "./countdown";
import { useNow } from "@/hooks/use-now";
import { Badge } from "./ui/badge";
import { fmtDateTime, fmtTime, STAGE_LABEL } from "@/lib/format";
import { templateOf, type Match } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MatchStatusPill({ match, countdown }: { match: Match; countdown?: boolean }) {
  const now = useNow();
  switch (match.status) {
    case "live":
      return <LiveBadge />;
    case "delayed":
      return <Badge variant="warning">Delayed</Badge>;
    case "completed":
      return <Badge variant="muted">FT</Badge>;
    case "walkover":
      return <Badge variant="muted">W/O</Badge>;
    case "cancelled":
      return <Badge variant="muted" className="line-through">Cancelled</Badge>;
    default: {
      const soon = now != null && Date.parse(match.scheduled_at) - now < 3 * 3600_000;
      return countdown && soon ? (
        <Badge variant="secondary" className="font-mono">
          <Countdown to={match.scheduled_at} />
        </Badge>
      ) : (
        <span className="text-xs font-semibold text-muted-foreground">{fmtTime(match.scheduled_at)}</span>
      );
    }
  }
}

export function matchLabel(m: Match) {
  return [m.category?.name, m.title ?? STAGE_LABEL[m.stage]].filter(Boolean).join(" · ");
}

export function MatchCard({ match: initial, countdown, compact }: { match: Match; countdown?: boolean; compact?: boolean }) {
  const m = useLiveMatch(initial);
  const sport = m.category?.sport;
  const d = m.score?.display;
  const finished = m.status === "completed" || m.status === "walkover";
  const headToHead = Boolean(m.home_team_id || m.away_team_id);
  const row = (side: "home" | "away") => {
    const team = side === "home" ? m.home : m.away;
    const score = d ? d[side] : side === "home" ? m.home_score : m.away_score;
    const sub = d ? (side === "home" ? d.homeSub : d.awaySub) : undefined;
    const won = finished && m.winner_team_id && team?.id === m.winner_team_id;
    const lost = finished && m.winner_team_id && team && team.id !== m.winner_team_id;
    return (
      <div className={cn("flex items-center gap-3", lost && "opacity-60")}>
        <TeamBadge college={team?.college} size="sm" />
        <span className={cn("min-w-0 flex-1 truncate text-[15px] font-semibold", won && "font-black")}>{team?.name ?? "TBD"}</span>
        {sub ? <span className="text-xs tabular-nums text-muted-foreground">{sub}</span> : null}
        {m.status !== "scheduled" ? (
          <ScoreNumber value={score} className={cn("min-w-8 text-right font-display text-xl font-black", won && "text-primary")} />
        ) : null}
      </div>
    );
  };

  return (
    <Link
      href={`/matches/${m.id}`}
      className={cn(
        "group block rounded-xl border bg-card p-3.5 shadow-sm transition-colors hover:border-primary/60 focus-visible:border-primary",
        m.status === "live" && "border-live/50 bg-gradient-to-br from-live/10 to-card",
      )}
      aria-label={`${sport?.name ?? ""} ${matchLabel(m)}: ${m.home?.name ?? m.title ?? "TBD"} versus ${m.away?.name ?? "TBD"}, ${m.status}`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {sport ? <SportChip sport={sport} /> : null}
          <span className="truncate text-xs text-muted-foreground">{matchLabel(m)}</span>
        </div>
        <MatchStatusPill match={m} countdown={countdown} />
      </div>
      {headToHead ? (
        <div className="space-y-1.5">
          {row("home")}
          {row("away")}
        </div>
      ) : (
        <div className="font-display text-lg font-bold">{m.title ?? STAGE_LABEL[m.stage]}</div>
      )}
      {!compact ? (
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">
            {m.status === "live" ? (
              <MatchClock clock={m.clock} template={templateOf(m)} className="font-semibold text-live" />
            ) : finished ? (
              m.result_summary
            ) : (
              fmtDateTime(m.scheduled_at)
            )}
            {m.status === "live" && d?.detail ? <span className="ml-2">{d.detail}</span> : null}
          </span>
          {m.venue ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <MapPin className="size-3" aria-hidden />
              {m.venue.short_name ?? m.venue.name}
            </span>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
}
