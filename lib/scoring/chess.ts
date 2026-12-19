import { Engine, Side, num, sideName } from "./types";

export type BoardResult = "1-0" | "0-1" | "½-½" | null;

export interface ChessState {
  boards: { result: BoardResult; home_player: string | null; away_player: string | null }[];
}

const pts = (r: BoardResult): [number, number] =>
  r === "1-0" ? [1, 0] : r === "0-1" ? [0, 1] : r === "½-½" ? [0.5, 0.5] : [0, 0];

const fmt = (n: number) => (n % 1 ? `${Math.floor(n) || ""}½` : String(n));

export const chess: Engine<ChessState> = {
  init: (c) => ({
    boards: Array.from({ length: num(c.boards, 4) }, () => ({ result: null, home_player: null, away_player: null })),
  }),

  apply(state, ev) {
    if (ev.type !== "board_result") return state;
    const s = structuredClone(state);
    const b = num(ev.payload?.board, 1) - 1;
    if (!s.boards[b]) return state;
    s.boards[b].result = (ev.payload?.result as BoardResult) ?? null;
    if (ev.payload?.home_player) s.boards[b].home_player = String(ev.payload.home_player);
    if (ev.payload?.away_player) s.boards[b].away_player = String(ev.payload.away_player);
    return s;
  },

  display(s) {
    const [h, a] = chess.totals(s);
    return {
      home: fmt(h),
      away: fmt(a),
      detail: s.boards.map((b, i) => `B${i + 1} ${b.result ?? "…"}`).join(" · "),
    };
  },

  totals: (s) =>
    s.boards.reduce<[number, number]>((acc, b) => {
      const [h, a] = pts(b.result);
      return [acc[0] + h, acc[1] + a];
    }, [0, 0]),

  outcome(s, _c, ctx, force) {
    const done = s.boards.every((b) => b.result);
    if (!done && !force) return null;
    const [h, a] = chess.totals(s);
    if (h === a) return { winner: null, draw: true, summary: `Drawn ${fmt(h)}–${fmt(a)}` };
    const w: Side = h > a ? "home" : "away";
    return { winner: w, draw: false, summary: `${sideName(w, ctx)} won ${fmt(Math.max(h, a))}–${fmt(Math.min(h, a))}` };
  },

  describe(ev, ctx) {
    if (ev.type !== "board_result") return null;
    const r = ev.payload?.result as BoardResult;
    const b = num(ev.payload?.board, 1);
    const txt =
      r === "1-0" ? `${ctx.homeName} win` : r === "0-1" ? `${ctx.awayName} win` : r === "½-½" ? "drawn" : "reset";
    return { text: `Board ${b}: ${txt}`, isKey: false };
  },
};
