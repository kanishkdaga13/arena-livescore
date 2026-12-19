import type { Metadata } from "next";
import { getPolls } from "@/lib/queries";
import { PollCard } from "@/components/poll-card";
import { Empty, PageShell, PageTitle } from "@/components/section";

export const revalidate = 30;
export const metadata: Metadata = { title: "Polls and MVP voting" };

export default async function PollsPage() {
  const polls = await getPolls();
  return (
    <PageShell>
      <PageTitle title="Polls" />
      <h2 className="sr-only">Open polls</h2>
      {polls.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{polls.map((p) => <PollCard key={p.id} poll={p} />)}</div> : <Empty>No polls are open right now.</Empty>}
    </PageShell>
  );
}
