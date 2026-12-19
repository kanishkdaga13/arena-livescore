"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { LeaderboardRow, Match, Post } from "@/lib/types";
import { templateOf } from "@/lib/types";
import { fmtTime, STAGE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveMatch } from "./realtime-matches";
import { ScoreNumber } from "./score-number";
import { TeamBadge } from "./team-badge";
import { MatchClock } from "./match-clock";
import { SportIcon } from "./sport-icon";
import { LiveBadge } from "./live-badge";
import { ArenaLogo } from "./logo";
import { AnnouncementTicker } from "./ticker";

type Slide = { kind: "live"; match: Match } | { kind: "upcoming" } | { kind: "results" } | { kind: "board" };

/** Projector mode: auto-rotating, large type, no interaction. Refreshes data every minute. */
export function BigScreen({ live, upcoming, results, board, ticker }: { live: Match[]; upcoming: Match[]; results: Match[]; board: LeaderboardRow[]; ticker: Post[] }) {
  const router = useRouter();
  const slides = useMemo<Slide[]>(() => {
    const s: Slide[] = live.map((match) => ({ kind: "live", match }));
    if (upcoming.length) s.push({ kind: "upcoming" });
    if (results.length) s.push({ kind: "results" });
    if (board.length) s.push({ kind: "board" });
    return s;
  }, [live, upcoming, results, board]);
  const [i, setI] = useState(0);
  const [clock, setClock] = useState("");

  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), 12_000);
    const r = setInterval(() => router.refresh(), 60_000);
    const c = setInterval(() => setClock(new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })), 1000);
    return () => [t, r, c].forEach(clearInterval);
  }, [router]);

  const slide = slides.length ? slides[i % slides.length] : null;

  return (
    <div className="dark flex h-dvh cursor-none select-none flex-col overflow-hidden bg-background text-foreground">
      <header className="flex items-center justify-between px-[3vw] py-[2vh]">
        <h1 className="sr-only">Arena live scores, big-screen view</h1>
        <ArenaLogo className="text-[4vh]" />
        <div className="flex items-center gap-[2vw] font-display text-[4vh]">
          {live.length ? <LiveBadge className="text-[2.2vh]" label={`${live.length} live`} /> : null}
          <span className="tabular-nums">{clock}</span>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-[3vw]" aria-live="polite">
        {!slide ? <p className="font-score text-[12vh]">Arena</p> : null}
        {slide?.kind === "live" ? <LiveSlide key={slide.match.id} match={slide.match} /> : null}
        {slide?.kind === "upcoming" ? <ListSlide title="Starting soon" matches={upcoming} upcoming /> : null}
        {slide?.kind === "results" ? <ListSlide title="Latest results" matches={results} /> : null}
        {slide?.kind === "board" ? <BoardSlide rows={board} /> : null}
      </main>
      <div className="flex justify-center gap-2 py-[1.5vh]" aria-hidden>
        {slides.map((_, k) => (
          <span key={k} className={cn("h-1.5 w-8 rounded-full bg-muted", k === i % slides.length && "bg-foreground")} />
        ))}
      </div>
      <div className="text-[2.4vh]">
        <AnnouncementTicker posts={ticker} />
      </div>
    </div>
  );
}

const numeric = (v: unknown) => typeof v === "number" || (typeof v === "string" && /^[\d\s/().½–-]+$/.test(v));

/** One live match, stacked like the match page: kit stripe, team, score. Readable from the back of a hall. */
function LiveSlide({ match }: { match: Match }) {
  const m = useLiveMatch(match);
  const sport = m.category!.sport;
  const d = m.score?.display;
  return (
    <div className="w-full max-w-[86vw]">
      <div className="mb-[3vh] flex items-center gap-[1.5vw] text-[3.6vh] font-semibold">
        <LiveBadge className="text-[3vh]" detail={<MatchClock clock={m.clock} template={templateOf(m)} />} />
        <SportIcon icon={sport.icon} className="size-[4.5vh]" />
        <span>
          {sport.name} <span className="text-muted-foreground">{m.category!.name}, {m.title ?? STAGE_LABEL[m.stage]}</span>
        </span>
      </div>
      {m.home || m.away ? (
        <div className="divide-y divide-border border-y">
          {(["home", "away"] as const).map((side) => {
            const t = side === "home" ? m.home : m.away;
            const v = d ? d[side] : side === "home" ? m.home_score : m.away_score;
            const sub = side === "home" ? d?.homeSub : d?.awaySub;
            return (
              <div key={side} className="flex items-center gap-[2vw] py-[2.5vh]">
                <TeamBadge college={t?.college} className="h-[16vh] w-[1.4vh]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[9vh] leading-none">{t?.name ?? "To be decided"}</span>
                  <span className="mt-[1vh] block truncate text-[3vh] text-muted-foreground">{t?.college.name}</span>
                </span>
                {sub ? <span className="text-[3.6vh] font-semibold text-muted-foreground">{sub}</span> : null}
                {numeric(v) ? <ScoreNumber value={v} className="font-score text-[20vh]" /> : <span className="text-[5vh] font-semibold text-muted-foreground">{v}</span>}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="font-display text-[10vh]">{m.title}</p>
      )}
      {d?.detail ? <p className="mt-[2.5vh] text-[3.6vh] font-semibold">{d.detail}</p> : null}
    </div>
  );
}

function ListSlide({ title, matches, upcoming }: { title: string; matches: Match[]; upcoming?: boolean }) {
  return (
    <div className="w-full max-w-[86vw]">
      <h2 className="mb-[3vh] font-display text-[7vh]">{title}</h2>
      <ul className="divide-y divide-border border-y">
        {matches.slice(0, 6).map((m) => (
          <li key={m.id} className="grid grid-cols-[14vw_1fr_auto] items-center gap-[2vw] py-[1.8vh] text-[3.6vh]">
            <span className="font-score text-[6vh]">{upcoming ? fmtTime(m.scheduled_at).replace(/\s?[ap]m$/i, "") : m.score?.display ? `${m.score.display.home}-${m.score.display.away}` : "Result"}</span>
            <span className="min-w-0">
              <span className="flex items-center gap-[1vw] truncate font-semibold">
                <SportIcon icon={m.category!.sport.icon} className="size-[3.6vh]" />
                {m.home || m.away ? `${m.home?.name ?? "To be decided"} v ${m.away?.name ?? "to be decided"}` : `${m.category!.name} ${m.title}`}
              </span>
              <span className="block truncate text-[2.8vh] text-muted-foreground">
                {m.category!.sport.name}, {m.category!.name}
              </span>
            </span>
            <span className="text-right text-[3vh] text-muted-foreground">{upcoming ? m.venue?.name : m.result_summary}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BoardSlide({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <div className="w-full max-w-[86vw]">
      <h2 className="mb-[3vh] font-display text-[7vh]">Championship</h2>
      <ol className="divide-y divide-border border-y">
        {rows.slice(0, 8).map((r) => (
          <li key={r.college_id} className="flex items-center gap-[2vw] py-[1.2vh] text-[3.6vh]">
            <span className="w-[4vw] font-score text-[6vh]">{r.rank}</span>
            <TeamBadge college={r} className="h-[6vh] w-[0.9vh]" />
            <span className="flex-1 truncate font-bold">{r.name}</span>
            <span className="text-[3vh] text-muted-foreground">
              {r.gold} gold, {r.silver} silver, {r.bronze} bronze
            </span>
            <span className="w-[9vw] text-right font-score text-[7vh]">{Number(r.points)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
