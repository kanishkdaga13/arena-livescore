import Link from "next/link";
import { Search } from "lucide-react";
import { ArenaLogo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { NavLinks } from "./nav-links";
import { Button } from "./ui/button";

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/sports", label: "Sports" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/colleges", label: "Colleges" },
  { href: "/venues", label: "Map" },
  { href: "/gallery", label: "Gallery" },
  { href: "/news", label: "News" },
  { href: "/polls", label: "Polls" },
  { href: "/info", label: "Info" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/" aria-label="Arena home" className="rounded-md">
          <ArenaLogo />
        </Link>
        <nav aria-label="Main" className="ml-4 hidden flex-1 lg:block">
          <NavLinks items={NAV} />
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <Button asChild variant="ghost" size="icon">
            <Link href="/search" aria-label="Search">
              <Search />
            </Link>
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
