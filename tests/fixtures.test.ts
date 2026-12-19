import { describe, expect, it } from "vitest";
import { findClashes, type Places, type Slot } from "@/lib/fixtures/clashes";
import { makeDraw, roundRobin, seedOrder, type DrawOptions, type DrawTeam } from "@/lib/fixtures/draw";
import { schedule, type ScheduleOptions } from "@/lib/fixtures/schedule";

const teams = (n: number, seeded = 0): DrawTeam[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i + 1}`, name: `Team ${String(i + 1).padStart(2, "0")}`, seed: i < seeded ? i + 1 : null, group_name: null }));
const opts = (o: Partial<DrawOptions>): DrawOptions => ({ format: "knockout", groups: 2, advance: 2, thirdPlace: true, keepGroups: false, draw: 7, ...o });
const when = (o: Partial<ScheduleOptions> = {}): ScheduleOptions => ({
  from: "2027-02-06", to: "2027-02-08", dayStart: "09:00", dayEnd: "18:00", minutes: 60, gap: 10, rest: 60, venues: [{ id: "v1", capacity: 1 }], ...o,
});

describe("draw", () => {
  it("plays every pair once, one match per team per round", () => {
    for (const n of [2, 3, 4, 5, 8]) {
      const ids = teams(n).map((t) => t.id);
      const rounds = roundRobin(ids);
      expect(new Set(rounds.flat().map((p) => [...p].sort().join()))).toHaveProperty("size", (n * (n - 1)) / 2);
      for (const r of rounds) expect(new Set(r.flat()).size).toBe(r.length * 2);
    }
  });
  it("keeps the top two seeds apart until the final", () => {
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });
  it("links every knockout size to one final, with byes for the top seeds", () => {
    for (let n = 2; n <= 32; n++) {
      const { matches } = makeDraw(teams(n, n), opts({ thirdPlace: false }));
      expect(matches).toHaveLength(n - 1);
      expect(matches.filter((m) => !m.next).map((m) => m.stage)).toEqual(["final"]);
      const entered = matches.flatMap((m) => [m.home, m.away]).filter(Boolean);
      expect(new Set(entered).size).toBe(n);
      expect(entered).toHaveLength(n);
      // each empty slot is fed by exactly one match
      const fed = matches.filter((m) => m.next).map((m) => `${m.next!.key}${m.next!.slot}`);
      expect(new Set(fed).size).toBe(fed.length);
      for (const m of matches) for (const s of ["home", "away"] as const) expect(Boolean(m[s])).toBe(!fed.includes(`${m.key}${s}`));
    }
  });
  it("sends semi-final losers to the bronze match", () => {
    const { matches } = makeDraw(teams(8), opts({}));
    const bronze = matches.find((m) => m.stage === "third_place")!;
    expect(matches.filter((m) => m.loserNext?.key === bronze.key).map((m) => m.stage)).toEqual(["semi_final", "semi_final"]);
  });
  it("draws groups, then pairs winners with runners-up from other groups", () => {
    for (const groups of [2, 3, 4]) {
      const { matches, groups: g } = makeDraw(teams(groups * 4, groups), opts({ format: "league_knockout", groups }));
      expect(new Set(["t1", "t2", "t3", "t4"].slice(0, groups).map((t) => g[t])).size).toBe(groups);
      expect(matches.filter((m) => m.stage === "group")).toHaveLength(groups * 6);
      const first = matches.filter((m) => m.home_source && m.away_source);
      expect(first.length).toBeGreaterThan(0);
      for (const m of first) expect(m.home_source![0]).not.toBe(m.away_source![0]);
      const sources = matches.flatMap((m) => [m.home_source, m.away_source]).filter(Boolean);
      expect(new Set(sources).size).toBe(groups * 2);
    }
  });
  it("repeats for the same draw number and changes with another", () => {
    const a = JSON.stringify(makeDraw(teams(8), opts({ draw: 1 })));
    expect(JSON.stringify(makeDraw(teams(8), opts({ draw: 1 })))).toBe(a);
    expect(JSON.stringify(makeDraw(teams(8), opts({ draw: 2 })))).not.toBe(a);
  });
});

const places: Places = { venues: new Map([["v1", { name: "Main Ground", capacity: 1 }], ["v2", { name: "Courts", capacity: 2 }]]), teamNames: new Map([["a", "A"]]), squads: new Map([["a", [{ id: "p", name: "Pat" }]], ["z", [{ id: "p", name: "Pat" }]]]) };
const slot = (id: string, hour: number, o: Partial<Slot> = {}): Slot => ({ id, label: id, venueId: null, start: hour * 3600_000, minutes: 60, teams: [], ...o });

describe("clashes", () => {
  it("flags a ground only beyond its capacity, and not back-to-back matches", () => {
    const at = (v: string, ...hours: number[]) => hours.map((h, i) => slot(`${v}${i}`, h, { venueId: v }));
    expect(findClashes(at("v1", 1, 1.5), places).map((c) => c.kind)).toEqual(["ground"]);
    expect(findClashes(at("v1", 1, 2), places)).toEqual([]);
    expect(findClashes(at("v2", 1, 1.5), places)).toEqual([]);
    expect(findClashes(at("v2", 1, 1.2, 1.5), places)).toHaveLength(1);
  });
  it("flags a team or a shared player booked twice", () => {
    expect(findClashes([slot("x", 1, { teams: ["a"] }), slot("y", 1.5, { teams: ["a"] })], places)).toMatchObject([{ kind: "team", what: "A" }]);
    expect(findClashes([slot("x", 1, { teams: ["a"] }), slot("y", 1.5, { teams: ["z"] })], places)).toMatchObject([{ kind: "player", what: "Pat" }]);
  });
  it("can look at one fixture only", () => {
    const s = [slot("x", 1, { venueId: "v1" }), slot("y", 1, { venueId: "v1" }), slot("q", 5, { teams: ["a"] })];
    expect(findClashes(s, places, new Set(["q"]))).toEqual([]);
    expect(findClashes(s, places, new Set(["x"]))).toHaveLength(1);
  });
});

describe("schedule", () => {
  const draw = makeDraw(teams(8), opts({ format: "league_knockout" })).matches;
  it("has no clashes, respects rest, hours and round order", () => {
    const o = when({ venues: [{ id: "v1", capacity: 1 }, { id: "v2", capacity: 2 }] });
    const taken = [slot("busy", 0, { venueId: "v1", start: Date.parse("2027-02-06T09:00:00+05:30"), minutes: 120 })];
    const out = schedule(draw, o, taken, new Map());
    expect(out).toHaveLength(draw.length);
    const slots = out.map((m) => slot(String(m.key), 0, { venueId: m.venue_id, start: m.start, minutes: 60, teams: [m.home, m.away].filter(Boolean) as string[] }));
    expect(findClashes([...slots, ...taken], places)).toEqual([]);
    for (const a of slots) for (const b of slots) if (a !== b && a.teams.some((t) => b.teams.includes(t))) expect(Math.abs(a.start - b.start)).toBeGreaterThanOrEqual(120 * 60_000);
    const start = new Map(out.map((m) => [m.key, m.start]));
    for (const m of out) if (m.next) expect(start.get(m.next.key)!).toBeGreaterThanOrEqual(m.start + 120 * 60_000);
    const groupEnd = Math.max(...out.filter((m) => m.stage === "group").map((m) => m.start));
    for (const m of out) if (m.home_source) expect(m.start).toBeGreaterThan(groupEnd);
    for (const m of out) {
      const hour = ((m.start / 3600_000 + 5.5) % 24 + 24) % 24;
      expect(hour).toBeGreaterThanOrEqual(9);
      expect(hour).toBeLessThanOrEqual(17);
    }
  });
  it("says so when the matches don't fit", () => {
    expect(() => schedule(draw, when({ to: "2027-02-06" }), [], new Map())).toThrow(/Only \d+ of \d+ matches fit/);
  });
});
