import Link from "next/link";
import { MinutesUntil } from "../countdown";
import { SportIcon } from "../sport-icon";
import { fmtTime } from "@/lib/format";
import type { Match } from "@/lib/types";

/**
 * Departure board: what starts next, sorted by time, with the ground on every row,
 * because spectators pick where to walk next by time and place.
 */
export function NextUpBoard({ matches }: { matches: Match[] }) {
  return (
    <ol className="ruled -mx-4 sm:mx-0 sm:border-x">
      {matches.map((m) => {
        const sport = m.category?.sport;
        const who = m.home || m.away ? `${m.home?.name ?? "To be decided"} v ${m.away?.name ?? "to be decided"}` : (m.title ?? "");
        return (
          <li key={m.id} className="bg-card">
            <Link href={`/matches/${m.id}`} className="grid grid-cols-[4.25rem_1fr_auto] items-baseline gap-x-3 px-4 py-2.5 hover:bg-accent/60">
              <span className="font-score text-[26px] leading-none">
                {fmtTime(m.scheduled_at).replace(/\s?[ap]m$/i, "")}
                <span className="block font-sans text-xs font-semibold text-muted-foreground [font-variation-settings:normal]">{fmtTime(m.scheduled_at).match(/[ap]m$/i)?.[0]}</span>
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate text-[15px] font-bold">
                  {sport ? <SportIcon icon={sport.icon} /> : null}
                  {sport?.name}
                  <span className="truncate font-medium text-muted-foreground">{m.category?.name}</span>
                </span>
                <span className="block truncate text-[15px]">{who}</span>
                <span className="block truncate text-sm text-muted-foreground">{m.venue?.name}</span>
              </span>
              <MinutesUntil to={m.scheduled_at} className="text-right text-sm font-semibold whitespace-nowrap" />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
