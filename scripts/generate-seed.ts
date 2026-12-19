/**
 * Generates supabase/seed.sql: 15 colleges, every sport and category, squads, venues,
 * a full fixture list across four fest days (with completed results, live matches and
 * upcoming fixtures), polls, posts, sponsors, contacts and FAQs.
 *
 * Scores are produced by simulating events through the real scoring engines, so the seed
 * is always consistent with what the scorer UI would produce.
 *
 *   npm run seed:generate
 *
 * Timestamps are SQL expressions relative to now(), so live demo matches are live
 * whenever you run `supabase db reset`.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { ENGINES, describeEvent, type ScoreEvent, type ScoringTemplate, type Side } from "../lib/scoring";
import type { CricketState } from "../lib/scoring/cricket";
import { formatResult, liftTotal, rank, type Attempt, type LiftDetails } from "../lib/scoring/individual";
import { COLLEGES, FIRST_M, FIRST_W, LAST, SPORTS, VENUES, type SportSeed } from "./seed-data";

// ---------- deterministic helpers ------------------------------------------
const uuid = (key: string) => {
  const h = createHash("sha1").update(`arena:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

let seed = 20261219;
const rand = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
const shuffle = <T,>(xs: T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (v instanceof Raw) return v.sql;
  if (typeof v === "object") return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
  return `'${String(v).replace(/'/g, "''")}'`;
};
class Raw {
  constructor(public sql: string) {}
}
const raw = (s: string) => new Raw(s);

const rows: Record<string, { cols: string[]; values: unknown[][] }> = {};
const insert = (table: string, obj: Record<string, unknown>) => {
  const t = (rows[table] ??= { cols: Object.keys(obj), values: [] });
  t.values.push(t.cols.map((c) => obj[c]));
};

// ---------- time expressions -----------------------------------------------
const IST_DAY = (offset: number, hhmm: string) =>
  raw(`(((now() at time zone 'Asia/Kolkata')::date + ${offset}) + time '${hhmm}') at time zone 'Asia/Kolkata'`);
const REL = (minutes: number) => raw(`now() + interval '${Math.round(minutes)} minutes'`);
const plusSeconds = (ts: Raw, s: number) => raw(`(${ts.sql}) + interval '${Math.round(s)} seconds'`);
const hhmm = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

// ---------- reference data -------------------------------------------------
insert("fest_settings", {
  id: 1,
  name: "Arena",
  edition: "Arena 2027",
  tagline: "South India's largest sports festival, at BITS Pilani, Hyderabad Campus.",
  starts_on: raw("(now() at time zone 'Asia/Kolkata')::date - 1"),
  ends_on: raw("(now() at time zone 'Asia/Kolkata')::date + 2"),
  registration_open: true,
  registration_url: "https://example.com/arena-registration",
  registration_info:
    "Arena is contested by college contingents: register your college's teams through your sports secretary. Accommodation on campus is first come, first served. Entry fees are per event and are announced with registrations (for reference, Arena 2019 fees ranged from ₹50 for athletics to ₹7,500 for cricket). Questions: arena@hyderabad.bits-pilani.ac.in.",
  rulebook_url: null,
});

const colleges = COLLEGES.map((c) => ({ ...c, id: uuid(`college:${c.short}`) }));
for (const c of colleges) insert("colleges", { id: c.id, name: c.name, short_name: c.short, city: c.city, color: c.color });

const venues = Object.fromEntries(VENUES.map((v) => [v.key, { ...v, id: uuid(`venue:${v.key}`) }]));
for (const v of Object.values(venues))
  insert("venues", { id: v.id, name: v.name, short_name: v.short, kind: v.kind, description: null, directions: v.directions, lat: v.lat, lng: v.lng });

[[1, 10, "Gold"], [2, 6, "Silver"], [3, 4, "Bronze"]].forEach(([position, points, label]) =>
  insert("championship_points", { position, points, label }));

// ---------- players --------------------------------------------------------
const usedNames = new Set<string>();
const playerName = (gender: "men" | "women") => {
  for (;;) {
    const n = `${pick(gender === "women" ? FIRST_W : FIRST_M)} ${pick(LAST)}`;
    if (!usedNames.has(n) || usedNames.size > 600) {
      usedNames.add(n);
      return n;
    }
  }
};
const players = new Map<string, { id: string; name: string; college: string }>();
const newPlayer = (collegeId: string, gender: "men" | "women", key: string) => {
  const id = uuid(`player:${key}`);
  const name = playerName(gender);
  players.set(id, { id, name, college: collegeId });
  insert("players", { id, college_id: collegeId, full_name: name, gender });
  return id;
};

// ---------- fixtures --------------------------------------------------------
type Team = { id: string; name: string; college: (typeof colleges)[number]; squad: string[] };
type Timing = { at: Raw; status: "scheduled" | "live" | "completed"; liveMinutes?: number };

const LIVE = new Set(["cricket/Boys", "football/Boys", "basketball/Boys", "volleyball/Boys", "badminton/Boys", "kabaddi/Boys", "frisbee/Mixed", "snooker/Open"]);

let slot = 0;
const day = (d: number, i: number): Timing => ({ at: IST_DAY(d - 2, hhmm(8 * 60 + ((slot + i) % 11) * 60)), status: d < 2 ? "completed" : "scheduled" });
const earlierToday = (i: number): Timing => ({ at: REL(-300 + i * 70), status: "completed" });
const liveNow = (mins: number): Timing => ({ at: REL(-mins), status: "live", liveMinutes: mins });
const soon = (i: number): Timing => ({ at: REL(25 + i * 55), status: "scheduled" });

let matchNo = 0;
const liveMatches: { id: string; home: Team; away: Team; sport: SportSeed }[] = [];

function simulate(template: ScoringTemplate, config: Record<string, unknown>, home: Team, away: Team, knockout: boolean): ScoreEvent[] {
  const evs: ScoreEvent[] = [];
  const strength = 0.35 + rand() * 0.3; // probability-ish edge for home
  const sideOf = (): Side => (rand() < strength + 0.15 ? "home" : "away");
  const sq = (s: Side) => (s === "home" ? home.squad : away.squad);
  switch (template) {
    case "goals": {
      const periods = Number(config.periods ?? 2);
      const len = Number(config.period_minutes ?? 35) * 60;
      for (let p = 1; p <= periods; p++) {
        evs.push({ type: "period_start", period: p, clock_seconds: (p - 1) * len });
        const n = int(0, 2);
        const times = Array.from({ length: n + (rand() < 0.3 ? 1 : 0) }, () => int(60, len - 30)).sort((a, b) => a - b);
        for (const t of times) {
          const side = sideOf();
          if (rand() < 0.15) evs.push({ type: "card", side, player_id: pick(sq(side).slice(0, 11)), period: p, clock_seconds: (p - 1) * len + t - 20, payload: { color: rand() < 0.85 ? (config.periods === 4 ? "green" : "yellow") : "red" } });
          evs.push({ type: "goal", side, player_id: pick(sq(side).slice(1, 11)), period: p, clock_seconds: (p - 1) * len + t, payload: { kind: rand() < 0.1 ? "penalty" : "open_play" } });
        }
        evs.push({ type: "period_end", period: p, clock_seconds: p * len });
      }
      const goalsH = evs.filter((e) => e.type === "goal" && e.side === "home").length;
      const goalsA = evs.filter((e) => e.type === "goal" && e.side === "away").length;
      if (knockout && goalsH === goalsA) {
        let h = 0, a = 0;
        for (let k = 0; k < 20; k++) {
          const hs = rand() < 0.75, as = rand() < 0.72;
          evs.push({ type: "shootout_kick", side: "home", player_id: sq("home")[k % 11], payload: { scored: hs } });
          evs.push({ type: "shootout_kick", side: "away", player_id: sq("away")[k % 11], payload: { scored: as } });
          h += +hs; a += +as;
          if (k >= 4 && h !== a) break;
        }
        if (h === a) evs.push({ type: "shootout_kick", side: "home", payload: { scored: true } }, { type: "shootout_kick", side: "away", payload: { scored: false } });
      }
      return evs;
    }
    case "basketball": {
      const qlen = 600;
      let p = 1;
      for (; p <= 4; p++) {
        evs.push({ type: "period_start", period: p, clock_seconds: (p - 1) * qlen });
        for (let k = 0; k < int(14, 22); k++) {
          const side = sideOf();
          const t = (p - 1) * qlen + Math.floor((k / 22) * qlen);
          if (rand() < 0.2) evs.push({ type: "foul", side, player_id: pick(sq(side).slice(0, 8)), period: p, clock_seconds: t });
          evs.push({ type: "points", side, player_id: pick(sq(side).slice(0, 8)), period: p, clock_seconds: t + 5, payload: { value: pick([2, 2, 2, 3, 1]) } });
        }
        evs.push({ type: "period_end", period: p, clock_seconds: p * qlen });
      }
      const tot = (s: Side) => evs.filter((e) => e.type === "points" && e.side === s).reduce((a, e) => a + Number(e.payload?.value), 0);
      if (tot("home") === tot("away")) evs.push({ type: "points", side: sideOf(), period: 5, clock_seconds: 2500, payload: { value: 2 } });
      return evs;
    }
    case "sets":
    case "tennis": {
      const engine = ENGINES[template]!;
      let st = engine.init(config);
      const p = 0.42 + rand() * 0.16;
      for (let k = 0; k < 600; k++) {
        const ev: ScoreEvent = { type: "point", side: rand() < p ? "home" : "away" };
        evs.push(ev);
        st = engine.apply(st, ev, config);
        if ((st as { finished: boolean }).finished) break;
      }
      return evs;
    }
    case "kabaddi": {
      for (let p = 1; p <= 2; p++) {
        evs.push({ type: "period_start", period: p, clock_seconds: (p - 1) * 1200 });
        for (let k = 0; k < int(14, 20); k++) {
          const side = sideOf();
          const kind = pick(["raid", "raid", "raid", "tackle", "tackle", "bonus", "extra"] as const);
          const value = kind === "raid" ? pick([1, 1, 1, 2, 3]) : kind === "tackle" ? pick([1, 1, 2]) : 1;
          evs.push({ type: "kabaddi_points", side, player_id: pick(sq(side).slice(0, 7)), period: p, clock_seconds: (p - 1) * 1200 + k * 60, payload: { kind, value } });
          if (rand() < 0.05) evs.push({ type: "kabaddi_points", side, period: p, clock_seconds: (p - 1) * 1200 + k * 60 + 10, payload: { kind: "all_out", value: 2 } });
        }
        evs.push({ type: "period_end", period: p, clock_seconds: p * 1200 });
      }
      return evs;
    }
    case "chess": {
      const boards = Number(config.boards ?? 4);
      for (let b = 1; b <= boards; b++) {
        const r = rand();
        evs.push({ type: "board_result", payload: { board: b, result: r < strength ? "1-0" : r < strength + 0.25 ? "½-½" : "0-1", home_player: players.get(home.squad[b - 1])?.name, away_player: players.get(away.squad[b - 1])?.name } });
      }
      return evs;
    }
    case "frames": {
      const engine = ENGINES.frames!;
      let st = engine.init(config);
      for (let f = 0; f < 9; f++) {
        let h = 0, a = 0;
        for (let k = 0; k < (config.unit === "Rubber" ? int(2, 3) : int(3, 7)); k++) {
          const side = sideOf();
          const value = config.unit === "Rubber" ? 1 : config.unit === "Board" ? int(1, 8) : config.unit === "Rack" ? 1 : int(4, 45);
          evs.push({ type: "frame_points", side, player_id: sq(side)[0], payload: { value } });
          if (side === "home") h += value; else a += value;
        }
        const ev: ScoreEvent = { type: "frame_won", side: h >= a ? "home" : "away" };
        evs.push(ev);
        st = evs.reduce((s, e) => engine.apply(s, e, config), engine.init(config));
        if ((st as { finished: boolean }).finished) break;
      }
      return evs;
    }
    case "points": {
      const target = config.target ? Number(config.target) : null;
      const periods = target ? 2 : 4;
      let h = 0, a = 0;
      for (let p = 1; p <= periods; p++) {
        evs.push({ type: "period_start", period: p, clock_seconds: (p - 1) * 900 });
        for (let k = 0; k < (target ? 9 : int(4, 9)); k++) {
          const side = sideOf();
          evs.push({ type: "score", side, player_id: pick(sq(side).slice(0, 9)), period: p, clock_seconds: (p - 1) * 900 + k * 90, payload: { value: 1 } });
          if (side === "home") h++; else a++;
          if (target && (h >= target || a >= target)) return evs;
        }
        evs.push({ type: "period_end", period: p, clock_seconds: p * 900 });
      }
      if (target) {
        while (h < target && a < target) {
          const side = sideOf();
          evs.push({ type: "score", side, period: 2, payload: { value: 1 } });
          if (side === "home") h++; else a++;
        }
      } else if (h === a) evs.push({ type: "score", side: sideOf(), period: periods, payload: { value: 1 } });
      return evs;
    }
    case "cricket": {
      const engine = ENGINES.cricket!;
      let st = engine.init(config) as CricketState;
      const push = (e: ScoreEvent) => {
        evs.push(e);
        st = engine.apply(st, e, config) as CricketState;
      };
      const bat = (side: Side) => sq(side);
      const bowlers = (side: Side) => sq(side).slice(6, 11);
      let next = 2;
      let inningsIdx = 0;
      push({ type: "toss", payload: { winner: "home", batting: "home" } });
      const setup = () => {
        const inn = st.innings[st.innings.length - 1];
        next = 2;
        push({ type: "set_batters", payload: { striker: bat(inn.batting)[0], non_striker: bat(inn.batting)[1] } });
        push({ type: "set_bowler", player_id: bowlers(inn.batting === "home" ? "away" : "home")[0] });
      };
      setup();
      let overNo = 0;
      for (let k = 0; k < 400 && !st.finished; k++) {
        const inn = st.innings[st.innings.length - 1];
        const r = rand();
        let payload: Record<string, unknown>;
        if (r < 0.05) payload = { runs: 0, wicket: { kind: pick(["bowled", "caught", "caught", "lbw", "run_out", "stumped"]), who: "striker" } };
        else if (r < 0.08) payload = { runs: 0, extra: "wd" };
        else if (r < 0.09) payload = { runs: int(0, 1), extra: "nb" };
        else if (r < 0.1) payload = { runs: 1, extra: "lb" };
        else payload = { runs: pick([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 4, 6]) };
        push({ type: "ball", period: st.innings.length, payload });
        if (st.finished) break;
        const now = st.innings[st.innings.length - 1];
        if (st.innings.length - 1 !== inningsIdx) {
          inningsIdx = st.innings.length - 1;
          overNo = 0;
          setup();
          continue;
        }
        if (payload.wicket && now.wickets < 10) push({ type: "new_batter", player_id: bat(inn.batting)[next++] ?? bat(inn.batting)[10] });
        if (!now.bowler) {
          overNo += 1;
          push({ type: "set_bowler", player_id: bowlers(inn.batting === "home" ? "away" : "home")[overNo % 5] });
        }
      }
      return evs;
    }
    default:
      return evs;
  }
}

function addMatch(opts: {
  sport: SportSeed;
  catKey: string;
  categoryId: string;
  template: ScoringTemplate;
  config: Record<string, unknown>;
  stage: string;
  title: string;
  group?: string;
  round?: number;
  bracket?: number;
  home: Team | null;
  away: Team | null;
  timing: Timing;
  knockout: boolean;
  next?: { id: string; slot: "home" | "away" };
  loserNext?: { id: string; slot: "home" | "away" };
  id?: string;
}) {
  const id = opts.id ?? uuid(`match:${opts.catKey}:${opts.stage}:${opts.title}`);
  matchNo++;
  const { home, away, timing, template, config } = opts;
  const base: Record<string, unknown> = {
    id,
    category_id: opts.categoryId,
    stage: opts.stage,
    group_name: opts.group ?? null,
    round_no: opts.round ?? null,
    bracket_position: opts.bracket ?? null,
    title: opts.title,
    home_team_id: home?.id ?? null,
    away_team_id: away?.id ?? null,
    venue_id: venues[opts.sport.venue].id,
    scheduled_at: timing.at,
    status: "scheduled",
    started_at: null,
    ended_at: null,
    home_score: null,
    away_score: null,
    winner_team_id: null,
    is_draw: false,
    result_summary: null,
    score: {},
    clock: {},
    next_match_id: opts.next?.id ?? null,
    next_match_slot: opts.next?.slot ?? null,
    loser_next_match_id: opts.loserNext?.id ?? null,
    loser_next_match_slot: opts.loserNext?.slot ?? null,
  };

  let winner: Team | null = null;
  if (home && away && timing.status !== "scheduled") {
    let evs = simulate(template, config, home, away, opts.knockout);
    const engine = ENGINES[template]!;
    if (timing.status === "live") {
      evs = evs.slice(0, Math.max(1, Math.floor(evs.length * (0.35 + rand() * 0.3))));
      liveMatches.push({ id, home, away, sport: opts.sport });
    }
    const ctx = { homeName: home.name, awayName: away.name, playerName: (pid: string | null | undefined) => (pid ? players.get(pid)?.name ?? null : null) };
    let st = engine.init(config);
    const durationS = timing.status === "live" ? (timing.liveMinutes ?? 40) * 60 : 80 * 60;
    evs.forEach((ev, i) => {
      st = engine.apply(st, ev, config);
      const d = describeEvent(template, ev, ctx, st);
      insert("match_events", {
        match_id: id,
        type: ev.type,
        side: ev.side ?? null,
        player_id: ev.player_id ?? null,
        payload: ev.payload ?? {},
        period: ev.period ?? null,
        clock_seconds: ev.clock_seconds ?? null,
        description: d.text,
        is_key: d.isKey,
        created_at: plusSeconds(timing.at, ((i + 1) / (evs.length + 1)) * durationS),
      });
    });
    const display = engine.display(st, config);
    const [hs, as] = engine.totals(st);
    Object.assign(base, {
      status: timing.status,
      started_at: timing.at,
      home_score: hs,
      away_score: as,
      score: { state: st, display },
    });
    if (timing.status === "completed") {
      const out = engine.outcome(st, config, ctx, true);
      winner = out?.winner === "home" ? home : out?.winner === "away" ? away : null;
      Object.assign(base, {
        ended_at: plusSeconds(timing.at, durationS),
        winner_team_id: winner?.id ?? null,
        is_draw: out?.draw ?? false,
        result_summary: out?.summary ?? null,
      });
    } else {
      const lastPeriod = [...evs].reverse().find((e) => e.period)?.period ?? 1;
      const lastClock = [...evs].reverse().find((e) => e.clock_seconds != null)?.clock_seconds ?? 0;
      base.clock = { running: template !== "cricket" && template !== "sets" && template !== "tennis" && template !== "frames", period: lastPeriod, base_seconds: lastClock, started_at: raw("to_jsonb(now())") };
    }
  }
  if (base.clock && typeof base.clock === "object" && !(base.clock instanceof Raw) && "started_at" in (base.clock as object)) {
    const c = base.clock as Record<string, unknown>;
    base.clock = raw(`jsonb_build_object('running', ${c.running}, 'period', ${c.period}, 'base_seconds', ${c.base_seconds}, 'started_at', now())`);
  }
  insert("matches", base);
  return { id, winner, loser: winner ? (winner === home ? away : home) : null };
}

// ---------- individual events -------------------------------------------------
function individualEvent(sport: SportSeed, catKey: string, categoryId: string, template: "race" | "field" | "lifting", base: number, entrants: Team[], progress: string) {
  const perf = () => (template === "race" ? +(base * (1 + rand() * 0.12)).toFixed(2) : +(base * (0.75 + rand() * 0.25)).toFixed(2));
  const lifting = (): LiftDetails => {
    const att = (start: number): Attempt[] => [0, 1, 2].map((k) => ({ kg: start + k * 7.5, good: rand() > 0.25 }));
    return { bodyweight: +(58 + rand() * 8).toFixed(1), squat: att(int(12, 18) * 10), bench: att(int(8, 11) * 10), deadlift: att(int(16, 22) * 10) };
  };
  const writeParticipants = (matchId: string, list: Team[], done: boolean, partial = false) => {
    const results = list.map((t, i) => {
      if (!done && !(partial && i < list.length / 2)) return { team: t, result: null as number | null, details: {} as LiftDetails | Record<string, never> };
      if (template === "lifting") {
        const d = lifting();
        return { team: t, result: liftTotal(d) || null, details: d };
      }
      return { team: t, result: perf(), details: {} };
    });
    const ranked = rank(results, template);
    ranked.forEach((r, i) =>
      insert("match_participants", {
        match_id: matchId,
        team_id: r.team.id,
        lane: i + 1,
        result: r.result,
        result_display: r.result == null ? null : formatResult(template, r.result),
        position: done ? r.position : null,
        qualified: false,
        details: r.details,
      }));
    return ranked.filter((r) => r.position != null).sort((a, b) => a.position! - b.position!);
  };
  const mk = (stage: string, title: string, timing: Timing) => {
    const id = uuid(`match:${catKey}:${stage}:${title}`);
    insert("matches", {
      id, category_id: categoryId, stage, group_name: null, round_no: null, bracket_position: null, title,
      home_team_id: null, away_team_id: null, venue_id: venues[sport.venue].id, scheduled_at: timing.at,
      status: timing.status, started_at: timing.status === "scheduled" ? null : timing.at,
      ended_at: timing.status === "completed" ? plusSeconds(timing.at, 600) : null,
      home_score: null, away_score: null, winner_team_id: null, is_draw: false, result_summary: null,
      score: {}, clock: {}, next_match_id: null, next_match_slot: null, loser_next_match_id: null, loser_next_match_slot: null,
    });
    return id;
  };

  const done = progress === "done";
  const ongoing = progress === "ongoing";
  if (template === "race") {
    const half = Math.ceil(entrants.length / 2);
    const heats = [entrants.slice(0, half), entrants.slice(half)];
    const finalists: Team[] = [];
    heats.forEach((h, i) => {
      const timing = done ? day(1, i) : ongoing ? earlierToday(i) : day(3, i);
      const id = mk("heat", `Heat ${i + 1}`, timing);
      const ranked = writeParticipants(id, h, timing.status === "completed");
      finalists.push(...ranked.slice(0, 3).map((r) => r.team));
    });
    const ft: Timing = done ? { at: REL(-200), status: "completed" } : ongoing ? soon(1) : day(4, 0);
    const fid = mk("event_final", "Final", ft);
    if (finalists.length) writeParticipants(fid, finalists, ft.status === "completed");
  } else {
    const ft = done ? { at: REL(-150), status: "completed" as const } : ongoing ? liveNow(20) : day(4, 1);
    const fid = mk("event_final", "Final", ft);
    writeParticipants(fid, entrants, ft.status === "completed", ft.status === "live");
  }
}

// ---------- build every sport ------------------------------------------------
for (const [si, sport] of SPORTS.entries()) {
  const sportId = uuid(`sport:${sport.slug}`);
  insert("sports", {
    id: sportId, slug: sport.slug, name: sport.name, scoring_template: sport.template, config: sport.config,
    icon: sport.icon, color: sport.color, is_team_sport: sport.team, championship_weight: sport.weight,
    rules_md: sport.rules, rulebook_url: null, sort_order: si * 10,
  });

  for (const [ci, cat] of sport.categories.entries()) {
    slot += 3;
    const catKey = `${sport.slug}/${cat.name}`;
    const categoryId = uuid(`category:${catKey}`);
    const template = (cat.template ?? sport.template) as ScoringTemplate;
    const config = { ...sport.config, ...(cat.config ?? {}) };
    insert("categories", {
      id: categoryId, sport_id: sportId, name: cat.name, gender: cat.gender, entry_format: cat.entry,
      competition_format: cat.format, scoring_template: cat.template ?? null, config: cat.config ?? {}, sort_order: ci * 10,
    });

    // entrants
    const n = cat.format === "heats" ? (template === "race" ? 12 : 10) : 8;
    const chosen = shuffle(colleges).slice(0, n);
    const genderFor = (k: number): "men" | "women" => (cat.gender === "women" ? "women" : cat.gender === "mixed" ? (k % 2 ? "women" : "men") : cat.gender === "open" ? (rand() < 0.3 ? "women" : "men") : "men");
    const squadSize = cat.entry === "doubles" ? 2 : cat.entry === "team" ? sport.squad : 1;
    const teams: Team[] = chosen.map((college, ti) => {
      const id = uuid(`team:${catKey}:${college.short}`);
      const squad = Array.from({ length: squadSize }, (_, k) => newPlayer(college.id, genderFor(k), `${catKey}:${college.short}:${k}`));
      const name =
        cat.entry === "team" ? college.short
          : cat.entry === "doubles" ? `${squad.map((p) => players.get(p)!.name.split(" ")[1]).join(" / ")} (${college.short})`
            : `${players.get(squad[0])!.name} (${college.short})`;
      const group = cat.format === "league_knockout" ? (ti < 4 ? "A" : "B") : null;
      insert("teams", { id, college_id: college.id, category_id: categoryId, name, seed: ti + 1, group_name: group });
      squad.forEach((pid, k) =>
        insert("team_players", { team_id: id, player_id: pid, jersey_no: cat.entry === "team" ? k + 1 : null, position: null, is_captain: k === 0 }));
      return { id, name, college, squad };
    });

    if (cat.format === "heats") {
      individualEvent(sport, catKey, categoryId, cat.template as "race" | "field" | "lifting", cat.base ?? 60, teams, cat.progress);
      continue;
    }

    const live = LIVE.has(catKey);
    const common = { sport, catKey, categoryId, template, config };
    const done = cat.progress === "done";
    const early = cat.progress === "early";

    if (cat.format === "swiss") {
      // circle-method pairings for 4 rounds
      const ids = [...teams];
      for (let r = 1; r <= 4; r++) {
        for (let b = 0; b < ids.length / 2; b++) {
          const h = ids[b], a = ids[ids.length - 1 - b];
          addMatch({ ...common, stage: "swiss", title: `Round ${r} · Table ${b + 1}`, round: r, home: h, away: a, timing: r <= 2 ? day(1, r * 2 + b) : earlierToday(r - 3 + b * 0.2), knockout: false });
        }
        ids.splice(1, 0, ids.pop()!);
      }
      continue;
    }

    // knockout skeleton ids
    const finalId = uuid(`match:${catKey}:final:Final`);
    const thirdId = uuid(`match:${catKey}:third_place:Bronze medal match`);
    const sfIds = [1, 2].map((k) => uuid(`match:${catKey}:semi_final:Semi-final ${k}`));

    let semiTeams: (Team | null)[][] = [[null, null], [null, null]];

    if (cat.format === "league_knockout") {
      const groups = { A: teams.slice(0, 4), B: teams.slice(4) };
      const rounds = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
      for (const [g, gt] of Object.entries(groups)) {
        rounds.forEach((pairs, r) =>
          pairs.forEach(([x, y], pi) => {
            let timing: Timing;
            if (r < 2) timing = day(1, r * 2 + pi + (g === "B" ? 4 : 0));
            else if (g === "A" && pi === 0) timing = live ? liveNow(cat.name === "Men" && sport.slug === "cricket" ? 70 : 35) : earlierToday(2);
            else if (g === "B" && pi === 0) timing = earlierToday(1);
            else timing = soon(g === "A" ? 0 : 2);
            addMatch({ ...common, stage: "group", title: `Group ${g} · Match ${r * 2 + pi + 1}`, group: g, round: r + 1, home: gt[x], away: gt[y], timing, knockout: false });
          }));
      }
      semiTeams = [[null, null], [null, null]];
    } else {
      // 8-entrant knockout with quarter-finals
      for (let k = 0; k < 4; k++) {
        const timing: Timing = done ? day(1, k) : early ? day(3, k) : k < 2 ? earlierToday(k) : k === 2 ? (live ? liveNow(30) : earlierToday(3)) : soon(k - 3);
        const res = addMatch({
          ...common, stage: "quarter_final", title: `Quarter-final ${k + 1}`, round: 1, bracket: k + 1,
          home: teams[k], away: teams[7 - k], timing, knockout: true,
          next: { id: sfIds[Math.floor(k / 2)], slot: k % 2 === 0 ? "home" : "away" },
        });
        semiTeams[Math.floor(k / 2)][k % 2] = res.winner;
      }
    }

    // semis, bronze, final
    const sfTiming = (k: number): Timing => (done ? { at: REL(-360 + k * 60), status: "completed" } : day(3, 6 + k));
    const sfRes = sfIds.map((id, k) =>
      addMatch({
        ...common, id, stage: "semi_final", title: `Semi-final ${k + 1}`, round: 2, bracket: k + 1,
        home: semiTeams[k][0], away: semiTeams[k][1], timing: semiTeams[k][0] && semiTeams[k][1] ? sfTiming(k) : day(3, 6 + k),
        knockout: true, next: { id: finalId, slot: k === 0 ? "home" : "away" }, loserNext: { id: thirdId, slot: k === 0 ? "home" : "away" },
      }));
    const ftTiming: Timing = done ? { at: REL(-180), status: "completed" } : day(4, 3);
    addMatch({ ...common, id: thirdId, stage: "third_place", title: "Bronze medal match", round: 3, bracket: 2, home: sfRes[0].loser, away: sfRes[1].loser, timing: done ? { at: REL(-240), status: "completed" } : day(4, 2), knockout: true });
    addMatch({ ...common, id: finalId, stage: "final", title: "Final", round: 3, bracket: 1, home: sfRes[0].winner, away: sfRes[1].winner, timing: ftTiming, knockout: true });
  }
}

// ---------- polls, posts, media, sponsors, contacts, FAQ -------------------------
for (const m of liveMatches) {
  const pollId = uuid(`poll:${m.id}`);
  insert("polls", { id: pollId, kind: "winner", question: `Who wins ${m.home.name} vs ${m.away.name}?`, match_id: m.id, sport_id: null, is_open: true });
  [m.home, m.away].forEach((t, i) =>
    insert("poll_options", { id: uuid(`poll-opt:${m.id}:${i}`), poll_id: pollId, label: t.name, team_id: t.id, player_id: null, votes: int(20, 180), sort_order: i }));
}
{
  const footballId = uuid("sport:football");
  const pollId = uuid("poll:mvp:football");
  insert("polls", { id: pollId, kind: "mvp", question: "Football MVP of the fest so far?", match_id: null, sport_id: footballId, is_open: true });
  const candidates = [...players.values()].filter((p) => p.name).slice(0, 400);
  const pool = shuffle(candidates).slice(0, 4);
  pool.forEach((p, i) => insert("poll_options", { id: uuid(`poll-opt:mvp:${i}`), poll_id: pollId, label: `${p.name} (${colleges.find((c) => c.id === p.college)?.short})`, team_id: null, player_id: p.id, votes: int(10, 90), sort_order: i }));
}

const posts = [
  { kind: "announcement", title: "Welcome to Arena! Report to the registration desk with your college ID and contingent list.", ticker: true, pinned: true },
  { kind: "announcement", title: "Live scores for every ground and court are on this site. Follow your college for alerts.", ticker: true },
  { kind: "announcement", title: "Free water and ORS at every venue. Stay hydrated!", ticker: true },
  { kind: "announcement", title: "Lost & found desk is at the Sports Complex reception.", ticker: true },
  {
    kind: "news",
    title: "Arena through the years",
    body: "Arena began in 2013 and has grown from a few hundred players into one of the biggest college sports meets in Telangana.\n\n- **2017:** more than 3,000 students from across the country took part.\n- **2018:** about 3,500 contenders. Visiting colleges included NIT Warangal, NIT Trichy, IIT Madras, IIT Kanpur, JNTU and Osmania University, and BITS Goa and Dubai came for the Inter-BITS events. The host campus won gold in chess, team table tennis and team tennis.\n- **2019:** a 24-team football tournament ended with the host campus beating IIIT Hyderabad in the final. IIITH had come through two penalty shoot-outs, against IARE in the quarter-final and BITS Goa in the semi-final.\n- **2025 (6–9 February):** Mahindra University's swimmers won 3 gold, 3 silver and 2 bronze.\n- **2026:** \"Shadows Rising\", with 20 sports from cricket to kho kho, skating and 8-ball pool.",
  },
  { kind: "news", title: "How the overall championship is scored", body: "Every gold earns 10 points, silver 6 and bronze 4. Team sports are weighted ×2. The super admin can change the table from the admin panel; the leaderboard updates instantly." },
  { kind: "news", title: "Demo data notice", body: "Fixtures, scores and player names on this site are generated demo data for testing. Sports, categories and participating colleges are based on past editions of Arena. Replace them with the real draw before the fest." },
];
posts.forEach((p, i) =>
  insert("posts", {
    id: uuid(`post:${i}`), kind: p.kind, title: p.title, body: p.body ?? null, cover_url: p.kind === "news" ? `https://picsum.photos/seed/arena-news-${i}/1200/630` : null,
    sport_id: null, is_ticker: p.ticker ?? false, is_pinned: p.pinned ?? false, published: true, published_at: REL(-30 * (i + 1)),
  }));

SPORTS.forEach((s, i) => {
  for (let k = 0; k < 3; k++)
    insert("media", {
      id: uuid(`media:${s.slug}:${k}`), kind: "photo", url: `https://picsum.photos/seed/arena-${s.slug}-${k}/1600/1067`,
      thumb_url: `https://picsum.photos/seed/arena-${s.slug}-${k}/480/320`, caption: `${s.name} action, day ${1 + (k % 2)}`,
      match_id: null, sport_id: uuid(`sport:${s.slug}`), fest_day: 1 + (k % 2), is_highlight: k === 0 && i % 3 === 0,
    });
});

[
  { name: "Title Sponsor", tier: "title" },
  { name: "Gold Partner", tier: "gold" },
  { name: "Silver Partner", tier: "silver" },
  { name: "Hydration Partner", tier: "partner" },
  { name: "Media Partner", tier: "partner" },
].forEach((s, i) => insert("sponsors", { id: uuid(`sponsor:${i}`), name: s.name, tier: s.tier, logo_url: null, website: null, sort_order: i, active: true }));

[
  { name: "Arena Organising Committee", role: "General queries · arena@hyderabad.bits-pilani.ac.in", phone: null },
  { name: "Sports Secretary", role: "Arena overall coordinator", phone: "+91 90000 00001" },
  { name: "Registrations Desk", role: "Registration and accommodation", phone: "+91 90000 00002" },
  { name: "Medical Room", role: "First aid, Sports Complex", phone: "+91 90000 00003" },
].forEach((c, i) => insert("contacts", { id: uuid(`contact:${i}`), name: c.name, role: c.role, sport_id: null, phone: c.phone, email: i === 0 ? "arena@hyderabad.bits-pilani.ac.in" : null, sort_order: i }));
SPORTS.forEach((s, i) =>
  insert("contacts", { id: uuid(`contact:sport:${s.slug}`), name: `${s.name} Coordinator`, role: `${s.name} coordinator`, sport_id: uuid(`sport:${s.slug}`), phone: `+91 90000 ${String(100 + i).padStart(5, "0")}`, email: null, sort_order: 100 + i }));

[
  ["Who can participate?", "Any bona fide student of a registered college, with a valid college ID and the signed eligibility form."],
  ["Is there accommodation?", "Yes. Shared hostel accommodation is available on campus for registered contingents. Register early; it fills up fast."],
  ["How do I get live alerts?", "Tap the bell on any college, sport or team page and allow notifications. On iPhone, add Arena to your Home Screen first."],
  ["Can I watch matches as a spectator?", "Absolutely. Entry is free for students with an ID. Check the venue map for directions."],
  ["Who decides disputes?", "The sport coordinator's decision is final on the field. Formal appeals go to the Arena organising committee within 30 minutes of the result."],
].forEach(([question, answer], i) => insert("faqs", { id: uuid(`faq:${i}`), question, answer, sort_order: i }));

// ---------- write SQL -----------------------------------------------------------------
const ORDER = [
  "fest_settings", "colleges", "venues", "championship_points", "sports", "categories", "players", "teams", "team_players",
  "matches", "match_participants", "match_events", "polls", "poll_options", "posts", "media", "sponsors", "contacts", "faqs",
];
let sql = `-- Arena seed data. GENERATED by scripts/generate-seed.ts — do not edit by hand.
-- ${COLLEGES.length} colleges, ${SPORTS.length} sports, ${matchNo} fixtures, ${liveMatches.length} live demo matches.
-- Timestamps are relative to now(), so the demo is always "live" right after a reset.

set session_replication_role = replica; -- skip triggers (audit, standings) during bulk load
begin;
`;
for (const table of ORDER) {
  const t = rows[table];
  if (!t) continue;
  // matches reference each other (next_match_id): load without FKs, fine under replica role
  for (let i = 0; i < t.values.length; i += 400) {
    const chunk = t.values.slice(i, i + 400);
    sql += `insert into public.${table} (${t.cols.join(", ")}) values\n${chunk.map((r) => `  (${r.map(q).join(", ")})`).join(",\n")};\n`;
  }
}
sql += `commit;
set session_replication_role = origin;

-- derive standings and podiums now that results are loaded
select public.recompute_standings(id) from public.categories;
select public.compute_placements(id) from public.categories;
`;

const out = path.join(__dirname, "..", "supabase", "seed.sql");
writeFileSync(out, sql);
console.log(`Wrote ${out}: ${matchNo} matches, ${liveMatches.length} live, ${players.size} players, ${(sql.length / 1024).toFixed(0)} KB`);
