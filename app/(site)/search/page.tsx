import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { search } from "@/lib/queries";
import { Empty, PageShell, PageTitle } from "@/components/section";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Search" };

const KIND: Record<string, string> = { college: "Colleges", team: "Teams", player: "Players", match: "Matches", sport: "Sports" };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const results = q ? await search(q) : [];
  const groups = Object.keys(KIND).map((k) => ({ k, rows: results.filter((r) => r.kind === k) })).filter((g) => g.rows.length);
  return (
    <PageShell className="max-w-3xl">
      <PageTitle title="Search" />
      <form action="/search" role="search" className="mb-6 flex gap-2">
        <label htmlFor="q" className="sr-only">Search teams, players and matches</label>
        <Input id="q" name="q" defaultValue={q} placeholder="Teams, players, colleges, matches…" autoFocus className="h-12 text-base" />
        <Button type="submit" size="lg" aria-label="Search"><Search /></Button>
      </form>
      {q && !results.length ? <Empty>Nothing found for “{q}”.</Empty> : null}
      {groups.map((g) => (
        <section key={g.k} className="mb-6" aria-labelledby={`g-${g.k}`}>
          <h2 id={`g-${g.k}`} className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{KIND[g.k]}</h2>
          <ul className="divide-y rounded-xl border bg-card">
            {g.rows.map((r) => (
              <li key={`${r.kind}-${r.id}`}>
                <Link href={r.href} className="block px-4 py-3 hover:bg-muted/40">
                  <span className="font-semibold">{r.title}</span>
                  <span className="block text-xs text-muted-foreground">{r.subtitle}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </PageShell>
  );
}
