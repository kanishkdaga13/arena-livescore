import type { Metadata } from "next";
import { getLiveMatches, getVenues } from "@/lib/queries";
import { VenuesExplorer } from "@/components/venues-explorer";
import { PageShell, PageTitle } from "@/components/section";

export const revalidate = 60;
export const metadata: Metadata = { title: "Venue map" };

export default async function VenuesPage() {
  const [venues, live] = await Promise.all([getVenues(), getLiveMatches()]);
  const liveByVenue: Record<string, number> = {};
  for (const m of live) if (m.venue_id) liveByVenue[m.venue_id] = (liveByVenue[m.venue_id] ?? 0) + 1;
  return (
    <PageShell>
      <PageTitle title="Venues" kicker="Campus map" />
      <VenuesExplorer venues={venues} liveByVenue={liveByVenue} />
    </PageShell>
  );
}
