import { Engine, Side, num, sideName } from "./types";

/**
 * Rally-point sets: volleyball, throwball, badminton, table tennis, squash.
 * config: points_per_set, final_set_points, sets_to_win, win_by, cap
 */
export interface SetsState {
  sets: [number, number][]; // completed sets
  current: [number, number];
  won: [number, number];
  finished: boolean;
}

export const setsCfg = (c: Record<string, unknown>) => ({
  points: num(c.points_per_set, 25),
  finalPoints: num(c.final_set_points, num(c.points_per_set, 25)),
  toWin: num(c.sets_to_win, 2),
  winBy: num(c.win_by, 2),
  cap: c.cap == null ? null : num(c.cap, 0) || null,
});

export const sets: Engine<SetsState> = {
  init: () => ({ sets: [], current: [0, 0], won: [0, 0], finished: false }),

  apply(state, ev, config) {
    if (state.finished) return state;
    const s = structuredClone(state);
    if (ev.type === "point" && ev.side) {
      const cfg = setsCfg(config);
      const i = ev.side === "home" ? 0 : 1;
      s.current[i] += 1;
      const deciding = s.won[0] === cfg.toWin - 1 && s.won[1] === cfg.toWin - 1;
      const target = deciding ? cfg.finalPoints : cfg.points;
      const [h, a] = s.current;
      const lead = Math.abs(h - a);
      const top = Math.max(h, a);
      if ((top >= target && lead >= cfg.winBy) || (cfg.cap != null && top >= cfg.cap)) {
        s.sets.push([h, a]);
        s.won[h > a ? 0 : 1] += 1;
        s.current = [0, 0];
        if (s.won[0] === cfg.toWin || s.won[1] === cfg.toWin) s.finished = true;
      }
      return s;
    }
    return state;
  },

  display(s) {
    const parts = s.sets.map(([h, a]) => `${h}-${a}`);
    if (!s.finished && (s.current[0] || s.current[1] || s.sets.length)) parts.push(`${s.current[0]}-${s.current[1]}*`);
    return {
      home: String(s.won[0]),
      away: String(s.won[1]),
      detail: parts.join(", ") || undefined,
      homeSub: s.finished ? undefined : String(s.current[0]),
      awaySub: s.finished ? undefined : String(s.current[1]),
    };
  },

  totals: (s) => s.won,

  outcome(s, _c, ctx, force) {
    if (!s.finished && !force) return null;
    if (s.won[0] === s.won[1]) return null;
    const w: Side = s.won[0] > s.won[1] ? "home" : "away";
    return {
      winner: w,
      draw: false,
      summary: `${sideName(w, ctx)} won ${Math.max(...s.won)}–${Math.min(...s.won)} (${s.sets.map(([h, a]) => `${h}-${a}`).join(", ")})`,
    };
  },

  describe(ev, ctx, s) {
    if (ev.type !== "point") return null;
    const justWonSet = s.current[0] === 0 && s.current[1] === 0 && s.sets.length > 0;
    if (justWonSet) {
      const [h, a] = s.sets[s.sets.length - 1];
      return {
        text: `${s.finished ? "Match" : "Set"} to ${sideName(ev.side, ctx)}, ${h}-${a}. Sets ${s.won[0]}–${s.won[1]}`,
        isKey: true,
      };
    }
    return { text: `Point ${sideName(ev.side, ctx)} (${s.current[0]}-${s.current[1]})`, isKey: false };
  },
};
