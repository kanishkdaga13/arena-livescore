import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { staffMatches } from "../_data";
import { getSports } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SportChip } from "@/components/sport-icon";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDateTime, STATUS_LABEL } from "@/lib/format";

export default async function AdminMatches({ searchParams }: PageProps<"/admin/matches">) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const [matches, sports] = await Promise.all([staffMatches(staff, { status: s("status"), sport: s("sport"), day: s("day") }), getSports()]);
  const canCreate = staff.isSuper || staff.coordinatorSports.length > 0;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-black uppercase">Matches</h1>
        {canCreate ? <Button asChild><Link href="/admin/matches/new"><Plus />New fixture</Link></Button> : null}
      </div>
      <form className="mb-4 flex flex-wrap gap-2 text-sm">
        <select name="sport" defaultValue={s("sport") ?? ""} className="h-9 rounded-md border bg-background px-2" aria-label="Sport">
          <option value="">All sports</option>
          {sports.filter((x) => staff.isSuper || staff.coordinatorSports.includes(x.id) || true).map((x) => <option key={x.id} value={x.slug}>{x.name}</option>)}
        </select>
        <select name="status" defaultValue={s("status") ?? ""} className="h-9 rounded-md border bg-background px-2" aria-label="Status">
          <option value="">Any status</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="date" name="day" defaultValue={s("day")} className="h-9 rounded-md border bg-background px-2" aria-label="Day" />
        <Button size="sm" variant="secondary">Filter</Button>
      </form>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Sport</TableHead>
            <TableHead>Match</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {matches.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="text-xs">{fmtDateTime(m.scheduled_at)}</TableCell>
              <TableCell><SportChip sport={m.category!.sport} /><span className="block text-xs text-muted-foreground">{m.category?.name}</span></TableCell>
              <TableCell className="max-w-64 whitespace-normal">
                <span className="font-semibold">{m.home || m.away ? `${m.home?.name ?? "TBD"} vs ${m.away?.name ?? "TBD"}` : m.title}</span>
                <span className="block text-xs text-muted-foreground">{m.title}{m.score?.display ? ` · ${m.score.display.home}–${m.score.display.away}` : ""}</span>
              </TableCell>
              <TableCell><Badge variant={m.status === "live" ? "live" : "muted"}>{STATUS_LABEL[m.status]}</Badge></TableCell>
              <TableCell className="space-x-1 text-right">
                <Button asChild size="sm"><Link href={`/admin/score/${m.id}`}>Score</Link></Button>
                {canCreate ? <Button asChild size="sm" variant="outline"><Link href={`/admin/matches/${m.id}`}>Edit</Link></Button> : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!matches.length ? <p className="mt-6 text-center text-sm text-muted-foreground">No matches.</p> : null}
    </div>
  );
}
