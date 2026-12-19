import Link from "next/link";
import { TeamBadge } from "./team-badge";
import type { LeaderboardRow } from "@/lib/types";

/** Championship table as ruled rows: rank, kit stripe, college, medal counts, points. */
export function LeaderboardTable({ rows, limit }: { rows: LeaderboardRow[]; limit?: number }) {
  const list = limit ? rows.slice(0, limit) : rows;
  return (
    <div className="-mx-4 sm:mx-0">
      <div className="grid grid-cols-[2rem_1fr_repeat(3,2rem)_3.5rem] items-center gap-x-2 px-4 pb-1.5 text-sm font-semibold text-muted-foreground" aria-hidden>
        <span>#</span>
        <span>College</span>
        <span className="text-center">G</span>
        <span className="text-center">S</span>
        <span className="text-center">B</span>
        <span className="text-right">Points</span>
      </div>
      <ol className="ruled sm:border-x" aria-label="Overall championship standings">
        {list.map((r) => (
          <li key={r.college_id} className="bg-card">
            <Link
              href={`/colleges/${r.college_id}`}
              className="grid min-h-14 grid-cols-[2rem_1fr_repeat(3,2rem)_3.5rem] items-center gap-x-2 px-4 hover:bg-accent/60"
              aria-label={`${r.rank}. ${r.name}: ${Number(r.points)} points, ${r.gold} gold, ${r.silver} silver, ${r.bronze} bronze`}
            >
              <span className="font-score text-2xl">{r.rank}</span>
              <span className="flex min-w-0 items-center gap-2.5">
                <TeamBadge college={r} size="md" />
                <span className="min-w-0">
                  <span className="block truncate text-[17px] font-bold leading-tight">{r.short_name}</span>
                  <span className="hidden truncate text-sm text-muted-foreground sm:block">{r.name}</span>
                </span>
              </span>
              <span className="text-center text-[17px] font-semibold tabular-nums">{r.gold}</span>
              <span className="text-center text-[17px] font-semibold tabular-nums">{r.silver}</span>
              <span className="text-center text-[17px] font-semibold tabular-nums">{r.bronze}</span>
              <span className="text-right font-score text-[30px]">{Number(r.points)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
