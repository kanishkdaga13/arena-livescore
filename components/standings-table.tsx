import Link from "next/link";
import type { Standing } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TeamBadge } from "./team-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

const FORM: Record<string, string> = { W: "bg-emerald-600", D: "bg-zinc-500", L: "bg-red-600" };

export function StandingsTable({ rows, title, qualify = 2, forLabel = "F", againstLabel = "A", showDraws = true }: { rows: Standing[]; title?: string; qualify?: number; forLabel?: string; againstLabel?: string; showDraws?: boolean }) {
  return (
    <div className="rounded-xl border bg-card">
      {title ? <h3 className="border-b px-3 py-2 font-display text-lg font-bold">{title}</h3> : null}
      <Table>
        <caption className="sr-only">{title ?? "Standings"}</caption>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">#</TableHead>
            <TableHead>Team</TableHead>
            <TableHead className="text-right" title="Played">P</TableHead>
            <TableHead className="text-right" title="Won">W</TableHead>
            {showDraws ? <TableHead className="text-right" title="Drawn">D</TableHead> : null}
            <TableHead className="text-right" title="Lost">L</TableHead>
            <TableHead className="hidden text-right sm:table-cell">{forLabel}</TableHead>
            <TableHead className="hidden text-right sm:table-cell">{againstLabel}</TableHead>
            <TableHead className="text-right" title="Difference">+/-</TableHead>
            <TableHead className="text-right">Pts</TableHead>
            <TableHead className="hidden md:table-cell">Form</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.team_id} className={cn(r.rank && r.rank <= qualify && "border-l-2 border-l-primary")}>
              <TableCell className="font-bold">{r.rank}</TableCell>
              <TableCell>
                <Link href={`/teams/${r.team_id}`} className="flex items-center gap-2 font-semibold hover:underline">
                  <TeamBadge college={r.team?.college} size="sm" />
                  <span className="max-w-40 truncate">{r.team?.name}</span>
                </Link>
              </TableCell>
              <TableCell className="text-right">{r.played}</TableCell>
              <TableCell className="text-right">{r.won}</TableCell>
              {showDraws ? <TableCell className="text-right">{r.drawn}</TableCell> : null}
              <TableCell className="text-right">{r.lost}</TableCell>
              <TableCell className="hidden text-right sm:table-cell">{Number(r.score_for)}</TableCell>
              <TableCell className="hidden text-right sm:table-cell">{Number(r.score_against)}</TableCell>
              <TableCell className="text-right">{Number(r.score_for) - Number(r.score_against) > 0 ? "+" : ""}{Number(r.score_for) - Number(r.score_against)}</TableCell>
              <TableCell className="text-right font-display text-base font-black">{Number(r.points)}</TableCell>
              <TableCell className="hidden md:table-cell">
                <span className="flex gap-1">
                  {r.form.map((f, i) => (
                    <span key={i} className={cn("grid size-5 place-items-center rounded text-[10px] font-bold text-white", FORM[f])} aria-label={{ W: "won", D: "drew", L: "lost" }[f]}>
                      {f}
                    </span>
                  ))}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
