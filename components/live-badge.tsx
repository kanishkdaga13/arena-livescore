import { cn } from "@/lib/utils";

export function LiveBadge({ className, label = "LIVE" }: { className?: string; label?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-md bg-live px-1.5 py-0.5 text-[11px] font-black tracking-wider text-white", className)}
      aria-label="Live now"
    >
      <span aria-hidden className="live-dot size-1.5 rounded-full bg-white" />
      {label}
    </span>
  );
}
