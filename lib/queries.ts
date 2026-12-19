import "server-only";
import { cache } from "react";
import { publicClient } from "./supabase/public";
import { istDate } from "./format";
import type {
  Category, College, FestSettings, LeaderboardRow, Match, MatchEvent, Media, Participant, Player, Poll, Post,
  Sport, Standing, Team, Venue,
} from "./types";

export const MATCH_SELECT = `*,
  category:categories!inner(*, sport:sports!inner(*)),
  venue:venues(*),
  home:teams!matches_home_team_id_fkey(*, college:colleges(*)),
  away:teams!matches_away_team_id_fkey(*, college:colleges(*))`;

/** Slimmer select for lists and cards: only what a card renders. */
export const MATCH_LIST_SELECT = `id, category_id, stage, group_name, round_no, bracket_position, title, home_team_id, away_team_id, venue_id,
  scheduled_at, status, status_note, started_at, ended_at, home_score, away_score, winner_team_id, is_draw, result_summary,
  score, clock, next_match_id, next_match_slot, updated_at,
  category:categories!inner(id, name, scoring_template, config, sport:sports!inner(id, slug, name, icon, color, scoring_template, config)),
  venue:venues(id, name, short_name),
  home:teams!matches_home_team_id_fkey(id, name, college:colleges(id, name, short_name, color, logo_url)),
  away:teams!matches_away_team_id_fkey(id, name, college:colleges(id, name, short_name, color, logo_url))`;

const db = () => publicClient();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Guards id lookups so a mistyped URL is a 404, not a database error. */
export const isUuid = (id: string) => UUID_RE.test(id);

/** List views only need display strings; drop the engine state (cricket scorecards etc.) to keep pages small. */
const lite = (rows: unknown): Match[] => (rows as Match[]).map((m) => (m.score?.state ? { ...m, score: { display: m.score.display } } : m));

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) {
    console.error(`[queries] ${what}: ${res.error.message}`);
    throw new Error(`Could not load ${what}`);
  }
  return res.data as T;
}

// ---------- reference -------------------------------------------------------
export const getSettings = cache(async (): Promise<FestSettings | null> => {
  const res = await db().from("fest_settings").select("*").maybeSingle();
  return must(res, "settings");
});

export const getSports = cache(async (): Promise<(Sport & { categories: Category[] })[]> => {
  const res = await db().from("sports").select("*, categories(*)").order("sort_order").order("sort_order", { referencedTable: "categories" });
  return must(res, "sports");
});

export const getSport = cache(async (slug: string) => {
  const res = await db().from("sports").select("*, categories(*)").eq("slug", slug).order("sort_order", { referencedTable: "categories" }).maybeSingle();
  return must(res, "sport") as (Sport & { categories: Category[] }) | null;
});

export const getColleges = cache(async (): Promise<College[]> => must(await db().from("colleges").select("*").order("name"), "colleges"));

export const getVenues = cache(async (): Promise<Venue[]> => must(await db().from("venues").select("*").order("name"), "venues"));

// ---------- matches -----------------------------------------------------------
export const getLiveMatches = cache(async (): Promise<Match[]> =>
  lite(must(await db().from("matches").select(MATCH_LIST_SELECT).in("status", ["live", "delayed"]).order("scheduled_at"), "live matches")));

export const getUpcoming = cache(async (limit = 8): Promise<Match[]> =>
  lite(must(
    await db().from("matches").select(MATCH_LIST_SELECT).eq("status", "scheduled")
      .gte("scheduled_at", new Date(Date.now() - 15 * 60_000).toISOString())
      .order("scheduled_at").limit(limit),
    "upcoming matches",
  )));

export const getRecentResults = cache(async (limit = 8): Promise<Match[]> =>
  lite(must(
    await db().from("matches").select(MATCH_LIST_SELECT).in("status", ["completed", "walkover"])
      .order("ended_at", { ascending: false, nullsFirst: false }).limit(limit),
    "results",
  )));

