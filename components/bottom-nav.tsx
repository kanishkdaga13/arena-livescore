"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, LayoutGrid, Medal, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/fixtures", label: "Fixtures", icon: CalendarDays },
  { href: "/sports", label: "Sports", icon: Trophy },
  { href: "/leaderboard", label: "Medals", icon: Medal },
  { href: "/more", label: "More", icon: LayoutGrid },
];

/** Thumb-reachable tab bar on phones. */
export function BottomNav() {
  const path = usePathname();
  if (path.startsWith("/admin") || path.startsWith("/bigscreen")) return null;
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-muted-foreground", active && "text-primary")}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
