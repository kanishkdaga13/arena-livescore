import Link from "next/link";
import { Menu, Search } from "lucide-react";
import { ArenaLogo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { NavLinks } from "./nav-links";
import { Button } from "./ui/button";
import { getSettings } from "@/lib/queries";
import { festDayNumber } from "@/lib/format";

export const NAV = [
  { href: "/", label: "Live" },
  { href: "/fixtures", label: "Schedule" },
  { href: "/sports", label: "Sports" },
  { href: "/leaderboard", label: "Championship" },
  { href: "/colleges", label: "Colleges" },
  { href: "/venues", label: "Map" },
  { href: "/news", label: "News" },
  { href: "/info", label: "Info" },
];

export async function SiteHeader() {
  const settings = await getSettings().catch(() => null);
  const day = settings?.starts_on ? festDayNumber(new Date().toISOString(), settings.starts_on) : null;
  const total = settings?.starts_on && settings.ends_on ? festDayNumber(settings.ends_on, settings.starts_on) : null;
  const dayLabel = day && total && day >= 1 && day <= total ? `Day ${day} of ${total}` : null;
  return (
    <header className="sticky top-0 z-40 border-b border-strong bg-background">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-foreground focus:px-3 focus:py-2 focus:text-background">
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" aria-label="Arena, live scores home" className="rounded-sm">
          <ArenaLogo edition={settings?.edition} />
        </Link>
        {dayLabel ? <span className="text-sm font-semibold text-muted-foreground">{dayLabel}</span> : null}
        <nav aria-label="Main" className="ml-4 hidden flex-1 lg:block">
          <NavLinks items={NAV} />
        </nav>
        <div className="ml-auto flex items-center">
          <Button asChild variant="ghost" size="icon">
            <Link href="/search" aria-label="Search">
              <Search />
            </Link>
          </Button>
          <ThemeToggle />
          <Button asChild variant="ghost" size="icon" className="lg:hidden">
            <Link href="/more" aria-label="More: gallery, news, polls, rules and info">
              <Menu />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
