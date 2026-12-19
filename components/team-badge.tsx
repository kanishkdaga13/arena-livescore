import { cn } from "@/lib/utils";

type CollegeLike = { short_name: string; color: string; logo_url?: string | null } | null | undefined;

const SIZES = {
  sm: "w-1.5 h-5",
  md: "w-1.5 h-7",
  lg: "w-2 h-10",
  xl: "w-2.5 h-14",
} as const;

/**
 * Kit stripe: the only place a college colour appears. A narrow bar with a thin
 * outline, so any college colour holds its edge on white and on black without
 * competing with the app's own ink-and-hi-vis palette.
 */
export function TeamBadge({ college, size = "md", className }: { college?: CollegeLike; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block shrink-0 rounded-[2px] ring-1 ring-strong/40", SIZES[size], !college && "bg-muted", className)}
      style={college ? { background: college.color } : undefined}
    />
  );
}

/** Kit stripe + short name, for headers where the college is the subject. */
export function CollegeMark({ college, className }: { college?: CollegeLike; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <TeamBadge college={college} size="md" />
      <span className="font-display text-lg leading-none">{college?.short_name ?? "TBD"}</span>
    </span>
  );
}
