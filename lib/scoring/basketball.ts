import { Engine, Side, sideName } from "./types";

export interface BasketballState {
  home: number;
  away: number;
  /** points per period, index 0 = Q1 */
  periods: [number, number][];
  fouls: Record<Side, number[]>;
  players: Record<string, { side: Side; pts: number; fouls: number; threes: number }>;
}

const ensure = (s: BasketballState, period: number) => {
  while (s.periods.length < period) s.periods.push([0, 0]);
  while (s.fouls.home.length < period) s.fouls.home.push(0);
  while (s.fouls.away.length < period) s.fouls.away.push(0);
};

export const basketball: Engine<BasketballState> = {
  init: () => ({ home: 0, away: 0, periods: [[0, 0]], fouls: { home: [0], away: [0] }, players: {} }),

  apply(state, ev) {
    if (!ev.side) return state;
    const s = structuredClone(state);
    const p = Math.max(1, ev.period ?? s.periods.length);
    ensure(s, p);
    const idx = ev.side === "home" ? 0 : 1;
    const pl = ev.player_id ? (s.players[ev.player_id] ??= { side: ev.side, pts: 0, fouls: 0, threes: 0 }) : null;
    if (ev.type === "points") {
      const v = Number(ev.payload?.value ?? 2);
      s[ev.side] += v;
      s.periods[p - 1][idx] += v;
      if (pl) {
        pl.pts += v;
        if (v === 3) pl.threes += 1;
      }
      return s;
    }
    if (ev.type === "foul") {
      s.fouls[ev.side][p - 1] += 1;
      if (pl) pl.fouls += 1;
      return s;
    }
    return state;
  },

  display(s) {
    const q = s.periods.length;
    return {
      home: String(s.home),
      away: String(s.away),
      detail: s.periods.map(([h, a], i) => `${i < 4 ? `Q${i + 1}` : `OT${i - 3}`} ${h}-${a}`).join(" · "),
      homeSub: `Fouls ${s.fouls.home[q - 1] ?? 0}`,
      awaySub: `Fouls ${s.fouls.away[q - 1] ?? 0}`,
    };
  },

  totals: (s) => [s.home, s.away],

  outcome(s, _c, ctx, force) {
    if (!force) return null;
    if (s.home === s.away) return { winner: null, draw: true, summary: `Tied ${s.home}–${s.away}` };
    const w: Side = s.home > s.away ? "home" : "away";
    return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${Math.max(s.home, s.away)}–${Math.min(s.home, s.away)}` };
  },

  describe(ev, ctx, s) {
    const who = ctx.playerName(ev.player_id);
    const team = sideName(ev.side, ctx);
    if (ev.type === "points") {
      const v = Number(ev.payload?.value ?? 2);
      const label = v === 3 ? "three-pointer" : v === 1 ? "free throw" : "basket";
      return { text: `${who ?? team} ${label} (+${v}). ${s.home}–${s.away}`, isKey: false };
    }
    if (ev.type === "foul") return { text: `Foul on ${who ?? team}`, isKey: false };
    return null;
  },
};

export const topScorers = (s: BasketballState, n = 5) =>
  Object.entries(s.players)
    .map(([id, p]) => ({ id, ...p }))
    .sort((a, b) => b.pts - a.pts)
    .slice(0, n);