export interface MatchFilters {
  sport?: string;
  category?: string;
  day?: string; // yyyy-mm-dd IST
  venue?: string;
  college?: string;
  status?: string;
}

export async function getMatches(f: MatchFilters, limit = 300): Promise<Match[]> {
  let qy = db().from("matches").select(MATCH_LIST_SELECT);
  if (f.sport) qy = qy.eq("category.sport.slug", f.sport);
  if (f.category) qy = qy.eq("category_id", f.category);
  if (f.venue) qy = qy.eq("venue_id", f.venue);
  if (f.status === "upcoming") qy = qy.in("status", ["scheduled", "delayed"]);
  else if (f.status === "results") qy = qy.in("status", ["completed", "walkover", "cancelled"]);
  else if (f.status) qy = qy.eq("status", f.status);
  if (f.day) {
    const start = new Date(`${f.day}T00:00:00+05:30`);
    qy = qy.gte("scheduled_at", start.toISOString()).lt("scheduled_at", new Date(start.getTime() + 86_400_000).toISOString());
  }
  if (f.college) {
    const teams = must(await db().from("teams").select("id").eq("college_id", f.college), "college teams") as { id: string }[];
    const ids = teams.map((t) => t.id);
    if (!ids.length) return [];
    // also include heats the college takes part in
    const parts = must(await db().from("match_participants").select("match_id").in("team_id", ids), "participants") as { match_id: string }[];
    const list = ids.join(",");
    const mids = parts.map((p) => p.match_id);
    qy = qy.or(`home_team_id.in.(${list}),away_team_id.in.(${list})${mids.length ? `,id.in.(${mids.join(",")})` : ""}`);
  }
  return lite(must(await qy.order("scheduled_at").limit(limit), "fixtures"));
}

export const getMatch = cache(async (id: string): Promise<Match | null> =>
  !isUuid(id) ? null : must(await db().from("matches").select(MATCH_SELECT).eq("id", id).maybeSingle(), "match"));

export const getMatchEvents = cache(async (id: string): Promise<MatchEvent[]> =>
  must(await db().from("match_events").select("*").eq("match_id", id).eq("undone", false).order("id", { ascending: false }).limit(400), "events"));

export const getParticipants = cache(async (id: string): Promise<Participant[]> =>
  must(
    await db().from("match_participants").select("*, team:teams(*, college:colleges(*))").eq("match_id", id)
      .order("position", { ascending: true, nullsFirst: false }).order("lane"),
    "participants",
  ));

export interface SquadMember {
  team_id: string;
  jersey_no: number | null;
  position: string | null;
  is_captain: boolean;
  player: Player;
}

export const getSquads = cache(async (teamIds: string[]): Promise<SquadMember[]> => {
  if (!teamIds.length) return [];
  return must(
    await db().from("team_players").select("team_id, jersey_no, position, is_captain, player:players(*)").in("team_id", teamIds).order("jersey_no", { nullsFirst: false }),
    "squads",
  ) as unknown as SquadMember[];
});

// ---------- tables ---------------------------------------------------------------
export const getStandings = cache(async (categoryId: string): Promise<Standing[]> =>
  must(
    await db().from("standings").select("*, team:teams(*, college:colleges(*))").eq("category_id", categoryId).order("group_name").order("rank"),
    "standings",
  ));

export const getCategoryMatches = cache(async (categoryId: string): Promise<Match[]> =>
  lite(must(await db().from("matches").select(MATCH_LIST_SELECT).eq("category_id", categoryId).order("scheduled_at"), "category matches")));

export const getPlacements = cache(async (categoryIds: string[]) => {
  if (!categoryIds.length) return [];
  return must(
    await db().from("category_placements").select("category_id, position, team:teams(*, college:colleges(*))").in("category_id", categoryIds).order("position"),
    "placements",
  ) as unknown as { category_id: string; position: number; team: Team & { college: College } }[];
});

