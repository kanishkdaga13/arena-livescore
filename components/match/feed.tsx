import { Zap } from "lucide-react";
import type { MatchEvent } from "@/lib/types";
import { fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Empty } from "../section";

export function EventFeed({ events, homeColor, awayColor }: { events: MatchEvent[]; homeColor?: string; awayColor?: string }) {
  const visible = events.filter((e) => e.description);
  if (!visible.length) return <Empty>Play-by-play will appear here once the match starts.</Empty>;
  return (
    <ol className="space-y-1.5" aria-live="polite" aria-relevant="additions">
      {visible.map((e) => {
        const minute = e.clock_seconds != null && ["goal", "card", "points", "kabaddi_points", "foul"].includes(e.type) ? `${Math.floor(e.clock_seconds / 60) + 1}'` : null;
        return (
          <li
            key={e.id}
            className={cn(
              "flex items-start gap-3 rounded-lg border-l-4 bg-card px-3 py-2 text-sm animate-in fade-in-0 slide-in-from-top-1",
              e.is_key && "bg-primary/10 font-semibold",
            )}
            style={{ borderLeftColor: e.side === "home" ? homeColor : e.side === "away" ? awayColor : "var(--border)" }}
          >
            <span className="w-12 shrink-0 pt-0.5 text-xs tabular-nums text-muted-foreground">{minute ?? fmtTime(e.created_at)}</span>
            <span className="flex-1">
              {e.is_key ? <Zap className="mr-1 inline size-3.5 text-primary" aria-label="Key moment" /> : null}
              {e.description}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
