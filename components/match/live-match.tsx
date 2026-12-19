"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { browserClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/supabase/env";
import { templateOf, type Match, type MatchEvent, type Participant } from "@/lib/types";
import { isIndividual } from "@/lib/scoring";
import { fmtDateTime, STAGE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveMatch } from "../realtime-matches";
import { ScoreNumber } from "../score-number";
import { TeamBadge } from "../team-badge";
import { MatchClock } from "../match-clock";
import { MatchStatusPill } from "../match-card";
import { SportChip } from "../sport-icon";
import { Countdown } from "../countdown";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { EventFeed } from "./feed";
import { TemplateStats } from "./stats";
import { ParticipantsTable } from "./participants";
import type { SquadMember } from "@/lib/queries";

export function LiveMatch({
  match: initial,
  events: initialEvents,
  participants,
  squads,
  children,
}: {
  match: Match;
  events: MatchEvent[];
  participants: Participant[];
  squads: SquadMember[];
  children?: React.ReactNode;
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

  useEffect(() => {
    if (!isConfigured) return;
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
  }, [m.id, router]);

  const playerNames = useMemo(() => new Map(squads.map((s) => [s.player.id, s.player.full_name])), [squads]);
  const names = {
    home: m.home?.name ?? "Home",
    away: m.away?.name ?? "Away",
    player: (id: string | null | undefined) => (id ? playerNames.get(id) ?? "Player" : ""),
  };
  const d = m.score?.display;
  const sport = m.category!.sport;
  const finished = m.status === "completed" || m.status === "walkover";

  return (
    <div>
      <section
        aria-label="Scoreboard"
        className="relative overflow-hidden border-b"
        style={{ background: `linear-gradient(120deg, color-mix(in oklch, ${m.home?.college.color ?? sport.color} 28%, var(--background)), var(--background) 45%, var(--background) 55%, color-mix(in oklch, ${m.away?.college.color ?? sport.color} 28%, var(--background)))` }}
      >
        <div className="mx-auto max-w-4xl px-4 py-5 sm:py-8">
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-center text-sm">
            <Link href={`/sports/${sport.slug}`} className="hover:underline"><SportChip sport={sport} /></Link>
            <span className="text-muted-foreground">
              {m.category!.name} · {m.title ?? STAGE_LABEL[m.stage]}
            </span>
            <MatchStatusPill match={m} />
          </div>

          {individual ? (
            <h1 className="text-center font-display text-4xl font-black uppercase italic sm:text-6xl">
              {m.category!.name} <span className="text-primary">{m.title}</span>
            </h1>
          ) : (
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
              {(["home", "away"] as const).map((side, i) => {
                const team = side === "home" ? m.home : m.away;
                const won = finished && team && m.winner_team_id === team.id;
                const block = (
                  <Link key={side} href={team ? `/teams/${team.id}` : "#"} className={cn("flex flex-col items-center gap-2 text-center", i === 1 && "order-3")}>
                    <TeamBadge college={team?.college} size="lg" className="sm:size-20 sm:text-base" />
                    <span className={cn("font-display text-lg font-bold leading-tight sm:text-2xl", won && "text-primary")}>{team?.name ?? "TBD"}</span>
                    <span className="text-xs text-muted-foreground">{team?.college.name}</span>
                  </Link>
                );
                return block;
              })}
              <div className="order-2 flex flex-col items-center">
                {m.status === "scheduled" ? (
                  <div className="text-center">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Starts in</p>
                    <Countdown to={m.scheduled_at} className="font-display text-4xl font-black tabular-nums sm:text-5xl" />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 font-display text-5xl font-black tabular-nums sm:text-7xl" aria-live="polite" aria-atomic>
                    <ScoreNumber value={d?.home ?? m.home_score} />
                    <span className="text-muted-foreground">–</span>
                    <ScoreNumber value={d?.away ?? m.away_score} />
                  </div>
                )}
                {d?.homeSub || d?.awaySub ? (
                  <div className="mt-1 flex gap-6 text-sm tabular-nums text-muted-foreground">
                    <span>{d.homeSub}</span>
                    <span>{d.awaySub}</span>
                  </div>
                ) : null}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-1 text-center text-sm">
            {m.status === "live" ? <MatchClock clock={m.clock} template={template} className="font-semibold text-live" /> : null}
            {d?.detail ? <p className="font-medium">{d.detail}</p> : null}
            {m.result_summary ? <p className="font-display text-xl font-bold text-primary">{m.result_summary}</p> : null}
            {m.status_note ? <p className="text-amber-500">{m.status_note}</p> : null}
            <p className="text-muted-foreground">
              {fmtDateTime(m.scheduled_at)}
              {m.venue ? <> · <Link href={`/venues#${m.venue.id}`} className="underline-offset-2 hover:underline">{m.venue.name}</Link></> : null}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 py-5">
        {individual ? (
          <ParticipantsTable rows={participants} template={template} />
        ) : (
          <Tabs defaultValue={m.status === "scheduled" ? "lineups" : "feed"}>
            <TabsList>
              <TabsTrigger value="feed">Play-by-play</TabsTrigger>
              <TabsTrigger value="stats">{template === "cricket" ? "Scorecard" : "Stats"}</TabsTrigger>
              <TabsTrigger value="lineups">Lineups</TabsTrigger>
            </TabsList>
            <TabsContent value="feed">
              <EventFeed events={events} homeColor={m.home?.college.color} awayColor={m.away?.college.color} />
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
        <div key={i} className="rounded-xl border bg-card p-3">
          <h3 className="mb-2 font-display text-lg font-bold">{team?.name ?? "TBD"}</h3>
          <ul className="space-y-1 text-sm">
            {squads.filter((s) => s.team_id === team?.id).map((s) => (
              <li key={s.player.id} className="flex items-center gap-2">
                <span className="w-6 text-right tabular-nums text-muted-foreground">{s.jersey_no ?? ""}</span>
                <Link href={`/players/${s.player.id}`} className="hover:underline">{s.player.full_name}</Link>
                {s.is_captain ? <span className="text-xs font-bold text-primary">(C)</span> : null}
              </li>
            ))}
            {!team ? <li className="text-muted-foreground">To be decided</li> : null}
          </ul>
        </div>
      ))}
    </div>
  );
}
