import { Engine, Side, num, sideName } from "./types";

/**
 * Generic points race with periods: Ultimate frisbee (points to a cap), Kho Kho (points per
 * turn/innings) and any admin-added sport that just needs "+N for a side".
 * config: target (game ends when a side reaches it), period_label ("Half", "Turn").
 */
export interface PointsState {
  home: number;
  away: number;
  periods: [number, number][];
  players: Record<string, { side: Side; pts: number }>;
  finished: boolean;
}

export const points: Engine<PointsState> = {
  init: () => ({ home: 0, away: 0, periods: [[0, 0]], players: {}, finished: false }),

  apply(state, ev, config) {
    if (ev.type !== "score" || !ev.side || state.finished) return state;
    const s = structuredClone(state);
    const v = num(ev.payload?.value, 1);
    const p = Math.max(1, ev.period ?? s.periods.length);
    while (s.periods.length < p) s.periods.push([0, 0]);
    s[ev.side] += v;
    s.periods[p - 1][ev.side === "home" ? 0 : 1] += v;
    if (ev.player_id) (s.players[ev.player_id] ??= { side: ev.side, pts: 0 }).pts += v;
    const target = config.target == null ? null : num(config.target, 0);
    if (target && s[ev.side] >= target) s.finished = true;
    return s;
  },

  display(s, config) {
    const label = String(config.period_label ?? "P");
    return {
      home: String(s.home),
      away: String(s.away),
      detail: s.periods.length > 1 ? s.periods.map(([h, a], i) => `${label} ${i + 1}: ${h}-${a}`).join(" · ") : config.target ? `Game to ${config.target}` : undefined,
    };
  },

  totals: (s) => [s.home, s.away],

  outcome(s, _c, ctx, force) {
    if (!s.finished && !force) return null;
    if (s.home === s.away) return { winner: null, draw: true, summary: `Tied ${s.home}–${s.away}` };
    const w: Side = s.home > s.away ? "home" : "away";
    return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${Math.max(s.home, s.away)}–${Math.min(s.home, s.away)}` };
  },

  describe(ev, ctx, s) {
    if (ev.type !== "score") return null;
    const v = num(ev.payload?.value, 1);
    const who = ctx.playerName(ev.player_id);
    return { text: `${v > 1 ? `+${v} ` : "Point "}${who ? `${who} (${sideName(ev.side, ctx)})` : sideName(ev.side, ctx)}. ${s.home}–${s.away}`, isKey: s.finished };
  },
};
