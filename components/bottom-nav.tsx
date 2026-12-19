"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, MapPinned, Radio, Shield, Trophy } from "lucide-react";
import { useMyCollege } from "@/hooks/use-my-college";
import { cn } from "@/lib/utils";

/** Thumb-reachable tab bar on phones, in the order of what spectators need. */
export function BottomNav() {
  const path = usePathname();
  const mine = useMyCollege();
  if (path.startsWith("/admin") || path.startsWith("/bigscreen")) return null;
  const myHref = mine ? `/colleges/${mine.id}` : "/my-college";
  const items = [
    { href: "/", label: "Live", icon: Radio, active: path === "/" || path.startsWith("/matches/") },
    { href: "/fixtures", label: "Schedule", icon: CalendarClock, active: path.startsWith("/fixtures") },
    { href: myHref, label: mine ? mine.short_name : "My college", icon: Shield, active: path === myHref || path === "/my-college" },
    { href: "/leaderboard", label: "Table", icon: Trophy, active: path.startsWith("/leaderboard") || path.startsWith("/sports") },
    { href: "/venues", label: "Map", icon: MapPinned, active: path.startsWith("/venues") },
  ];
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-strong bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {items.map(({ href, label, icon: Icon, active }) => (
          <li key={label === "My college" || mine?.short_name === label ? "mine" : href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground",
                active && "text-foreground after:absolute after:inset-x-3 after:top-0 after:h-[3px] after:bg-foreground",
              )}
            >
              <Icon className="size-5" aria-hidden strokeWidth={active ? 2.5 : 2} />
              <span className="max-w-full truncate px-1">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
