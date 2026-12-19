import { requireSuper } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { getSports } from "@/lib/queries";
import { ActionForm, Field } from "@/components/admin/action-form";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Poll } from "@/lib/types";
import { createPoll, deletePoll, updatePoll } from "../_actions/content";

export const metadata = { title: "Polls" };

export default async function PollsAdmin() {
  await requireSuper();
  const supabase = await serverClient();
  const [{ data }, { data: matches }, sports] = await Promise.all([
    supabase.from("polls").select("*, options:poll_options(*)").order("created_at", { ascending: false }),
    supabase.from("matches").select("id, title, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name)").in("status", ["scheduled", "live"]).not("home_team_id", "is", null).order("scheduled_at").limit(80),
    getSports(),
  ]);
  const polls = (data ?? []) as Poll[];
  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      <Card>
        <CardHeader><CardTitle>New poll</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={createPoll} submit="Create poll" resetOnSuccess>
            <Field label="Kind">
              <NativeSelect name="kind" defaultValue="winner">
                <option value="winner">Who wins?</option>
                <option value="mvp">MVP vote</option>
                <option value="general">General</option>
              </NativeSelect>
            </Field>
            <Field label="Question"><Input name="question" required /></Field>
            <Field label="Match" hint="For “Who wins?”, leave options blank to use the two teams">
              <NativeSelect name="match_id" defaultValue="">
                <option value="">—</option>
                {((matches ?? []) as unknown as { id: string; title: string; home: { name: string } | null; away: { name: string } | null }[]).map((m) => (
                  <option key={m.id} value={m.id}>{m.home?.name} vs {m.away?.name} · {m.title}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Sport (for MVP)">
              <NativeSelect name="sport_id" defaultValue="">
                <option value="">—</option>
                {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <Field label="Options" hint="One per line"><Textarea name="options" rows={4} /></Field>
          </ActionForm>
        </CardContent>
      </Card>
      <ul className="space-y-2">
        {polls.map((p) => (
          <li key={p.id} className="rounded-xl border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{p.kind}{p.is_open ? " · open" : " · closed"}{p.is_hidden ? " · hidden" : ""}</p>
                <p className="font-semibold">{p.question}</p>
                <p className="text-xs text-muted-foreground">{p.options.map((o) => `${o.label}: ${o.votes}`).join(" · ")}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                <form action={updatePoll.bind(null, p.id, { is_open: !p.is_open })}><Button size="sm" variant="outline">{p.is_open ? "Close" : "Reopen"}</Button></form>
                <form action={updatePoll.bind(null, p.id, { is_hidden: !p.is_hidden })}><Button size="sm" variant="outline">{p.is_hidden ? "Unhide" : "Hide"}</Button></form>
                <form action={deletePoll.bind(null, p.id)}><ConfirmButton size="sm" variant="ghost" message="Delete this poll and its votes?">Delete</ConfirmButton></form>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
