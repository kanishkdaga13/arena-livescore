import { NextResponse } from "next/server";
import { z } from "zod";
import { adminClient } from "@/lib/supabase/admin";
import { clientIp, crossSite, sameOrigin, tooMany, underLimit } from "@/lib/rate-limit";

const Body = z.object({
  endpoint: z.string().url().max(1000),
  target_type: z.enum(["college", "sport", "team"]),
  target_id: z.string().uuid(),
  follow: z.boolean(),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return crossSite();
  if (!(await underLimit("push-follow", clientIp(req), 300, 600))) return tooMany();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { endpoint, target_type, target_id, follow } = parsed.data;
  const db = adminClient();
  const { data: sub } = await db.from("push_subscriptions").select("id").eq("endpoint", endpoint).maybeSingle();
  if (!sub) return NextResponse.json({ error: "Subscribe first" }, { status: 404 });
  const row = { subscription_id: sub.id, target_type, target_id };
  const { error } = follow
    ? await db.from("follows").upsert(row, { onConflict: "subscription_id,target_type,target_id", ignoreDuplicates: true })
    : await db.from("follows").delete().match(row);
  if (error) return NextResponse.json({ error: "Could not update" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
