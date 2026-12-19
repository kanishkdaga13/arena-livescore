"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { describeClash, findClashes, loadBookings } from "@/lib/fixtures/load";

export type ImportKind = "teams" | "players" | "fixtures";
export type ImportResult = { inserted: number; errors: string[]; clashes?: string[] };
type Row = Record<string, string>;

const norm = (s: string | undefined) => (s ?? "").trim().toLowerCase();

/**
 * Bulk import from CSV (parsed in the browser). Lookups are by human-friendly keys:
 * sport slug or name, category name, college short name, venue name.
 */
export async function importRows(kind: ImportKind, rows: Row[]): Promise<ImportResult> {
  const supabase = await serverClient();
  const errors: string[] = [];
  const [{ data: sports }, { data: cats }, { data: colleges }, { data: venues }] = await Promise.all([
    supabase.from("sports").select("id, slug, name"),
    supabase.from("categories").select("id, name, sport_id"),
    supabase.from("colleges").select("id, short_name, name"),
    supabase.from("venues").select("id, name, short_name"),
  ]);
  const sportOf = (v: string) => (sports ?? []).find((s) => norm(s.slug) === norm(v) || norm(s.name) === norm(v));
  const catOf = (sport: string, cat: string) => {
    const sp = sportOf(sport);
    return sp ? (cats ?? []).find((c) => c.sport_id === sp.id && norm(c.name) === norm(cat)) : undefined;
  };
  const collegeOf = (v: string) => (colleges ?? []).find((c) => norm(c.short_name) === norm(v) || norm(c.name) === norm(v));
  const venueOf = (v: string) => (venues ?? []).find((c) => norm(c.name) === norm(v) || norm(c.short_name ?? "") === norm(v));

  let inserted = 0;
  let clashes: string[] = [];
  if (kind === "teams") {
    const out = [];
    for (const [i, r] of rows.entries()) {
      const cat = catOf(r.sport, r.category);
      const col = collegeOf(r.college);
      if (!cat || !col) {
        errors.push(`Row ${i + 2}: unknown ${!cat ? `category "${r.sport} / ${r.category}"` : `college "${r.college}"`}`);
        continue;
      }
      out.push({ category_id: cat.id, college_id: col.id, name: r.team_name?.trim() || col.short_name, group_name: r.group?.trim() || null, seed: r.seed ? Number(r.seed) : null });
    }
    if (out.length) {
      const { error, count } = await supabase.from("teams").upsert(out, { onConflict: "category_id,name", count: "exact" });
      if (error) errors.push(error.message);
      else inserted = count ?? out.length;
    }
  }

  if (kind === "players") {
    // The same name at the same college is the same person, in this file or already saved. Importing
    // twice adds nothing, and someone who plays two sports stays one player (clash warnings rely on it).
    const people = new Map<string, string>();
    const key = (college: string, name: string) => `${college}|${norm(name)}`;
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("players").select("id, college_id, full_name").order("id").range(from, from + 999);
      if (error) return { inserted: 0, errors: [error.message] };
      data.forEach((p) => people.set(key(p.college_id, p.full_name), p.id));
      if (data.length < 1000) break;
    }
    const catIds = [...new Set(rows.map((r) => (r.sport && r.category ? catOf(r.sport, r.category)?.id : undefined)).filter(Boolean))] as string[];
    const { data: teams } = catIds.length ? await supabase.from("teams").select("id, name, category_id").in("category_id", catIds) : { data: [] };
    const teamOf = new Map((teams ?? []).map((t) => [`${t.category_id}|${norm(t.name)}`, t.id as string]));

    const players: { id: string; college_id: string; full_name: string; gender: string | null }[] = [];
    const squad = new Map<string, { team_id: string; player_id: string; jersey_no: number | null; is_captain: boolean }>();
    for (const [i, r] of rows.entries()) {
      const col = collegeOf(r.college);
      const name = r.full_name?.trim();
      if (!col || !name) {
        errors.push(`Row ${i + 2}: ${!col ? `unknown college "${r.college}"` : "missing full_name"}`);
        continue;
      }
      let id = people.get(key(col.id, name));
      if (!id) {
        id = randomUUID();
        people.set(key(col.id, name), id);
        players.push({ id, college_id: col.id, full_name: name, gender: ["men", "women", "mixed", "open"].includes(norm(r.gender)) ? norm(r.gender) : null });
      }
      if (!r.sport || !r.category) continue;
      const cat = catOf(r.sport, r.category);
      const teamName = r.team_name?.trim() || col.short_name;
      const team = cat && teamOf.get(`${cat.id}|${norm(teamName)}`);
      if (!team) {
        errors.push(`Row ${i + 2}: player saved, but ${cat ? `team "${teamName}" is not in ${r.category}` : `category "${r.sport} / ${r.category}" was not found`}`);
        continue;
      }
      const jersey = Number.parseInt(r.jersey_no ?? "", 10);
      squad.set(`${team}|${id}`, { team_id: team, player_id: id, jersey_no: Number.isNaN(jersey) ? null : jersey, is_captain: ["yes", "true", "1", "y"].includes(norm(r.captain)) });
    }
    const { error: e1 } = players.length ? await supabase.from("players").insert(players) : { error: null };
    if (e1) return { inserted: 0, errors: [...errors, e1.message] };
    inserted = players.length;
    const members = [...squad.values()];
    const { error: e2 } = members.length ? await supabase.from("team_players").upsert(members, { onConflict: "team_id,player_id", ignoreDuplicates: true }) : { error: null };
    if (e2) errors.push(`Players saved, but not added to their teams: ${e2.message}`);
  }

  if (kind === "fixtures") {
    const out = [];
    for (const [i, r] of rows.entries()) {
      const cat = catOf(r.sport, r.category);
      if (!cat) {
        errors.push(`Row ${i + 2}: unknown category "${r.sport} / ${r.category}"`);
        continue;
      }
      const teamId = async (v: string | undefined) => {
        if (!v?.trim()) return null;
        const col = collegeOf(v);
        const { data } = await supabase.from("teams").select("id").eq("category_id", cat.id).or(`name.eq.${JSON.stringify(v.trim())}${col ? `,college_id.eq.${col.id}` : ""}`).limit(1).maybeSingle();
        if (!data) errors.push(`Row ${i + 2}: team "${v}" not found in ${r.category}; left as TBD`);
        return data?.id ?? null;
      };
      const start = new Date(`${(r.start ?? "").trim().replace(" ", "T")}:00+05:30`);
      if (Number.isNaN(start.getTime())) {
        errors.push(`Row ${i + 2}: bad start "${r.start}" (use YYYY-MM-DD HH:MM, IST)`);
        continue;
      }
      out.push({
        category_id: cat.id,
        stage: r.stage?.trim() || "group",
        title: r.title?.trim() || null,
        group_name: r.group?.trim() || null,
        round_no: r.round ? Number(r.round) : null,
        home_team_id: await teamId(r.home),
        away_team_id: await teamId(r.away),
        venue_id: r.venue ? venueOf(r.venue)?.id ?? null : null,
        scheduled_at: start.toISOString(),
      });
    }
    if (out.length) {
      const { data: added, error } = await supabase.from("matches").insert(out).select("id");
      if (error) errors.push(error.message);
      else {
        inserted = out.length;
        const { slots, places } = await loadBookings(supabase);
        const label = new Map(slots.map((x) => [x.id, x.label]));
        clashes = findClashes(slots, places, new Set(added.map((m) => m.id as string))).map((c) => `${label.get(c.b.id)}: ${describeClash(c, c.b.id)}`);
      }
    }
  }
  revalidatePath("/", "layout");
  return { inserted, errors, clashes };
}
