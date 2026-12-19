import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { getCategoryMatches, getPlacements, getSport, getStandings, getTopPerformers } from "@/lib/queries";
import { SportIcon } from "@/components/sport-icon";
import { StandingsTable } from "@/components/standings-table";
import { Bracket } from "@/components/bracket";
import { MatchCard } from "@/components/match-card";
import { SimpleMarkdown } from "@/components/markdown";
import { FollowButton } from "@/components/follow-button";
import { TeamBadge } from "@/components/team-badge";
import { Empty, PageShell, Section } from "@/components/section";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Category tabs come from ?cat=, so this page renders per request (data queries are small).

export async function generateMetadata({ params }: PageProps<"/sports/[slug]">): Promise<Metadata> {
  const s = await getSport((await params).slug);
  return s ? { title: s.name, description: `${s.name} fixtures, results, standings and rules at Arena.` } : {};
}

const LABELS: Record<string, [string, string]> = {
  cricket: ["Runs", "Conc."],
  goals: ["GF", "GA"],
  basketball: ["PF", "PA"],
  kabaddi: ["PF", "PA"],
  sets: ["SW", "SL"],
  tennis: ["SW", "SL"],
  chess: ["BP", "BPA"],
  frames: ["FW", "FL"],
};

export default async function SportPage({ params, searchParams }: PageProps<"/sports/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const sport = await getSport(slug);
  if (!sport) notFound();
  const cat = sport.categories.find((c) => c.id === sp.cat) ?? sport.categories[0];
  const [standings, matches, placements, top] = cat
    ? await Promise.all([getStandings(cat.id), getCategoryMatches(cat.id), getPlacements([cat.id]), getTopPerformers(slug)])
    : [[], [], [], []];
  const template = cat?.scoring_template ?? sport.scoring_template;
  const groups = [...new Set(standings.map((s) => s.group_name))];
  const [forL, agL] = LABELS[template] ?? ["F", "A"];
  const knockout = matches.filter((m) => ["round_of_32", "round_of_16", "quarter_final", "semi_final", "final", "third_place"].includes(m.stage));
  const heats = matches.filter((m) => ["heat", "semi", "event_final"].includes(m.stage));

  return (
    <>
      <section className="border-b" style={{ background: `linear-gradient(135deg, ${sport.color}33, transparent 60%)` }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-6">
          <span className="grid size-16 place-items-center rounded-2xl" style={{ background: `${sport.color}33` }}>
            <SportIcon icon={sport.icon} color={sport.color} className="size-9" />
          </span>
          <div className="flex-1">
            <h1 className="font-display text-5xl font-black uppercase italic leading-none">{sport.name}</h1>
            <p className="text-sm text-muted-foreground">{sport.categories.length} categories</p>
          </div>
          <FollowButton target={{ type: "sport", id: sport.id, label: sport.name }} />
        </div>
        <nav aria-label="Categories" className="mx-auto max-w-6xl px-4">
          <ul className="no-scrollbar flex gap-1 overflow-x-auto">
            {sport.categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/sports/${slug}?cat=${c.id}`}
                  scroll={false}
                  aria-current={c.id === cat?.id ? "page" : undefined}
                  className={cn("block whitespace-nowrap border-b-2 border-transparent px-3 py-2.5 text-sm font-semibold text-muted-foreground", c.id === cat?.id && "border-primary text-foreground")}
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <PageShell>
        {placements.length ? (
          <Section title="Podium">
            <ol className="grid gap-3 sm:grid-cols-3">
              {placements.map((p) => (
                <li key={p.team.id} className={cn("flex items-center gap-3 rounded-xl border bg-card p-3", p.position === 1 && "border-[#f5c542]/60 bg-[#f5c542]/10")}>
                  <span className="font-display text-3xl font-black">{["", "🥇", "🥈", "🥉"][p.position]}</span>
                  <TeamBadge college={p.team.college} />
                  <Link href={`/teams/${p.team.id}`} className="font-semibold hover:underline">{p.team.name}</Link>
                </li>
              ))}
            </ol>
          </Section>
        ) : null}

        {groups.length ? (
          <Section title={cat?.competition_format === "swiss" ? "Swiss standings" : "Points table"}>
            <div className="grid gap-4 lg:grid-cols-2">
              {groups.map((g) => (
                <StandingsTable
                  key={g}
                  title={g ? `Group ${g}` : undefined}
                  rows={standings.filter((s) => s.group_name === g)}
                  qualify={cat?.competition_format === "league_knockout" ? 2 : 3}
                  forLabel={forL}
                  againstLabel={agL}
                  showDraws={!["sets", "tennis", "frames"].includes(template)}
                />
              ))}
            </div>
          </Section>
        ) : null}

        {knockout.length ? (
          <Section title="Knockouts">
            <Bracket matches={knockout} />
          </Section>
        ) : null}

        {heats.length ? (
          <Section title="Heats & finals">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {heats.map((m) => <MatchCard key={m.id} match={m} countdown />)}
            </div>
          </Section>
        ) : null}

        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <Section title="Fixtures & results">
            {matches.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {matches.filter((m) => !heats.includes(m)).map((m) => <MatchCard key={m.id} match={m} countdown />)}
              </div>
            ) : (
              <Empty>No fixtures yet.</Empty>
            )}
          </Section>
          <aside>
            {top.length ? (
              <Section title="Top performers">
                <ol className="divide-y rounded-xl border bg-card">
                  {top.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <span className="w-5 font-bold text-muted-foreground">{i + 1}</span>
                      <Link href={`/players/${p.id}`} className="flex-1 truncate font-semibold hover:underline">{p.full_name}</Link>
                      <span className="text-xs text-muted-foreground">{p.college?.short_name}</span>
                      <span className="font-display text-lg font-black tabular-nums">{p.value}</span>
                    </li>
                  ))}
                </ol>
              </Section>
            ) : null}
            <Section title="Rules">
              <SimpleMarkdown text={sport.rules_md} className="rounded-xl border bg-card px-4 text-sm" />
              {sport.rulebook_url ? (
                <Button asChild variant="outline" className="mt-3">
                  <a href={sport.rulebook_url} target="_blank" rel="noopener noreferrer"><FileText />Full rulebook (PDF)</a>
                </Button>
              ) : null}
            </Section>
          </aside>
        </div>
      </PageShell>
    </>
  );
}
