import type { Metadata } from "next";
import { Suspense } from "react";
import { festDays, getColleges, getMatches, getSettings, getSports, getVenues } from "@/lib/queries";
import { FixtureFilters } from "@/components/fixture-filters";
import { MatchCard } from "@/components/match-card";
import { Empty, PageShell, PageTitle } from "@/components/section";
import { fmtDay, istDate } from "@/lib/format";
import type { Match } from "@/lib/types";

export const metadata: Metadata = { title: "Fixtures & results" };

export default async function FixturesPage({ searchParams }: PageProps<"/fixtures">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const [sports, venues, colleges, settings] = await Promise.all([getSports(), getVenues(), getColleges(), getSettings()]);
  const matches = await getMatches({
    sport: one("sport"),
    category: one("category"),
    day: one("day"),
    venue: one("venue"),
    college: one("college"),
    status: one("status"),
  });
  const ordered = one("status") === "results" ? [...matches].reverse() : matches;

  const byDay = new Map<string, Match[]>();
  for (const m of ordered) {
    const k = istDate(m.scheduled_at);
    byDay.set(k, [...(byDay.get(k) ?? []), m]);
  }
  const days = festDays(settings);

  return (
    <PageShell>
      <PageTitle title="Fixtures" kicker="Schedule & results" />
      <Suspense>
        <FixtureFilters
          sports={sports.map((s) => ({ value: s.slug, label: s.name }))}
          categories={sports.flatMap((s) => s.categories.map((c) => ({ value: c.id, label: `${s.name} · ${c.name}`, sport: s.slug })))}
          days={days.map((d) => ({ value: d.date, label: `Day ${d.n} · ${fmtDay(`${d.date}T12:00:00+05:30`)}` }))}
          venues={venues.map((v) => ({ value: v.id, label: v.name }))}
          colleges={colleges.map((c) => ({ value: c.id, label: c.short_name }))}
        />
      </Suspense>
      {byDay.size === 0 ? <Empty>No fixtures match those filters.</Empty> : null}
      {[...byDay.entries()].map(([day, list]) => (
        <section key={day} aria-labelledby={`d-${day}`} className="mb-8">
          <h2 id={`d-${day}`} className="sticky top-14 z-10 -mx-4 mb-3 bg-background/90 px-4 py-2 font-display text-xl font-extrabold uppercase backdrop-blur">
            {(() => {
              const n = days.find((d) => d.date === day)?.n;
              return `${n ? `Day ${n} · ` : ""}${fmtDay(`${day}T12:00:00+05:30`)}`;
            })()}
            <span className="ml-2 text-sm font-semibold text-muted-foreground">{list.length} matches</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((m) => <MatchCard key={m.id} match={m} countdown />)}
          </div>
        </section>
      ))}
    </PageShell>
  );
}
