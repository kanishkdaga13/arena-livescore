import type { Metadata } from "next";
import Link from "next/link";
import { getColleges, getLeaderboard } from "@/lib/queries";
import { TeamBadge } from "@/components/team-badge";
import { PageShell, PageTitle } from "@/components/section";

export const revalidate = 60;
export const metadata: Metadata = { title: "Colleges" };

export default async function CollegesPage() {
  const [colleges, board] = await Promise.all([getColleges(), getLeaderboard()]);
  return (
    <PageShell>
      <PageTitle title="Colleges" kicker={`${colleges.length} colleges taking part`} />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {colleges.map((c) => {
          const b = board.find((r) => r.college_id === c.id);
          return (
            <li key={c.id}>
              <Link href={`/colleges/${c.id}`} className="flex items-center gap-3 rounded-md border bg-card p-3 hover:border-strong">
                <TeamBadge college={c} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{c.name}</p>
                  <p className="text-xs text-muted-foreground">{c.city}</p>
                </div>
                {b ? <span className="text-right text-xs text-muted-foreground">#{b.rank}<br /><span className="font-display text-lg font-black text-foreground">{Number(b.points)}</span> pts</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
