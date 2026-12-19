import { Engine, Side, num, sideName } from "./types";

/** Snooker frames / carrom boards: points within the current frame, frames won overall. */
export interface FramesState {
  frames: { winner: Side; score: [number, number] }[];
  current: [number, number];
  won: [number, number];
  finished: boolean;
}

export const frames: Engine<FramesState> = {
  init: () => ({ frames: [], current: [0, 0], won: [0, 0], finished: false }),

  apply(state, ev, config) {
    if (state.finished) return state;
    const s = structuredClone(state);
    if (ev.type === "frame_points" && ev.side) {
      s.current[ev.side === "home" ? 0 : 1] += num(ev.payload?.value, 1);
      return s;
    }
    if (ev.type === "frame_won" && ev.side) {
      const i = ev.side === "home" ? 0 : 1;
      s.frames.push({ winner: ev.side, score: [...s.current] as [number, number] });
      s.won[i] += 1;
      s.current = [0, 0];
      if (s.won[i] >= num(config.frames_to_win, 2)) s.finished = true;
      return s;
    }
    return state;
  },

  display(s, config) {
    const unit = String(config.unit ?? "Frame");
    return {
      home: String(s.won[0]),
      away: String(s.won[1]),
      detail: s.finished ? s.frames.map((f) => `${f.score[0]}-${f.score[1]}`).join(", ") : `${unit} ${s.frames.length + 1}: ${s.current[0]}-${s.current[1]}`,
      homeSub: s.finished ? undefined : String(s.current[0]),
      awaySub: s.finished ? undefined : String(s.current[1]),
    };
  },

  totals: (s) => s.won,

  outcome(s, _c, ctx, force) {
    if (!s.finished && !force) return null;
    if (s.won[0] === s.won[1]) return null;
    const w: Side = s.won[0] > s.won[1] ? "home" : "away";
    return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${Math.max(...s.won)}–${Math.min(...s.won)}` };
  },

  describe(ev, ctx, s) {
    if (ev.type === "frame_won") {
      const f = s.frames[s.frames.length - 1];
      return {
        text: `${sideName(ev.side, ctx)} take the ${f ? `${f.score[0]}-${f.score[1]} ` : ""}frame. ${s.won[0]}–${s.won[1]}`,
        isKey: true,
      };
    }
    if (ev.type === "frame_points") {
      const v = num(ev.payload?.value, 1);
      return v >= 30 ? { text: `${v} break by ${ctx.playerName(ev.player_id) ?? sideName(ev.side, ctx)}`, isKey: false } : null;
    }
    return null;
  },
};
