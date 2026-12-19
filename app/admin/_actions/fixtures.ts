"use server";
import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { serverClient } from "@/lib/supabase/server";
import { DrawError, makeDraw, type DrawTeam } from "@/lib/fixtures/draw";
import { schedule } from "@/lib/fixtures/schedule";
import { loadBookings } from "@/lib/fixtures/load";
import type { ActionState } from "@/components/admin/action-form";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "pick a date");
const time = z.string().regex(/^\d{2}:\d{2}$/, "pick a time");
const int = (min: number, max: number) => z.number().int().min(min).max(max);

const PlanInput = z.object({
  category_id: z.string().uuid("choose a category"),
  format: z.enum(["league_knockout", "knockout", "league"]),
  groups: int(1, 16),
  advance: int(1, 8),
  thirdPlace: z.boolean(),
  keepGroups: z.boolean(),
  draw: int(0, 2_147_483_647),
  from: day,
  to: day,
  dayStart: time,
  dayEnd: time,
  minutes: int(5, 720),
  gap: int(0, 240),
  rest: int(0, 1440),
  venues: z.array(z.string().uuid()).min(1, "choose at least one ground"),
  replace: z.boolean(),
});
export type PlanRequest = z.input<typeof PlanInput>;

export interface PlanRow {
  key: number;
  title: string;
  stage: string;
  home: string;
  away: string;
  venue: string;
  start: number;
}
export type PlanResult = { ok: true; rows: PlanRow[]; groups: { name: string; teams: string[] }[]; existing: number; check: string } | { ok: false; error: string };

const LABELS: Record<string, string> = { category_id: "Category", groups: "Groups", advance: "Going through", from: "First day", to: "Last day", dayStart: "First start", dayEnd: "Last finish", minutes: "Match length", gap: "Gap", rest: "Rest", venues: "Grounds" };

async function plan(input: PlanRequest) {
  const parsed = PlanInput.safeParse(input);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    throw new DrawError(`${LABELS[String(i.path[0])] ?? i.path[0]}: ${i.message}`);
  }
  const o = parsed.data;
  const db = await serverClient();
  const [{ data: teams, error: e1 }, { data: current, error: e2 }, { slots, places }] = await Promise.all([
    db.from("teams").select("id, name, seed, group_name").eq("category_id", o.category_id),
    db.from("matches").select("status").eq("category_id", o.category_id),
    loadBookings(db),
  ]);
  if (e1 || e2) throw new Error((e1 ?? e2)!.message);
  if (current!.some((m) => m.status !== "scheduled")) throw new DrawError("Some matches in this category have already started or finished, so its fixtures can't be generated again.");

  const { matches, groups } = makeDraw(teams as DrawTeam[], o);
  const venues = o.venues.map((id) => ({ id, capacity: places.venues.get(id)?.capacity ?? 1 }));
  const out = schedule(matches, { ...o, venues }, slots.filter((s) => s.categoryId !== o.category_id), places.squads);
  const check = createHash("sha256").update(JSON.stringify([{ ...o, replace: false }, out, groups, current!.length])).digest("hex");
  return { o, db, out, groups, places, existing: current!.length, check };
}

const fail = (e: unknown): { ok: false; error: string } => {
  if (!(e instanceof DrawError)) console.error("fixtures", e);
  return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
};

/** Work out the draw and the timetable without saving anything. */
export async function previewFixtures(input: PlanRequest): Promise<PlanResult> {
  try {
    const { out, groups, places, existing, check } = await plan(input);
    const side = (team: string | null, source: string | null, key: number, slot: "home" | "away") => {
      if (team) return places.teamNames.get(team) ?? "Team";
      if (source) return `Group ${source.slice(0, -1)}, place ${source.slice(-1)}`;
      const from = out.find((m) => m.next?.key === key && m.next.slot === slot);
      if (from) return `Winner of ${from.title}`;
      const lost = out.find((m) => m.loserNext?.key === key && m.loserNext.slot === slot);
      return lost ? `Loser of ${lost.title}` : "TBD";
    };
    const byGroup = new Map<string, string[]>();
    for (const [id, g] of Object.entries(groups)) byGroup.set(g, [...(byGroup.get(g) ?? []), places.teamNames.get(id) ?? "Team"]);
    return {
      ok: true, existing, check,
      groups: [...byGroup].sort(([a], [b]) => a.localeCompare(b)).map(([name, teams]) => ({ name, teams })),
      rows: [...out].sort((a, b) => a.start - b.start || a.key - b.key).map((m) => ({
        key: m.key, title: m.title, stage: m.stage, start: m.start, venue: places.venues.get(m.venue_id)?.name ?? "",
        home: side(m.home, m.home_source, m.key, "home"), away: side(m.away, m.away_source, m.key, "away"),
      })),
    };
  } catch (e) {
    return fail(e);
  }
}

