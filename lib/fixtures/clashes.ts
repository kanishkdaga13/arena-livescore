/** A fixture reduced to what can clash: a place, a time and the teams in it. */
export interface Slot {
  id: string;
  label: string;
  venueId: string | null;
  start: number;
  minutes: number;
  teams: string[];
}

export interface Clash {
  kind: "ground" | "team" | "player";
  /** what is double-booked: ground, team or player name */
  what: string;
  a: Slot;
  b: Slot;
}

export interface Places {
  venues: Map<string, { name: string; capacity: number }>;
  teamNames: Map<string, string>;
  /** team id -> its players */
  squads: Map<string, { id: string; name: string }[]>;
}

const end = (s: Slot) => s.start + s.minutes * 60_000;
export const overlaps = (a: Slot, b: Slot) => a.start < end(b) && b.start < end(a);

/**
 * Every double booking among `slots`. With `only`, just those involving these fixtures.
 * A ground clashes when more matches run at once than it can hold.
 */
export function findClashes(slots: Slot[], places: Places, only?: Set<string>): Clash[] {
  const out: Clash[] = [];
  const list = [...slots].sort((a, b) => a.start - b.start);
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    // everything that started earlier and is still going when b starts
    const running = list.slice(0, i).filter((a) => overlaps(a, b));
    const wanted = (a: Slot) => !only || only.has(a.id) || only.has(b.id);

    if (b.venueId) {
      const here = running.filter((a) => a.venueId === b.venueId && end(a) > b.start);
      const venue = places.venues.get(b.venueId);
      if (here.length >= (venue?.capacity ?? 1)) {
        const a = only ? here.find(wanted) : here[0];
        if (a) out.push({ kind: "ground", what: venue?.name ?? "Ground", a, b });
      }
    }
    for (const a of running.filter(wanted)) {
      const same = b.teams.filter((t) => a.teams.includes(t));
      for (const t of same) out.push({ kind: "team", what: places.teamNames.get(t) ?? "Team", a, b });
      if (same.length) continue;
      const inA = new Set(a.teams.flatMap((t) => (places.squads.get(t) ?? []).map((p) => p.id)));
      for (const p of b.teams.flatMap((t) => places.squads.get(t) ?? [])) if (inA.has(p.id)) out.push({ kind: "player", what: p.name, a, b });
    }
  }
  return out;
}
