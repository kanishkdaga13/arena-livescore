import type { Metadata } from "next";
import { getLeaderboard, getLiveMatches, getRecentResults, getTicker, getUpcoming } from "@/lib/queries";
import { brief } from "@/lib/brief";
import { BigScreen } from "@/components/bigscreen";

const load = brief(() => Promise.all([getLiveMatches(), getUpcoming(8), getRecentResults(6), getLeaderboard(), getTicker()]), 15_000);
export const metadata: Metadata = { title: "Big screen" };

export default async function BigScreenPage({ searchParams }: PageProps<"/bigscreen">) {
  const sp = await searchParams;
  const sport = typeof sp.sport === "string" ? sp.sport : null;
  const [live, upcoming, results, board, ticker] = await load();
  const f = <T extends { category?: { sport: { slug: string } } }>(xs: T[]) => (sport ? xs.filter((m) => m.category?.sport.slug === sport) : xs);
  return <BigScreen live={f(live)} upcoming={f(upcoming)} results={f(results)} board={board.slice(0, 8)} ticker={ticker} />;
}
