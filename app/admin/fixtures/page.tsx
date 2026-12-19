import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/queries";
import { istDate } from "@/lib/format";
import { DEFAULT_MINUTES } from "@/lib/fixtures/duration";
import { isIndividual } from "@/lib/scoring";
import type { ScoringTemplate } from "@/lib/scoring/types";
import { FixtureGenerator, type GeneratorCategory } from "@/components/admin/fixture-generator";
import { ActionForm } from "@/components/admin/action-form";
import { fillKnockout } from "../_actions/fixtures";

export const metadata = { title: "Generate fixtures" };

export default async function GenerateFixtures() {
  const staff = await requireStaff();
  if (!staff.isSuper && !staff.coordinatorSports.length) redirect("/admin?error=forbidden");
  const db = await serverClient();
  let cq = db.from("categories").select("id, name, sport_id, competition_format, scoring_template, sport:sports(name, scoring_template), teams:teams!teams_category_id_fkey(count), matches:matches!matches_category_id_fkey(count)").order("sort_order");
  let wq = db.from("matches").select("category_id, home_team_id, away_team_id, home_source, away_source, category:categories!inner(sport_id)").eq("status", "scheduled").or("home_source.not.is.null,away_source.not.is.null");
  if (!staff.isSuper) {
    cq = cq.in("sport_id", staff.coordinatorSports);
    wq = wq.in("category.sport_id", staff.coordinatorSports);
  }
  const [{ data, error }, { data: venues }, { data: waiting }, settings] = await Promise.all([
    cq,
    db.from("venues").select("id, name, capacity").order("name"),
    wq,
    getSettings(),
  ]);
  if (error) throw new Error(error.message);
  const categories: GeneratorCategory[] = (data as unknown as {
    id: string; name: string; competition_format: string; scoring_template: ScoringTemplate | null;
    sport: { name: string; scoring_template: ScoringTemplate }; teams: { count: number }[]; matches: { count: number }[];
  }[])
    .map((c) => ({ c, t: c.scoring_template ?? c.sport.scoring_template }))
    .filter(({ t }) => !isIndividual(t))
    .map(({ c, t }) => ({ id: c.id, name: `${c.sport.name}, ${c.name}`, format: c.competition_format, teams: c.teams[0]?.count ?? 0, matches: c.matches[0]?.count ?? 0, minutes: DEFAULT_MINUTES[t] }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const open = new Set((waiting ?? []).filter((m) => (m.home_source && !m.home_team_id) || (m.away_source && !m.away_team_id)).map((m) => m.category_id as string));
  const today = istDate(new Date());

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="mb-2 font-display text-[28px] leading-8">Generate fixtures</h1>
        <p className="text-sm text-muted-foreground">Makes the draw and a timetable that avoids every fixture already planned. Nothing is saved until you press Create. Heats and results-sheet events are still added by hand.</p>
      </div>
      <FixtureGenerator categories={categories} venues={(venues ?? []) as { id: string; name: string; capacity: number }[]} from={settings?.starts_on ?? today} to={settings?.ends_on ?? today} />
      {open.size ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl">Fill knockouts from group results</h2>
          <p className="text-sm text-muted-foreground">Once a group is finished, this puts its qualifiers into the knockout matches. Check the group table first.</p>
          {categories.filter((c) => open.has(c.id)).map((c) => (
            <ActionForm key={c.id} action={fillKnockout} submit="Place qualifiers" variant="outline" className="rounded-md border bg-card p-3">
              <input type="hidden" name="category_id" value={c.id} />
              <p className="font-semibold">{c.name}</p>
            </ActionForm>
          ))}
        </section>
      ) : null}
    </div>
  );
}
