"use client";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTimeCheck } from "@/hooks/use-now";
import { browserClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/supabase/env";
import type { Match } from "@/lib/types";

type Patch = Partial<Match>;
interface Live {
  /** the tab is on screen */
  onScreen: boolean;
  patches: Record<string, Patch>;
  /** A match on screen is live or about to be: stay connected until the returned function is called. */
  follow: () => () => void;
}
const Ctx = createContext<Live>({ onScreen: true, patches: {}, follow: () => () => {} });

const HIDDEN_GRACE_MS = 30_000;
const POLL_MS = 20_000;
const SOON_MS = 20 * 60_000;
const OVERDUE_MS = 3 * 3600_000;

/** Can this match change any moment? Live, held up, about to start, or late starting. */
export function isActive(status: Match["status"], startsAt: string, now = Date.now()) {
  if (status === "live" || status === "delayed") return true;
  const wait = Date.parse(startsAt) - now;
  return status === "scheduled" && wait < SOON_MS && wait > -OVERDUE_MS;
}


/** True while the tab is on screen, and for a little while after, so a quick app switch doesn't reconnect. */
function useOnScreen() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const change = () => {
      clearTimeout(t);
      if (document.visibilityState === "visible") setOn(true);
      else t = setTimeout(() => setOn(false), HIDDEN_GRACE_MS);
    };
    document.addEventListener("visibilitychange", change);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", change);
    };
  }, []);
  return on;
}

/**
 * One realtime channel for every match row on the page. Cards merge patches over the
 * server-rendered match, so scores tick without reloading. A status change (e.g. a match
 * going live) triggers a throttled router.refresh() so lists re-sort.
 *
 * Connections are limited by the database plan, so a page only holds one while it is on
 * screen and shows a match that can change. If the limit is reached, or the network blocks
 * web sockets, the page refreshes itself every 20 seconds instead.
 */
export function RealtimeMatches({ children }: { children: React.ReactNode }) {
  const [patches, setPatches] = useState<Record<string, Patch>>({});
  const [followers, setFollowers] = useState(0);
  const router = useRouter();
  const lastRefresh = useRef(0);
  const wasHidden = useRef(false);
  const onScreen = useOnScreen();
  const isAdmin = usePathname().startsWith("/admin");
  const connect = isConfigured && onScreen && followers > 0;

  // back on screen after being away: catch up on what was missed
  useEffect(() => {
    if (!onScreen) wasHidden.current = true;
    else if (wasHidden.current) {
      wasHidden.current = false;
      if (!isAdmin) router.refresh();
    }
  }, [onScreen, isAdmin, router]);

  useEffect(() => {
    if (!connect) return;
    let poll: ReturnType<typeof setInterval> | undefined;
    let closed = false;
    const refresh = () => {
      lastRefresh.current = Date.now();
      router.refresh();
    };
    const supabase = browserClient();
    const channel = supabase
      .channel("matches-feed")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "matches" }, (payload) => {
        const row = payload.new as Match;
        const old = payload.old as Partial<Match>;
        setPatches((p) => ({ ...p, [row.id]: row }));
        if (old.status && old.status !== row.status && Date.now() - lastRefresh.current > 10_000) refresh();
      })
      .subscribe((status) => {
        if (closed) return;
        if (status === "SUBSCRIBED") {
          if (poll) refresh(); // updates between the last poll and now
          clearInterval(poll);
          poll = undefined;
        } else poll ??= setInterval(refresh, POLL_MS);
      });
    return () => {
      closed = true;
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [connect, router]);

  const value = useMemo<Live>(
    () => ({
      onScreen,
      patches,
      follow: () => {
        setFollowers((n) => n + 1);
        return () => setFollowers((n) => n - 1);
      },
    }),
    [patches, onScreen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Merge realtime fields over a server-rendered match (keeps the joined relations). */
export function useLiveMatch(match: Match): Match {
  const { patches, follow } = useContext(Ctx);
  const latest = patches[match.id];
  // a refresh can bring something newer than the last realtime message
  const patch = latest && (!latest.updated_at || Date.parse(latest.updated_at) >= Date.parse(match.updated_at)) ? latest : undefined;
  const status = patch?.status ?? match.status;
  const startsAt = patch?.scheduled_at ?? match.scheduled_at;
  const active = useTimeCheck(() => isActive(status, startsAt));
  const followRef = useRef(follow);

  useEffect(() => {
    if (active) return followRef.current();
  }, [active]);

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

/** Whether a page showing this match should hold its own live connection right now. */
export function useWatching(match: Match): boolean {
  const { onScreen } = useContext(Ctx);
  const active = useTimeCheck(() => isActive(match.status, match.scheduled_at));
  return isConfigured && onScreen && active;
}
