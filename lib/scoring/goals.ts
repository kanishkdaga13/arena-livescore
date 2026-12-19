import { Engine, Side, num, sideName } from "./types";

/** Football and hockey: goals, scorers, cards, optional penalty shoot-out. */
export interface GoalsState {
  home: number;
  away: number;
  goals: { side: Side; player_id: string | null; minute: number | null; kind: string }[];
  cards: { side: Side; player_id: string | null; minute: number | null; color: string }[];
  shootout: { home: boolean[]; away: boolean[] } | null;
}

const minute = (s: number | null | undefined) => (s == null ? null : Math.floor(s / 60) + 1);

export const goals: Engine<GoalsState> = {
  init: () => ({ home: 0, away: 0, goals: [], cards: [], shootout: null }),

  apply(state, ev) {
    const s = structuredClone(state);
    const side = ev.side;
    switch (ev.type) {
      case "goal": {
        if (!side) return state;
        s[side] += 1;
        s.goals.push({
          side,
          player_id: ev.player_id ?? null,
          minute: minute(ev.clock_seconds),
          kind: String(ev.payload?.kind ?? "open_play"),
        });
        return s;
      }
      case "card": {
        if (!side) return state;
        s.cards.push({
          side,
          player_id: ev.player_id ?? null,
          minute: minute(ev.clock_seconds),
          color: String(ev.payload?.color ?? "yellow"),
        });
        return s;
      }
      case "shootout_kick": {
        if (!side) return state;
        s.shootout ??= { home: [], away: [] };
        s.shootout[side].push(Boolean(ev.payload?.scored));
        return s;
      }
      default:
        return state;
    }
  },

  display(s) {
    const pens = s.shootout
      ? `Pens ${s.shootout.home.filter(Boolean).length}–${s.shootout.away.filter(Boolean).length}`
      : undefined;
    return { home: String(s.home), away: String(s.away), detail: pens };
  },

  totals: (s) => [s.home, s.away],

  outcome(s, config, ctx, force) {
    if (!force) return null;
    if (s.home !== s.away) {
      const w: Side = s.home > s.away ? "home" : "away";
      return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${Math.max(s.home, s.away)}–${Math.min(s.home, s.away)}` };
    }
    if (s.shootout) {
      const h = s.shootout.home.filter(Boolean).length;
      const a = s.shootout.away.filter(Boolean).length;
      if (h !== a) {
        const w: Side = h > a ? "home" : "away";
        return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${Math.max(h, a)}–${Math.min(h, a)} on penalties` };
      }
    }
    return { winner: null, draw: true, summary: `Drawn ${s.home}–${s.away}` };
  },

  describe(ev, ctx, s) {
    const who = ctx.playerName(ev.player_id);
    const team = sideName(ev.side, ctx);
    switch (ev.type) {
      case "goal": {
        const kind = ev.payload?.kind === "penalty" ? " (pen)" : ev.payload?.kind === "own_goal" ? " (OG)" : "";
        return { text: `Goal, ${who ? `${who}, ` : ""}${team}${kind}. ${s.home}–${s.away}`, isKey: true };
      }
      case "card": {
        const color = String(ev.payload?.color ?? "yellow");
        return { text: `${color[0].toUpperCase()}${color.slice(1)} card: ${who ?? team}${who ? ` (${team})` : ""}`, isKey: color === "red" };
      }
      case "shootout_kick":
        return { text: `Shoot-out: ${team} ${ev.payload?.scored ? "score" : "miss"}${who ? ` (${who})` : ""}`, isKey: false };
      default:
        return null;
    }
  },
};

export const goalsConfig = (cfg: Record<string, unknown>) => ({
  periods: num(cfg.periods, 2),
  periodMinutes: num(cfg.period_minutes, 35),
});
