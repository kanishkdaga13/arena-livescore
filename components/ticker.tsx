import Link from "next/link";
import type { Post } from "@/lib/types";

/** The latest pinned notice as one static line (the motion budget is reserved for scores). */
export function AnnouncementTicker({ posts }: { posts: Post[] }) {
  const p = posts[0];
  if (!p) return null;
  return (
    <section aria-label="Latest notice" className="border-b bg-card">
      <Link href={`/news/${p.id}`} className="mx-auto flex max-w-6xl items-baseline gap-2 px-4 py-2.5 text-[15px] leading-snug">
        <span className="shrink-0 font-bold">Notice</span>
        <span className="line-clamp-2 text-foreground">{p.title}</span>
        {posts.length > 1 ? <span className="ml-auto shrink-0 text-sm text-muted-foreground">+{posts.length - 1} more</span> : null}
      </Link>
    </section>
  );
}
