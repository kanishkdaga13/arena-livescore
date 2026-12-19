"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useBrowserValue } from "@/hooks/use-now";
import { Navigation } from "lucide-react";
import type { Venue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import { LiveBadge } from "./live-badge";

const VenueMap = dynamic(() => import("./venue-map"), { ssr: false, loading: () => <Skeleton className="h-[45dvh] min-h-72 w-full rounded-none sm:rounded-md" /> });

export function VenuesExplorer({ venues, liveByVenue }: { venues: Venue[]; liveByVenue: Record<string, string[]> }) {
  const [picked, setSelected] = useState<string | undefined>();
  const hash = useBrowserValue(
    () => window.location.hash.slice(1),
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    "",
  );
  const selected = picked ?? (hash || undefined);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <div className="-mx-4 sm:mx-0">
        <VenueMap venues={venues} selected={selected} live={liveByVenue} />
      </div>
      <ul className="ruled -mx-4 sm:mx-0 sm:border-x lg:max-h-[70dvh] lg:overflow-y-auto">
        {venues.map((v) => {
          const live = liveByVenue[v.id] ?? [];
          return (
            <li key={v.id} id={v.id} className={cn("scroll-mt-20 bg-card px-4 py-3", selected === v.id && "shadow-[inset_4px_0_0_var(--strong)]")}>
              <div className="flex items-start gap-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelected(v.id)} aria-pressed={selected === v.id}>
                  <span className="block text-[17px] font-bold">{v.name}</span>
                  {v.directions ? <span className="mt-0.5 block text-[15px] text-muted-foreground">{v.directions}</span> : null}
                </button>
                {v.lat && v.lng ? (
                  <Button asChild size="sm" className="h-10 shrink-0">
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}&travelmode=walking`} target="_blank" rel="noopener noreferrer">
                      <Navigation />
                      Directions
                    </a>
                  </Button>
                ) : null}
              </div>
              {live.length ? (
                <ul className="mt-2 space-y-1">
                  {live.map((t) => (
                    <li key={t} className="flex items-center gap-2 text-[15px]">
                      <LiveBadge />
                      <span className="truncate font-semibold">{t}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
