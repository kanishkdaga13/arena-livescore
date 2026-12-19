"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useBrowserValue } from "@/hooks/use-now";
import { Navigation } from "lucide-react";
import type { Venue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Skeleton } from "./ui/skeleton";

const VenueMap = dynamic(() => import("./venue-map"), { ssr: false, loading: () => <Skeleton className="h-[55dvh] min-h-80 w-full rounded-xl" /> });

export function VenuesExplorer({ venues, liveByVenue }: { venues: Venue[]; liveByVenue: Record<string, number> }) {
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
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <VenueMap venues={venues} selected={selected} />
      <ul className="space-y-2 lg:max-h-[55dvh] lg:overflow-y-auto">
        {venues.map((v) => (
          <li key={v.id} id={v.id} className={cn("rounded-xl border bg-card p-3", selected === v.id && "border-primary")}>
            <button type="button" className="w-full text-left" onClick={() => setSelected(v.id)} aria-pressed={selected === v.id}>
              <span className="flex items-center justify-between gap-2">
                <span className="font-semibold">{v.name}</span>
                {liveByVenue[v.id] ? <span className="rounded bg-live px-1.5 text-[10px] font-black text-white">{liveByVenue[v.id]} LIVE</span> : null}
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{v.directions}</span>
            </button>
            {v.lat && v.lng ? (
              <Button asChild size="sm" variant="outline" className="mt-2">
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}&travelmode=walking`} target="_blank" rel="noopener noreferrer">
                  <Navigation />
                  Directions
                </a>
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
