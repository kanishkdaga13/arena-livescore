import { DrawError, type DrawMatch } from "./draw";
import { overlaps, type Slot } from "./clashes";

export interface ScheduleOptions {
  /** yyyy-mm-dd, IST */
  from: string;
  to: string;
  /** HH:MM, IST: first start and last finish each day */
  dayStart: string;
  dayEnd: string;
  minutes: number;
  /** minutes to clear a ground between matches */
  gap: number;
  /** minutes a team gets between its matches */
  rest: number;
  venues: { id: string; capacity: number }[];
}

export interface ScheduledMatch extends DrawMatch {
  venue_id: string;
  start: number;
}

const MIN = 60_000;
const STEP = 5 * MIN;
const at = (day: string, time: string) => Date.parse(`${day}T${time}:00+05:30`);

/**
 * Give each match the earliest start where its ground is free, its teams (and anyone who
 * also plays for another team) are free and rested, and the matches feeding it are over.
 */
export function schedule(matches: DrawMatch[], o: ScheduleOptions, taken: Slot[], squads: Map<string, { id: string }[]>): ScheduledMatch[] {
  if (!o.venues.length) throw new DrawError("Choose at least one ground.");
  const days: { open: number; close: number }[] = [];
  for (let t = at(o.from, "12:00"); t <= at(o.to, "12:00") && days.length < 60; t += 86_400_000) {
    const day = new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
    days.push({ open: at(day, o.dayStart), close: at(day, o.dayEnd) });
  }
  if (!days.length) throw new DrawError("The last day is before the first day.");
  if (days[0].close - days[0].open < o.minutes * MIN) throw new DrawError("A match doesn't fit between the daily start and finish times.");

  const people = (teams: string[]) => new Set(teams.flatMap((t) => [t, ...(squads.get(t) ?? []).map((p) => p.id)]));
  const booked = taken.map((s) => ({ ...s, people: people(s.teams) }));
  const done = new Map<number, number>(); // key -> finish time
  const out: ScheduledMatch[] = [];
  const groupsOver = () => Math.max(0, ...out.filter((m) => m.stage === "group").map((m) => done.get(m.key)!));

  for (const m of matches) {
    const feeders = out.filter((f) => f.next?.key === m.key || f.loserNext?.key === m.key).map((f) => done.get(f.key)!);
    const after = Math.max(0, ...feeders, m.home_source || m.away_source ? groupsOver() : 0);
    const earliest = after ? after + o.rest * MIN : 0;
    const teams = [m.home, m.away].filter(Boolean) as string[];
    const mine = people(teams);
    const rivals = booked.filter((b) => [...mine].some((p) => b.people.has(p)));

    const found = (() => {
      for (const d of days) {
        for (let start = d.open; start + o.minutes * MIN <= d.close; start += STEP) {
          if (start < earliest) continue;
          const padded: Slot = { id: "", label: "", venueId: null, start: start - o.rest * MIN, minutes: o.minutes + 2 * o.rest, teams };
          if (rivals.some((r) => overlaps(r, padded))) continue;
          const withGap: Slot = { ...padded, start: start - o.gap * MIN, minutes: o.minutes + 2 * o.gap };
          const venue = o.venues.find((v) => booked.filter((b) => b.venueId === v.id && overlaps(b, withGap)).length < v.capacity);
          if (venue) return { start, venue_id: venue.id };
        }
      }
      return null;
    })();
    if (!found) {
      throw new DrawError(`Only ${out.length} of ${matches.length} matches fit. Add days or grounds, use longer days, or shorten the matches, gaps or rest.`);
    }
    out.push({ ...m, ...found });
    done.set(m.key, found.start + o.minutes * MIN);
    booked.push({ id: `new-${m.key}`, label: m.title, venueId: found.venue_id, start: found.start, minutes: o.minutes, teams, people: mine });
  }
  return out;
}
