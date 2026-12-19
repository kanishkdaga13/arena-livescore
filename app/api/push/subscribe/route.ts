import { NextResponse } from "next/server";
import { z } from "zod";
import { isPushEndpoint } from "@/lib/push-endpoint";
import { adminClient } from "@/lib/supabase/admin";
import { clientIp, crossSite, sameOrigin, tooMany, underLimit } from "@/lib/rate-limit";

const Body = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return crossSite();
  if (!(await underLimit("push-subscribe", clientIp(req), 30, 600))) return tooMany();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid subscription" }, { status: 400 });
  const { endpoint, keys } = parsed.data;
  const { error } = await adminClient()
    .from("push_subscriptions")
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, last_used_at: new Date().toISOString() }, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ error: "Could not save" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
