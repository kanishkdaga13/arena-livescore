import type { Metadata } from "next";
import { getChampionshipPoints, getLeaderboard, getSports } from "@/lib/queries";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { PageShell, PageTitle, Section } from "@/components/section";
import { Card } from "@/components/ui/card";

export const revalidate = 30;
export const metadata: Metadata = { title: "Championship leaderboard" };

export default async function LeaderboardPage() {
  const [rows, points, sports] = await Promise.all([getLeaderboard(), getChampionshipPoints(), getSports()]);
  const weighted = sports.filter((s) => Number(s.championship_weight) !== 1);
  const leader = rows[0];
  return (
    <PageShell>
      <PageTitle title="Championship" kicker="Overall leaderboard" />
      {leader && Number(leader.points) > 0 ? (
        <div className="mb-6 flex items-center gap-4 rounded-2xl border p-5" style={{ background: `linear-gradient(120deg, ${leader.color}40, transparent)` }}>
          <span className="font-display text-6xl font-black">🏆</span>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Leading the fest</p>
            <p className="font-display text-3xl font-black uppercase">{leader.name}</p>
            <p className="text-sm text-muted-foreground">{Number(leader.points)} points · {leader.gold} gold</p>
          </div>
        </div>
      ) : null}
      <Card className="p-2">
        <LeaderboardTable rows={rows} />
      </Card>
      <Section title="How points work" className="mt-8">
        <div className="rounded-xl border bg-card p-4 text-sm">
          <p>
            Every podium finish earns championship points:{" "}
            {points.map((p) => `${p.label ?? `#${p.position}`} ${Number(p.points)}`).join(", ")}.
            {weighted.length ? ` Weighted sports: ${weighted.map((s) => `${s.name} ×${Number(s.championship_weight)}`).join(", ")}.` : ""}
          </p>
          <p className="mt-2 text-muted-foreground">Ties are broken by golds, then silvers, then bronzes. The table updates automatically as finals finish.</p>
        </div>
      </Section>
    </PageShell>
  );
}
