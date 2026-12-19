import { NextResponse } from "next/server";
import { z } from "zod";
import { adminClient } from "@/lib/supabase/admin";
import { clientIp, crossSite, sameOrigin, tooMany, underLimit } from "@/lib/rate-limit";

const Body = z.object({
  option_id: z.string().uuid(),
  device: z.string().uuid(),
});

/*
 * Votes per network address. Students on campus wifi share a few addresses, so these are
 * generous: they stop a script from adding thousands of votes, not a hostel voting together.
 */
const PER_MINUTE = 60;
const PER_HOUR = 600;

/** Cast a poll or MVP vote. One per device per poll (checked in the database), and rate limited per network. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return crossSite();
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid vote" }, { status: 400 });

  const ip = clientIp(req);
  if (!(await underLimit("vote-min", ip, PER_MINUTE, 60)) || !(await underLimit("vote-hour", ip, PER_HOUR, 3600))) {
    return tooMany("Lots of votes are coming from your network. Wait a minute and try again.");
  }

  const { data, error } = await adminClient().rpc("cast_vote", { p_option: parsed.data.option_id, p_voter: parsed.data.device });
  if (error) return NextResponse.json({ error: "Could not record your vote" }, { status: 500 });
  return NextResponse.json({ counted: data === true });
}
