import { requireSuper } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { getChampionshipPoints, getSports } from "@/lib/queries";
import { ActionForm, Field } from "@/components/admin/action-form";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { FestSettings } from "@/lib/types";
import { addFaq, addSponsor, deleteFaq, deleteSponsor, savePoints, saveSettings } from "../_actions/content";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireSuper();
  const supabase = await serverClient();
  const [{ data: st }, points, sports, { data: sponsors }, { data: faqs }] = await Promise.all([
    supabase.from("fest_settings").select("*").maybeSingle(),
    getChampionshipPoints(),
    getSports(),
    supabase.from("sponsors").select("*").order("sort_order"),
    supabase.from("faqs").select("*").order("sort_order"),
  ]);
  const s = (st ?? {}) as Partial<FestSettings>;
  const pts = (p: number) => points.find((x) => x.position === p)?.points ?? "";
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Fest</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={saveSettings}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Name"><Input name="name" defaultValue={s.name ?? "Arena"} /></Field>
              <Field label="Edition"><Input name="edition" defaultValue={s.edition ?? ""} /></Field>
              <Field label="Starts"><Input type="date" name="starts_on" defaultValue={s.starts_on ?? ""} /></Field>
              <Field label="Ends"><Input type="date" name="ends_on" defaultValue={s.ends_on ?? ""} /></Field>
            </div>
            <Field label="Tagline"><Input name="tagline" defaultValue={s.tagline ?? ""} /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="registration_open" defaultChecked={s.registration_open} />Registrations open</label>
            <Field label="Registration link"><Input type="url" name="registration_url" defaultValue={s.registration_url ?? ""} /></Field>
            <Field label="Registration info"><Textarea name="registration_info" rows={4} defaultValue={s.registration_info ?? ""} /></Field>
            <Field label="Rulebook PDF link"><Input type="url" name="rulebook_url" defaultValue={s.rulebook_url ?? ""} /></Field>
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Championship points</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={savePoints}>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((p) => (
                <Field key={p} label={["", "Gold", "Silver", "Bronze", "4th"][p]}><Input name={`p${p}`} inputMode="decimal" defaultValue={pts(p)} /></Field>
              ))}
            </div>
            <p className="text-sm font-semibold">Sport weights</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {sports.map((sp) => (
                <Field key={sp.id} label={sp.name}><Input name={`w:${sp.id}`} inputMode="decimal" defaultValue={Number(sp.championship_weight)} /></Field>
              ))}
            </div>
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Sponsors</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1 text-sm">
            {(sponsors ?? []).map((sp: { id: string; name: string; tier: string }) => (
              <li key={sp.id} className="flex items-center justify-between">
                <span><b>{sp.name}</b> · {sp.tier}</span>
                <form action={deleteSponsor.bind(null, sp.id)}><ConfirmButton size="sm" variant="ghost" message={`Remove ${sp.name}?`}>Remove</ConfirmButton></form>
              </li>
            ))}
          </ul>
          <ActionForm action={addSponsor} submit="Add sponsor" resetOnSuccess>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Name"><Input name="name" required /></Field>
              <Field label="Tier">
                <NativeSelect name="tier" defaultValue="partner">
                  {["title", "gold", "silver", "partner"].map((t) => <option key={t} value={t}>{t}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Logo URL"><Input name="logo_url" type="url" /></Field>
              <Field label="Website"><Input name="website" type="url" /></Field>
            </div>
          </ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>FAQ</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1 text-sm">
            {(faqs ?? []).map((f: { id: string; question: string }) => (
              <li key={f.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{f.question}</span>
                <form action={deleteFaq.bind(null, f.id)}><ConfirmButton size="sm" variant="ghost" message="Delete this FAQ?">Delete</ConfirmButton></form>
              </li>
            ))}
          </ul>
          <ActionForm action={addFaq} submit="Add FAQ" resetOnSuccess>
            <Field label="Question"><Input name="question" required /></Field>
            <Field label="Answer"><Textarea name="answer" required rows={3} /></Field>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
