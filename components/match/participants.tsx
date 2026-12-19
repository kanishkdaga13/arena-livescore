import Link from "next/link";
import type { Participant } from "@/lib/types";
import type { ScoringTemplate } from "@/lib/scoring/types";
import { bestLift, type LiftDetails } from "@/lib/scoring/individual";
import { TeamBadge } from "../team-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Empty } from "../section";
import { cn } from "@/lib/utils";

const MEDAL = ["", "🥇", "🥈", "🥉"];

export function ParticipantsTable({ rows, template }: { rows: Participant[]; template: ScoringTemplate }) {
  if (!rows.length) return <Empty>Start list not published yet.</Empty>;
  const lifting = template === "lifting";
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">Pos</TableHead>
          <TableHead className="w-10">{template === "race" ? "Lane" : "#"}</TableHead>
          <TableHead>Athlete</TableHead>
          {lifting ? (
            <>
              <TableHead className="text-right">SQ</TableHead>
              <TableHead className="text-right">BP</TableHead>
              <TableHead className="text-right">DL</TableHead>
            </>
          ) : null}
          <TableHead className="text-right">{template === "race" ? "Time" : lifting ? "Total" : "Best"}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => {
          const d = r.details as LiftDetails;
          return (
            <TableRow key={r.team_id} className={cn(r.position && r.position <= 3 && "bg-primary/5")}>
              <TableCell className="font-display text-lg font-black">
                {r.position ?? "–"} <span aria-hidden>{r.position ? MEDAL[r.position] ?? "" : ""}</span>
              </TableCell>
              <TableCell className="text-muted-foreground">{r.lane ?? ""}</TableCell>
              <TableCell>
                <Link href={`/teams/${r.team_id}`} className="flex items-center gap-2 font-semibold hover:underline">
                  <TeamBadge college={r.team?.college} size="sm" />
                  <span className="truncate">{r.team?.name}</span>
                  {r.qualified ? <span className="rounded bg-emerald-600 px-1 text-[10px] font-bold text-white">Q</span> : null}
                </Link>
              </TableCell>
              {lifting ? (
                <>
                  <TableCell className="text-right">{bestLift(d.squat) || "–"}</TableCell>
                  <TableCell className="text-right">{bestLift(d.bench) || "–"}</TableCell>
                  <TableCell className="text-right">{bestLift(d.deadlift) || "–"}</TableCell>
                </>
              ) : null}
              <TableCell className="text-right font-mono font-bold">{r.result_display ?? "–"}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
