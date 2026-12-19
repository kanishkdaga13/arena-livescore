import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTeam } from "@/lib/queries";
import { TeamBadge } from "@/components/team-badge";
import { MatchList } from "@/components/match-card";
import { FollowButton } from "@/components/follow-button";
import { SportChip } from "@/components/sport-icon";
import { Empty, PageShell, Section } from "@/components/section";
import { STAGE_LABEL, fmtDateTime } from "@/lib/format";

export const revalidate = 30;

/** Render on first request, then cache and revalidate (ISR) */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/teams/[id]">): Promise<Metadata> {
  const t = await getTeam((await params).id);
  return t ? { title: `${t.team.name}, ${t.team.category.sport.name} ${t.team.category.name}` } : {};
}

export default async function TeamPage({ params }: PageProps<"/teams/[id]">) {
  const data = await getTeam((await params).id);
  if (!data) notFound();
  const { team, squad, matches, heats } = data;
  const played = matches.filter((m) => m.status === "completed");
  const wins = played.filter((m) => m.winner_team_id === team.id).length;
  return (
    <PageShell>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <TeamBadge college={team.college} size="xl" />
        <div className="flex-1">
          <Link href={`/sports/${team.category.sport.slug}?cat=${team.category.id}`}><SportChip sport={team.category.sport} /></Link>
          <h1 className="mt-1 font-display text-4xl font-black leading-none">{team.name}</h1>
          <p className="text-muted-foreground">
            {team.category.name}, <Link href={`/colleges/${team.college.id}`} className="hover:underline">{team.college.name}</Link>
          </p>
          {played.length ? <p className="mt-1 text-sm font-semibold">{wins} won, {played.length - wins} lost, from {played.length} played</p> : null}
        </div>
        <FollowButton target={{ type: "team", id: team.id, label: team.name }} />
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <Section title="Matches">
          {matches.length ? <MatchList matches={matches} countdown /> : null}
          {heats.length ? (
            <ul className="grid gap-2">
              {heats.map((h) => (
                <li key={h.match_id}>
                  <Link href={`/matches/${h.match_id}`} className="flex items-center justify-between rounded-lg border bg-card p-3 text-sm hover:border-strong">
                    <span><b>{h.match.title ?? STAGE_LABEL[h.match.stage]}</b>, {fmtDateTime(h.match.scheduled_at)}</span>
                    <span className="tabular-nums">{h.result_display ?? "–"} {h.position ? `, placed ${h.position}` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          {!matches.length && !heats.length ? <Empty>No fixtures yet.</Empty> : null}
        </Section>
        <Section title="Squad">
          <ul className="divide-y rounded-md border bg-card">
            {squad.map((s) => (
              <li key={s.player.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-6 text-right tabular-nums text-muted-foreground">{s.jersey_no ?? ""}</span>
                <Link href={`/players/${s.player.id}`} className="flex min-h-10 flex-1 items-center font-medium hover:underline">{s.player.full_name}</Link>
                {s.is_captain ? <span className="text-xs font-bold text-primary">C</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </PageShell>
  );
}
