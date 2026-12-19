import { Engine, Side, num, sideName } from "./types";

export interface TennisState {
  sets: [number, number][];
  games: [number, number];
  points: [number, number];
  tiebreak: boolean;
  won: [number, number];
  finished: boolean;
}

const cfgOf = (c: Record<string, unknown>) => ({
  toWin: num(c.sets_to_win, 2),
  games: num(c.games_per_set, 6),
  noAd: Boolean(c.no_ad),
});

const LABEL = ["0", "15", "30", "40"];

export const pointLabel = (s: TennisState): [string, string] => {
  const [h, a] = s.points;
  if (s.tiebreak) return [String(h), String(a)];
  if (h >= 3 && a >= 3) {
    if (h === a) return ["40", "40"];
    return h > a ? ["AD", "40"] : ["40", "AD"];
  }
  return [LABEL[Math.min(h, 3)], LABEL[Math.min(a, 3)]];
};

export const tennis: Engine<TennisState> = {
  init: () => ({ sets: [], games: [0, 0], points: [0, 0], tiebreak: false, won: [0, 0], finished: false }),

  apply(state, ev, config) {
    if (state.finished || ev.type !== "point" || !ev.side) return state;
    const cfg = cfgOf(config);
    const s = structuredClone(state);
    const i = ev.side === "home" ? 0 : 1;
    const j = 1 - i;
    s.points[i] += 1;
    const p = s.points;
    let gameWon = false;
    if (s.tiebreak) gameWon = p[i] >= 7 && p[i] - p[j] >= 2;
    else if (cfg.noAd) gameWon = p[i] >= 4;
    else gameWon = p[i] >= 4 && p[i] - p[j] >= 2;
    if (!gameWon) return s;

    s.points = [0, 0];
    s.games[i] += 1;
    const g = s.games;
    const setWon = s.tiebreak || (g[i] >= cfg.games && g[i] - g[j] >= 2);
    if (setWon) {
      s.sets.push([g[0], g[1]]);
      s.won[i] += 1;
      s.games = [0, 0];
      s.tiebreak = false;
      if (s.won[i] === cfg.toWin) s.finished = true;
    } else if (g[0] === cfg.games && g[1] === cfg.games) {
      s.tiebreak = true;
    }
    return s;
  },

  display(s) {
    const [ph, pa] = pointLabel(s);
    const parts = s.sets.map(([h, a]) => `${h}-${a}`);
    if (!s.finished) parts.push(`${s.games[0]}-${s.games[1]}*`);
    return {
      home: String(s.won[0]),
      away: String(s.won[1]),
      detail: parts.join(", "),
      homeSub: s.finished ? undefined : `${s.tiebreak ? "TB " : ""}${ph}`,
      awaySub: s.finished ? undefined : `${s.tiebreak ? "TB " : ""}${pa}`,
    };
  },

  totals: (s) => s.won,

  outcome(s, _c, ctx, force) {
    if (!s.finished && !force) return null;
    if (s.won[0] === s.won[1]) return null;
    const w: Side = s.won[0] > s.won[1] ? "home" : "away";
    return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${s.sets.map(([h, a]) => (w === "home" ? `${h}-${a}` : `${a}-${h}`)).join(", ")}` };
  },

  describe(ev, ctx, s) {
    if (ev.type !== "point") return null;
    if (s.points[0] === 0 && s.points[1] === 0) {
      if (s.games[0] === 0 && s.games[1] === 0 && s.sets.length)
        return { text: `${s.finished ? "Game, set and match" : "Set"} ${sideName(ev.side, ctx)}`, isKey: true };
      return { text: `Game ${sideName(ev.side, ctx)}. Games ${s.games[0]}-${s.games[1]}`, isKey: false };
    }
    return null; // individual points are too noisy for the feed
  },
};
