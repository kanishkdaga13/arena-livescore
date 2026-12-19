import Link from "next/link";
import { getColleges, getLeaderboard, getLiveMatches, getRecentResults, getTicker, getUpcoming } from "@/lib/queries";
import { MatchList } from "@/components/match-card";
import { AnnouncementTicker } from "@/components/ticker";
import { MyCollegeBlock } from "@/components/home/my-college";
import { NextUpBoard } from "@/components/home/next-up";
import { TeamBadge } from "@/components/team-badge";
import { Empty, PageShell, Section } from "@/components/section";

export const revalidate = 15;

export default async function Home() {
  const [live, upcoming, results, ticker, board, colleges] = await Promise.all([
    getLiveMatches(),
    getUpcoming(6),
    getRecentResults(4),
    getTicker(),
    getLeaderboard(),
    getColleges(),
  ]);

  return (
    <>
      <AnnouncementTicker posts={ticker} />
      <MyCollegeBlock colleges={colleges.map((c) => ({ id: c.id, short_name: c.short_name, color: c.color }))} />

      <PageShell className="pt-4">
        <h1 className="sr-only">Arena live scores</h1>

        <Section
          id="live"
          title={
            <>
              Live now
              <span className="font-score text-[22px] text-muted-foreground" aria-label={`${live.length} matches`}>{live.length}</span>
            </>
          }
          href="/fixtures?status=live"
          linkLabel="All live"
        >
          {live.length ? <MatchList matches={live} /> : <Empty>Nothing is live right now. The next matches are below.</Empty>}
        </Section>

        <Section id="next" title="Next up" href="/fixtures" linkLabel="Full schedule">
          {upcoming.length ? <NextUpBoard matches={upcoming} /> : <Empty>No more matches today. Check the full schedule for tomorrow.</Empty>}
        </Section>

        <div className="grid gap-x-8 lg:grid-cols-[1fr_360px]">
          <Section id="results" title="Results" href="/fixtures?status=results" linkLabel="All results">
            <MatchList matches={results} className="lg:grid-cols-1" />
          </Section>

          <Section id="championship" title="Championship" href="/leaderboard" linkLabel="Full table">
            <ol className="ruled -mx-4 sm:mx-0 sm:border-x">
              {board.slice(0, 5).map((r) => (
                <li key={r.college_id} className="bg-card">
                  <Link href={`/colleges/${r.college_id}`} className="flex min-h-12 items-center gap-3 px-4 hover:bg-accent/60">
                    <span className="w-5 font-score text-2xl">{r.rank}</span>
                    <TeamBadge college={r} size="md" />
                    <span className="flex-1 truncate text-[17px] font-bold">
                      {r.short_name}
                      <span className="ml-2 text-sm font-medium text-muted-foreground" aria-label={`${r.gold} gold, ${r.silver} silver, ${r.bronze} bronze`}>
                        {r.gold}G {r.silver}S {r.bronze}B
                      </span>
                    </span>
                    <span className="font-score text-[28px]">{Number(r.points)}</span>
                    <span className="sr-only">points</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </PageShell>
    </>
  );
}
