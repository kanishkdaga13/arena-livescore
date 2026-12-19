"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { readFollows, type FollowTarget } from "@/lib/push-client";
import { FollowButton } from "./follow-button";

const HREF = { college: "/colleges/", team: "/teams/", sport: "/sports/" } as const;

export function FollowingList() {
  const [list, setList] = useState<FollowTarget[] | null>(null);
  useEffect(() => {
    const sync = () => setList(readFollows());
    sync();
    window.addEventListener("arena-follows", sync);
    return () => window.removeEventListener("arena-follows", sync);
  }, []);
  if (list === null) return null;
  if (!list.length)
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        You aren&apos;t following anything yet. Tap <b>Follow</b> on a <Link className="text-primary underline" href="/colleges">college</Link>, <Link className="text-primary underline" href="/sports">sport</Link> or team page.
      </p>
    );
  return (
    <ul className="divide-y rounded-xl border bg-card">
      {list.map((f) => (
        <li key={`${f.type}-${f.id}`} className="flex items-center justify-between gap-3 p-3">
          <div>
            <p className="text-xs uppercase text-muted-foreground">{f.type}</p>
            {f.type === "sport" ? <span className="font-semibold">{f.label}</span> : <Link href={`${HREF[f.type]}${f.id}`} className="font-semibold hover:underline">{f.label}</Link>}
          </div>
          <FollowButton target={f} size="sm" />
        </li>
      ))}
    </ul>
  );
}
