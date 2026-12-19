import type { MatchStage } from "../types";

export interface DrawTeam {
  id: string;
  name: string;
  seed: number | null;
  group_name: string | null;
}

export interface DrawMatch {
  /** position in the list; links below refer to it */
  key: number;
  stage: MatchStage;
  group_name: string | null;
  round_no: number | null;
  bracket_position: number | null;
  title: string;
  home: string | null;
  away: string | null;
  /** "A1": whoever finishes first in group A */
  home_source: string | null;
  away_source: string | null;
  next: { key: number; slot: "home" | "away" } | null;
  loserNext: { key: number; slot: "home" | "away" } | null;
}

export interface DrawOptions {
  format: "league_knockout" | "knockout" | "league";
  groups: number;
  /** teams from each group that reach the knockouts */
  advance: number;
  thirdPlace: boolean;
  /** use the groups already set on the teams instead of drawing new ones */
  keepGroups: boolean;
  /** any number: the same one always gives the same draw */
  draw: number;
}

export class DrawError extends Error {}

type Entrant = { team: string | null; source: string | null; group: string | null; label: string };

/** Small seeded generator (mulberry32), so the preview and the saved draw match. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded teams first in seed order, then the rest in random order. */
function ordered(teams: DrawTeam[], draw: number) {
  const byName = [...teams].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const seeded = byName.filter((t) => t.seed != null).sort((a, b) => a.seed! - b.seed!);
  const rest = byName.filter((t) => t.seed == null);
  const rnd = random(draw);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...seeded, ...rest];
}

/** Circle method: every pair once, each team at most once per round. */
export function roundRobin(ids: string[]): [string, string][][] {
  const ring: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = ring.length;
  return Array.from({ length: n - 1 }, (_, r) => {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ring[i];
      const b = ring[n - 1 - i];
      if (a && b) pairs.push((r + i) % 2 ? [b, a] : [a, b]);
    }
    ring.splice(1, 0, ring.pop()!);
    return pairs;
  });
}

/** Bracket order of seeds, so 1 and 2 can only meet in the final: [1,4,2,3] for four. */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) order = order.flatMap((s) => [s, order.length * 2 + 1 - s]);
  return order;
}

const STAGES: Record<number, { stage: MatchStage; name: string }> = {
  32: { stage: "round_of_32", name: "Round of 32, match" },
  16: { stage: "round_of_16", name: "Round of 16, match" },
  8: { stage: "quarter_final", name: "Quarter-final" },
  4: { stage: "semi_final", name: "Semi-final" },
  2: { stage: "final", name: "Final" },
};

function knockout(entrants: Entrant[], thirdPlace: boolean, firstKey: number): DrawMatch[] {
  if (entrants.length < 2) throw new DrawError("A knockout needs at least 2 teams.");
  if (entrants.length > 32) throw new DrawError("A knockout can have at most 32 teams.");
  let size = 2;
  while (size < entrants.length) size *= 2;
  const slots = seedOrder(size).map((s) => entrants[s - 1] ?? null);

  // keep teams from the same group apart in the first round where possible
  const clash = (i: number) => slots[i] && slots[i + 1] && slots[i]!.group && slots[i]!.group === slots[i + 1]!.group;
  for (let i = 0; i < size; i += 2) {
    for (let j = 0; clash(i) && j < size; j += 2) {
      if (j === i || !slots[j + 1] || !slots[j]) continue;
      [slots[i + 1], slots[j + 1]] = [slots[j + 1], slots[i + 1]];
      if (clash(i) || clash(j)) [slots[i + 1], slots[j + 1]] = [slots[j + 1], slots[i + 1]];
    }
  }

  const out: DrawMatch[] = [];
  let key = firstKey;
  const rounds: (DrawMatch | null)[][] = [];
  for (let n = size; n >= 2; n /= 2) {
    const first = n === size;
    rounds.push(
      Array.from({ length: n / 2 }, (_, i) => {
        if (first && (!slots[i * 2] || !slots[i * 2 + 1])) return null; // a bye: no match to play
        const m: DrawMatch = {
          key: key++, stage: STAGES[n].stage, group_name: null, round_no: null, bracket_position: i + 1,
          title: n === 2 ? "Final" : `${STAGES[n].name} ${i + 1}`,
          home: null, away: null, home_source: null, away_source: null, next: null, loserNext: null,
        };
        out.push(m);
        return m;
      }),
    );
  }
  const labels = new Map<DrawMatch, { home?: string; away?: string }>();
  const place = (m: DrawMatch, slot: "home" | "away", e: Entrant) => {
    m[slot] = e.team;
    m[`${slot}_source`] = e.source;
    if (e.source) labels.set(m, { ...labels.get(m), [slot]: e.label });
  };
  rounds.forEach((round, r) =>
    round.forEach((m, i) => {
      const next = rounds[r + 1]?.[i >> 1] ?? null;
      const slot = i % 2 ? "away" : "home";
      if (m && next) m.next = { key: next.key, slot };
      if (r > 0) return;
      const [a, b] = [slots[i * 2], slots[i * 2 + 1]];
      if (m) {
        place(m, "home", a!);
        place(m, "away", b!);
      } else if (next) place(next, slot, (a ?? b)!);
    }),
  );
  for (const [m, l] of labels) if (l.home && l.away) m.title += ` (${l.home} v ${l.away})`;

  if (thirdPlace && size >= 4) {
    const semis = rounds.at(-2)!;
    if (semis.every(Boolean)) {
      const bronze: DrawMatch = {
        key: key++, stage: "third_place", group_name: null, round_no: null, bracket_position: 1, title: "Third place",
        home: null, away: null, home_source: null, away_source: null, next: null, loserNext: null,
      };
      semis.forEach((m, i) => (m!.loserNext = { key: bronze.key, slot: i ? "away" : "home" }));
      out.splice(out.length - 1, 0, bronze); // played before the final
    }
  }
  return out;
}

