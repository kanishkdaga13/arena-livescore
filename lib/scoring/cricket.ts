import { Engine, Side, num, other, sideName } from "./types";

export type Extra = "wd" | "nb" | "b" | "lb";

export interface Batter {
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: string | null;
}

export interface Bowler {
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
  overRuns: number;
}

export interface Innings {
  batting: Side;
  runs: number;
  wickets: number;
  balls: number; // legal deliveries
  extras: Record<Extra, number>;
  batters: Record<string, Batter>;
  order: string[];
  bowlers: Record<string, Bowler>;
  bowlerOrder: string[];
  striker: string | null;
  nonStriker: string | null;
  bowler: string | null;
  thisOver: string[];
  fallOfWickets: { runs: number; wicket: number; balls: number; player: string | null }[];
  closed: boolean;
}

export interface CricketState {
  innings: Innings[];
  tossWinner: Side | null;
  finished: boolean;
}

export const cricketCfg = (c: Record<string, unknown>) => ({
  overs: num(c.overs, 20),
  wickets: num(c.wickets, 10),
});

export const overs = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

const newInnings = (batting: Side): Innings => ({
  batting,
  runs: 0,
  wickets: 0,
  balls: 0,
  extras: { wd: 0, nb: 0, b: 0, lb: 0 },
  batters: {},
  order: [],
  bowlers: {},
  bowlerOrder: [],
  striker: null,
  nonStriker: null,
  bowler: null,
  thisOver: [],
  fallOfWickets: [],
  closed: false,
});

const batter = (inn: Innings, id: string | null) => {
  if (!id) return null;
  if (!inn.batters[id]) {
    inn.batters[id] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: null };
    inn.order.push(id);
  }
  return inn.batters[id];
};

const bowler = (inn: Innings, id: string | null) => {
  if (!id) return null;
  if (!inn.bowlers[id]) {
    inn.bowlers[id] = { balls: 0, runs: 0, wickets: 0, maidens: 0, overRuns: 0 };
    inn.bowlerOrder.push(id);
  }
  return inn.bowlers[id];
};

const current = (s: CricketState) => s.innings[s.innings.length - 1];

export const target = (s: CricketState) => (s.innings.length >= 2 ? s.innings[0].runs + 1 : null);

function closeIfDone(s: CricketState, config: Record<string, unknown>) {
  const cfg = cricketCfg(config);
  const inn = current(s);
  const t = target(s);
  const done =
    inn.wickets >= cfg.wickets || inn.balls >= cfg.overs * 6 || (s.innings.length === 2 && t != null && inn.runs >= t);
  if (!done) return;
  inn.closed = true;
  if (s.innings.length === 1) s.innings.push(newInnings(other(inn.batting)));
  else s.finished = true;
}

