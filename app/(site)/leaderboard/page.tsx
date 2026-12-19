import type { Metadata } from "next";
import { getChampionshipPoints, getLeaderboard, getSports } from "@/lib/queries";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { PageShell, PageTitle, Section } from "@/components/section";

export const revalidate = 30;
export const metadata: Metadata = { title: "Championship leaderboard" };

export default async function LeaderboardPage() {
  const [rows, points, sports] = await Promise.all([getLeaderboard(), getChampionshipPoints(), getSports()]);
  const weighted = sports.filter((s) => Number(s.championship_weight) !== 1);
  const leader = rows[0];
  return (
    <PageShell>
      <PageTitle title="Championship table" />
      {leader && Number(leader.points) > 0 ? (
        <p className="mb-4 max-w-prose text-[17px]">
          <b>{leader.name}</b> lead{rows[1] ? ` by ${Number(leader.points) - Number(rows[1].points)} points` : ""}. Points come from podium finishes and update as each final ends.
        </p>
      ) : null}
      <LeaderboardTable rows={rows} />
      <Section title="How points work" className="mt-8">
        <div className="max-w-prose text-[15px]">
          <p>
            Every podium finish earns championship points:{" "}
            {points.map((p) => `${p.label ?? `#${p.position}`} ${Number(p.points)}`).join(", ")}.
            {weighted.length ? ` These sports count more: ${weighted.map((s) => `${s.name} ×${Number(s.championship_weight)}`).join(", ")}.` : ""}
          </p>
          <p className="mt-2 text-muted-foreground">Ties are broken by golds, then silvers, then bronzes. The table updates automatically as finals finish.</p>
        </div>
      </Section>
    </PageShell>
  );
}
