-- =====================================================================
-- Arena — core schema
-- Normalized model for sports, categories, colleges, teams, players,
-- venues, matches, match events, standings, polls, media and roles.
-- =====================================================================

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------- enums ----------------------------------------------------
create type public.app_role as enum ('super_admin', 'sport_coordinator', 'scorer');

create type public.scoring_template as enum (
  'cricket',     -- runs, wickets, overs, ball-by-ball
  'goals',       -- football, hockey
  'basketball',  -- quarters, points, fouls
  'sets',        -- volleyball, throwball, badminton, table tennis, squash (rally points)
  'tennis',      -- tennis points/games/sets
  'kabaddi',     -- raid / tackle / bonus / all-out points
  'race',        -- timed events, lower is better (track, swimming)
  'field',       -- measured events, higher is better (jumps, throws)
  'chess',       -- board results, Swiss standings
  'lifting',     -- powerlifting attempts and totals
  'frames',      -- carrom boards, snooker/pool frames, rubbers in a team tie
  'points'       -- generic points race: ultimate frisbee, kho kho
);

create type public.match_status as enum ('scheduled', 'live', 'delayed', 'completed', 'cancelled', 'walkover');

create type public.match_stage as enum (
  'league', 'group', 'swiss',
  'round_of_32', 'round_of_16', 'quarter_final', 'semi_final', 'third_place', 'final',
  'heat', 'semi', 'event_final'
);

create type public.gender as enum ('men', 'women', 'mixed', 'open');
create type public.entry_format as enum ('team', 'singles', 'doubles', 'individual');
create type public.competition_format as enum ('league_knockout', 'knockout', 'league', 'heats', 'swiss');
create type public.poll_kind as enum ('winner', 'mvp', 'general');
create type public.media_kind as enum ('photo', 'video');
create type public.post_kind as enum ('announcement', 'news');

-- ---------- reference data -------------------------------------------
create table public.fest_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'Arena',
  edition text,
  tagline text,
  starts_on date,
  ends_on date,
  registration_open boolean not null default false,
  registration_url text,
  registration_info text,
  rulebook_url text,
  updated_at timestamptz not null default now()
);

create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_name text not null unique,
  city text,
  color text not null default '#f97316',
  logo_url text,
  created_at timestamptz not null default now()
);

create table public.sports (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  scoring_template public.scoring_template not null,
  -- template configuration, e.g. {"points":{"win":3,"draw":1,"loss":0},"period_minutes":35,"periods":2}
  config jsonb not null default '{}'::jsonb,
  icon text not null default 'trophy',
  color text not null default '#f97316',
  is_team_sport boolean not null default true,
  championship_weight numeric not null default 1 check (championship_weight >= 0),
  rules_md text,
  rulebook_url text,
  sort_order int not null default 100,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  sport_id uuid not null references public.sports(id) on delete cascade,
  name text not null,                       -- "Men", "Women's Doubles", "100m Men", "-74 kg"
  gender public.gender not null default 'open',
  entry_format public.entry_format not null default 'team',
  competition_format public.competition_format not null default 'league_knockout',
  scoring_template public.scoring_template, -- overrides the sport's template (athletics field vs track)
  config jsonb not null default '{}'::jsonb, -- merged over sports.config
  sort_order int not null default 100,
  unique (sport_id, name)
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_name text,
  kind text,                    -- ground, court, pool, hall, track
  description text,
  directions text,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  seed int,
  group_name text,
  created_at timestamptz not null default now(),
  unique (category_id, name)
);
create index teams_college_idx on public.teams(college_id);
create index teams_category_idx on public.teams(category_id);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  full_name text not null,
  gender public.gender,
  photo_url text,
  created_at timestamptz not null default now()
);
create index players_college_idx on public.players(college_id);
create index players_name_trgm on public.players using gin (full_name gin_trgm_ops);

create table public.team_players (
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  jersey_no int,
  position text,
  is_captain boolean not null default false,
  primary key (team_id, player_id)
);
create index team_players_player_idx on public.team_players(player_id);

-- ---------- matches ---------------------------------------------------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  stage public.match_stage not null default 'league',
  group_name text,
  round_no int,
  bracket_position int,               -- order inside a knockout round (1-based)
  title text,                          -- "Heat 2", "Round 3", "Final"
  home_team_id uuid references public.teams(id) on delete set null,
  away_team_id uuid references public.teams(id) on delete set null,
  venue_id uuid references public.venues(id) on delete set null,
  scheduled_at timestamptz not null,
  status public.match_status not null default 'scheduled',
  status_note text,                    -- "Rain delay", "Walkover: team did not report"
  started_at timestamptz,
  ended_at timestamptz,
  home_score numeric,                  -- primary numeric result (goals, runs, sets, frames, board points)
  away_score numeric,
  winner_team_id uuid references public.teams(id) on delete set null,
  is_draw boolean not null default false,
  result_summary text,
  score jsonb not null default '{}'::jsonb,   -- template state + display strings
  clock jsonb not null default '{}'::jsonb,   -- {"running":true,"period":2,"base_seconds":1200,"started_at":"..."}
  next_match_id uuid references public.matches(id) on delete set null,
  next_match_slot text check (next_match_slot in ('home', 'away')),
  loser_next_match_id uuid references public.matches(id) on delete set null,
  loser_next_match_slot text check (loser_next_match_slot in ('home', 'away')),
  stream_url text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (home_team_id is null or away_team_id is null or home_team_id <> away_team_id)
);
create index matches_category_idx on public.matches(category_id);
create index matches_status_idx on public.matches(status, scheduled_at);
create index matches_scheduled_idx on public.matches(scheduled_at);
create index matches_home_idx on public.matches(home_team_id);
create index matches_away_idx on public.matches(away_team_id);
create index matches_venue_idx on public.matches(venue_id);

