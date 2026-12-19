import "server-only";
import { serverClient } from "@/lib/supabase/server";
import type { Staff } from "@/lib/auth";

export async function formData(staff: Staff) {
  const supabase = await serverClient();
  let cq = supabase.from("categories").select("id, name, sport_id, sport:sports(name, sort_order)").order("sort_order");
  if (!staff.isSuper) cq = cq.in("sport_id", staff.coordinatorSports.length ? staff.coordinatorSports : ["00000000-0000-0000-0000-000000000000"]);
  const { data: cats } = await cq;
  const catIds = (cats ?? []).map((c) => c.id);
  const [{ data: teams }, { data: venues }, { data: sibs }] = await Promise.all([
    catIds.length ? supabase.from("teams").select("id, name, category_id").in("category_id", catIds).order("name") : Promise.resolve({ data: [] }),
    supabase.from("venues").select("id, name").order("name"),
    catIds.length ? supabase.from("matches").select("id, title, stage, category_id").in("category_id", catIds).in("stage", ["round_of_32", "round_of_16", "quarter_final", "semi_final", "third_place", "final", "event_final"]) : Promise.resolve({ data: [] }),
  ]);
  return {
    categories: ((cats ?? []) as unknown as { id: string; name: string; sport: { name: string } }[]).map((c) => ({ id: c.id, name: c.name, sport: c.sport.name })),
    teams: (teams ?? []) as { id: string; name: string; category_id: string }[],
    venues: (venues ?? []) as { id: string; name: string }[],
    siblings: ((sibs ?? []) as { id: string; title: string | null; stage: string; category_id: string }[]).map((s) => ({ id: s.id, name: s.title ?? s.stage, category_id: s.category_id })),
  };
}
