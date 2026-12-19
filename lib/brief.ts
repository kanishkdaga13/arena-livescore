import "server-only";

const MAX = 300;

/**
 * Share one result between everyone who asks within a few seconds. For pages that depend on
 * the query string, which can't be cached whole: a crowd opening the schedule at once
 * costs one set of queries per server instance instead of one per visitor.
 */
export function brief<A extends (string | number | undefined)[], R>(fn: (...args: A) => Promise<R>, ms = 10_000): (...args: A) => Promise<R> {
  const kept = new Map<string, { until: number; value: Promise<R> }>();
  return (...args) => {
    const key = JSON.stringify(args);
    const now = Date.now();
    const hit = kept.get(key);
    if (hit && hit.until > now) return hit.value;
    if (kept.size >= MAX) for (const [k, v] of kept) if (v.until <= now || kept.size >= MAX) kept.delete(k);
    const value = fn(...args);
    kept.set(key, { until: now + ms, value });
    value.catch(() => kept.delete(key)); // never keep a failure
    return value;
  };
}
