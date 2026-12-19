import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCollege, getLeaderboard, getMatches, isUuid } from "@/lib/queries";
import { TeamBadge } from "@/components/team-badge";
import { MatchList } from "@/components/match-card";
import { MyCollegeToggle } from "@/components/my-college-toggle";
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
  const live = matches.filter((m) => m.status === "live" || m.status === "delayed");
  const upcoming = matches.filter((m) => m.status === "scheduled").slice(0, 6);
  const results = matches.filter((m) => m.status === "completed" || m.status === "walkover").reverse().slice(0, 8);

  return (
    <>
      <section className="border-b border-strong bg-card">
        <div className="mx-auto max-w-6xl px-4 pb-4 pt-5">
          <div className="flex items-center gap-3">
            <TeamBadge college={college} size="xl" />
            <div className="min-w-0">
              <h1 className="font-display text-[28px] leading-8">{college.short_name}</h1>
              <p className="truncate text-[15px] text-muted-foreground">
                {college.name}, {college.city}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <MyCollegeToggle college={{ id: college.id, short_name: college.short_name, color: college.color }} />
            <FollowButton target={{ type: "college", id: college.id, label: college.short_name }} />
          </div>
        </div>
        {row ? (
          <dl className="mx-auto grid max-w-6xl grid-cols-5 border-t text-center">
            {([["Rank", row.rank], ["Points", Number(row.points)], ["Gold", row.gold], ["Silver", row.silver], ["Bronze", row.bronze]] as const).map(([k, v]) => (
              <div key={k} className="border-l py-2 first:border-l-0">
                <dt className="text-sm font-semibold text-muted-foreground">{k}</dt>
                <dd className="font-score text-[32px]">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>
      <PageShell>
        {live.length ? (
          <Section title="Live now">
            <MatchList matches={live} />
          </Section>
        ) : null}
        <div className="grid gap-x-8 lg:grid-cols-2">
          <Section title="Next up" href={`/fixtures?college=${id}&status=upcoming`} linkLabel="All fixtures">
            {upcoming.length ? <MatchList matches={upcoming} countdown className="lg:grid-cols-1" /> : <Empty>No more fixtures scheduled.</Empty>}
          </Section>
          <Section title="Results" href={`/fixtures?college=${id}&status=results`} linkLabel="All results">
            {results.length ? <MatchList matches={results} className="lg:grid-cols-1" /> : <Empty>No results yet.</Empty>}
          </Section>
        </div>
        {medals.length ? (
          <Section title="Podium finishes">
            <ul className="ruled -mx-4 sm:mx-0 sm:border-x">
              {medals.map((m, i) => (
                <li key={i} className="flex min-h-12 items-center gap-3 bg-card px-4 text-[15px]">
                  <span className="w-14 font-bold">{["", "Gold", "Silver", "Bronze"][m.position]}</span>
                  <SportIcon icon={m.category.sport.icon} />
                  <span className="flex-1">
                    <b>{m.category.sport.name}</b> <span className="text-muted-foreground">{m.category.name}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
        <Section title="Teams & entries">
          <ul className="ruled -mx-4 sm:mx-0 sm:border-x lg:grid-cols-2">
            {teams.map((t) => (
              <li key={t.id}>
                <Link href={`/teams/${t.id}`} className="flex min-h-12 items-center gap-2 bg-card px-4 text-[15px] hover:bg-accent/60">
                  <SportIcon icon={t.category.sport.icon} color={t.category.sport.color} />
                  <span className="flex-1 truncate"><b>{t.category.sport.name}</b> <span className="text-muted-foreground">{t.category.name}</span></span>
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
