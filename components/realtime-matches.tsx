"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/supabase/env";
import type { Match } from "@/lib/types";

type Patch = Partial<Match>;
const Ctx = createContext<Record<string, Patch>>({});

/**
 * One realtime channel for every match row on the page. Cards merge patches over the
 * server-rendered match, so scores tick without reloading. A status change (e.g. a match
 * going live) triggers a throttled router.refresh() so lists re-sort.
 */
export function RealtimeMatches({ children }: { children: React.ReactNode }) {
  const [patches, setPatches] = useState<Record<string, Patch>>({});
  const router = useRouter();
  const lastRefresh = useRef(0);

  useEffect(() => {
    if (!isConfigured) return;
    const supabase = browserClient();
    const channel = supabase
      .channel("matches-feed")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches" }, (payload) => {
        const row = payload.new as Match;
        const old = payload.old as Partial<Match>;
        setPatches((p) => ({ ...p, [row.id]: row }));
        if (old.status && old.status !== row.status && Date.now() - lastRefresh.current > 10_000) {
          lastRefresh.current = Date.now();
          router.refresh();
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [router]);

  return <Ctx.Provider value={patches}>{children}</Ctx.Provider>;
}

/** Merge realtime fields over a server-rendered match (keeps the joined relations). */
export function useLiveMatch(match: Match): Match {
  const patches = useContext(Ctx);
  const patch = patches[match.id];
  return useMemo(() => {
    if (!patch) return match;
    const fields: Partial<Match> = { ...patch };
    delete fields.category;
    delete fields.venue;
    delete fields.home;
    delete fields.away;
    return { ...match, ...fields };
  }, [match, patch]);
}
