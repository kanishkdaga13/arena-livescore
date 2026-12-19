import "server-only";
import { NextResponse } from "next/server";
import { adminClient } from "./supabase/admin";

/**
 * The visitor's address. On Vercel, x-real-ip and the first x-forwarded-for entry are set by
 * Vercel itself and cannot be faked by the visitor. Elsewhere, put a proxy in front that does the same.
 */
export function clientIp(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "unknown";
}

/**
 * Count one request and say whether it is allowed: at most `max` in each `windowSeconds`.
 * The count lives in the database, so it holds across every server instance.
 * If the database cannot be reached the request is let through: a hiccup should not stop the fest.
 */
export async function underLimit(bucket: string, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await adminClient().rpc("hit_rate_limit", { p_bucket: bucket, p_key: key, p_max: max, p_window_seconds: windowSeconds });
  if (error) {
    console.error("rate limit:", error.message);
    return true;
  }
  return data === true;
}

export const tooMany = (message = "Too many requests. Wait a minute and try again.") =>
  NextResponse.json({ error: message }, { status: 429, headers: { "Retry-After": "60" } });

/**
 * Refuse requests sent from other websites. Browsers always send Origin on a POST, and the
 * JSON endpoints here read the body whatever its content type, so without this check another
 * site could post to them in a visitor's name.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // not a browser (curl, server to server): cookies are not involved
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const crossSite = () => NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