/** Who plays whom. Times and grounds are added by the scheduler. */
export function makeDraw(teams: DrawTeam[], o: DrawOptions): { matches: DrawMatch[]; groups: Record<string, string> } {
  if (teams.length < 2) throw new DrawError("Add at least 2 teams to this category first.");
  const list = ordered(teams, o.draw);

  if (o.format === "knockout") {
    return { matches: knockout(list.map((t) => ({ team: t.id, source: null, group: null, label: t.name })), o.thirdPlace, 0), groups: {} };
  }

  const groups = new Map<string, string[]>();
  if (o.format === "league") groups.set("", list.map((t) => t.id));
  else if (o.keepGroups) {
    const missing = list.filter((t) => !t.group_name);
    if (missing.length) throw new DrawError(`No group set for ${missing.map((t) => t.name).join(", ")}. Set it, or draw new groups.`);
    for (const t of list) groups.set(t.group_name!, [...(groups.get(t.group_name!) ?? []), t.id]);
  } else {
    if (o.groups < 1 || o.groups > 16) throw new DrawError("Choose between 1 and 16 groups.");
    // snake: 1 2 3 4 / 4 3 2 1, so the strongest seeds are spread out
    list.forEach((t, i) => {
      const row = Math.floor(i / o.groups);
      const col = i % o.groups;
      const g = String.fromCharCode(65 + (row % 2 ? o.groups - 1 - col : col));
      groups.set(g, [...(groups.get(g) ?? []), t.id]);
    });
  }
  const names = [...groups.keys()].sort();
  for (const g of names) if (groups.get(g)!.length < 2) throw new DrawError(`Group ${g} would have fewer than 2 teams. Use fewer groups.`);

  const matches: DrawMatch[] = [];
  const count = new Map<string, number>();
  const tables = names.map((g) => ({ g, rounds: roundRobin(groups.get(g)!) }));
  const last = Math.max(...tables.map((t) => t.rounds.length));
  for (let r = 0; r < last; r++) {
    for (const { g, rounds } of tables) {
      for (const [home, away] of rounds[r] ?? []) {
        const n = (count.get(g) ?? 0) + 1;
        count.set(g, n);
        matches.push({
          key: matches.length, stage: g ? "group" : "league", group_name: g || null, round_no: r + 1, bracket_position: null,
          title: g ? `Group ${g}, match ${n}` : `Round ${r + 1}`, home, away, home_source: null, away_source: null, next: null, loserNext: null,
        });
      }
    }
  }
  if (o.format === "league") return { matches, groups: {} };

  const smallest = Math.min(...names.map((g) => groups.get(g)!.length));
  if (o.advance < 1 || o.advance > smallest) throw new DrawError(`At most ${smallest} teams can go through from each group.`);
  const entrants: Entrant[] = [];
  for (let place = 1; place <= o.advance; place++) for (const g of names) entrants.push({ team: null, source: `${g}${place}`, group: g, label: `${g}${place}` });
  return {
    matches: [...matches, ...knockout(entrants, o.thirdPlace, matches.length)],
    groups: Object.fromEntries(names.flatMap((g) => groups.get(g)!.map((id) => [id, g]))),
  };
}
