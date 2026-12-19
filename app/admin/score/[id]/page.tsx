import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { MATCH_SELECT, type SquadMember } from "@/lib/queries";
import { isIndividual } from "@/lib/scoring";
import type { ScoringState } from "@/lib/scoring/sync";
import { templateOf, type Match, type Participant, type Team } from "@/lib/types";
import { Scorer } from "@/components/admin/scorer";
import { ResultsSheet } from "@/components/admin/results-sheet";

export const metadata = { title: "Scorer" };
/** Match alerts are sent after the reply, so leave room for a large fan-out. */
export const maxDuration = 60;

export default async function ScorePage({ params }: PageProps<"/admin/score/[id]">) {
  await requireStaff();
  const { id } = await params;
  const supabase = await serverClient();
  const { data: match } = await supabase.from("matches").select(MATCH_SELECT).eq("id", id).maybeSingle();
  if (!match) notFound();
  const m = match as Match;
  const { data: canScore } = await supabase.rpc("can_score_match", { p_match: id });
  if (!canScore) return <p className="rounded-lg bg-destructive/15 p-4 font-semibold text-destructive">You are not assigned to score this match.</p>;

  if (isIndividual(templateOf(m))) {
    const [{ data: parts }, { data: teams }] = await Promise.all([
      supabase.from("match_participants").select("*, team:teams(*, college:colleges(*))").eq("match_id", id).order("lane"),
      supabase.from("teams").select("*").eq("category_id", m.category_id).order("name"),
    ]);
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-1 font-display text-2xl">{m.category?.sport.name}, {m.category?.name}</h1>
        <p className="mb-4 text-muted-foreground">{m.title}. Times as 12.34 or 1:02.45, distances in metres. Positions are worked out automatically.</p>
        <ResultsSheet match={m} participants={(parts ?? []) as Participant[]} teams={(teams ?? []) as Team[]} />
      </div>
    );
  }

  const ids = [m.home_team_id, m.away_team_id].filter(Boolean) as string[];
  const [{ data: state, error }, { data: squads }] = await Promise.all([
    supabase.rpc("scoring_state", { p_match: id }),
    ids.length
      ? supabase.from("team_players").select("team_id, jersey_no, position, is_captain, player:players(*)").in("team_id", ids).order("jersey_no", { nullsFirst: false })
      : Promise.resolve({ data: [] }),
  ]);
  if (error) throw new Error(error.message);
  return <Scorer match={m} state={state as ScoringState} squads={(squads ?? []) as unknown as SquadMember[]} />;
}
