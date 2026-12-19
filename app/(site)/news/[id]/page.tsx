import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPost } from "@/lib/queries";
import { SimpleMarkdown } from "@/components/markdown";
import { ShareButton } from "@/components/match/share-button";
import { PageShell } from "@/components/section";
import { fmtDateTime } from "@/lib/format";

export const revalidate = 60;

/** Render on first request, then cache and revalidate (ISR) */
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/news/[id]">): Promise<Metadata> {
  const p = await getPost((await params).id);
  return p ? { title: p.title, openGraph: p.cover_url ? { images: [p.cover_url] } : undefined } : {};
}

export default async function PostPage({ params }: PageProps<"/news/[id]">) {
  const post = await getPost((await params).id);
  if (!post) notFound();
  return (
    <PageShell className="max-w-3xl">
      <article>
        <p className="text-xs font-bold uppercase tracking-widest text-primary">{post.kind}</p>
        <h1 className="mt-2 font-display text-4xl font-black leading-tight sm:text-5xl">{post.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{fmtDateTime(post.published_at)}</p>
        {post.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.cover_url} alt="" className="mt-5 w-full rounded-xl" />
        ) : null}
        <SimpleMarkdown text={post.body} className="mt-4 text-lg" />
        <div className="mt-6">
          <ShareButton title={post.title} text={post.title} path={`/news/${post.id}`} />
        </div>
      </article>
    </PageShell>
  );
}
