import { Megaphone } from "lucide-react";
import type { Post } from "@/lib/types";

export function AnnouncementTicker({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;
  const items = [...posts, ...posts];
  return (
    <section aria-label="Announcements" className="flex items-center overflow-hidden border-y bg-primary/10">
      <span className="z-10 flex shrink-0 items-center gap-1.5 bg-primary px-3 py-2 text-xs font-black uppercase tracking-wider text-primary-foreground">
        <Megaphone className="size-3.5" aria-hidden />
        Updates
      </span>
      <div className="relative flex-1 overflow-hidden">
        <ul className="ticker-track flex w-max gap-10 whitespace-nowrap py-2 pl-6 text-sm font-medium" tabIndex={0}>
          {items.map((p, i) => (
            <li key={`${p.id}-${i}`} aria-hidden={i >= posts.length} className="flex items-center gap-10">
              {p.title}
              <span aria-hidden className="text-primary">◆</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
