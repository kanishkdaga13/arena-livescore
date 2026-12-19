import type { Metadata } from "next";
import Link from "next/link";
import { getLiveMatches, getSports } from "@/lib/queries";
import { SportIcon } from "@/components/sport-icon";
import { LiveBadge } from "@/components/live-badge";
import { PageShell, PageTitle } from "@/components/section";

export const revalidate = 60;
export const metadata: Metadata = { title: "Sports" };

export default async function SportsPage() {
  const [sports, live] = await Promise.all([getSports(), getLiveMatches()]);
  return (
    <PageShell>
      <PageTitle title="Sports" kicker={`${sports.length} sports, ${sports.reduce((a, s) => a + s.categories.length, 0)} events`} />
      <ul className="-mx-4 grid grid-cols-2 gap-px border-y bg-border sm:mx-0 sm:grid-cols-3 sm:border-x lg:grid-cols-4">
        {sports.map((s) => {
          const liveCount = live.filter((m) => m.category?.sport.id === s.id).length;
          return (
            <li key={s.id}>
              <Link
                href={`/sports/${s.slug}`}
                className="relative flex h-full flex-col gap-2 bg-card p-4 hover:bg-accent/60"
              >
                <span className="grid size-11 place-items-center">
                  <SportIcon icon={s.icon} color={s.color} className="size-6" />
                </span>
                <span className="font-display text-xl leading-none">{s.name}</span>
                <span className="text-sm text-muted-foreground">{s.categories.map((c) => c.name).join(", ")}</span>
                {liveCount ? <LiveBadge className="absolute right-3 top-3" label={`${liveCount} live`} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
