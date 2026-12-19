import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPlayer } from "@/lib/queries";
import { TeamBadge } from "@/components/team-badge";
import { SportChip } from "@/components/sport-icon";
import { PageShell, Section } from "@/components/section";

export const revalidate = 60;

/** Render on first request, then cache and revalidate (ISR) */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/players/[id]">): Promise<Metadata> {
  const p = await getPlayer((await params).id);
  return p ? { title: p.player.full_name } : {};
}

export default async function PlayerPage({ params }: PageProps<"/players/[id]">) {
  const data = await getPlayer((await params).id);
  if (!data) notFound();
  const { player, teams, events } = data;
  const count = (type: string, f?: (p: Record<string, unknown>) => boolean) => events.filter((e) => e.type === type && (!f || f(e.payload))).length;
  const sum = (type: string) => events.filter((e) => e.type === type).reduce((a, e) => a + Number(e.payload?.value ?? 0), 0);
  const stats = [
    ["Goals", count("goal")],
    ["Points (basketball)", sum("points")],
    ["Raid & tackle points", sum("kabaddi_points")],
    ["Cards", count("card")],
  ].filter(([, v]) => Number(v) > 0);

  return (
    <PageShell>
      <div className="mb-6 flex items-center gap-4">
        <TeamBadge college={player.college} size="xl" />
        <div>
          <h1 className="font-display text-4xl font-black uppercase leading-none">{player.full_name}</h1>
          <Link href={`/colleges/${player.college.id}`} className="text-muted-foreground hover:underline">{player.college.name}</Link>
        </div>
      </div>
      {stats.length ? (
        <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map(([k, v]) => (
            <div key={k as string} className="rounded-xl border bg-card p-3">
              <dt className="text-xs font-semibold uppercase text-muted-foreground">{k}</dt>
              <dd className="font-display text-3xl font-black">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Section title="Plays in">
        <ul className="grid gap-2 sm:grid-cols-2">
          {teams.map((t) => (
            <li key={t.team.id}>
              <Link href={`/teams/${t.team.id}`} className="flex items-center justify-between gap-2 rounded-lg border bg-card p-3 hover:border-primary/60">
                <SportChip sport={t.team.category.sport} />
                <span className="text-sm">{t.team.category.name}{t.is_captain ? " · Captain" : ""}{t.jersey_no ? ` · #${t.jersey_no}` : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </PageShell>
  );
}
