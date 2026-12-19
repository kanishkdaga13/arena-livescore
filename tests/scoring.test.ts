import { describe, expect, it } from "vitest";
import { ENGINES, replay, type ScoreEvent } from "@/lib/scoring";
import { clockLabel } from "@/components/match-clock";
import { cricket } from "@/lib/scoring/cricket";
import { parseTime, rank } from "@/lib/scoring/individual";

const ctx = { homeName: "Home", awayName: "Away", playerName: () => null };
const pts = (side: "home" | "away", n: number): ScoreEvent[] => Array.from({ length: n }, () => ({ type: "point", side }));

describe("sets", () => {
  it("wins a set at 25 by two and the match at two sets", () => {
    const cfg = { points_per_set: 25, sets_to_win: 2 };
    const r = replay("sets", cfg, [...pts("home", 24), ...pts("away", 24), ...pts("home", 2), ...pts("home", 25)])!;
    expect((r.state as { won: number[] }).won).toEqual([2, 0]);
    expect(ENGINES.sets!.outcome(r.state, cfg, ctx)?.winner).toBe("home");
  });
  it("respects a cap", () => {
    const r = replay("sets", { points_per_set: 21, cap: 30, sets_to_win: 2 }, [...Array.from({ length: 29 }, () => [...pts("home", 1), ...pts("away", 1)]).flat(), ...pts("away", 1)])!;
    expect(r.display.detail).toContain("29-30");
  });
});

describe("tennis", () => {
  it("handles deuce and advantage", () => {
    const r = replay("tennis", {}, [...pts("home", 3), ...pts("away", 3), ...pts("home", 1)])!;
    expect(r.display.homeSub).toBe("AD");
    const r2 = replay("tennis", {}, [...pts("home", 3), ...pts("away", 3), ...pts("home", 2)])!;
    expect((r2.state as { games: number[] }).games).toEqual([1, 0]);
  });
  it("plays a tiebreak at 6-6", () => {
    const game = (s: "home" | "away") => pts(s, 4);
    const evs: ScoreEvent[] = [];
    for (let i = 0; i < 6; i++) evs.push(...game("home"), ...game("away"));
    evs.push(...pts("home", 7));
    const r = replay("tennis", {}, evs)!;
    expect((r.state as { sets: number[][] }).sets[0]).toEqual([7, 6]);
  });
});

describe("cricket", () => {
  const cfg = { overs: 2, wickets: 10 };
  it("counts legal balls, extras and strike", () => {
    const evs: ScoreEvent[] = [
      { type: "set_batters", payload: { striker: "a", non_striker: "b" } },
      { type: "set_bowler", player_id: "x" },
      { type: "ball", payload: { runs: 1 } },
      { type: "ball", payload: { runs: 0, extra: "wd" } },
      { type: "ball", payload: { runs: 4 } },
    ];
    const r = replay("cricket", cfg, evs)!;
    const inn = (r.state as ReturnType<typeof cricket.init>).innings[0];
    expect(inn.runs).toBe(6);
    expect(inn.balls).toBe(2);
    expect(inn.batters.b.runs).toBe(4);
    expect(inn.striker).toBe("b");
    expect(inn.bowlers.x.runs).toBe(6);
  });
  it("closes the innings after the overs and decides the chase", () => {
    const six = Array.from({ length: 12 }, () => ({ type: "ball", payload: { runs: 1 } }));
    const chase = Array.from({ length: 4 }, () => ({ type: "ball", payload: { runs: 4 } }));
    const r = replay("cricket", cfg, [...six, ...chase])!;
    const s = r.state as ReturnType<typeof cricket.init>;
    expect(s.innings[0].runs).toBe(12);
    expect(s.finished).toBe(true);
    expect(cricket.outcome(s, cfg, ctx)?.summary).toBe("Away won by 10 wickets");
  });
});

describe("goals and chess", () => {
  it("goals outcome only when forced", () => {
    const r = replay("goals", {}, [{ type: "goal", side: "away" }])!;
    expect(ENGINES.goals!.outcome(r.state, {}, ctx)).toBeNull();
    expect(ENGINES.goals!.outcome(r.state, {}, ctx, true)?.winner).toBe("away");
  });
  it("chess half points", () => {
    const r = replay("chess", { boards: 2 }, [
      { type: "board_result", payload: { board: 1, result: "½-½" } },
      { type: "board_result", payload: { board: 2, result: "1-0" } },
    ])!;
    expect(r.display.home).toBe("1½");
    expect(r.totals).toEqual([1.5, 0.5]);
  });
});

describe("individual", () => {
  it("parses times and ranks ties", () => {
    expect(parseTime("1:02.50")).toBe(62.5);
    const r = rank([{ result: 11.2 }, { result: 10.9 }, { result: 11.2 }, { result: null }], "race");
    expect(r.map((x) => x.position)).toEqual([2, 1, 2, null]);
  });
});

describe("match clock", () => {
  it("counts up, then stops at full time", () => {
    expect(clockLabel("goals", 0, 1, 25)).toBe("1'");
    expect(clockLabel("goals", 24 * 60 + 59, 1, 25)).toBe("25'");
    expect(clockLabel("goals", 637 * 60, 2, 25)).toBe("50+'");
    expect(clockLabel("basketball", 631 * 60, 3, 12)).toBe("36:00+");
    expect(clockLabel("kabaddi", 75, 1)).toBe("1:15");
  });
});
