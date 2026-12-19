import type { Metadata } from "next";
import Link from "next/link";
import { getMedia, getSports } from "@/lib/queries";
import { Gallery } from "@/components/gallery";
import { Empty, PageShell, PageTitle } from "@/components/section";
import { brief } from "@/lib/brief";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Gallery & highlights" };

const load = brief((sport?: string, day?: number) => Promise.all([getMedia({ sport, day }), getSports()]), 30_000);

export default async function GalleryPage({ searchParams }: PageProps<"/gallery">) {
  const sp = await searchParams;
  const sport = typeof sp.sport === "string" ? sp.sport : undefined;
  const day = typeof sp.day === "string" && /^\d{1,2}$/.test(sp.day) ? Number(sp.day) : undefined;
  const [items, sports] = await load(sport, day);
  const chip = (href: string, label: string, active: boolean) => (
    <Link key={href} href={href} scroll={false} aria-current={active ? "page" : undefined} className={cn("whitespace-nowrap rounded-full border px-3 py-1 text-sm font-semibold", active ? "border-primary bg-primary text-primary-foreground" : "hover:border-strong")}>
      {label}
    </Link>
  );
  const q = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ sport, day, ...o }).forEach(([k, v]) => v !== undefined && v !== "" && p.set(k, String(v)));
    return `/gallery?${p}`;
  };
  return (
    <PageShell>
      <PageTitle title="Gallery" />
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
        {chip(q({ day: undefined }), "All days", !day)}
        {[1, 2, 3, 4].map((d) => chip(q({ day: d }), `Day ${d}`, day === d))}
      </div>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        {chip(q({ sport: "" }), "All sports", !sport)}
        {sports.map((s) => chip(q({ sport: s.slug }), s.name, sport === s.slug))}
      </div>
      {items.length ? <Gallery items={items} /> : <Empty>No photos here yet.</Empty>}
    </PageShell>
  );
}
