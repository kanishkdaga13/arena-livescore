import type { Metadata } from "next";
import { FollowingList } from "@/components/following-list";
import { PageShell, PageTitle } from "@/components/section";

export const metadata: Metadata = { title: "My alerts" };

export default function FollowingPage() {
  return (
    <PageShell className="max-w-2xl">
      <PageTitle title="My alerts" kicker="Push notifications" />
      <p className="mb-4 text-sm text-muted-foreground">
        Follow a college, sport or team and we&apos;ll alert you when its matches start, at key moments (goals, wickets, sets) and at the final result.
      </p>
      <FollowingList />
    </PageShell>
  );
}