export const getLeaderboard = cache(async (): Promise<LeaderboardRow[]> =>
  must(await db().from("championship_leaderboard").select("*").order("rank").order("name"), "leaderboard"));

export const getChampionshipPoints = cache(async () =>
  must(await db().from("championship_points").select("*").order("position"), "points table") as { position: number; points: number; label: string | null }[]);

// ---------- colleges, teams, players ----------------------------------------------
export const getCollege = cache(async (id: string) => {
  const [college, teams, medals] = await Promise.all([
    db().from("colleges").select("*").eq("id", id).maybeSingle(),
    db().from("teams").select("*, category:categories!teams_category_id_fkey(*, sport:sports(*))").eq("college_id", id),
    db().from("category_placements").select("position, category:categories(name, sport:sports(name, icon, color, slug)), team:teams(id, name)").eq("college_id", id).order("position"),
  ]);
  return {
    college: must(college, "college") as College | null,
    teams: must(teams, "college teams") as (Team & { category: Category & { sport: Sport } })[],
    medals: must(medals, "medals") as unknown as { position: number; category: { name: string; sport: Pick<Sport, "name" | "icon" | "color" | "slug"> }; team: { id: string; name: string } }[],
  };
});

export const getTeam = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  const team = must(await db().from("teams").select("*, college:colleges(*), category:categories!teams_category_id_fkey(*, sport:sports(*))").eq("id", id).maybeSingle(), "team") as
    | (Team & { college: College; category: Category & { sport: Sport } })
    | null;
  if (!team) return null;
  const [squad, matches, heats] = await Promise.all([
    getSquads([id]),
    db().from("matches").select(MATCH_LIST_SELECT).or(`home_team_id.eq.${id},away_team_id.eq.${id}`).order("scheduled_at"),
    db().from("match_participants").select("*, match:matches(id, title, stage, status, scheduled_at)").eq("team_id", id),
  ]);
  return {
    team,
    squad,
    matches: lite(must(matches, "team matches")),
    heats: must(heats, "team heats") as (Participant & { match: Pick<Match, "id" | "title" | "stage" | "status" | "scheduled_at"> })[],
  };
});

export const getPlayer = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  const player = must(await db().from("players").select("*, college:colleges(*)").eq("id", id).maybeSingle(), "player") as (Player & { college: College }) | null;
  if (!player) return null;
  const [teams, events] = await Promise.all([
    db().from("team_players").select("is_captain, jersey_no, team:teams(*, category:categories!teams_category_id_fkey(*, sport:sports(*)))").eq("player_id", id),
    db().from("match_events").select("type, payload, match_id").eq("player_id", id).eq("undone", false).limit(1000),
  ]);
  return {
    player,
    teams: must(teams, "player teams") as unknown as { is_captain: boolean; jersey_no: number | null; team: Team & { category: Category & { sport: Sport } } }[],
    events: must(events, "player events") as Pick<MatchEvent, "type" | "payload" | "match_id">[],
  };
});

/** Top performers per sport derived from events: goals, points, raid points, sixes. */
export const getTopPerformers = cache(async (sportSlug: string, limit = 8) => {
  const sport = await getSport(sportSlug);
  if (!sport) return [];
  const typeBy: Record<string, string> = { goals: "goal", basketball: "points", kabaddi: "kabaddi_points" };
  const evType = typeBy[sport.scoring_template];
  if (!evType) return [];
  const res = must(
    await db().from("match_events").select("player_id, payload, match:matches!inner(category:categories!inner(sport_id))")
      .eq("type", evType).eq("undone", false).not("player_id", "is", null).eq("match.category.sport_id", sport.id).limit(5000),
    "top performers",
  ) as unknown as { player_id: string; payload: { value?: number } }[];
  const tally = new Map<string, number>();
  for (const e of res) tally.set(e.player_id, (tally.get(e.player_id) ?? 0) + (evType === "goal" ? 1 : Number(e.payload?.value ?? 1)));
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  if (!top.length) return [];
  const people = must(await db().from("players").select("id, full_name, college:colleges(short_name, color)").in("id", top.map(([id]) => id)), "players") as unknown as {
    id: string; full_name: string; college: { short_name: string; color: string };
  }[];
  const label = evType === "goal" ? "goals" : evType === "points" ? "pts" : "pts";
  return top.map(([id, value]) => ({ ...people.find((p) => p.id === id)!, value, label })).filter((p) => p.full_name);
});

