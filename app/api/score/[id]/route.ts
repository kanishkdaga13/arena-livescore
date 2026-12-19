import { NextResponse, after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { serverClient } from "@/lib/supabase/server";
import { notifyMatchFollowers } from "@/lib/push";
import { crossSite, sameOrigin } from "@/lib/rate-limit";
import type { SyncReply } from "@/lib/scoring/sync";

/** Alerts go out after the reply, so leave room for a large fan-out. */
export const maxDuration = 60;

const Body = z.object({
  rev: z.string().max(60),
  ops: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("undo"), id: z.string().uuid(), target_id: z.number().int().nullable(), target_client_id: z.string().uuid().nullable() }),
    z.object({
      kind: z.literal("event"), id: z.string().uuid(), at: z.string().datetime(), type: z.string().min(1).max(40), side: z.enum(["home", "away"]).nullable(),
      player_id: z.string().uuid().nullable(), payload: z.record(z.string(), z.unknown()), period: z.number().int().nullable(),
      clock_seconds: z.number().int().nullable(), description: z.string().max(500), is_key: z.boolean(),
    }),
  ])).min(1).max(100),
  score: z.object({ state: z.unknown(), display: z.unknown() }).nullable(),
  home: z.number().nullable(),
  away: z.number().nullable(),
});

const ALERT_WINDOW_MS = 5 * 60_000;

/** Save a batch of taps. The database does it in one call, as the signed-in scorer. */
export async function POST(req: Request, { params }: RouteContext<"/api/score/[id]">) {
  if (!sameOrigin(req)) return crossSite();
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { rev, ops, score, home, away } = parsed.data;

  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getSession(); // local check only; the database verifies the token
  if (!auth.session) return NextResponse.json({ error: "Signed out" }, { status: 401 });

  const { data, error, status } = await supabase.rpc("apply_score_ops", { p_match: id, p_rev: rev, p_ops: ops, p_score: score, p_home: home, p_away: away });
  if (error) {
    const code = status === 401 ? 401 : status >= 400 && status < 500 ? 422 : 503;
    return NextResponse.json({ error: error.message }, { status: code });
  }
  const reply = data as SyncReply;
  if (reply.result === "ok") {
    revalidatePath(`/matches/${id}`);
    // one alert per batch, and none for taps that waited out a long dropout
    const key = ops.filter((o) => o.kind === "event").findLast((o) => o.is_key && Date.now() - Date.parse(o.at) < ALERT_WINDOW_MS);
    if (key) after(() => notifyMatchFollowers(id, { body: key.description, withScore: true }));
  }
  return NextResponse.json(reply);
}
