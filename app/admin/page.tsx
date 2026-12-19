import Link from "next/link";
import { Radio } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { staffMatches } from "./_data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LiveBadge } from "@/components/live-badge";
import { SportChip } from "@/components/sport-icon";
import { fmtDateTime } from "@/lib/format";
import type { Match } from "@/lib/types";

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff();
  const sp = await searchParams;
  const matches = await staffMatches(staff, { status: "active" });
  const live = matches.filter((m) => m.status === "live" || m.status === "delayed");
  const next = matches.filter((m) => m.status === "scheduled").slice(0, 12);
  return (
    <div className="space-y-6">
      {sp.error === "forbidden" ? <p role="alert" className="rounded-lg bg-destructive/15 p-3 text-sm font-semibold text-destructive">That page needs a super admin.</p> : null}
      <h1 className="font-display text-4xl font-black uppercase">Control room</h1>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Radio className="size-5 text-live" />Live ({live.length})</CardTitle></CardHeader>
        <CardContent>{live.length ? <List matches={live} /> : <p className="text-sm text-muted-foreground">Nothing live in your area.</p>}</CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Up next</CardTitle></CardHeader>
        <CardContent>{next.length ? <List matches={next} /> : <p className="text-sm text-muted-foreground">No upcoming matches assigned to you.</p>}</CardContent>
      </Card>
    </div>
  );
}

function List({ matches }: { matches: Match[] }) {
  return (
    <ul className="divide-y">
      {matches.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
          <SportChip sport={m.category!.sport} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{m.home || m.away ? `${m.home?.name ?? "TBD"} vs ${m.away?.name ?? "TBD"}` : `${m.category?.name} ${m.title}`}</p>
            <p className="text-xs text-muted-foreground">{m.category?.name} · {m.title} · {fmtDateTime(m.scheduled_at)}</p>
          </div>
          {m.status === "live" ? <LiveBadge /> : null}
          <Button asChild size="lg"><Link href={`/admin/score/${m.id}`}>Score</Link></Button>
        </li>
      ))}
    </ul>
  );
}