// ---------- content -------------------------------------------------------------
export const getTicker = cache(async (): Promise<Post[]> =>
  must(await db().from("posts").select("*").eq("published", true).eq("is_ticker", true).order("published_at", { ascending: false }).limit(10), "ticker"));

export const getPosts = cache(async (kind?: "news" | "announcement"): Promise<Post[]> => {
  let qy = db().from("posts").select("*").eq("published", true);
  if (kind) qy = qy.eq("kind", kind);
  return must(await qy.order("is_pinned", { ascending: false }).order("published_at", { ascending: false }).limit(50), "posts");
});

export const getPost = cache(async (id: string): Promise<Post | null> => !isUuid(id) ? null : must(await db().from("posts").select("*").eq("id", id).maybeSingle(), "post"));

export async function getMedia(f: { sport?: string; day?: number; match?: string } = {}): Promise<(Media & { sport: Pick<Sport, "name" | "slug" | "icon" | "color"> | null })[]> {
  let qy = db().from("media").select("*, sport:sports(name, slug, icon, color)");
  if (f.match) qy = qy.eq("match_id", f.match);
  if (f.day) qy = qy.eq("fest_day", f.day);
  if (f.sport) qy = qy.eq("sport.slug", f.sport).not("sport", "is", null);
  return must(await qy.order("is_highlight", { ascending: false }).order("created_at", { ascending: false }).limit(120), "media");
}

export const getPolls = cache(async (opts: { matchId?: string; openOnly?: boolean } = {}): Promise<Poll[]> => {
  let qy = db().from("polls").select("*, options:poll_options(*)").eq("is_hidden", false);
  if (opts.matchId) qy = qy.eq("match_id", opts.matchId);
  if (opts.openOnly) qy = qy.eq("is_open", true);
  const polls = must(await qy.order("created_at", { ascending: false }).limit(40), "polls") as Poll[];
  polls.forEach((p) => p.options.sort((a, b) => a.sort_order - b.sort_order));
  return polls;
});

export const getSponsors = cache(async () =>
  must(await db().from("sponsors").select("*").eq("active", true).order("sort_order"), "sponsors") as {
    id: string; name: string; tier: string; logo_url: string | null; website: string | null;
  }[]);

export const getContacts = cache(async () =>
  must(await db().from("contacts").select("*, sport:sports(name, slug, icon, color)").order("sort_order"), "contacts") as {
    id: string; name: string; role: string; phone: string | null; email: string | null; sport: Pick<Sport, "name" | "slug" | "icon" | "color"> | null;
  }[]);

export const getFaqs = cache(async () =>
  must(await db().from("faqs").select("*").order("sort_order"), "faqs") as { id: string; question: string; answer: string }[]);

export async function search(q: string) {
  if (q.trim().length < 2) return [];
  return must(await db().rpc("search_all", { q }), "search") as { kind: string; id: string; title: string; subtitle: string; href: string }[];
}

export const festDays = (s: FestSettings | null) => {
  if (!s?.starts_on || !s.ends_on) return [];
  const out: { date: string; n: number }[] = [];
  const start = Date.parse(s.starts_on);
  const end = Date.parse(s.ends_on);
  for (let t = start, n = 1; t <= end; t += 86_400_000, n++) out.push({ date: istDate(new Date(t + 6 * 3600_000)), n });
  return out;
};
