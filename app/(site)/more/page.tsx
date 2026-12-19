import type { Metadata } from "next";
import Link from "next/link";
import { Bell, BookOpen, Building2, Images, Info, MapPin, MonitorPlay, Newspaper, Search, Vote } from "lucide-react";
import { PageShell, PageTitle } from "@/components/section";

export const metadata: Metadata = { title: "More" };

const LINKS = [
  { href: "/colleges", label: "Colleges", icon: Building2 },
  { href: "/following", label: "My alerts", icon: Bell },
  { href: "/venues", label: "Venue map", icon: MapPin },
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/news", label: "News", icon: Newspaper },
  { href: "/polls", label: "Polls & MVP", icon: Vote },
  { href: "/rules", label: "Rules", icon: BookOpen },
  { href: "/info", label: "Registration & FAQ", icon: Info },
  { href: "/search", label: "Search", icon: Search },
  { href: "/bigscreen", label: "Big screen", icon: MonitorPlay },
];

export default function MorePage() {
  return (
    <PageShell>
      <PageTitle title="More" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex h-24 flex-col justify-between rounded-xl border bg-card p-4 font-semibold hover:border-primary/60">
              <Icon className="size-6 text-primary" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