-- Multi-competitor events (heats, finals, lifting flights, chess Swiss is head-to-head)
create table public.match_participants (
  match_id uuid not null references public.matches(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  lane int,
  result numeric,                       -- seconds for race, metres for field, kg total for lifting
  result_display text,
  position int,
  qualified boolean not null default false,
  details jsonb not null default '{}'::jsonb,  -- lifting attempts, splits, wind, etc.
  updated_at timestamptz not null default now(),
  primary key (match_id, team_id)
);
create index match_participants_team_idx on public.match_participants(team_id);

create table public.match_events (
  id bigint generated always as identity primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  type text not null,                   -- 'goal', 'card', 'run', 'wicket', 'point', 'period_end', ...
  side text check (side in ('home', 'away')),
  player_id uuid references public.players(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  period int,
  clock_seconds int,
  description text,
  is_key boolean not null default false,  -- key moment: triggers push alerts
  undone boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index match_events_match_idx on public.match_events(match_id, id);

-- Mirrors auth.users. Role tables reference this (not auth.users) so the API can join to emails.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.match_scorers (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (match_id, user_id)
);
create index match_scorers_user_idx on public.match_scorers(user_id);

-- ---------- derived tables -------------------------------------------
create table public.standings (
  category_id uuid not null references public.categories(id) on delete cascade,
  group_name text not null default '',
  team_id uuid not null references public.teams(id) on delete cascade,
  played int not null default 0,
  won int not null default 0,
  drawn int not null default 0,
  lost int not null default 0,
  score_for numeric not null default 0,
  score_against numeric not null default 0,
  points numeric not null default 0,
  rank int,
  form text[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (category_id, group_name, team_id)
);

create table public.category_placements (
  category_id uuid not null references public.categories(id) on delete cascade,
  position int not null check (position between 1 and 3),
  team_id uuid not null references public.teams(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete cascade,
  primary key (category_id, team_id)
);
create index category_placements_college_idx on public.category_placements(college_id);

create table public.championship_points (
  position int primary key check (position between 1 and 8),
  points numeric not null check (points >= 0),
  label text
);

-- ---------- engagement -----------------------------------------------
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  kind public.poll_kind not null default 'winner',
  question text not null,
  match_id uuid references public.matches(id) on delete cascade,
  sport_id uuid references public.sports(id) on delete cascade,
  is_open boolean not null default true,
  is_hidden boolean not null default false,
  closes_at timestamptz,
  created_at timestamptz not null default now()
);
create index polls_match_idx on public.polls(match_id);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.polls(id) on delete cascade,
  label text not null,
  team_id uuid references public.teams(id) on delete cascade,
  player_id uuid references public.players(id) on delete cascade,
  votes int not null default 0,
  sort_order int not null default 0
);
create index poll_options_poll_idx on public.poll_options(poll_id);

create table public.poll_votes (
  poll_id uuid not null references public.polls(id) on delete cascade,
  option_id uuid not null references public.poll_options(id) on delete cascade,
  voter_key text not null,              -- hashed device id or auth uid
  created_at timestamptz not null default now(),
  primary key (poll_id, voter_key)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  kind public.post_kind not null default 'announcement',
  title text not null,
  body text,
  cover_url text,
  sport_id uuid references public.sports(id) on delete set null,
  is_ticker boolean not null default false,
  is_pinned boolean not null default false,
  published boolean not null default true,
  published_at timestamptz not null default now(),
  author_id uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index posts_published_idx on public.posts(published, published_at desc);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  kind public.media_kind not null default 'photo',
  url text not null,
  thumb_url text,
  caption text,
  match_id uuid references public.matches(id) on delete set null,
  sport_id uuid references public.sports(id) on delete set null,
  fest_day int,
  is_highlight boolean not null default false,
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index media_match_idx on public.media(match_id);

create table public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier text not null default 'partner',  -- title, gold, silver, partner
  logo_url text,
  website text,
  sort_order int not null default 100,
  active boolean not null default true
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  sport_id uuid references public.sports(id) on delete set null,
  phone text,
  email text,
  sort_order int not null default 100
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  sort_order int not null default 100
);

-- ---------- users, roles, push ---------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  sport_id uuid references public.sports(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((role = 'sport_coordinator') = (sport_id is not null))
);
create unique index user_roles_unique on public.user_roles(user_id, role, coalesce(sport_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table public.follows (
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  target_type text not null check (target_type in ('college', 'sport', 'team')),
  target_id uuid not null,
  primary key (subscription_id, target_type, target_id)
);
create index follows_target_idx on public.follows(target_type, target_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text,
  action text not null,
  actor uuid default auth.uid(),
  old_data jsonb,
  new_data jsonb,
  note text,
  created_at timestamptz not null default now()
);
create index audit_log_row_idx on public.audit_log(table_name, row_id);
create index audit_log_created_idx on public.audit_log(created_at desc);
