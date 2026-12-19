import type { Metadata } from "next";
import { getLiveMatches, getVenues } from "@/lib/queries";
import { VenuesExplorer } from "@/components/venues-explorer";
import { PageShell, PageTitle } from "@/components/section";

export const revalidate = 60;
export const metadata: Metadata = { title: "Venue map" };

export default async function VenuesPage() {
  const [venues, live] = await Promise.all([getVenues(), getLiveMatches()]);
  const liveByVenue: Record<string, string[]> = {};
  for (const m of live) {
    if (!m.venue_id) continue;
    const who = m.home || m.away ? `${m.home?.name ?? "?"} v ${m.away?.name ?? "?"}` : (m.title ?? "");
    (liveByVenue[m.venue_id] ??= []).push(`${m.category?.sport.name}: ${who}`);
  }
  return (
    <PageShell>
      <PageTitle title="Grounds and venues" />
      <p className="-mt-3 mb-4 text-[15px] text-muted-foreground">Yellow pins have a match on now. Directions open walking routes in your maps app.</p>
      <VenuesExplorer venues={venues} liveByVenue={liveByVenue} />
    </PageShell>
  );
}
