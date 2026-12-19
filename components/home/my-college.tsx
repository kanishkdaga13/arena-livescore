"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { browserClient } from "@/lib/supabase/client";
import { setMyCollege, useMyCollege, type MyCollege } from "@/hooks/use-my-college";
import { TeamBadge } from "../team-badge";
import { MatchCard } from "../match-card";
import { FollowButton } from "../follow-button";
import { dayWord, fmtTime } from "@/lib/format";
import type { Match } from "@/lib/types";

const SELECT = `id, category_id, stage, group_name, round_no, title, home_team_id, away_team_id, venue_id, scheduled_at, status, status_note,
  home_score, away_score, winner_team_id, is_draw, result_summary, score, clock, updated_at,
  category:categories!inner(id, name, scoring_template, config, sport:sports!inner(id, slug, name, icon, color, scoring_template, config)),
  venue:venues(id, name, short_name),
  home:teams!matches_home_team_id_fkey(id, name, college:colleges(id, name, short_name, color, logo_url)),
  away:teams!matches_away_team_id_fkey(id, name, college:colleges(id, name, short_name, color, logo_url))`;

type Data = { collegeId: string; live: Match[]; next: Match | null };

/** Picks up the spectator's college on this device and shows what it is doing now and next. */
export function MyCollegeBlock({ colleges }: { colleges: MyCollege[] }) {
  const mine = useMyCollege();
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    if (!mine) return;
    let cancelled = false;
    (async () => {
      const db = browserClient();
      const { data: teams } = await db.from("teams").select("id").eq("college_id", mine.id);
      const ids = (teams ?? []).map((t) => t.id).join(",");
      if (!ids) return;
      const { data: rows } = await db
        .from("matches")
        .select(SELECT)
        .or(`home_team_id.in.(${ids}),away_team_id.in.(${ids})`)
        .in("status", ["live", "delayed", "scheduled"])
        .order("scheduled_at")
        .limit(6);
      if (cancelled) return;
      const list = (rows ?? []) as unknown as Match[];
      setData({ collegeId: mine.id, live: list.filter((m) => m.status !== "scheduled"), next: list.find((m) => m.status === "scheduled") ?? null });
    })();
    return () => {
      cancelled = true;
    };
  }, [mine]);

  if (!mine) {
    return (
      <section aria-labelledby="mine-pick" className="border-b bg-card py-3">
        <h2 id="mine-pick" className="px-4 text-[15px] font-semibold">
          Pick your college to see its matches first
        </h2>
        <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
          {colleges.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setMyCollege(c)}
                className="flex h-11 items-center gap-2 rounded-md border border-strong/50 bg-background px-3 font-display text-base whitespace-nowrap hover:border-strong"
              >
                <TeamBadge college={c} size="sm" />
                {c.short_name}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const current = data?.collegeId === mine.id ? data : null;
  const opponent = (m: Match) => {
    const homeIsMine = m.home?.college?.id === mine.id;
    return (homeIsMine ? m.away : m.home)?.college?.short_name ?? "to be decided";
  };

  return (
    <section aria-labelledby="mine" className="border-b bg-card">
      <div className="flex items-center gap-2.5 px-4 pt-3">
        <TeamBadge college={mine} size="md" />
        <h2 id="mine" className="font-display text-xl">
          <Link href={`/colleges/${mine.id}`} className="hover:underline">{mine.short_name}</Link>
          <span className="sr-only">, your college</span>
        </h2>
        <span className="text-sm text-muted-foreground" aria-hidden>your college</span>
        <div className="ml-auto flex items-center gap-1">
          <FollowButton target={{ type: "college", id: mine.id, label: mine.short_name }} size="sm" />
          <button type="button" onClick={() => setMyCollege(null)} className="min-h-10 px-2 text-sm font-semibold underline underline-offset-4">
            Change
          </button>
        </div>
      </div>
      {current?.live.length ? (
        <div className="mt-1">
          {current.live.map((m) => <MatchCard key={m.id} match={m} />)}
        </div>
      ) : null}
      <div className="px-4 pb-3 pt-2 text-[15px]">
        {!current ? (
          <span className="text-muted-foreground">Loading {mine.short_name} fixtures…</span>
        ) : current.next ? (
          <Link href={`/matches/${current.next.id}`} className="grid grid-cols-[auto_1fr] gap-x-3 hover:underline">
            <span className="font-semibold text-muted-foreground">Next</span>
            <span>
              <span className="font-display text-[17px]">{fmtTime(current.next.scheduled_at)}</span>{" "}
              <span className="text-muted-foreground">{dayWord(current.next.scheduled_at)}</span>{" "}
              <span className="font-semibold">
                {current.next.category?.sport.name} v {opponent(current.next)}
              </span>
            </span>
            <span />
            <span className="text-muted-foreground">{current.next.venue?.name}</span>
          </Link>
        ) : (
          <span className="text-muted-foreground">No more fixtures scheduled for {mine.short_name}.</span>
        )}
      </div>
    </section>
  );
}
