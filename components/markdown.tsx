import { Fragment } from "react";

/** Tiny, safe markdown subset for rules and news: paragraphs, "- " lists, **bold**, ## headings. No HTML. */
export function SimpleMarkdown({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text) return null;
  const blocks = text.trim().split(/\n{2,}/);
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*] /.test(l)))
          return (
            <ul key={i} className="my-3 list-disc space-y-1 pl-5">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*] /, ""))}</li>)}
            </ul>
          );
        if (b.startsWith("## ")) return <h3 key={i} className="mt-5 mb-2 font-display text-xl font-bold">{inline(b.slice(3))}</h3>;
        return <p key={i} className="my-3 leading-relaxed">{inline(b)}</p>;
      })}
    </div>
  );
}
