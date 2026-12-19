import Link from "next/link";
import { TeamBadge } from "./team-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import type { LeaderboardRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const MEDAL = { gold: "#f5c542", silver: "#c0c7d1", bronze: "#cd7f32" };

export function Medal({ kind, count }: { kind: keyof typeof MEDAL; count: number }) {
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <span aria-hidden className="size-3 rounded-full" style={{ background: MEDAL[kind] }} />
      <span className="sr-only">{kind}</span>
      {count}
    </span>
  );
}

export function LeaderboardTable({ rows, limit }: { rows: LeaderboardRow[]; limit?: number }) {
  const list = limit ? rows.slice(0, limit) : rows;
  return (
    <Table>
      <caption className="sr-only">Overall championship standings</caption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">#</TableHead>
          <TableHead>College</TableHead>
          <TableHead className="text-center">Gold</TableHead>
          <TableHead className="text-center">Silver</TableHead>
          <TableHead className="text-center">Bronze</TableHead>
          <TableHead className="text-right">Pts</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.map((r) => (
          <TableRow key={r.college_id} className={cn(r.rank === 1 && r.points > 0 && "bg-primary/10")}>
            <TableCell className="font-display text-lg font-black">{r.rank}</TableCell>
            <TableCell>
              <Link href={`/colleges/${r.college_id}`} className="flex items-center gap-2 font-semibold hover:underline">
                <TeamBadge college={r} size="sm" />
                <span className="sm:hidden">{r.short_name}</span>
                <span className="hidden sm:inline">{r.name}</span>
              </Link>
            </TableCell>
            <TableCell className="text-center"><Medal kind="gold" count={r.gold} /></TableCell>
            <TableCell className="text-center"><Medal kind="silver" count={r.silver} /></TableCell>
            <TableCell className="text-center"><Medal kind="bronze" count={r.bronze} /></TableCell>
            <TableCell className="text-right font-display text-lg font-black">{Number(r.points)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
