import Link from "next/link";
import { Radio, Timer, Trophy } from "lucide-react";
import { getLeaderboard, getLiveMatches, getPolls, getPosts, getRecentResults, getSettings, getTicker, getUpcoming } from "@/lib/queries";
import { MatchCard } from "@/components/match-card";
import { AnnouncementTicker } from "@/components/ticker";
import { LeaderboardTable } from "@/components/leaderboard-table";
import { PollCard } from "@/components/poll-card";
import { Empty, PageShell, Section } from "@/components/section";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { festDayNumber, relative } from "@/lib/format";

export const revalidate = 15;

export default async function Home() {
  const [settings, live, upcoming, results, ticker, board, news, polls] = await Promise.all([
    getSettings(),
    getLiveMatches(),
    getUpcoming(6),
    getRecentResults(6),
    getTicker(),
    getLeaderboard(),
    getPosts("news"),
    getPolls({ openOnly: true }),
  ]);
  const now = new Date().toISOString();
  const day = festDayNumber(now, settings?.starts_on ?? null);
  const totalDays = settings?.starts_on && settings.ends_on ? festDayNumber(settings.ends_on, settings.starts_on) : null;

  return (
    <>
      <section className="stripes border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-6 sm:py-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">
              {settings?.edition ?? "Arena"}
              {day && totalDays && day >= 1 && day <= totalDays ? ` · Day ${day} of ${totalDays}` : ""}
            </p>
            <h1 className="mt-1 font-display text-5xl font-black uppercase italic leading-[0.9] tracking-tight sm:text-7xl">
              {live.length ? (
                <>
                  <span className="text-live">{live.length}</span> live now
                </>
              ) : (
                "Game on"
              )}
            </h1>
            <p className="mt-2 max-w-md text-muted-foreground">{settings?.tagline ?? "Live scores from the BITS Hyderabad inter-college sports fest."}</p>
          </div>
          <div className="flex gap-2">
            <Button asChild>
              <Link href="/fixtures">All fixtures</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/leaderboard">Medal table</Link>
            </Button>
          </div>
        </div>
      </section>
      <AnnouncementTicker posts={ticker} />

      <PageShell>
        <Section title={<><Radio className="size-5 text-live" aria-hidden />Live now</>} id="live" href="/fixtures?status=live">
          {live.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {live.map((m) => <MatchCard key={m.id} match={m} />)}
            </div>
          ) : (
            <Empty>No matches are live right now. Check what&apos;s starting soon below.</Empty>
          )}
        </Section>

        <Section title={<><Timer className="size-5 text-primary" aria-hidden />Starting soon</>} id="soon" href="/fixtures?status=upcoming">
          {upcoming.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((m) => <MatchCard key={m.id} match={m} countdown />)}
            </div>
          ) : (
            <Empty>Nothing scheduled in the next few hours.</Empty>
          )}
        </Section>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <Section title="Latest results" href="/fixtures?status=results">
              <div className="grid gap-3 sm:grid-cols-2">
                {results.map((m) => <MatchCard key={m.id} match={m} />)}
              </div>
            </Section>
            {news.length ? (
              <Section title="News" href="/news">
                <ul className="grid gap-3 sm:grid-cols-2">
                  {news.slice(0, 4).map((p) => (
                    <li key={p.id}>
                      <Link href={`/news/${p.id}`} className="block h-full rounded-xl border bg-card p-4 hover:border-primary/60">
                        <p className="text-xs text-muted-foreground">{relative(p.published_at)}</p>
                        <h3 className="mt-1 font-display text-xl font-bold leading-tight">{p.title}</h3>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
          </div>
          <aside className="space-y-8">
            <Section title={<><Trophy className="size-5 text-primary" aria-hidden />Championship</>} id="championship" href="/leaderboard">
              <Card className="p-2">
                <LeaderboardTable rows={board} limit={6} />
              </Card>
            </Section>
            {polls.slice(0, 2).map((p) => (
              <PollCard key={p.id} poll={p} />
            ))}
          </aside>
        </div>
        <p className="sr-only">Page generated {now}</p>
      </PageShell>
    </>
  );
}
