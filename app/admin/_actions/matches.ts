"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { serverClient } from "@/lib/supabase/server";
import { isWebLink } from "@/lib/links";
import { describeClash, findClashes, loadBookings } from "@/lib/fixtures/load";
import { DEFAULT_MINUTES } from "@/lib/fixtures/duration";
import type { ScoringTemplate } from "@/lib/scoring/types";
import type { ActionState } from "@/components/admin/action-form";

const uuidOrNull = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid().nullable());
const strOrNull = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().max(500).nullable());
const numOrNull = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().finite().nullable());

const MatchInput = z.object({
  id: uuidOrNull,
  category_id: z.string().uuid(),
  stage: z.enum(["league", "group", "swiss", "round_of_32", "round_of_16", "quarter_final", "semi_final", "third_place", "final", "heat", "semi", "event_final"]),
  title: strOrNull,
  group_name: strOrNull,
  round_no: numOrNull,
  bracket_position: numOrNull,
  home_team_id: uuidOrNull,
  away_team_id: uuidOrNull,
  venue_id: uuidOrNull,
  scheduled_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "pick a date and time"),
  duration_minutes: numOrNull.refine((n) => n === null || (Number.isInteger(n) && n >= 5 && n <= 720), "use 5 to 720 minutes"),
  status: z.enum(["scheduled", "live", "delayed", "completed", "cancelled", "walkover"]),
  status_note: strOrNull,
  stream_url: strOrNull.refine(isWebLink, "must start with https://"),
  next_match_id: uuidOrNull,
  next_match_slot: z.preprocess((v) => (v === "" ? null : v), z.enum(["home", "away"]).nullable()),
});

/** Create or update a fixture. scheduled_at arrives as IST local time from the form. */
export async function saveMatch(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = MatchInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const { id, scheduled_at, ...rest } = parsed.data;
  const row = { ...rest, scheduled_at: new Date(`${scheduled_at}:00+05:30`).toISOString() };
  const supabase = await serverClient();

  if (form.get("confirm") !== "on" && ["scheduled", "live", "delayed"].includes(row.status)) {
    const [{ slots, places }, { data: cat }] = await Promise.all([
      loadBookings(supabase),
      supabase.from("categories").select("scoring_template, sport:sports(scoring_template)").eq("id", row.category_id).maybeSingle(),
    ]);
    const c = cat as unknown as { scoring_template: ScoringTemplate | null; sport: { scoring_template: ScoringTemplate } } | null;
    const self = id ?? "new";
    const mine = {
      id: self, label: "This fixture", venueId: row.venue_id, start: Date.parse(row.scheduled_at), categoryId: row.category_id,
      minutes: row.duration_minutes ?? DEFAULT_MINUTES[c?.scoring_template ?? c?.sport.scoring_template ?? "goals"],
      teams: [row.home_team_id, row.away_team_id].filter(Boolean) as string[],
    };
    const clashes = findClashes([...slots.filter((x) => x.id !== self), mine], places, new Set([self]));
    if (clashes.length) {
      const lines = clashes.slice(0, 6).map((x) => describeClash(x, self));
      if (clashes.length > 6) lines.push(`and ${clashes.length - 6} more`);
      return { ok: false, message: `Not saved yet.\n${lines.join("\n")}`, confirm: "Save it anyway" };
    }
  }

  const res = id ? await supabase.from("matches").update(row).eq("id", id).select("id").single() : await supabase.from("matches").insert(row).select("id").single();
  if (res.error) return { ok: false, message: res.error.message };
  revalidatePath("/admin/matches");
  revalidatePath(`/matches/${res.data.id}`);
  if (!id) redirect(`/admin/matches/${res.data.id}`);
  return { ok: true, message: "Saved" };
}

const Correction = z.object({
  id: z.string().uuid(),
  home_score: numOrNull,
  away_score: numOrNull,
  display_home: strOrNull,
  display_away: strOrNull,
  winner: z.enum(["", "home", "away", "draw"]),
  result_summary: strOrNull,
  reason: z.string().min(3, "Give a reason for the audit log"),
});

/** Manual score correction. The audit trigger records old/new rows; the reason goes in as an event. */
export async function correctScore(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = Correction.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const c = parsed.data;
  const supabase = await serverClient();
  const { data: m, error: e1 } = await supabase.from("matches").select("home_team_id, away_team_id, score").eq("id", c.id).single();
  if (e1 || !m) return { ok: false, message: e1?.message ?? "Not found" };
  const score = { ...(m.score ?? {}), display: { ...(m.score?.display ?? {}), home: c.display_home ?? String(c.home_score ?? ""), away: c.display_away ?? String(c.away_score ?? "") } };
  const { error } = await supabase
    .from("matches")
    .update({
      home_score: c.home_score,
      away_score: c.away_score,
      score,
      winner_team_id: c.winner === "home" ? m.home_team_id : c.winner === "away" ? m.away_team_id : null,
      is_draw: c.winner === "draw",
      result_summary: c.result_summary,
    })
    .eq("id", c.id);
  if (error) return { ok: false, message: error.message };
  await supabase.from("match_events").insert({ match_id: c.id, type: "note", payload: { text: `Score corrected: ${c.reason}`, correction: true }, description: `Score corrected by officials: ${c.reason}`, is_key: false });
  revalidatePath(`/matches/${c.id}`);
  return { ok: true, message: "Score corrected and logged" };
}

export async function deleteMatch(id: string) {
  const supabase = await serverClient();
  const { error } = await supabase.from("matches").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/matches");
  redirect("/admin/matches");
}

export async function assignScorer(_: ActionState, form: FormData): Promise<ActionState> {
  const matchId = String(form.get("match_id"));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const supabase = await serverClient();
  const { data: profile } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!profile) return { ok: false, message: "No user with that email has signed in yet (only super admins can look users up)." };
  const { error } = await supabase.from("match_scorers").insert({ match_id: matchId, user_id: profile.id });
  if (error) return { ok: false, message: error.message };
  const { data: hasRole } = await supabase.from("user_roles").select("id").eq("user_id", profile.id).limit(1);
  if (!hasRole?.length) await supabase.from("user_roles").insert({ user_id: profile.id, role: "scorer" });
  revalidatePath(`/admin/matches/${matchId}`);
  return { ok: true, message: `Assigned ${email}` };
}

export async function unassignScorer(matchId: string, userId: string) {
  const supabase = await serverClient();
  await supabase.from("match_scorers").delete().match({ match_id: matchId, user_id: userId });
  revalidatePath(`/admin/matches/${matchId}`);
}
