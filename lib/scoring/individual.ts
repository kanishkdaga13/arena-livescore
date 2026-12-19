/** Helpers for multi-competitor events: race (lower is better), field (higher), lifting (totals). */

export type IndividualTemplate = "race" | "field" | "lifting";

/** Parse "12.34", "1:02.45" or "2:01:03.4" to seconds. */
export function parseTime(input: string): number | null {
  const t = input.trim();
  if (!t) return null;
  const parts = t.split(":").map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

export function formatTime(seconds: number): string {
  if (seconds < 60) return seconds.toFixed(2);
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  if (m < 60) return `${m}:${s.toFixed(2).padStart(5, "0")}`;
  const h = Math.floor(m / 60);
  return `${h}:${String(m % 60).padStart(2, "0")}:${s.toFixed(2).padStart(5, "0")}`;
}

export const formatDistance = (m: number) => `${m.toFixed(2)} m`;

export interface Attempt {
  kg: number;
  good: boolean | null;
}
export interface LiftDetails {
  bodyweight?: number;
  squat?: Attempt[];
  bench?: Attempt[];
  deadlift?: Attempt[];
}

export const bestLift = (a: Attempt[] | undefined) =>
  Math.max(0, ...(a ?? []).filter((x) => x.good).map((x) => x.kg));

export const liftTotal = (d: LiftDetails) => {
  const s = bestLift(d.squat);
  const b = bestLift(d.bench);
  const dl = bestLift(d.deadlift);
  // a lifter who bombs out of any lift has no total
  return s && b && dl ? s + b + dl : 0;
};

export function formatResult(template: IndividualTemplate, value: number | null | undefined) {
  if (value == null) return "—";
  if (template === "race") return formatTime(value);
  if (template === "field") return formatDistance(value);
  return `${value} kg`;
}

/** Rank participants; ties share a position. Missing results go last with no position. */
export function rank<T extends { result: number | null }>(rows: T[], template: IndividualTemplate) {
  const lowerBetter = template === "race";
  const valid = rows.filter((r) => r.result != null && r.result > 0);
  const sorted = [...valid].sort((a, b) => (lowerBetter ? a.result! - b.result! : b.result! - a.result!));
  const positions = new Map<T, number>();
  sorted.forEach((r, i) => {
    const prev = sorted[i - 1];
    positions.set(r, prev && prev.result === r.result ? positions.get(prev)! : i + 1);
  });
  return rows.map((r) => ({ ...r, position: positions.get(r) ?? null }));
}
