import { cn } from "@/lib/utils";

export function ArenaLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-display text-2xl font-black uppercase italic tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <path d="M16 2 30 28H22l-6-12-6 12H2z" fill="var(--primary)" />
        <path d="M11 22h10l-2 4h-6z" fill="currentColor" />
      </svg>
      Arena
    </span>
  );
}
