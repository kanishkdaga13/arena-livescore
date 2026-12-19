import type { Metadata } from "next";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { ArenaLogo } from "@/components/logo";
import { NavLinks } from "@/components/nav-links";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "./_actions/auth";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Arena admin" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const coord = staff.isSuper || staff.coordinatorSports.length > 0;
  const nav = [
    { href: "/admin", label: "Dashboard", show: true },
    { href: "/admin/matches", label: "Matches", show: true },
    { href: "/admin/fixtures", label: "Generate fixtures", show: coord },
    { href: "/admin/clashes", label: "Clashes", show: coord },
    { href: "/admin/import", label: "CSV import", show: coord },
    { href: "/admin/sports", label: "Sports", show: coord },
    { href: "/admin/posts", label: "Announcements", show: coord },
    { href: "/admin/media", label: "Media", show: true },
    { href: "/admin/polls", label: "Polls", show: staff.isSuper },
    { href: "/admin/settings", label: "Settings", show: staff.isSuper },
    { href: "/admin/users", label: "Users", show: staff.isSuper },
    { href: "/admin/audit", label: "Audit log", show: coord },
  ].filter((n) => n.show);
  const role = staff.isSuper ? "Super admin" : staff.coordinatorSports.length ? "Sport coordinator" : "Scorer";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <Link href="/admin" aria-label="Admin home"><ArenaLogo className="text-xl" /></Link>
          <span className="rounded-[3px] border border-strong px-1.5 py-0.5 text-[13px] font-semibold">{role}</span>
          <div className="ml-auto flex items-center gap-1">
            <Button asChild variant="ghost" size="sm"><Link href="/">View site</Link></Button>
            <ThemeToggle />
            <form action={signOut}>
              <Button variant="ghost" size="icon" aria-label="Sign out"><LogOut /></Button>
            </form>
          </div>
        </div>
        <nav aria-label="Admin" className="no-scrollbar mx-auto max-w-6xl overflow-x-auto px-2 pb-2">
          <NavLinks items={nav} />
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
