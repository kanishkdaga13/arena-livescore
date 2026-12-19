import "server-only";
import { serverClient } from "@/lib/supabase/server";
import { MATCH_SELECT } from "@/lib/queries";
import type { Staff } from "@/lib/auth";
import type { Match } from "@/lib/types";

/** Matches a staff member can work on: everything for super admins, their sports for coordinators, assigned matches for scorers. */
export async function staffMatches(staff: Staff, f: { status?: string; sport?: string; day?: string } = {}) {
  const supabase = await serverClient();
  let q = supabase.from("matches").select(MATCH_SELECT);
  if (!staff.isSuper) {
    const { data: assigned } = await supabase.from("match_scorers").select("match_id").eq("user_id", staff.userId);
    const ids = (assigned ?? []).map((a) => a.match_id);
    const parts: string[] = [];
    if (ids.length) parts.push(`id.in.(${ids.join(",")})`);
    if (staff.coordinatorSports.length) {
      const { data: cats } = await supabase.from("categories").select("id").in("sport_id", staff.coordinatorSports);
      const cids = (cats ?? []).map((c) => c.id);
      if (cids.length) parts.push(`category_id.in.(${cids.join(",")})`);
    }
    if (!parts.length) return [] as Match[];
    q = q.or(parts.join(","));
  }
  if (f.status === "active") q = q.in("status", ["live", "delayed", "scheduled"]);
  else if (f.status) q = q.eq("status", f.status);
  if (f.sport) q = q.eq("category.sport.slug", f.sport);
  if (f.day) {
    const start = new Date(`${f.day}T00:00:00+05:30`);
    q = q.gte("scheduled_at", start.toISOString()).lt("scheduled_at", new Date(start.getTime() + 86_400_000).toISOString());
  }
  const { data, error } = await q.order("scheduled_at").limit(400);
  if (error) throw new Error(error.message);
  return (data ?? []) as Match[];
}
