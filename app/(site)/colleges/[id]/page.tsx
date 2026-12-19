import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollege, getLeaderboard, getMatches, isUuid } from "@/lib/queries";
import { TeamBadge } from "@/components/team-badge";
import { MatchCard } from "@/components/match-card";
import { FollowButton } from "@/components/follow-button";
import { SportIcon } from "@/components/sport-icon";
import { Empty, PageShell, Section } from "@/components/section";

export const revalidate = 30;

/** Render on first request, then cache and revalidate (ISR) */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/colleges/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return {};
  const { college } = await getCollege(id);
  return college ? { title: college.name } : {};
}

export default async function CollegePage({ params }: PageProps<"/colleges/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [{ college, teams, medals }, board, matches] = await Promise.all([getCollege(id), getLeaderboard(), getMatches({ college: id })]);
  if (!college) notFound();
  const row = board.find((b) => b.college_id === id);
  const live = matches.filter((m) => m.status === "live");
  const upcoming = matches.filter((m) => m.status === "scheduled").slice(0, 6);
  const results = matches.filter((m) => m.status === "completed").reverse().slice(0, 8);

  return (
    <>
      <section className="border-b" style={{ background: `linear-gradient(120deg, ${college.color}55, transparent 70%)` }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-6">
          <TeamBadge college={college} size="xl" />
          <div className="flex-1">
            <h1 className="font-display text-4xl font-black uppercase leading-none sm:text-5xl">{college.name}</h1>
            <p className="text-muted-foreground">{college.city}</p>
          </div>
          <FollowButton target={{ type: "college", id: college.id, label: college.short_name }} />
        </div>
        {row ? (
          <dl className="mx-auto grid max-w-6xl grid-cols-5 gap-2 px-4 pb-5 text-center">
            {[["Rank", `#${row.rank}`], ["Points", Number(row.points)], ["Gold", row.gold], ["Silver", row.silver], ["Bronze", row.bronze]].map(([k, v]) => (
              <div key={k as string} className="rounded-lg bg-background/60 p-2">
                <dt className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{k}</dt>
                <dd className="font-display text-2xl font-black">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>
      <PageShell>
        {live.length ? (
          <Section title="Live now">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{live.map((m) => <MatchCard key={m.id} match={m} />)}</div>
          </Section>
        ) : null}
        {medals.length ? (
          <Section title="Medals">
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {medals.map((m, i) => (
                <li key={i} className="flex items-center gap-3 rounded-lg border bg-card p-3 text-sm">
                  <span className="text-2xl">{["", "🥇", "🥈", "🥉"][m.position]}</span>
                  <SportIcon icon={m.category.sport.icon} color={m.category.sport.color} />
                  <span className="flex-1"><b>{m.category.sport.name}</b> · {m.category.name}</span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
        <div className="grid gap-8 lg:grid-cols-2">
          <Section title="Upcoming" href={`/fixtures?college=${id}&status=upcoming`}>
            {upcoming.length ? <div className="grid gap-3">{upcoming.map((m) => <MatchCard key={m.id} match={m} countdown />)}</div> : <Empty>No upcoming fixtures.</Empty>}
          </Section>
          <Section title="Results" href={`/fixtures?college=${id}&status=results`}>
            {results.length ? <div className="grid gap-3">{results.map((m) => <MatchCard key={m.id} match={m} />)}</div> : <Empty>No results yet.</Empty>}
          </Section>
        </div>
        <Section title="Teams & entries">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => (
              <li key={t.id}>
                <Link href={`/teams/${t.id}`} className="flex items-center gap-2 rounded-lg border bg-card p-3 text-sm hover:border-primary/60">
                  <SportIcon icon={t.category.sport.icon} color={t.category.sport.color} />
                  <span className="flex-1 truncate"><b>{t.category.sport.name}</b> · {t.category.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{t.category.entry_format === "team" ? "" : t.name.replace(/ \(.*\)$/, "")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </PageShell>
    </>
  );
}
