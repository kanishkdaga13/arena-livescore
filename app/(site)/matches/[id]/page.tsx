import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMatch, getMatchEvents, getMedia, getParticipants, getPolls, getSquads } from "@/lib/queries";
import { LiveMatch } from "@/components/match/live-match";
import { ShareButton } from "@/components/match/share-button";
import { PollCard } from "@/components/poll-card";
import { Gallery } from "@/components/gallery";
import { Section } from "@/components/section";
import { STAGE_LABEL } from "@/lib/format";
import type { Match } from "@/lib/types";

export const revalidate = 10;

/** Render on first request, then cache and revalidate (ISR) */
export async function generateStaticParams() {
  return [];
}

const titleOf = (m: Match) =>
  m.home || m.away
    ? `${m.home?.name ?? "To be decided"} v ${m.away?.name ?? "to be decided"}`
    : `${m.category?.name} ${m.title ?? STAGE_LABEL[m.stage]}`;

export async function generateMetadata({ params }: PageProps<"/matches/[id]">): Promise<Metadata> {
  const { id } = await params;
  const m = await getMatch(id);
  if (!m) return {};
  const score = m.score?.display ? ` ${m.score.display.home}–${m.score.display.away}` : "";
  return {
    title: titleOf(m),
    description: `${m.category?.sport.name}, ${m.category?.name}.${score}${m.result_summary ? ` ${m.result_summary}` : ""}`,
  };
}

export default async function MatchPage({ params }: PageProps<"/matches/[id]">) {
  const { id } = await params;
  const m = await getMatch(id);
  if (!m) notFound();
  const [events, participants, squads, polls, media] = await Promise.all([
    getMatchEvents(id),
    getParticipants(id),
    getSquads([m.home_team_id, m.away_team_id].filter(Boolean) as string[]),
    getPolls({ matchId: id }),
    getMedia({ match: id }),
  ]);
  const shareText = `${m.category?.sport.name}: ${titleOf(m)}${m.score?.display ? ` ${m.score.display.home}–${m.score.display.away}` : ""} (Arena)`;

  return (
    <LiveMatch
      match={m}
      events={events}
      participants={participants}
      squads={squads}
      actions={<ShareButton title={titleOf(m)} text={shareText} path={`/matches/${m.id}`} />}
    >
      {polls.length ? (
        <Section title="Polls" className="mt-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {polls.map((p) => <PollCard key={p.id} poll={p} />)}
          </div>
        </Section>
      ) : null}
      {media.length ? (
        <Section title="Photos & highlights">
          <Gallery items={media} />
        </Section>
      ) : null}
    </LiveMatch>
  );
}
