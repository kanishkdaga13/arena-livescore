"use client";
import { useState } from "react";
import { Play } from "lucide-react";
import type { Media } from "@/lib/types";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

const youtubeId = (url: string) => url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)?.[1] ?? null;

export function Gallery({ items }: { items: Media[] }) {
  const [open, setOpen] = useState<Media | null>(null);
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((m) => (
          <li key={m.id} className={m.is_highlight ? "col-span-2 row-span-2" : ""}>
            <button
              type="button"
              onClick={() => setOpen(m)}
              className="group relative block aspect-[3/2] h-full w-full overflow-hidden rounded-lg bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
              aria-label={`Open ${m.kind}: ${m.caption ?? "untitled"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.thumb_url ?? (m.kind === "video" && youtubeId(m.url) ? `https://i.ytimg.com/vi/${youtubeId(m.url)}/hqdefault.jpg` : m.url)}
                alt={m.caption ?? ""}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {m.kind === "video" ? (
                <span className="absolute inset-0 grid place-items-center bg-black/30">
                  <Play className="size-10 fill-white text-white" aria-hidden />
                </span>
              ) : null}
              {m.caption ? (
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent p-2 text-left text-xs font-medium text-white">
                  {m.caption}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogTitle className="pr-8 text-base">{open?.caption ?? "Media"}</DialogTitle>
          {open?.kind === "video" ? (
            youtubeId(open.url) ? (
              <iframe
                className="mt-3 aspect-video w-full rounded-lg"
                src={`https://www.youtube-nocookie.com/embed/${youtubeId(open.url)}?autoplay=1`}
                title={open.caption ?? "Video"}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video className="mt-3 w-full rounded-lg" src={open.url} controls autoPlay playsInline />
            )
          ) : open ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={open.url} alt={open.caption ?? ""} className="mt-3 max-h-[75dvh] w-full rounded-lg object-contain" />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
