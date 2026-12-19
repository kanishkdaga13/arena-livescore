"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { browserClient } from "@/lib/supabase/client";
import { configOf, templateOf, type Match, type MatchEvent, type Participant } from "@/lib/types";
import { isIndividual } from "@/lib/scoring";
import { fmtDateTime, STAGE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveMatch, useWatching } from "../realtime-matches";
import { ScoreNumber } from "../score-number";
import { TeamBadge } from "../team-badge";
import { MatchStatusPill } from "../match-card";
import { SportIcon } from "../sport-icon";
import { MinutesUntil } from "../countdown";
import { Button } from "../ui/button";
import { ChevronLeft, MapPin, Navigation } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { EventFeed } from "./feed";
import { CricketNow, TemplateStats } from "./stats";
import { ParticipantsTable } from "./participants";
import type { SquadMember } from "@/lib/queries";
import type { SetsState } from "@/lib/scoring/sets";
import type { TennisState } from "@/lib/scoring/tennis";
import type { FramesState } from "@/lib/scoring/frames";

export function LiveMatch({
  match: initial,
  events: initialEvents,
  participants,
  squads,
  children,
  actions,
}: {
  match: Match;
  events: MatchEvent[];
  participants: Participant[];
  squads: SquadMember[];
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const m = useLiveMatch(initial);
  const [events, setEvents] = useState(initialEvents);
  const [seen, setSeen] = useState(initialEvents);
  if (seen !== initialEvents) {
    // server re-rendered (router.refresh): adopt the fresh list
    setSeen(initialEvents);
    setEvents(initialEvents);
  }
  const router = useRouter();
  const refreshAt = useRef(0);
  const template = templateOf(m);
  const individual = isIndividual(template);

  const watching = useWatching(m);
  useEffect(() => {
    if (!watching) return;
    const supabase = browserClient();
    const ch = supabase
      .channel(`match-${m.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "match_events", filter: `match_id=eq.${m.id}` }, (p) => {
        const e = p.new as MatchEvent;
        setEvents((es) => (es.some((x) => x.id === e.id) ? es : [e, ...es]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "match_events", filter: `match_id=eq.${m.id}` }, (p) => {
        const e = p.new as MatchEvent;
        setEvents((es) => (e.undone ? es.filter((x) => x.id !== e.id) : es.map((x) => (x.id === e.id ? e : x))));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "match_participants", filter: `match_id=eq.${m.id}` }, () => {
        if (Date.now() - refreshAt.current > 3000) {
          refreshAt.current = Date.now();
          router.refresh();
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [m.id, router, watching]);

  const playerNames = useMemo(() => new Map(squads.map((s) => [s.player.id, s.player.full_name])), [squads]);
  const names = {
    home: m.home?.name ?? "Home",
    away: m.away?.name ?? "Away",
    player: (id: string | null | undefined) => (id ? playerNames.get(id) ?? "Player" : ""),
  };
  const d = m.score?.display;
  const sport = m.category!.sport;
  const finished = m.status === "completed" || m.status === "walkover";

  const scoreOf = (side: "home" | "away") => (d ? d[side] : side === "home" ? m.home_score : m.away_score);
  const subOf = (side: "home" | "away") => (d ? (side === "home" ? d.homeSub : d.awaySub) : undefined);
  const started = m.status !== "scheduled" && m.status !== "cancelled";
  const setCols = setColumnsOf(template, m.score?.state);
  const directions =
    m.venue?.lat != null && m.venue?.lng != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${m.venue.lat},${m.venue.lng}&travelmode=walking`
      : null;

  return (
    <div>
      <section aria-label="Scoreboard" className="border-b border-strong bg-card">
        <div className="mx-auto max-w-3xl px-4 pb-4 pt-3">
          <p className="flex items-center gap-1.5 text-[15px]">
            <Link href={`/sports/${sport.slug}`} className="inline-flex min-h-10 items-center gap-1 font-semibold underline-offset-4 hover:underline">
              <ChevronLeft className="size-4" aria-hidden />
              <SportIcon icon={sport.icon} />
              {sport.name}
            </Link>
            <span className="truncate text-muted-foreground">
              {m.category!.name}, {m.title ?? STAGE_LABEL[m.stage]}
            </span>
          </p>
          <div className="mt-1">
            <MatchStatusPill match={m} />
          </div>

          {individual ? (
            <h1 className="mt-3 font-display text-[28px] leading-8">{m.title ?? STAGE_LABEL[m.stage]}</h1>
          ) : (
            <div className="mt-3" aria-live="polite" aria-atomic>
              <h1 className="sr-only">
                {m.home?.name ?? "To be decided"} v {m.away?.name ?? "to be decided"}
              </h1>
              {(["home", "away"] as const).map((side) => {
                const team = side === "home" ? m.home : m.away;
                const won = finished && team && m.winner_team_id === team.id;
                const lost = finished && team && m.winner_team_id && m.winner_team_id !== team.id;
                const score = scoreOf(side);
                const numeric = typeof score === "number" || (typeof score === "string" && /^[\d\s/().½–-]+$/.test(score));
                return (
                  <div key={side} className="flex items-center gap-3 border-t border-border py-2 first:border-t-0">
                    <TeamBadge college={team?.college} size="xl" />
                    <Link href={team ? `/teams/${team.id}` : "#"} className="min-w-0 flex-1 hover:underline">
                      <span className={cn("block truncate font-display text-[26px] leading-7", lost && "text-muted-foreground")}>
                        {team?.name ?? "To be decided"}
                        {won ? <span className="sr-only"> (winner)</span> : null}
                      </span>
                      <span className="block truncate text-sm text-muted-foreground">{team?.college.name}</span>
                    </Link>
                    {started && setCols ? <SetColumns cols={setCols} side={side} live={!finished} /> : null}
                    {started ? (
                      <div className="shrink-0 text-right">
                        {numeric ? (
                          <ScoreNumber value={score} className={cn("font-score text-[clamp(56px,20vw,96px)]", lost && "text-muted-foreground")} />
                        ) : (
                          <span className="text-lg font-semibold text-muted-foreground">{score}</span>
                        )}
                        {subOf(side) && !setCols ? <span className="block text-sm font-semibold text-muted-foreground">{subOf(side)}</span> : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {m.status === "scheduled" ? (
            <p className="mt-2 text-[17px]">
              <span className="font-semibold">{fmtDateTime(m.scheduled_at)}</span>{" "}
              <MinutesUntil to={m.scheduled_at} className="text-muted-foreground" />
            </p>
          ) : null}
          {d?.detail && m.status !== "scheduled" && !setCols ? <p className="mt-1 text-[15px] font-semibold">{d.detail}</p> : null}
          {m.result_summary ? <p className="mt-1 font-display text-xl">{m.result_summary}</p> : null}
          {m.status_note && m.status !== "delayed" ? <p className="mt-1 text-[15px]">{m.status_note}</p> : null}
        </div>

        <div className="border-t">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
            {m.venue ? (
              <Link href={`/venues#${m.venue.id}`} className="inline-flex min-h-10 flex-1 items-center gap-1.5 text-[15px] font-semibold hover:underline">
                <MapPin className="size-4 shrink-0" aria-hidden />
                {m.venue.name}
              </Link>
            ) : null}
            {directions ? (
              <Button asChild size="sm" className="h-10">
                <a href={directions} target="_blank" rel="noopener noreferrer">
                  <Navigation aria-hidden />
                  Directions
                </a>
              </Button>
            ) : null}
            {actions}
          </div>
        </div>
        {template === "cricket" && m.status === "live" ? <CricketNow state={m.score?.state} names={names} /> : null}
      </section>

      <div className="mx-auto max-w-3xl px-4 py-4">
        {individual ? (
          <ParticipantsTable rows={participants} template={template} />
        ) : (
          <Tabs defaultValue={m.status === "scheduled" ? "lineups" : "feed"}>
            <TabsList>
              <TabsTrigger value="feed">Timeline</TabsTrigger>
              <TabsTrigger value="stats">{template === "cricket" ? "Scorecard" : "Stats"}</TabsTrigger>
              <TabsTrigger value="lineups">Lineups</TabsTrigger>
            </TabsList>
            <TabsContent value="feed">
              <EventFeed
                events={events}
                template={template}
                config={configOf(m)}
                sides={{ home: { name: names.home, college: m.home?.college }, away: { name: names.away, college: m.away?.college } }}
              />
            </TabsContent>
            <TabsContent value="stats">
              <TemplateStats template={template} state={m.score?.state} names={names} />
            </TabsContent>
            <TabsContent value="lineups">
              <Lineups m={m} squads={squads} />
            </TabsContent>
          </Tabs>
        )}
        {children}
      </div>
    </div>
  );
}

function Lineups({ m, squads }: { m: Match; squads: SquadMember[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {([m.home, m.away] as const).map((team, i) => (
        <div key={i} className="rounded-md border bg-card p-3">
          <h3 className="mb-2 font-display text-lg font-bold">{team?.name ?? "To be decided"}</h3>
          <ul className="space-y-1 text-sm">
            {squads.filter((s) => s.team_id === team?.id).map((s) => (
              <li key={s.player.id} className="flex items-center gap-2">
                <span className="w-6 text-right tabular-nums text-muted-foreground">{s.jersey_no ?? ""}</span>
                <Link href={`/players/${s.player.id}`} className="flex min-h-10 min-w-0 flex-1 items-center hover:underline">{s.player.full_name}</Link>
                {s.is_captain ? <span className="text-sm font-semibold text-muted-foreground">(captain)</span> : null}
              </li>
            ))}
            {!team ? <li className="text-muted-foreground">To be decided</li> : null}
          </ul>
        </div>
      ))}
    </div>
  );
}

type Cols = { done: [number, number][]; current: [number, number] | null };

/** Set, game or frame scores as columns, for sports where the headline score is sets won. */
function setColumnsOf(template: string, state: unknown): Cols | null {
  if (!state) return null;
  if (template === "sets") {
    const s = state as SetsState;
    return { done: s.sets, current: s.finished ? null : s.current };
  }
  if (template === "tennis") {
    const s = state as TennisState;
    return { done: s.sets, current: s.finished ? null : s.games };
  }
  if (template === "frames") {
    const s = state as FramesState;
    return { done: s.frames.map((f) => f.score), current: s.finished ? null : s.current };
  }
  return null;
}

function SetColumns({ cols, side, live }: { cols: Cols; side: "home" | "away"; live: boolean }) {
  const i = side === "home" ? 0 : 1;
  const shown = cols.done.slice(-4);
  return (
    <div className="flex shrink-0 items-center gap-1" aria-label={`Set scores: ${[...cols.done, ...(cols.current ? [cols.current] : [])].map((c) => c[i]).join(", ")}`}>
      {shown.map((c, k) => (
        <span key={k} className={cn("w-7 text-center font-score text-[22px]", c[i] < c[1 - i] && "text-muted-foreground")}>
          {c[i]}
        </span>
      ))}
      {cols.current && live ? (
        <ScoreNumber value={cols.current[i]} className="min-w-9 rounded-[3px] border-2 border-strong px-1 text-center font-score text-[26px] leading-8" />
      ) : null}
    </div>
  );
}
