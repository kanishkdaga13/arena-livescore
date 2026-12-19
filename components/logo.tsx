import { cn } from "@/lib/utils";

/** Wordmark: narrow heavy Archivo, the same voice as the score numerals. */
export function ArenaLogo({ className, edition }: { className?: string; edition?: string | null }) {
  const yr = edition?.match(/(\d{2})(\d{2})?$/);
  const short = yr ? `'${(yr[2] ?? yr[1])}` : null;
  return (
    <span className={cn("inline-flex items-baseline gap-1 font-score text-[28px] leading-none", className)}>
      Arena
      {short ? <span className="text-[18px] text-muted-foreground">{short}</span> : null}
    </span>
  );
}
