import type { Display, ScoringTemplate } from "./scoring/types";

export type MatchStatus = "scheduled" | "live" | "delayed" | "completed" | "cancelled" | "walkover";
export type MatchStage =
  | "league" | "group" | "swiss" | "round_of_32" | "round_of_16" | "quarter_final" | "semi_final"
  | "third_place" | "final" | "heat" | "semi" | "event_final";
export type AppRole = "super_admin" | "sport_coordinator" | "scorer";

export interface College {
  id: string;
  name: string;
  short_name: string;
  city: string | null;
  color: string;
  logo_url: string | null;
}

export interface Sport {
  id: string;
  slug: string;
  name: string;
  scoring_template: ScoringTemplate;
  config: Record<string, unknown>;
  icon: string;
  color: string;
  is_team_sport: boolean;
  championship_weight: number;
  rules_md: string | null;
  rulebook_url: string | null;
  sort_order: number;
}

export interface Category {
  id: string;
  sport_id: string;
  name: string;
  gender: "men" | "women" | "mixed" | "open";
  entry_format: "team" | "singles" | "doubles" | "individual";
  competition_format: "league_knockout" | "knockout" | "league" | "heats" | "swiss";
  scoring_template: ScoringTemplate | null;
  config: Record<string, unknown>;
  sort_order: number;
  sport?: Sport;
}

export interface Venue {
  id: string;
  name: string;
  short_name: string | null;
  kind: string | null;
  description: string | null;
  directions: string | null;
  lat: number | null;
  lng: number | null;
}

export interface Team {
  id: string;
  college_id: string;
  category_id: string;
  name: string;
  seed: number | null;
  group_name: string | null;
  college?: College;
  category?: Category;
}

export interface Player {
  id: string;
  college_id: string;
  full_name: string;
  gender: string | null;
  photo_url: string | null;
  college?: College;
}

export interface MatchClock {
  running?: boolean;
  period?: number;
  base_seconds?: number;
  started_at?: string;
}

export interface MatchScore {
  state?: unknown;
  display?: Display;
}

export interface Match {
  id: string;
  category_id: string;
  stage: MatchStage;
  group_name: string | null;
  round_no: number | null;
  bracket_position: number | null;
  title: string | null;
  home_team_id: string | null;
  away_team_id: string | null;
  venue_id: string | null;
  scheduled_at: string;
  status: MatchStatus;
  status_note: string | null;
  started_at: string | null;
  ended_at: string | null;
  home_score: number | null;
  away_score: number | null;
  winner_team_id: string | null;
  is_draw: boolean;
  result_summary: string | null;
  score: MatchScore;
  clock: MatchClock;
  next_match_id: string | null;
  next_match_slot: "home" | "away" | null;
  /** null: the sport's usual length */
  duration_minutes?: number | null;
  /** "A1": filled by the winner of group A */
  home_source?: string | null;
  away_source?: string | null;
  stream_url: string | null;
  updated_at: string;
  category?: Category & { sport: Sport };
  venue?: Venue | null;
  home?: (Team & { college: College }) | null;
  away?: (Team & { college: College }) | null;
}

export interface MatchEvent {
  id: number;
  match_id: string;
  type: string;
  side: "home" | "away" | null;
  player_id: string | null;
  payload: Record<string, unknown>;
  period: number | null;
  clock_seconds: number | null;
  description: string | null;
  is_key: boolean;
  undone: boolean;
  created_at: string;
}

export interface Participant {
  match_id: string;
  team_id: string;
  lane: number | null;
  result: number | null;
  result_display: string | null;
  position: number | null;
  qualified: boolean;
  details: Record<string, unknown>;
  team?: Team & { college: College };
}

export interface Standing {
  category_id: string;
  group_name: string;
  team_id: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  score_for: number;
  score_against: number;
  points: number;
  rank: number | null;
  form: string[];
  team?: Team & { college: College };
}

export interface LeaderboardRow {
  college_id: string;
  name: string;
  short_name: string;
  color: string;
  logo_url: string | null;
  gold: number;
  silver: number;
  bronze: number;
  points: number;
  rank: number;
}

export interface Post {
  id: string;
  kind: "announcement" | "news";
  title: string;
  body: string | null;
  cover_url: string | null;
  sport_id: string | null;
  is_ticker: boolean;
  is_pinned: boolean;
  published: boolean;
  published_at: string;
}

export interface Poll {
  id: string;
  kind: "winner" | "mvp" | "general";
  question: string;
  match_id: string | null;
  sport_id: string | null;
  is_open: boolean;
  is_hidden: boolean;
  closes_at: string | null;
  options: PollOption[];
}

export interface PollOption {
  id: string;
  poll_id: string;
  label: string;
  team_id: string | null;
  player_id: string | null;
  votes: number;
  sort_order: number;
}

export interface Media {
  id: string;
  kind: "photo" | "video";
  url: string;
  thumb_url: string | null;
  caption: string | null;
  match_id: string | null;
  sport_id: string | null;
  fest_day: number | null;
  is_highlight: boolean;
  created_at: string;
}

export interface FestSettings {
  name: string;
  edition: string | null;
  tagline: string | null;
  starts_on: string | null;
  ends_on: string | null;
  registration_open: boolean;
  registration_url: string | null;
  registration_info: string | null;
  rulebook_url: string | null;
}

export const templateOf = (m: Pick<Match, "category">): ScoringTemplate =>
  (m.category?.scoring_template ?? m.category?.sport.scoring_template ?? "goals") as ScoringTemplate;

export const configOf = (m: Pick<Match, "category">): Record<string, unknown> => ({
  ...(m.category?.sport.config ?? {}),
  ...(m.category?.config ?? {}),
});
