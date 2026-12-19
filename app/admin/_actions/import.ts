"use server";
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
    for (const [i, r] of rows.entries()) {
      const col = collegeOf(r.college);
      if (!col || !r.full_name?.trim()) {
        errors.push(`Row ${i + 2}: ${!col ? `unknown college "${r.college}"` : "missing full_name"}`);
        continue;
      }
      const gender = ["men", "women", "mixed", "open"].includes(norm(r.gender)) ? norm(r.gender) : null;
      const { data: p, error } = await supabase.from("players").insert({ college_id: col.id, full_name: r.full_name.trim(), gender }).select("id").single();
      if (error) {
        errors.push(`Row ${i + 2}: ${error.message}`);
        continue;
      }
      inserted++;
      if (r.sport && r.category) {
        const cat = catOf(r.sport, r.category);
        if (!cat) {
          errors.push(`Row ${i + 2}: player added but category "${r.sport} / ${r.category}" not found`);
          continue;
        }
        const teamName = r.team_name?.trim() || col.short_name;
        const { data: team } = await supabase.from("teams").select("id").eq("category_id", cat.id).eq("name", teamName).maybeSingle();
        if (!team) {
          errors.push(`Row ${i + 2}: player added but team "${teamName}" not in ${r.category}`);
          continue;
        }
        await supabase.from("team_players").insert({ team_id: team.id, player_id: p.id, jersey_no: r.jersey_no ? Number(r.jersey_no) : null, is_captain: ["yes", "true", "1", "y"].includes(norm(r.captain)) });
      }
    }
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
