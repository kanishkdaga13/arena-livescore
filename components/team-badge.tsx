import { cn } from "@/lib/utils";

/** College monogram in the college colour, used wherever there is no logo. */
export function TeamBadge({ college, size = "md", className }: { college?: { short_name: string; color: string; logo_url?: string | null } | null; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const s = { sm: "size-6 text-[9px]", md: "size-9 text-[11px]", lg: "size-14 text-sm", xl: "size-20 text-lg" }[size];
  if (!college) return <span className={cn("grid place-items-center rounded-full bg-muted font-bold text-muted-foreground", s, className)}>?</span>;
  if (college.logo_url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={college.logo_url} alt="" className={cn("rounded-full object-cover", s, className)} loading="lazy" />;
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full font-black leading-none tracking-tight text-white ring-2 ring-white/10", s, className)}
      style={{ background: `linear-gradient(135deg, ${college.color}, color-mix(in oklch, ${college.color} 55%, black))` }}
    >
      {college.short_name.replace(/[^A-Z0-9]/gi, "").slice(0, 4)}
    </span>
  );
}
