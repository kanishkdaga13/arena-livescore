import { Engine, Side, sideName } from "./types";

export type KabaddiKind = "raid" | "tackle" | "bonus" | "all_out" | "extra";
const KINDS: KabaddiKind[] = ["raid", "tackle", "bonus", "all_out", "extra"];

export interface KabaddiState {
  home: number;
  away: number;
  breakdown: Record<Side, Record<KabaddiKind, number>>;
  halves: [number, number][];
  players: Record<string, { side: Side; raid: number; tackle: number }>;
}

const empty = () => Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<KabaddiKind, number>;

const kSub = (x: { raid: number; bonus: number; tackle: number; all_out: number }) =>
  `${x.raid + x.bonus} raid, ${x.tackle} tackle${x.all_out ? `, ${x.all_out / 2} all-out` : ""}`;

export const kabaddi: Engine<KabaddiState> = {
  init: () => ({ home: 0, away: 0, breakdown: { home: empty(), away: empty() }, halves: [[0, 0]], players: {} }),

  apply(state, ev) {
    if (ev.type !== "kabaddi_points" || !ev.side) return state;
    const s = structuredClone(state);
    const kind = (ev.payload?.kind as KabaddiKind) ?? "raid";
    const value = Number(ev.payload?.value ?? (kind === "all_out" ? 2 : 1));
    const p = Math.max(1, ev.period ?? s.halves.length);
    while (s.halves.length < p) s.halves.push([0, 0]);
    s[ev.side] += value;
    s.breakdown[ev.side][kind] += value;
    s.halves[p - 1][ev.side === "home" ? 0 : 1] += value;
    if (ev.player_id && (kind === "raid" || kind === "tackle" || kind === "bonus")) {
      const pl = (s.players[ev.player_id] ??= { side: ev.side, raid: 0, tackle: 0 });
      if (kind === "tackle") pl.tackle += value;
      else pl.raid += value;
    }
    return s;
  },

  display(s) {
    const b = s.breakdown;
    return {
      home: String(s.home),
      away: String(s.away),
      homeSub: kSub(b.home),
      awaySub: kSub(b.away),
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
    if (ev.type !== "kabaddi_points") return null;
    const kind = String(ev.payload?.kind ?? "raid");
    const value = Number(ev.payload?.value ?? 1);
    const who = ctx.playerName(ev.player_id);
    const team = sideName(ev.side, ctx);
    const label: Record<string, string> = {
      raid: `${value}-point raid`,
      tackle: value > 1 ? "Super tackle" : "Tackle",
      bonus: "Bonus point",
      all_out: "ALL OUT",
      extra: "Technical point",
    };
    return {
      text: `${label[kind] ?? kind} for ${who ? `${who} (${team})` : team}. ${s.home}–${s.away}`,
      isKey: kind === "all_out" || value >= 3,
    };
  },
};
