import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { beforeAll, describe, expect, it } from "vitest";
import { makeDraw, type DrawTeam } from "@/lib/fixtures/draw";
import { schedule } from "@/lib/fixtures/schedule";
import { ScoreSync, type ScoringState, type SyncReply, type SyncRequest } from "@/lib/scoring/sync";
import type { Match } from "@/lib/types";

/* Runs the real migrations in an in-memory Postgres, with the few things Supabase adds stubbed out. */
const SUPABASE = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  create publication supabase_realtime;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid, bucket_id text);`;

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const as = async <T>(uid: string, fn: () => Promise<T>): Promise<T> => {
  await db.exec(`set request.uid = '${uid}'; set role authenticated`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role; reset request.uid");
  }
};

const scorer = randomUUID();
const stranger = randomUUID();
const coordinator = randomUUID();
let category: string;
let teams: DrawTeam[];
let venue: string;

beforeAll(async () => {
  db = new PGlite({ extensions: { pg_trgm, pgcrypto } });
  await db.exec(SUPABASE);
  const dir = path.resolve(__dirname, "../supabase/migrations");
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(path.join(dir, f), "utf8"));
  for (const [id, email] of [[scorer, "scorer@test"], [stranger, "stranger@test"], [coordinator, "coordinator@test"]]) {
    await q("insert into auth.users values ($1, $2, '{}')", [id, email]);
  }
  const [sport] = await q<{ id: string }>("insert into sports (slug, name, scoring_template) values ('football', 'Football', 'goals') returning id");
  [{ id: category }] = await q<{ id: string }>("insert into categories (sport_id, name) values ($1, 'Boys') returning id", [sport.id]);
  [{ id: venue }] = await q<{ id: string }>("insert into venues (name) values ('Ground') returning id");
  for (let i = 1; i <= 8; i++) {
    await q("with c as (insert into colleges (name, short_name) values ($1, $1) returning id) insert into teams (college_id, category_id, name, seed) select id, $2, $1, $3 from c", [`T${i}`, category, i]);
  }
  teams = await q<DrawTeam & Record<string, unknown>>("select id, name, seed, group_name from teams order by seed");
  await q("insert into user_roles (user_id, role, sport_id) values ($1, 'sport_coordinator', $2)", [coordinator, sport.id]);
  await q("insert into user_roles (user_id, role) values ($1, 'scorer')", [scorer]);
}, 60_000);

describe("apply_score_ops", () => {
  let match: Match;
  const post = (uid: string) => (r: SyncRequest) =>
    as(uid, async () => (await q<{ r: SyncReply }>("select apply_score_ops($1, $2, $3, $4, $5, $6) r", [match.id, r.rev, JSON.stringify(r.ops), r.score && JSON.stringify(r.score), r.home, r.away]))[0].r);
  const state = () => as(scorer, async () => (await q<{ s: ScoringState }>("select scoring_state($1) s", [match.id]))[0].s);
  const ctx = { homeName: "T1", awayName: "T2", playerName: () => null };
  const homeScore = async () => Number((await q<{ home_score: string }>("select home_score from matches where id = $1", [match.id]))[0].home_score);
  const note = () => ({ kind: "event" as const, id: randomUUID(), at: new Date().toISOString(), type: "note", side: null, player_id: null, payload: {}, period: null, clock_seconds: null, description: "", is_key: false });

  beforeAll(async () => {
    const [row] = await q("insert into matches (category_id, home_team_id, away_team_id, scheduled_at, status) values ($1, $2, $3, now(), 'live') returning *", [category, teams[0].id, teams[1].id]);
    match = { ...row, category: { scoring_template: "goals", config: {}, sport: { scoring_template: "goals", config: {} } } } as unknown as Match;
    await q("insert into match_scorers values ($1, $2)", [match.id, scorer]);
  });

  it("keeps both scorers' goals and undoes across phones", async () => {
    const s = await state();
    const a = new ScoreSync(match, s, ctx, post(scorer));
    const b = new ScoreSync(match, s, ctx, post(scorer));
    a.tap({ type: "goal", side: "home" });
    await a.flush();
    b.tap({ type: "goal", side: "home" });
    await b.flush();
    expect(await homeScore()).toBe(2);
    a.undoLast();
    await a.flush();
    expect(await homeScore()).toBe(1);
  });
  it("refuses a repeat, a stranger and a finished match", async () => {
    const req = { rev: (await state()).rev, ops: [note()], score: null, home: null, away: null };
    expect((await post(scorer)(req)).result).toBe("ok");
    expect((await post(scorer)(req)).result).toBe("conflict");
    await expect(post(stranger)(req)).rejects.toThrow(/not assigned/);
    await q("update matches set status = 'completed' where id = $1", [match.id]);
    expect((await post(scorer)({ ...req, rev: (await state()).rev, ops: [note()] })).result).toBe("closed");
  });
});

describe("create_fixtures", () => {
  it("creates a draw that feeds the bracket, and only for the sport's coordinator", async () => {
    await q("delete from matches");
    const draw = makeDraw(teams, { format: "league_knockout", groups: 2, advance: 2, thirdPlace: true, keepGroups: false, draw: 1 });
    const plan = schedule(draw.matches, { from: "2027-02-06", to: "2027-02-09", dayStart: "09:00", dayEnd: "19:00", minutes: 90, gap: 15, rest: 60, venues: [{ id: venue, capacity: 1 }] }, [], new Map());
    const ids = new Map(plan.map((m) => [m.key, randomUUID()]));
    const rows = plan.map((m) => ({
      id: ids.get(m.key), stage: m.stage, group_name: m.group_name, title: m.title, home_team_id: m.home, away_team_id: m.away, home_source: m.home_source, away_source: m.away_source,
      venue_id: m.venue_id, scheduled_at: new Date(m.start).toISOString(), duration_minutes: 90,
      next_match_id: m.next && ids.get(m.next.key), next_match_slot: m.next?.slot ?? null, loser_next_match_id: m.loserNext && ids.get(m.loserNext.key), loser_next_match_slot: m.loserNext?.slot ?? null,
    }));
    const create = (uid: string, replace: boolean) =>
      as(uid, async () => (await q<{ n: number }>("select create_fixtures($1, 'league_knockout', $2, $3, $4) n", [category, JSON.stringify(draw.groups), JSON.stringify(rows), replace]))[0].n);

    await expect(create(scorer, false)).rejects.toThrow(/do not manage/);
    expect(await create(coordinator, false)).toBe(16);
    await expect(create(coordinator, false)).rejects.toThrow(/already has fixtures/);
    expect(await create(coordinator, true)).toBe(16);
    expect(await q("select count(*)::int n, count(distinct group_name)::int g from standings")).toEqual([{ n: 8, g: 2 }]);

    const [semi] = await q<{ id: string }>("select id from matches where stage = 'semi_final' order by bracket_position limit 1");
    await q("update matches set home_team_id = $2, away_team_id = $3 where id = $1", [semi.id, teams[0].id, teams[1].id]);
    await q("update matches set status = 'completed', winner_team_id = $2 where id = $1", [semi.id, teams[0].id]);
    expect(await q("select home_team_id from matches where stage = 'final'")).toEqual([{ home_team_id: teams[0].id }]);
    expect(await q("select home_team_id from matches where stage = 'third_place'")).toEqual([{ home_team_id: teams[1].id }]);
    await expect(create(coordinator, true)).rejects.toThrow(/already started/);
  });
});

describe("top_performers", () => {
  it("adds up goals past 1000 rows, without own or undone goals", async () => {
    const [m] = await q<{ id: string }>("insert into matches (category_id, home_team_id, away_team_id, scheduled_at) values ($1, $2, $3, now()) returning id", [category, teams[0].id, teams[1].id]);
    const [p] = await q<{ id: string }>("insert into players (college_id, full_name) select college_id, 'Pat' from teams where id = $1 returning id", [teams[0].id]);
    await q("insert into match_events (match_id, type, player_id) select $1, 'goal', $2 from generate_series(1, 1200)", [m.id, p.id]);
    await q("insert into match_events (match_id, type, player_id, undone) values ($1, 'goal', $2, true)", [m.id, p.id]);
    await q(`insert into match_events (match_id, type, player_id, payload) values ($1, 'goal', $2, '{"kind":"own_goal"}')`, [m.id, p.id]);
    const rows = await q("select full_name, value::int from top_performers((select sport_id from categories where id = $1), 'goal', 8)", [category]);
    expect(rows).toEqual([{ full_name: "Pat", value: 1200 }]);
  });
});

describe("security", () => {
  const asRole = async <T>(role: string, fn: () => Promise<T>): Promise<T> => {
    await db.exec(`set role ${role}`);
    try {
      return await fn();
    } finally {
      await db.exec("reset role");
    }
  };

  it("lets only the server cast votes, once per device", async () => {
    const [poll] = await q<{ id: string }>("insert into polls (question) values ('MVP?') returning id");
    const [opt] = await q<{ id: string }>("insert into poll_options (poll_id, label) values ($1, 'Pat') returning id", [poll.id]);
    await expect(asRole("anon", () => q("select cast_vote($1, 'device-123456')", [opt.id]))).rejects.toThrow(/permission denied/);
    await expect(as(stranger, () => q("select cast_vote($1, 'device-123456')", [opt.id]))).rejects.toThrow(/permission denied/);
    const vote = () => asRole("service_role", () => q<{ ok: boolean }>("select cast_vote($1, 'device-123456') as ok", [opt.id]));
    expect(await vote()).toEqual([{ ok: true }]);
    expect(await vote()).toEqual([{ ok: false }]);
    expect(await q("select votes from poll_options where id = $1", [opt.id])).toEqual([{ votes: 1 }]);
  });

  it("counts hits per window and keeps the table from the public", async () => {
    const hit = () => asRole("service_role", () => q<{ ok: boolean }>("select hit_rate_limit('test', '10.0.0.1', 2, 60) as ok"));
    expect([(await hit())[0].ok, (await hit())[0].ok, (await hit())[0].ok]).toEqual([true, true, false]);
    await expect(asRole("anon", () => q("select hit_rate_limit('test', 'x', 100, 60)"))).rejects.toThrow(/permission denied/);
    await expect(as(stranger, () => q("select * from rate_limits"))).rejects.toThrow(/permission denied/);
  });

  it("refuses links that could run code", async () => {
    const save = (url: string) => q("update fest_settings set registration_url = $1 where id = 1", [url]);
    await q("insert into fest_settings (id, name) values (1, 'Arena') on conflict (id) do nothing");
    await expect(save("javascript:alert(1)")).rejects.toThrow(/fest_settings_registration_url_link/);
    await expect(save("data:text/html,<script>alert(1)</script>")).rejects.toThrow(/link/);
    await expect(save("//evil.example")).rejects.toThrow(/link/);
    await save("https://example.com/register");
    await save("/rules");
  });

  it("shows coordinators the audit log of their own sport only", async () => {
    const [other] = await q<{ id: string }>("insert into sports (slug, name, scoring_template) values ('chess', 'Chess', 'chess') returning id");
    const [otherCat] = await q<{ id: string }>("insert into categories (sport_id, name) values ($1, 'Open') returning id", [other.id]);
    const [mine] = await q<{ id: string }>("insert into matches (category_id, scheduled_at, title) values ($1, now(), 'mine') returning id", [category]);
    const [theirs] = await q<{ id: string }>("insert into matches (category_id, scheduled_at, title) values ($1, now(), 'theirs') returning id", [otherCat.id]);
    const seen = await as(coordinator, () => q<{ row_id: string }>("select row_id from audit_log where table_name = 'matches' and row_id = any($1)", [[mine.id, theirs.id]]));
    expect(seen.map((r) => r.row_id)).toEqual([mine.id]);
  });
});
