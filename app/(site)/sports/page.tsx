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
      <PageTitle title="Sports" kicker={`${sports.length} sports · ${sports.reduce((a, s) => a + s.categories.length, 0)} events`} />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {sports.map((s) => {
          const liveCount = live.filter((m) => m.category?.sport.id === s.id).length;
          return (
            <li key={s.id}>
              <Link
                href={`/sports/${s.slug}`}
                className="group relative flex h-full flex-col gap-3 overflow-hidden rounded-xl border bg-card p-4 transition-colors hover:border-[var(--c)]"
                style={{ ["--c" as string]: s.color }}
              >
                <span aria-hidden className="absolute -right-6 -top-6 size-24 rounded-full opacity-15 transition-transform group-hover:scale-125" style={{ background: s.color }} />
                <span className="grid size-11 place-items-center rounded-xl" style={{ background: `${s.color}22` }}>
                  <SportIcon icon={s.icon} color={s.color} className="size-6" />
                </span>
                <span className="font-display text-xl font-extrabold uppercase leading-none">{s.name}</span>
                <span className="text-xs text-muted-foreground">{s.categories.map((c) => c.name).join(" · ")}</span>
                {liveCount ? <LiveBadge className="absolute right-3 top-3" label={`${liveCount} LIVE`} /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </PageShell>
  );
}