/** Save exactly what was previewed. If anything changed since, ask for a new preview instead. */
export async function createFixtures(input: PlanRequest, check: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const p = await plan(input);
    if (p.check !== check) return { ok: false, error: "Teams, grounds or other fixtures changed since this preview. Preview again, then create." };
    const ids = new Map(p.out.map((m) => [m.key, randomUUID()]));
    const rows = p.out.map((m) => ({
      id: ids.get(m.key), stage: m.stage, group_name: m.group_name, round_no: m.round_no, bracket_position: m.bracket_position, title: m.title,
      home_team_id: m.home, away_team_id: m.away, home_source: m.home_source, away_source: m.away_source, venue_id: m.venue_id,
      scheduled_at: new Date(m.start).toISOString(), duration_minutes: p.o.minutes,
      next_match_id: m.next ? ids.get(m.next.key) : null, next_match_slot: m.next?.slot ?? null,
      loser_next_match_id: m.loserNext ? ids.get(m.loserNext.key) : null, loser_next_match_slot: m.loserNext?.slot ?? null,
    }));
    const { data, error } = await p.db.rpc("create_fixtures", { p_category: p.o.category_id, p_format: p.o.format, p_groups: p.groups, p_matches: rows, p_replace: p.o.replace });
    if (error) return { ok: false, error: error.message };
    revalidatePath("/", "layout");
    return { ok: true, count: data as number };
  } catch (e) {
    return fail(e);
  }
}

/** Put group qualifiers into the knockout places waiting for them. Groups that are unfinished or tied are left alone. */
export async function fillKnockout(_: ActionState, form: FormData): Promise<ActionState> {
  const category = String(form.get("category_id"));
  const db = await serverClient();
  const [{ data: matches, error }, { data: standings }] = await Promise.all([
    db.from("matches").select("id, stage, status, group_name, home_team_id, away_team_id, home_source, away_source").eq("category_id", category),
    db.from("standings").select("group_name, team_id, rank, team:teams(name)").eq("category_id", category),
  ]);
  if (error) return { ok: false, message: error.message };
  const problems = new Set<string>();
  let filled = 0;
  const resolve = (source: string) => {
    const group = source.slice(0, -1);
    const place = Number(source.slice(-1));
    const games = matches!.filter((m) => m.stage === "group" && m.group_name === group);
    if (!games.length || games.some((m) => ["scheduled", "live", "delayed"].includes(m.status))) {
      problems.add(`Group ${group} isn't finished`);
      return null;
    }
    const at = (standings ?? []).filter((s) => s.group_name === group && s.rank === place);
    if (at.length !== 1) {
      problems.add(`Group ${group} has a tie that affects place ${place}, so set that team by hand`);
      return null;
    }
    return at[0].team_id as string;
  };
  for (const m of matches!) {
    if (m.status !== "scheduled") continue;
    const patch: Record<string, string> = {};
    for (const slot of ["home", "away"] as const) {
      const source = m[`${slot}_source`];
      const team = source && !m[`${slot}_team_id`] ? resolve(source) : null;
      if (team) patch[`${slot}_team_id`] = team;
    }
    const n = Object.keys(patch).length;
    if (!n) continue;
    const { data, error: e } = await db.from("matches").update(patch).eq("id", m.id).select("id");
    if (e || !data.length) problems.add(e?.message ?? "You do not manage this sport");
    else filled += n;
  }
  if (filled) revalidatePath("/", "layout");
  const text = [filled ? `Placed ${filled} team${filled === 1 ? "" : "s"}.` : "No teams placed.", ...[...problems].map((p) => `${p}.`)].join(" ");
  return { ok: filled > 0, message: text };
}

export async function saveCapacity(_: ActionState, form: FormData): Promise<ActionState> {
  const n = z.coerce.number().int().min(1).max(50).safeParse(form.get("capacity"));
  if (!n.success) return { ok: false, message: "Use 1 to 50" };
  const db = await serverClient();
  const { data, error } = await db.from("venues").update({ capacity: n.data }).eq("id", String(form.get("id"))).select("id");
  if (error || !data?.length) return { ok: false, message: error?.message ?? "Only a super admin can change this" };
  revalidatePath("/admin/clashes");
  return { ok: true, message: "Saved" };
}
