import { requireStaff } from "@/lib/auth";
import { getSports } from "@/lib/queries";
import { TEMPLATE_LABELS } from "@/lib/scoring";
import { SPORT_ICONS, SportIcon } from "@/components/sport-icon";
import { ActionForm, Field } from "@/components/admin/action-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { addCategory, addSport, updateSportRules } from "../_actions/content";

export const metadata = { title: "Sports" };

const TEMPLATE_HINT = `{"points":{"win":2,"draw":1,"loss":0}} plus template keys:
cricket: overs, wickets · goals/kabaddi: periods, period_minutes
sets: points_per_set, final_set_points, sets_to_win, win_by, cap
tennis: sets_to_win, games_per_set · chess: boards
frames: frames_to_win, unit ("Frame"|"Board"|"Rubber") · points: target, period_label`;

export default async function SportsAdmin() {
  const staff = await requireStaff();
  const sports = await getSports();
  const mine = staff.isSuper ? sports : sports.filter((s) => staff.coordinatorSports.includes(s.id));
  const templateOptions = Object.entries(TEMPLATE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>);
  return (
    <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
      <div className="space-y-6">
        {staff.isSuper ? (
          <Card>
            <CardHeader><CardTitle>Add a sport</CardTitle></CardHeader>
            <CardContent>
              <ActionForm action={addSport} submit="Add sport" resetOnSuccess>
                <Field label="Name"><Input name="name" required /></Field>
                <Field label="Scoring template"><NativeSelect name="scoring_template" required>{templateOptions}</NativeSelect></Field>
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Icon">
                    <NativeSelect name="icon" defaultValue="trophy">{Object.keys(SPORT_ICONS).map((k) => <option key={k} value={k}>{k}</option>)}</NativeSelect>
                  </Field>
                  <Field label="Colour"><Input type="color" name="color" defaultValue="#f97316" className="h-10 p-1" /></Field>
                  <Field label="Weight"><Input name="championship_weight" defaultValue="1" inputMode="decimal" /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_team_sport" defaultChecked />Team sport</label>
                <Field label="Config (JSON)" hint={TEMPLATE_HINT}><Textarea name="config" rows={3} defaultValue="{}" className="font-mono text-xs" /></Field>
                <Field label="Rules"><Textarea name="rules_md" rows={3} /></Field>
              </ActionForm>
            </CardContent>
          </Card>
        ) : null}
        <Card>
          <CardHeader><CardTitle>Add a category</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={addCategory} submit="Add category" resetOnSuccess>
              <Field label="Sport"><NativeSelect name="sport_id">{mine.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
              <Field label="Name" hint="e.g. Boys, Girls, Mixed Doubles, −74 kg"><Input name="name" required /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Gender"><NativeSelect name="gender">{["men", "women", "mixed", "open"].map((g) => <option key={g}>{g}</option>)}</NativeSelect></Field>
                <Field label="Entry"><NativeSelect name="entry_format">{["team", "singles", "doubles", "individual"].map((g) => <option key={g}>{g}</option>)}</NativeSelect></Field>
                <Field label="Format"><NativeSelect name="competition_format" defaultValue="knockout">{["league_knockout", "knockout", "league", "heats", "swiss"].map((g) => <option key={g}>{g}</option>)}</NativeSelect></Field>
                <Field label="Template override"><NativeSelect name="scoring_template" defaultValue=""><option value="">Sport default</option>{templateOptions}</NativeSelect></Field>
              </div>
            </ActionForm>
          </CardContent>
        </Card>
      </div>
      <div className="space-y-3">
        {mine.map((s) => (
          <details key={s.id} className="rounded-xl border bg-card p-3">
            <summary className="flex cursor-pointer items-center gap-2 font-semibold">
              <SportIcon icon={s.icon} color={s.color} />
              {s.name}
              <span className="text-xs font-normal text-muted-foreground">{s.scoring_template} · {s.categories.map((c) => c.name).join(", ")}</span>
            </summary>
            <ActionForm action={updateSportRules} submit="Save rules" className="mt-3">
              <input type="hidden" name="id" value={s.id} />
              <Field label="Rules"><Textarea name="rules_md" rows={5} defaultValue={s.rules_md ?? ""} /></Field>
              <Field label="Rulebook URL"><Input name="rulebook_url" type="url" defaultValue={s.rulebook_url ?? ""} /></Field>
            </ActionForm>
          </details>
        ))}
      </div>
    </div>
  );
}
