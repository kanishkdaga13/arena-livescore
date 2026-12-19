"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { serverClient } from "@/lib/supabase/server";
import { badLink, isWebLink } from "@/lib/links";
import type { ActionState } from "@/components/admin/action-form";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const b = (f: FormData, k: string) => f.get(k) === "on";
const fail = (e: { message: string } | null): ActionState => (e ? { ok: false, message: e.message } : null);

// ---------- posts ----------
export async function createPost(_: ActionState, f: FormData): Promise<ActionState> {
  const title = s(f, "title");
  if (!title) return { ok: false, message: "Title is required" };
  const linkError = badLink({ "Cover image": s(f, "cover_url") });
  if (linkError) return { ok: false, message: linkError };
  const supabase = await serverClient();
  const { error } = await supabase.from("posts").insert({
    kind: s(f, "kind") ?? "announcement",
    title,
    body: s(f, "body"),
    cover_url: s(f, "cover_url"),
    sport_id: s(f, "sport_id"),
    is_ticker: b(f, "is_ticker"),
    is_pinned: b(f, "is_pinned"),
    published: true,
  });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Published" };
}

export async function togglePost(id: string, field: "published" | "is_ticker" | "is_pinned", value: boolean) {
  // server actions can be called with any arguments, so check them again here
  if (!["published", "is_ticker", "is_pinned"].includes(field) || typeof value !== "boolean") return;
  const supabase = await serverClient();
  await supabase.from("posts").update({ [field]: value }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function deletePost(id: string) {
  const supabase = await serverClient();
  await supabase.from("posts").delete().eq("id", id);
  revalidatePath("/", "layout");
}

// ---------- media ----------
const MediaInput = z.object({
  url: z.string().max(1000).refine(isWebLink, "Link must start with https://"),
  thumb_url: z.string().max(1000).refine(isWebLink, "Link must start with https://").nullish(),
  kind: z.enum(["photo", "video"]),
  caption: z.string().max(300).nullish(),
  sport_id: z.string().uuid().nullish(),
  match_id: z.string().uuid().nullish(),
  fest_day: z.number().int().min(1).max(10).nullish(),
  is_highlight: z.boolean().optional(),
});

export async function addMedia(input: z.input<typeof MediaInput>) {
  // only the known fields reach the database, so a caller cannot set uploaded_by or other columns
  const parsed = MediaInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid media" };
  const supabase = await serverClient();
  const { error } = await supabase.from("media").insert(parsed.data);
  if (error) return { ok: false as const, error: error.message };
  revalidatePath("/gallery");
  return { ok: true as const };
}

export async function deleteMedia(id: string) {
  const supabase = await serverClient();
  await supabase.from("media").delete().eq("id", id);
  revalidatePath("/gallery");
}

// ---------- polls ----------
export async function createPoll(_: ActionState, f: FormData): Promise<ActionState> {
  const question = s(f, "question");
  const matchId = s(f, "match_id");
  const kind = (s(f, "kind") ?? "general") as "winner" | "mvp" | "general";
  if (!question) return { ok: false, message: "Question is required" };
  const supabase = await serverClient();
  const { data: poll, error } = await supabase.from("polls").insert({ question, kind, match_id: matchId, sport_id: s(f, "sport_id") }).select("id").single();
  if (error) return fail(error);
  let options = (s(f, "options") ?? "").split("\n").map((o) => o.trim()).filter(Boolean).map((label) => ({ label, team_id: null as string | null }));
  if (!options.length && matchId) {
    const { data: m } = await supabase.from("matches").select("home:teams!matches_home_team_id_fkey(id, name), away:teams!matches_away_team_id_fkey(id, name)").eq("id", matchId).single();
    const mm = m as unknown as { home: { id: string; name: string } | null; away: { id: string; name: string } | null } | null;
    options = [mm?.home, mm?.away].filter(Boolean).map((t) => ({ label: t!.name, team_id: t!.id }));
  }
  if (options.length < 2) return { ok: false, message: "Add at least two options (one per line), or pick a match" };
  const { error: e2 } = await supabase.from("poll_options").insert(options.map((o, i) => ({ ...o, poll_id: poll.id, sort_order: i })));
  if (e2) return fail(e2);
  revalidatePath("/polls");
  return { ok: true, message: "Poll created" };
}

const PollPatch = z.object({ is_open: z.boolean().optional(), is_hidden: z.boolean().optional() }).strict();

export async function updatePoll(id: string, patch: { is_open?: boolean; is_hidden?: boolean }) {
  const parsed = PollPatch.safeParse(patch);
  if (!parsed.success) return;
  const supabase = await serverClient();
  await supabase.from("polls").update(parsed.data).eq("id", id);
  revalidatePath("/polls");
}

export async function deletePoll(id: string) {
  const supabase = await serverClient();
  await supabase.from("polls").delete().eq("id", id);
  revalidatePath("/polls");
}

// ---------- settings ----------
export async function saveSettings(_: ActionState, f: FormData): Promise<ActionState> {
  const linkError = badLink({ "Registration link": s(f, "registration_url"), "Rulebook link": s(f, "rulebook_url") });
  if (linkError) return { ok: false, message: linkError };
  const supabase = await serverClient();
  const { error } = await supabase.from("fest_settings").upsert({
    id: 1,
    name: s(f, "name") ?? "Arena",
    edition: s(f, "edition"),
    tagline: s(f, "tagline"),
    starts_on: s(f, "starts_on"),
    ends_on: s(f, "ends_on"),
    registration_open: b(f, "registration_open"),
    registration_url: s(f, "registration_url"),
    registration_info: s(f, "registration_info"),
    rulebook_url: s(f, "rulebook_url"),
    updated_at: new Date().toISOString(),
  });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Settings saved" };
}

const Points = z.array(z.object({ position: z.number().int().min(1).max(8), points: z.number().min(0) }));

export async function savePoints(_: ActionState, f: FormData): Promise<ActionState> {
  const rows = [1, 2, 3, 4, 5, 6, 7, 8]
    .map((p) => ({ position: p, points: Number(f.get(`p${p}`)) }))
    .filter((r) => f.get(`p${r.position}`) !== "" && f.get(`p${r.position}`) !== null && Number.isFinite(r.points));
  const parsed = Points.safeParse(rows);
  if (!parsed.success) return { ok: false, message: "Points must be numbers" };
  const supabase = await serverClient();
  const labels: Record<number, string> = { 1: "Gold", 2: "Silver", 3: "Bronze" };
  await supabase.from("championship_points").delete().gt("position", 0);
  const { error } = await supabase.from("championship_points").insert(parsed.data.map((r) => ({ ...r, label: labels[r.position] ?? `#${r.position}` })));
  if (error) return fail(error);
  // weights per sport
  const weights = [...f.entries()].filter(([k]) => k.startsWith("w:"));
  for (const [k, v] of weights) await supabase.from("sports").update({ championship_weight: Number(v) }).eq("id", k.slice(2));
  revalidatePath("/leaderboard");
  return { ok: true, message: "Championship points saved. The leaderboard has been recalculated." };
}

export async function addSponsor(_: ActionState, f: FormData): Promise<ActionState> {
  const name = s(f, "name");
  if (!name) return { ok: false, message: "Name is required" };
  const linkError = badLink({ "Logo URL": s(f, "logo_url"), Website: s(f, "website") });
  if (linkError) return { ok: false, message: linkError };
  const supabase = await serverClient();
  const { error } = await supabase.from("sponsors").insert({ name, tier: s(f, "tier") ?? "partner", logo_url: s(f, "logo_url"), website: s(f, "website"), sort_order: Number(s(f, "sort_order") ?? 100) });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Sponsor added" };
}

export async function deleteSponsor(id: string) {
  const supabase = await serverClient();
  await supabase.from("sponsors").delete().eq("id", id);
  revalidatePath("/", "layout");
}

export async function addFaq(_: ActionState, f: FormData): Promise<ActionState> {
  const question = s(f, "question");
  const answer = s(f, "answer");
  if (!question || !answer) return { ok: false, message: "Question and answer are required" };
  const supabase = await serverClient();
  const { error } = await supabase.from("faqs").insert({ question, answer });
  if (error) return fail(error);
  revalidatePath("/info");
  return { ok: true, message: "FAQ added" };
}

export async function deleteFaq(id: string) {
  const supabase = await serverClient();
  await supabase.from("faqs").delete().eq("id", id);
  revalidatePath("/info");
}

// ---------- sports & categories ----------
export async function addSport(_: ActionState, f: FormData): Promise<ActionState> {
  const name = s(f, "name");
  const template = s(f, "scoring_template");
  if (!name || !template) return { ok: false, message: "Name and scoring template are required" };
  const linkError = badLink({ "Rulebook link": s(f, "rulebook_url") });
  if (linkError) return { ok: false, message: linkError };
  let config: Record<string, unknown> = {};
  try {
    config = JSON.parse(s(f, "config") ?? "{}");
  } catch {
    return { ok: false, message: "Config must be valid JSON" };
  }
  const slug = (s(f, "slug") ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const supabase = await serverClient();
  const { error } = await supabase.from("sports").insert({
    name,
    slug,
    scoring_template: template,
    config,
    icon: s(f, "icon") ?? "trophy",
    color: s(f, "color") ?? "#f97316",
    is_team_sport: b(f, "is_team_sport"),
    championship_weight: Number(s(f, "championship_weight") ?? 1),
    rules_md: s(f, "rules_md"),
    rulebook_url: s(f, "rulebook_url"),
  });
  if (error) return fail(error);
  revalidatePath("/sports");
  return { ok: true, message: `${name} added` };
}

export async function updateSportRules(_: ActionState, f: FormData): Promise<ActionState> {
  const id = s(f, "id");
  if (!id) return { ok: false, message: "Missing sport" };
  const linkError = badLink({ "Rulebook link": s(f, "rulebook_url") });
  if (linkError) return { ok: false, message: linkError };
  const supabase = await serverClient();
  const { error } = await supabase.from("sports").update({ rules_md: s(f, "rules_md"), rulebook_url: s(f, "rulebook_url") }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/rules");
  return { ok: true, message: "Rules saved" };
}

export async function addCategory(_: ActionState, f: FormData): Promise<ActionState> {
  const sport_id = s(f, "sport_id");
  const name = s(f, "name");
  if (!sport_id || !name) return { ok: false, message: "Sport and name are required" };
  const supabase = await serverClient();
  const { error } = await supabase.from("categories").insert({
    sport_id,
    name,
    gender: s(f, "gender") ?? "open",
    entry_format: s(f, "entry_format") ?? "team",
    competition_format: s(f, "competition_format") ?? "knockout",
    scoring_template: s(f, "scoring_template"),
  });
  if (error) return fail(error);
  revalidatePath("/sports");
  return { ok: true, message: `${name} added` };
}

// ---------- users ----------
export async function grantRole(_: ActionState, f: FormData): Promise<ActionState> {
  const email = (s(f, "email") ?? "").toLowerCase();
  const role = s(f, "role");
  const sport_id = role === "sport_coordinator" ? s(f, "sport_id") : null;
  if (!email || !role) return { ok: false, message: "Email and role are required" };
  if (role === "sport_coordinator" && !sport_id) return { ok: false, message: "Pick the coordinator's sport" };
  const supabase = await serverClient();
  const { data: profile } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
  if (!profile) return { ok: false, message: "No account with that email. Ask them to sign in once at /login first." };
  const { error } = await supabase.from("user_roles").insert({ user_id: profile.id, role, sport_id });
  if (error) return fail(error);
  revalidatePath("/admin/users");
  return { ok: true, message: `Granted ${role.replace("_", " ")} to ${email}` };
}

export async function revokeRole(id: string) {
  const supabase = await serverClient();
  await supabase.from("user_roles").delete().eq("id", id);
  revalidatePath("/admin/users");
}
