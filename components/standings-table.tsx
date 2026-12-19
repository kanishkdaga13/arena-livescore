import Link from "next/link";
import type { Standing } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TeamBadge } from "./team-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

/** Form by shape, not hue: a win is filled ink, a draw is outlined, a loss is dashed and muted. */
const FORM: Record<string, string> = {
  W: "bg-foreground text-background border-foreground",
  D: "border-strong text-foreground",
  L: "border-dashed border-strong/60 text-muted-foreground",
};

export function StandingsTable({ rows, title, qualify = 2, forLabel = "F", againstLabel = "A", showDraws = true }: { rows: Standing[]; title?: string; qualify?: number; forLabel?: string; againstLabel?: string; showDraws?: boolean }) {
  return (
    <div className="rounded-md border bg-card">
      {title ? <h3 className="border-b px-3 py-2 font-display text-lg">{title}</h3> : null}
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
            <TableRow key={r.team_id} className={cn(r.rank && r.rank <= qualify && "shadow-[inset_4px_0_0_var(--strong)]")}>
              <TableCell className="font-score text-xl">
                {r.rank}
                {r.rank && r.rank <= qualify ? <span className="sr-only"> (qualifying place)</span> : null}
              </TableCell>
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
              <TableCell className="text-right font-score text-2xl">{Number(r.points)}</TableCell>
              <TableCell className="hidden md:table-cell">
                <span className="flex gap-1">
                  {r.form.map((f, i) => (
                    <span key={i} className={cn("grid size-6 place-items-center rounded-[3px] border-2 text-xs font-bold", FORM[f])} aria-label={{ W: "won", D: "drew", L: "lost" }[f]}>
                      {f}
                    </span>
                  ))}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {qualify ? <p className="border-t px-3 py-2 text-sm text-muted-foreground">The dark edge marks the top {qualify}, who go through.</p> : null}
    </div>
  );
}