export const cricket: Engine<CricketState> = {
  init: (c) => ({ innings: [newInnings((c.batting_first as Side) ?? "home")], tossWinner: null, finished: false }),

  apply(state, ev, config) {
    const s = structuredClone(state);
    const inn = current(s);
    const p = ev.payload ?? {};
    switch (ev.type) {
      case "toss": {
        s.tossWinner = (p.winner as Side) ?? null;
        const bat = (p.batting as Side) ?? "home";
        if (s.innings.length === 1 && inn.balls === 0 && inn.runs === 0) s.innings[0] = newInnings(bat);
        return s;
      }
      case "set_batters": {
        if (p.striker) { inn.striker = String(p.striker); batter(inn, inn.striker); }
        if (p.non_striker) { inn.nonStriker = String(p.non_striker); batter(inn, inn.nonStriker); }
        return s;
      }
      case "new_batter": {
        const id = ev.player_id ?? (p.player_id as string);
        if (!id) return state;
        batter(inn, id);
        if (!inn.striker) inn.striker = id;
        else if (!inn.nonStriker) inn.nonStriker = id;
        return s;
      }
      case "set_bowler": {
        const id = ev.player_id ?? (p.player_id as string);
        inn.bowler = id ?? null;
        bowler(inn, inn.bowler);
        return s;
      }
      case "swap_strike": {
        [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
        return s;
      }
      case "end_innings": {
        if (inn.closed) return state;
        inn.closed = true;
        if (s.innings.length === 1) s.innings.push(newInnings(other(inn.batting)));
        else s.finished = true;
        return s;
      }
      case "ball": {
        if (inn.closed || s.finished) return state;
        const runs = num(p.runs, 0);
        const extra = (p.extra as Extra | undefined) ?? null;
        const legal = extra !== "wd" && extra !== "nb";
        const bat = batter(inn, inn.striker);
        const bowl = bowler(inn, inn.bowler);

        let total = runs;
        if (extra === "wd" || extra === "nb") total += 1;
        inn.runs += total;

        if (extra) inn.extras[extra] += extra === "wd" || extra === "nb" ? 1 + (extra === "wd" ? runs : 0) : runs;
        if (bat && extra !== "wd") {
          bat.balls += 1;
          if (!extra || extra === "nb") {
            bat.runs += runs;
            if (runs === 4 && !p.all_run) bat.fours += 1;
            if (runs === 6) bat.sixes += 1;
          }
        }
        if (bowl) {
          if (extra !== "b" && extra !== "lb") {
            bowl.runs += total;
            bowl.overRuns += total;
          }
          if (legal) bowl.balls += 1;
        }
        if (legal) inn.balls += 1;

        // ball token for the over strip
        let token = extra ? `${runs || ""}${extra}` : runs === 0 ? "•" : String(runs);
        const wk = p.wicket as { kind?: string; who?: "striker" | "non_striker"; fielder?: string } | undefined;
        if (wk) {
          token = extra ? `W+${extra}` : "W";
          inn.wickets += 1;
          const outId = wk.who === "non_striker" ? inn.nonStriker : inn.striker;
          const outBatter = batter(inn, outId);
          const kind = wk.kind ?? "bowled";
          if (outBatter) outBatter.out = kind;
          if (bowl && kind !== "run_out") bowl.wickets += 1;
          inn.fallOfWickets.push({ runs: inn.runs, wicket: inn.wickets, balls: inn.balls, player: outId });
          if (wk.who === "non_striker") inn.nonStriker = null;
          else inn.striker = null;
        }
        inn.thisOver.push(token);

        // strike rotation on runs actually run
        const ran = extra === "wd" || extra === "nb" ? runs : runs;
        if (ran % 2 === 1) [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];

        if (legal && inn.balls % 6 === 0) {
          if (bowl && bowl.overRuns === 0) bowl.maidens += 1;
          if (bowl) bowl.overRuns = 0;
          [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
          inn.bowler = null;
          inn.thisOver = [];
        }
        closeIfDone(s, config);
        return s;
      }
      default:
        return state;
    }
  },

  display(s, config) {
    const cfg = cricketCfg(config);
    const line = (side: Side) => {
      const inn = s.innings.find((i) => i.batting === side);
      if (!inn) return { score: "Yet to bat", sub: undefined as string | undefined };
      return { score: `${inn.runs}/${inn.wickets}`, sub: `${overs(inn.balls)}/${cfg.overs} ov` };
    };
    const h = line("home");
    const a = line("away");
    const inn = current(s);
    const t = target(s);
    let detail: string | undefined;
    if (!s.finished && t != null) {
      const need = t - inn.runs;
      const left = cfg.overs * 6 - inn.balls;
      detail = `Need ${need} from ${left} balls`;
    } else if (!s.finished && inn.balls > 0) {
      detail = `CRR ${(inn.runs / (inn.balls / 6)).toFixed(2)}`;
    }
    return { home: h.score, away: a.score, homeSub: h.sub, awaySub: a.sub, detail };
  },

  totals: (s) => {
    const r = (side: Side) => s.innings.find((i) => i.batting === side)?.runs ?? 0;
    return [r("home"), r("away")];
  },

  outcome(s, config, ctx, force) {
    if (!s.finished && !force) return null;
    if (s.innings.length < 2) return null;
    const [first, second] = s.innings;
    const cfg = cricketCfg(config);
    if (second.runs > first.runs) {
      const w = second.batting;
      const wk = cfg.wickets - second.wickets;
      return { winner: w, draw: false, summary: `${sideName(w, ctx)} won by ${wk} wicket${wk === 1 ? "" : "s"}` };
    }
    if (first.runs > second.runs) {
      const w = first.batting;
      const margin = first.runs - second.runs;
      return { winner: w, draw: false, summary: `${sideName(w, ctx)} won by ${margin} run${margin === 1 ? "" : "s"}` };
    }
    return { winner: null, draw: true, summary: "Match tied" };
  },

  describe(ev, ctx, s) {
    const inn = current(s);
    const p = ev.payload ?? {};
    if (ev.type === "ball") {
      const runs = num(p.runs, 0);
      const extra = p.extra as Extra | undefined;
      const wk = p.wicket as { kind?: string } | undefined;
      const score = `${inn.runs}/${inn.wickets}`;
      if (wk) {
        return { text: `Wicket, ${String(wk.kind ?? "out").replace("_", " ")}. ${sideName(inn.batting, ctx)} ${score}`, isKey: true };
      }
      if (extra === "wd") return { text: `Wide${runs ? ` +${runs}` : ""}. ${score}`, isKey: false };
      if (extra === "nb") return { text: `No ball${runs ? `, ${runs} off the bat` : ""}. ${score}`, isKey: false };
      if (runs === 6) return { text: `Six. ${score}`, isKey: true };
      if (runs === 4) return { text: `Four. ${score}`, isKey: false };
      return null;
    }
    if (ev.type === "end_innings" || (ev.type === "ball" && inn.balls === 0 && s.innings.length === 2)) {
      return { text: `End of innings`, isKey: true };
    }
    if (ev.type === "toss") return { text: `${sideName(p.winner as Side, ctx)} won the toss`, isKey: false };
    return null;
  },
};
