import "server-only";
import * as webpush from "web-push";
import { adminClient } from "./supabase/admin";

let configured = false;
function configure() {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:arena@example.com", pub, priv);
  configured = true;
  return true;
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

/**
 * Fan out a notification to everyone following either team, either college, or the sport
 * of a match. Dead subscriptions (404/410) are pruned.
 */
export async function notifyMatchFollowers(matchId: string, msg: PushMessage) {
  if (!configure()) return { sent: 0, skipped: "push not configured" };
  const db = adminClient();
  const { data: m } = await db
    .from("matches")
    .select("home_team_id, away_team_id, category:categories(sport_id), home:teams!matches_home_team_id_fkey(college_id), away:teams!matches_away_team_id_fkey(college_id)")
    .eq("id", matchId)
    .maybeSingle();
  if (!m) return { sent: 0 };
  const row = m as unknown as {
    home_team_id: string | null; away_team_id: string | null; category: { sport_id: string };
    home: { college_id: string } | null; away: { college_id: string } | null;
  };
  const teamIds = [row.home_team_id, row.away_team_id].filter(Boolean) as string[];
  const collegeIds = [row.home?.college_id, row.away?.college_id].filter(Boolean) as string[];
  const ors = [
    `and(target_type.eq.sport,target_id.eq.${row.category.sport_id})`,
    ...teamIds.map((id) => `and(target_type.eq.team,target_id.eq.${id})`),
    ...collegeIds.map((id) => `and(target_type.eq.college,target_id.eq.${id})`),
  ].join(",");
  const { data: follows } = await db.from("follows").select("subscription:push_subscriptions(id, endpoint, p256dh, auth)").or(ors);
  const subs = new Map<string, { id: string; endpoint: string; p256dh: string; auth: string }>();
  for (const f of (follows ?? []) as unknown as { subscription: { id: string; endpoint: string; p256dh: string; auth: string } }[]) {
    if (f.subscription) subs.set(f.subscription.id, f.subscription);
  }
  const payload = JSON.stringify({ ...msg, tag: msg.tag ?? `match-${matchId}` });
  const dead: string[] = [];
  await Promise.all(
    [...subs.values()].map((s) =>
      webpush
        .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 600, urgency: "high" })
        .catch((err: { statusCode?: number }) => {
          if (err.statusCode === 404 || err.statusCode === 410) dead.push(s.id);
        }),
    ),
  );
  if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
  return { sent: subs.size - dead.length };
}
