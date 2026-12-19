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

export interface MatchAlert {
  body: string;
  /** Put the current score in the title. */
  withScore?: boolean;
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };
const PAGE = 1000; // the API returns at most this many rows per request
const PARALLEL = 100;

async function send(sub: Sub, payload: string): Promise<"sent" | "dead" | "failed"> {
  for (let attempt = 0; ; attempt++) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 600, urgency: "high", timeout: 8000 });
      return "sent";
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) return "dead";
      const retry = code === undefined || code === 429 || code >= 500;
      if (!retry || attempt >= 1) return "failed";
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

/**
 * Fan out a notification to everyone following either team, either college, or the sport
 * of a match. Dead subscriptions (404/410) are pruned. Never throws: call it inside
 * after() so the host keeps the function alive until it is done.
 */
export async function notifyMatchFollowers(matchId: string, alert: MatchAlert): Promise<void> {
  try {
    if (!configure()) return;
    const db = adminClient();
    const { data: m, error } = await db
      .from("matches")
      .select("home_team_id, away_team_id, title, score, category:categories(sport_id, sport:sports(name)), home:teams!matches_home_team_id_fkey(name, college_id), away:teams!matches_away_team_id_fkey(name, college_id)")
      .eq("id", matchId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!m) return;
    const row = m as unknown as {
      home_team_id: string | null; away_team_id: string | null; title: string | null; score: { display?: { home: string; away: string } } | null;
      category: { sport_id: string; sport: { name: string } };
      home: { name: string; college_id: string } | null; away: { name: string; college_id: string } | null;
    };
    const teamIds = [row.home_team_id, row.away_team_id].filter(Boolean) as string[];
    const collegeIds = [row.home?.college_id, row.away?.college_id].filter(Boolean) as string[];
    const ors = [
      `and(target_type.eq.sport,target_id.eq.${row.category.sport_id})`,
      ...teamIds.map((id) => `and(target_type.eq.team,target_id.eq.${id})`),
      ...collegeIds.map((id) => `and(target_type.eq.college,target_id.eq.${id})`),
    ].join(",");

    const subs = new Map<string, Sub>();
    for (let from = 0; ; from += PAGE) {
      const { data, error: e } = await db.from("follows").select("subscription:push_subscriptions(id, endpoint, p256dh, auth)").or(ors)
        .order("subscription_id").order("target_type").order("target_id").range(from, from + PAGE - 1);
      if (e) throw new Error(e.message);
      for (const f of data as unknown as { subscription: Sub | null }[]) if (f.subscription) subs.set(f.subscription.id, f.subscription);
      if (data.length < PAGE) break;
    }
    if (!subs.size) return;

    const d = row.score?.display;
    const teams = row.home && row.away
      ? alert.withScore && d ? `${row.home.name} ${d.home}–${d.away} ${row.away.name}` : `${row.home.name} v ${row.away.name}`
      : row.title ?? "Match update";
    const payload = JSON.stringify({ title: `${row.category.sport.name}: ${teams}`, body: alert.body, url: `/matches/${matchId}`, tag: `match-${matchId}` });

    const list = [...subs.values()];
    const dead: string[] = [];
    let failed = 0;
    for (let i = 0; i < list.length; i += PARALLEL) {
      const batch = list.slice(i, i + PARALLEL);
      const results = await Promise.all(batch.map((s) => send(s, payload)));
      results.forEach((r, j) => {
        if (r === "dead") dead.push(batch[j].id);
        if (r === "failed") failed++;
      });
    }
    for (let i = 0; i < dead.length; i += PARALLEL) await db.from("push_subscriptions").delete().in("id", dead.slice(i, i + PARALLEL));
    if (failed) console.error(`push: ${failed} of ${list.length} alerts failed for match ${matchId}`);
  } catch (e) {
    console.error("push: could not send alerts", e);
  }
}
