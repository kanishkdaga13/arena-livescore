import type { Metadata } from "next";
import Link from "next/link";
import { Pin } from "lucide-react";
import { getPosts } from "@/lib/queries";
import { PageShell, PageTitle, Section } from "@/components/section";
import { fmtDateTime, relative } from "@/lib/format";

export const revalidate = 30;
export const metadata: Metadata = { title: "News & announcements" };

export default async function NewsPage() {
  const posts = await getPosts();
  const announcements = posts.filter((p) => p.kind === "announcement");
  const news = posts.filter((p) => p.kind === "news");
  return (
    <PageShell>
      <PageTitle title="News" kicker="Stories & announcements" />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <Section title="Stories">
          <ul className="grid gap-4 sm:grid-cols-2">
            {news.map((p) => (
              <li key={p.id}>
                <Link href={`/news/${p.id}`} className="block overflow-hidden rounded-xl border bg-card hover:border-primary/60">
                  {p.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.cover_url} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />
                  ) : null}
                  <div className="p-4">
                    <p className="text-xs text-muted-foreground">{relative(p.published_at)}</p>
                    <h2 className="mt-1 font-display text-xl font-bold leading-tight">{p.title}</h2>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Announcements">
          <ul className="space-y-2">
            {announcements.map((p) => (
              <li key={p.id} className="rounded-xl border bg-card p-3 text-sm">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {p.is_pinned ? <Pin className="size-3 text-primary" aria-label="Pinned" /> : null}
                  {fmtDateTime(p.published_at)}
                </p>
                <p className="mt-1 font-medium">{p.title}</p>
                {p.body ? <p className="mt-1 text-muted-foreground">{p.body}</p> : null}
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </PageShell>
  );
}
