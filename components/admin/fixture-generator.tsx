"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { createFixtures, previewFixtures, type PlanRequest, type PlanResult } from "@/app/admin/_actions/fixtures";
import { fmtDateTime } from "@/lib/format";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Field } from "./action-form";

export interface GeneratorCategory {
  id: string;
  name: string;
  format: string;
  teams: number;
  matches: number;
  minutes: number;
}

type Plan = Extract<PlanResult, { ok: true }>;
const newDraw = () => Math.floor(Math.random() * 1_000_000);

export function FixtureGenerator({ categories, venues, from, to }: { categories: GeneratorCategory[]; venues: { id: string; name: string; capacity: number }[]; from: string; to: string }) {
  const [cat, setCat] = useState<GeneratorCategory | null>(null);
  const [f, setF] = useState<Omit<PlanRequest, "category_id" | "draw" | "replace">>({
    format: "league_knockout", groups: 2, advance: 2, thirdPlace: true, keepGroups: false,
    from, to, dayStart: "09:00", dayEnd: "18:00", minutes: 60, gap: 15, rest: 60, venues: [],
  });
  const [draw, setDraw] = useState(1);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [replace, setReplace] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<number | null>(null);
  const [pending, start] = useTransition();

  // any change makes the preview out of date
  const reset = () => {
    setPlan(null);
    setError(null);
    setCreated(null);
    setReplace(false);
  };
  const set = (p: Partial<typeof f>) => {
    setF((x) => ({ ...x, ...p }));
    reset();
  };
  const pick = (id: string) => {
    const c = categories.find((x) => x.id === id) ?? null;
    setCat(c);
    setDraw(newDraw());
    reset();
    if (c) set({ minutes: c.minutes, format: c.format === "knockout" || c.format === "league" ? c.format : "league_knockout", groups: Math.max(1, Math.round(c.teams / 4)) });
  };
  const request = (d: number): PlanRequest => ({ ...f, category_id: cat?.id ?? "", draw: d, replace: false });
  const preview = (d = draw) =>
    start(async () => {
      reset();
      setDraw(d);
      try {
        const r = await previewFixtures(request(d));
        if (r.ok) setPlan(r);
        else setError(r.error);
      } catch {
        setError("No connection. Try again.");
      }
    });
  const create = () =>
    start(async () => {
      if (!plan) return;
      setError(null);
      try {
        const r = await createFixtures({ ...request(draw), replace }, plan.check);
        if (!r.ok) return setError(r.error);
        setPlan(null);
        setCreated(r.count);
      } catch {
        setError("No connection. Check the Matches page before trying again.");
      }
    });

  const number = (k: "groups" | "advance" | "minutes" | "gap" | "rest", label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <Input type="number" inputMode="numeric" min={0} value={Number.isNaN(f[k]) ? "" : f[k]} onChange={(e) => set({ [k]: e.target.valueAsNumber })} />
    </Field>
  );
  const check = (checked: boolean, on: (v: boolean) => void, label: string) => (
    <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(e) => on(e.target.checked)} className="size-5" />{label}</label>
  );

  return (
    <div className="space-y-5">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          preview();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category">
            <NativeSelect value={cat?.id ?? ""} onChange={(e) => pick(e.target.value)} required>
              <option value="">Choose…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.teams} teams)</option>)}
            </NativeSelect>
          </Field>
          <Field label="Format">
            <NativeSelect value={f.format} onChange={(e) => set({ format: e.target.value as typeof f.format })}>
              <option value="league_knockout">Groups, then knockout</option>
              <option value="knockout">Knockout only</option>
              <option value="league">One league, everyone plays everyone</option>
            </NativeSelect>
          </Field>
          {f.format === "league_knockout" ? (
            <>
              {number("groups", "Number of groups")}
              {number("advance", "Teams through from each group")}
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-x-6">
          {f.format !== "league" ? check(f.thirdPlace, (v) => set({ thirdPlace: v }), "Play a third-place match") : null}
          {f.format === "league_knockout" ? check(f.keepGroups, (v) => set({ keepGroups: v }), "Keep the groups already set on the teams") : null}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="First day"><Input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} required /></Field>
          <Field label="Last day"><Input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} required /></Field>
          <Field label="First start (IST)"><Input type="time" value={f.dayStart} onChange={(e) => set({ dayStart: e.target.value })} required /></Field>
          <Field label="Last finish (IST)"><Input type="time" value={f.dayEnd} onChange={(e) => set({ dayEnd: e.target.value })} required /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {number("minutes", "Match length (minutes)")}
          {number("gap", "Gap between matches (minutes)", "To clear and set up the ground")}
          {number("rest", "Rest for a team (minutes)", "Between two of its matches")}
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Grounds</legend>
          <div className="mt-1 grid sm:grid-cols-2">
            {venues.map((v) => (
              <div key={v.id}>
                {check(f.venues.includes(v.id), (on) => set({ venues: on ? [...f.venues, v.id] : f.venues.filter((x) => x !== v.id) }), `${v.name}${v.capacity > 1 ? ` (${v.capacity} matches at once)` : ""}`)}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">If a ground has several courts, set how many on the <Link className="underline" href="/admin/clashes">Clashes page</Link>.</p>
        </fieldset>
        <Button type="submit" size="lg" disabled={pending || !cat}>{pending && !plan ? "Working it out…" : "Preview"}</Button>
      </form>

      {error ? <p role="alert" className="rounded-md border-2 border-signal bg-card p-3 text-sm font-semibold text-signal">{error}</p> : null}
      {created !== null ? (
        <p role="status" className="rounded-md border-2 border-strong bg-card p-3 font-semibold">Created {created} fixtures for {cat?.name}. <Link className="underline" href="/admin/matches">See all matches</Link></p>
      ) : null}

      {plan ? (
        <section aria-label="Preview" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl">{plan.rows.length} matches, not saved yet</h2>
            <Button variant="outline" disabled={pending} onClick={() => preview(newDraw())}>Draw again</Button>
          </div>
          {plan.groups.length ? (
            <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
              {plan.groups.map((g) => <li key={g.name} className="rounded-md border bg-card p-3"><b>Group {g.name}</b><br />{g.teams.join(", ")}</li>)}
            </ul>
          ) : null}
          <Table>
            <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Match</TableHead><TableHead>Stage</TableHead><TableHead>Ground</TableHead></TableRow></TableHeader>
            <TableBody>
              {plan.rows.map((r) => (
                <TableRow key={r.key}>
                  <TableCell>{fmtDateTime(new Date(r.start).toISOString())}</TableCell>
                  <TableCell className="whitespace-normal font-semibold">{r.home} v {r.away}</TableCell>
                  <TableCell className="whitespace-normal">{r.title}</TableCell>
                  <TableCell>{r.venue}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {plan.existing ? (
            <div className="rounded-md border-2 border-signal bg-card p-3">
              <p className="text-sm font-semibold">This category already has {plan.existing} fixtures. None has started.</p>
              {check(replace, setReplace, `Delete those ${plan.existing} and use these instead`)}
            </div>
          ) : null}
          <Button size="lg" disabled={pending || (plan.existing > 0 && !replace)} onClick={create}>{pending ? "Saving…" : `Create ${plan.rows.length} fixtures`}</Button>
        </section>
      ) : null}
    </div>
  );
}
