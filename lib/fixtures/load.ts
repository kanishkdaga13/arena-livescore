import "server-only";
import type { serverClient } from "@/lib/supabase/server";
import type { MatchStatus } from "@/lib/types";
import type { ScoringTemplate } from "@/lib/scoring/types";
import { findClashes, type Clash, type Places, type Slot } from "./clashes";
import { DEFAULT_MINUTES } from "./duration";

type Db = Awaited<ReturnType<typeof serverClient>>;
const PAGE = 1000;

/** The API returns at most 1000 rows per request: keep going until they run out. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

type MatchRow = {
  id: string; title: string | null; scheduled_at: string; duration_minutes: number | null; venue_id: string | null; category_id: string; status: MatchStatus;
  home_team_id: string | null; away_team_id: string | null;
  category: { name: string; scoring_template: ScoringTemplate | null; sport: { name: string; scoring_template: ScoringTemplate } };
  participants: { team_id: string }[];
};

/** Every fixture still to be played, plus the grounds, teams and squads needed to spot double bookings. */
export async function loadBookings(db: Db): Promise<{ slots: (Slot & { categoryId: string })[]; places: Places }> {
  const [matches, venues, teams, members] = await Promise.all([
    all<MatchRow>((a, b) =>
      db.from("matches")
        .select("id, title, scheduled_at, duration_minutes, venue_id, category_id, status, home_team_id, away_team_id, category:categories!inner(name, scoring_template, sport:sports!inner(name, scoring_template)), participants:match_participants(team_id)")
        .in("status", ["scheduled", "live", "delayed"]).order("id").range(a, b)),
    all<{ id: string; name: string; capacity: number }>((a, b) => db.from("venues").select("id, name, capacity").order("id").range(a, b)),
    all<{ id: string; name: string }>((a, b) => db.from("teams").select("id, name").order("id").range(a, b)),
    all<{ team_id: string; player: { id: string; full_name: string } }>((a, b) =>
      db.from("team_players").select("team_id, player:players(id, full_name)").order("team_id").order("player_id").range(a, b)),
  ]);
  const teamNames = new Map(teams.map((t) => [t.id, t.name]));
  const squads: Places["squads"] = new Map();
  for (const m of members) squads.set(m.team_id, [...(squads.get(m.team_id) ?? []), { id: m.player.id, name: m.player.full_name }]);
  const slots = matches.map((m) => {
    const teamIds = [m.home_team_id, m.away_team_id].filter(Boolean) as string[];
    const who = teamIds.length === 2 ? teamIds.map((t) => teamNames.get(t)).join(" v ") : m.title ?? "Fixture";
    return {
      id: m.id,
      label: `${m.category.sport.name} ${m.category.name}: ${who}`,
      venueId: m.venue_id,
      start: Date.parse(m.scheduled_at),
      minutes: m.duration_minutes ?? DEFAULT_MINUTES[m.category.scoring_template ?? m.category.sport.scoring_template],
      teams: [...teamIds, ...m.participants.map((p) => p.team_id)],
      categoryId: m.category_id,
    };
  });
  return { slots, places: { venues: new Map(venues.map((v) => [v.id, v])), teamNames, squads } };
}

const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** "Football Ground is double-booked: Cricket Boys: BPHC v IITH, 6 Feb, 9:00 am" */
export function describeClash(c: Clash, forId?: string): string {
  const other = forId === c.b.id ? c.a : c.b;
  const where = `${other.label}, ${time.format(other.start)}`;
  if (c.kind === "ground") return `${c.what} is already in use: ${where}`;
  return `${c.what} is already playing: ${where}`;
}

export { findClashes };
