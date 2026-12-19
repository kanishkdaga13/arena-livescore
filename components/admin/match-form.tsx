"use client";
import { useState } from "react";
import { saveMatch } from "@/app/admin/_actions/matches";
import { STAGE_LABEL, STATUS_LABEL } from "@/lib/format";
import type { Match } from "@/lib/types";
import { ActionForm, Field } from "./action-form";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";

type Opt = { id: string; name: string };

const toLocalIST = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600_000);
  return d.toISOString().slice(0, 16);
};

export function MatchForm({ match, categories, teams, venues, siblings }: { match?: Match; categories: (Opt & { sport: string })[]; teams: (Opt & { category_id: string })[]; venues: Opt[]; siblings: (Opt & { category_id: string })[] }) {
  const [cat, setCat] = useState(match?.category_id ?? categories[0]?.id ?? "");
  const catTeams = teams.filter((t) => t.category_id === cat);
  return (
    <ActionForm action={saveMatch} submit={match ? "Save changes" : "Create fixture"}>
      <input type="hidden" name="id" value={match?.id ?? ""} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Category">
          <NativeSelect name="category_id" value={cat} onChange={(e) => setCat(e.target.value)} required>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.sport}, {c.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Stage">
          <NativeSelect name="stage" defaultValue={match?.stage ?? "group"}>
            {Object.entries(STAGE_LABEL).map(([k, v]) => <option key={k} value={k}>{v} ({k})</option>)}
          </NativeSelect>
        </Field>
        <Field label="Title" hint="For example &quot;Group A, match 3&quot;, &quot;Semi-final 1&quot; or &quot;Heat 2&quot;">
          <Input name="title" defaultValue={match?.title ?? ""} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Group"><Input name="group_name" defaultValue={match?.group_name ?? ""} /></Field>
          <Field label="Round"><Input name="round_no" inputMode="numeric" defaultValue={match?.round_no ?? ""} /></Field>
          <Field label="Bracket #"><Input name="bracket_position" inputMode="numeric" defaultValue={match?.bracket_position ?? ""} /></Field>
        </div>
        <Field label="Home / side A">
          <NativeSelect name="home_team_id" defaultValue={match?.home_team_id ?? ""}>
            <option value="">TBD</option>
            {catTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Away / side B">
          <NativeSelect name="away_team_id" defaultValue={match?.away_team_id ?? ""}>
            <option value="">TBD</option>
            {catTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Venue">
          <NativeSelect name="venue_id" defaultValue={match?.venue_id ?? ""}>
            <option value="">—</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Start (IST)">
          <Input type="datetime-local" name="scheduled_at" required defaultValue={match ? toLocalIST(match.scheduled_at) : ""} />
        </Field>
        <Field label="Length (minutes)" hint="Used to spot clashes. Leave empty for the sport's usual length.">
          <Input name="duration_minutes" inputMode="numeric" defaultValue={match?.duration_minutes ?? ""} />
        </Field>
        <Field label="Status">
          <NativeSelect name="status" defaultValue={match?.status ?? "scheduled"}>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Status note" hint="Shown publicly, e.g. Rain delay">
          <Input name="status_note" defaultValue={match?.status_note ?? ""} />
        </Field>
        <Field label="Winner advances to" hint="Knockouts: the winner is placed into this match automatically">
          <NativeSelect name="next_match_id" defaultValue={match?.next_match_id ?? ""}>
            <option value="">—</option>
            {siblings.filter((s) => s.category_id === cat && s.id !== match?.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="…as">
          <NativeSelect name="next_match_slot" defaultValue={match?.next_match_slot ?? ""}>
            <option value="">—</option>
            <option value="home">Home / side A</option>
            <option value="away">Away / side B</option>
          </NativeSelect>
        </Field>
        <Field label="Stream URL"><Input name="stream_url" type="url" defaultValue={match?.stream_url ?? ""} /></Field>
      </div>
    </ActionForm>
  );
}
