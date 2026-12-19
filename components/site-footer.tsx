import Link from "next/link";
import { getSponsors } from "@/lib/queries";
import { ArenaLogo } from "./logo";

export async function SiteFooter() {
  const sponsors = await getSponsors().catch(() => []);
  return (
    <footer className="mt-12 border-t bg-card/40 pb-24 lg:pb-8">
      {sponsors.length ? (
        <section aria-label="Sponsors" className="mx-auto max-w-6xl px-4 py-6">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Our partners</h2>
          <ul className="flex flex-wrap items-center gap-3">
            {sponsors.map((s) => (
              <li key={s.id}>
                <a
                  href={s.website ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="flex h-12 min-w-28 items-center justify-center rounded-lg border bg-background px-4 text-sm font-bold text-muted-foreground"
                >
                  {s.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.logo_url} alt={s.name} className="max-h-8 w-auto" loading="lazy" />
                  ) : (
                    s.name
                  )}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t px-4 py-6 text-sm text-muted-foreground">
        <div className="flex items-center gap-3">
          <ArenaLogo className="text-lg text-foreground" />
          <span>BITS Pilani, Hyderabad Campus</span>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-4">
          <Link href="/rules" className="hover:text-foreground">Rules</Link>
          <Link href="/info" className="hover:text-foreground">Registration & FAQ</Link>
          <Link href="/bigscreen" className="hover:text-foreground">Big screen</Link>
          <Link href="/admin" className="hover:text-foreground">Admin</Link>
        </nav>
      </div>
    </footer>
  );
}
