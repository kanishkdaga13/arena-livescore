import type { Metadata } from "next";
import Link from "next/link";
import { getColleges, getLeaderboard } from "@/lib/queries";
import { TeamBadge } from "@/components/team-badge";
import { PageShell, PageTitle } from "@/components/section";

export const revalidate = 60;

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
export const metadata: Metadata = { title: "Colleges" };

export default async function CollegesPage() {
  const [colleges, board] = await Promise.all([getColleges(), getLeaderboard()]);
  return (
    <PageShell>
      <PageTitle title="Colleges" kicker={`${colleges.length} colleges taking part`} />
      <ul className="ruled -mx-4 sm:mx-0 sm:border-x lg:grid-cols-2">
        {colleges.map((c) => {
          const b = board.find((r) => r.college_id === c.id);
          return (
            <li key={c.id} className="bg-card">
              <Link href={`/colleges/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-accent/60">
                <TeamBadge college={c} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg leading-6">{c.short_name}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {c.name}, {c.city}
                  </span>
                </span>
                {b ? (
                  <span className="shrink-0 text-right">
                    <span className="block font-score text-2xl">{Number(b.points)}</span>
                    <span className="block text-xs font-semibold text-muted-foreground">pts, {ordinal(b.rank)}</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
