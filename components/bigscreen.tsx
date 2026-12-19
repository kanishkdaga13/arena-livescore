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
    <div className="flex h-dvh cursor-none select-none flex-col overflow-hidden bg-background">
      <header className="flex items-center justify-between px-[3vw] py-[2vh]">
        <ArenaLogo className="text-[4vh]" />
        <div className="flex items-center gap-[2vw] font-display text-[4vh] font-bold">
          {live.length ? <LiveBadge className="text-[2.2vh]" label={`${live.length} LIVE`} /> : null}
          <span className="tabular-nums">{clock}</span>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-[3vw]" aria-live="polite">
        {!slide ? <p className="font-display text-[8vh] font-black uppercase italic">Arena</p> : null}
        {slide?.kind === "live" ? <LiveSlide key={slide.match.id} match={slide.match} /> : null}
        {slide?.kind === "upcoming" ? <ListSlide title="Starting soon" matches={upcoming} upcoming /> : null}
        {slide?.kind === "results" ? <ListSlide title="Latest results" matches={results} /> : null}
        {slide?.kind === "board" ? <BoardSlide rows={board} /> : null}
      </main>
      <div className="flex justify-center gap-2 py-[1.5vh]" aria-hidden>
        {slides.map((_, k) => (
          <span key={k} className={cn("h-1.5 w-8 rounded-full bg-muted transition-colors", k === i % slides.length && "bg-primary")} />
        ))}
      </div>
      <div className="text-[2.4vh]">
        <AnnouncementTicker posts={ticker} />
      </div>
    </div>
  );
}

function LiveSlide({ match }: { match: Match }) {
  const m = useLiveMatch(match);
  const sport = m.category!.sport;
  const d = m.score?.display;
  return (
    <div className="w-full animate-in fade-in-0 zoom-in-95 duration-700">
      <div className="mb-[3vh] flex items-center justify-center gap-[1.5vw] font-display text-[4vh] font-bold uppercase">
        <SportIcon icon={sport.icon} color={sport.color} className="size-[5vh]" />
        {sport.name} · {m.category!.name} · {m.title ?? STAGE_LABEL[m.stage]}
      </div>
      {m.home || m.away ? (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-[3vw]">
          {[m.home, m.away].map((t, k) => (
            <div key={k} className={cn("flex flex-col items-center gap-[2vh] text-center", k === 1 && "order-3")}>
              <TeamBadge college={t?.college} className="size-[18vh] text-[4vh]" />
              <span className="font-display text-[6vh] font-black uppercase leading-none">{t?.name ?? "TBD"}</span>
              <span className="text-[3vh] text-muted-foreground">{k === 0 ? d?.homeSub : d?.awaySub}</span>
            </div>
          ))}
          <div className="order-2 flex items-center gap-[2vw] font-display text-[20vh] font-black leading-none tabular-nums">
            <ScoreNumber value={d?.home ?? m.home_score} />
            <span className="text-muted-foreground">–</span>
            <ScoreNumber value={d?.away ?? m.away_score} />
          </div>
        </div>
      ) : (
        <p className="text-center font-display text-[10vh] font-black uppercase">{m.title}</p>
      )}
      <div className="mt-[3vh] text-center font-display text-[4vh] font-bold">
        <MatchClock clock={m.clock} template={templateOf(m)} className="text-live" />
        {d?.detail ? <p className="text-muted-foreground">{d.detail}</p> : null}
      </div>
    </div>
  );
}

function ListSlide({ title, matches, upcoming }: { title: string; matches: Match[]; upcoming?: boolean }) {
  return (
    <div className="w-full animate-in fade-in-0 duration-700">
      <h2 className="mb-[3vh] font-display text-[7vh] font-black uppercase italic">{title}</h2>
      <ul className="grid grid-cols-2 gap-[2vh]">
        {matches.slice(0, 6).map((m) => (
          <li key={m.id} className="flex items-center gap-[1.5vw] rounded-2xl border bg-card px-[1.5vw] py-[2vh] text-[3vh]">
            <SportIcon icon={m.category!.sport.icon} color={m.category!.sport.color} className="size-[4vh]" />
            <span className="flex-1 truncate font-semibold">
              {m.home || m.away ? `${m.home?.name ?? "TBD"} vs ${m.away?.name ?? "TBD"}` : `${m.category!.name} ${m.title}`}
            </span>
            <span className="font-display text-[3.6vh] font-black tabular-nums">
              {upcoming ? fmtTime(m.scheduled_at) : m.score?.display ? `${m.score.display.home}–${m.score.display.away}` : "FT"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BoardSlide({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <div className="w-full max-w-[80vw] animate-in fade-in-0 duration-700">
      <h2 className="mb-[3vh] font-display text-[7vh] font-black uppercase italic">Championship</h2>
      <ol className="space-y-[1.2vh]">
        {rows.map((r) => (
          <li key={r.college_id} className="flex items-center gap-[2vw] rounded-2xl border bg-card px-[2vw] py-[1.4vh] text-[3.4vh]">
            <span className="w-[4vw] font-display text-[5vh] font-black">{r.rank}</span>
            <TeamBadge college={r} className="size-[6vh] text-[1.8vh]" />
            <span className="flex-1 font-semibold">{r.name}</span>
            <span className="tabular-nums">🥇{r.gold} 🥈{r.silver} 🥉{r.bronze}</span>
            <span className="w-[8vw] text-right font-display text-[5vh] font-black text-primary">{Number(r.points)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
