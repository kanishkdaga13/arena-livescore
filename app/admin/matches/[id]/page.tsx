import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { MATCH_SELECT } from "@/lib/queries";
import type { Match } from "@/lib/types";
import { MatchForm } from "@/components/admin/match-form";
import { ActionForm, Field } from "@/components/admin/action-form";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { assignScorer, correctScore, deleteMatch, unassignScorer } from "../../_actions/matches";
import { formData } from "../_form-data";

export const metadata = { title: "Edit fixture" };

export default async function EditMatch({ params }: PageProps<"/admin/matches/[id]">) {
  const staff = await requireStaff();
  const { id } = await params;
  const supabase = await serverClient();
  const [{ data }, d, { data: scorers }] = await Promise.all([
    supabase.from("matches").select(MATCH_SELECT).eq("id", id).maybeSingle(),
    formData(staff),
    supabase.from("match_scorers").select("user_id, profile:profiles(email, display_name)").eq("match_id", id),
  ]);
  if (!data) notFound();
  const m = data as Match;
  const remove = deleteMatch.bind(null, id);
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-4xl font-black uppercase">Edit fixture</h1>
        <div className="flex gap-2">
          <Button asChild><Link href={`/admin/score/${id}`}>Open scorer</Link></Button>
          <Button asChild variant="outline"><Link href={`/matches/${id}`}>Public page</Link></Button>
        </div>
      </div>
      <MatchForm match={m} {...d} />

      <Card>
        <CardHeader><CardTitle>Correct the score</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={correctScore} submit="Apply correction">
            <input type="hidden" name="id" value={id} />
            <div className="grid grid-cols-2 gap-3">
              <Field label={`${m.home?.name ?? "Home"} (number)`}><Input name="home_score" inputMode="decimal" defaultValue={m.home_score ?? ""} /></Field>
              <Field label={`${m.away?.name ?? "Away"} (number)`}><Input name="away_score" inputMode="decimal" defaultValue={m.away_score ?? ""} /></Field>
              <Field label="Home display" hint='e.g. "145/6"'><Input name="display_home" defaultValue={m.score?.display?.home ?? ""} /></Field>
              <Field label="Away display"><Input name="display_away" defaultValue={m.score?.display?.away ?? ""} /></Field>
              <Field label="Winner">
                <NativeSelect name="winner" defaultValue={m.is_draw ? "draw" : m.winner_team_id === m.home_team_id && m.winner_team_id ? "home" : m.winner_team_id ? "away" : ""}>
                  <option value="">None yet</option>
                  <option value="home">{m.home?.name ?? "Home"}</option>
                  <option value="away">{m.away?.name ?? "Away"}</option>
                  <option value="draw">Draw / tie</option>
                </NativeSelect>
              </Field>
              <Field label="Result text"><Input name="result_summary" defaultValue={m.result_summary ?? ""} /></Field>
            </div>
            <Field label="Reason (logged)"><Input name="reason" required placeholder="Referee's report: goal disallowed" /></Field>
          </ActionForm>
          <p className="mt-2 text-xs text-muted-foreground">Standings, brackets and medals update automatically. Every change is in the <Link className="underline" href={`/admin/audit?row=${id}`}>audit log</Link>.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Scorers</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-1 text-sm">
            {((scorers ?? []) as unknown as { user_id: string; profile: { email: string | null } | null }[]).map((s) => (
              <li key={s.user_id} className="flex items-center justify-between">
                {s.profile?.email ?? s.user_id}
                <form action={unassignScorer.bind(null, id, s.user_id)}><Button size="sm" variant="ghost">Remove</Button></form>
              </li>
            ))}
          </ul>
          <ActionForm action={assignScorer} submit="Assign" resetOnSuccess>
            <input type="hidden" name="match_id" value={id} />
            <Field label="Scorer email" hint="They must have signed in once."><Input name="email" type="email" required /></Field>
          </ActionForm>
        </CardContent>
      </Card>

      <form action={remove}>
        <ConfirmButton variant="destructive" message="Delete this fixture and all its events? This cannot be undone.">Delete fixture</ConfirmButton>
      </form>
    </div>
  );
}
