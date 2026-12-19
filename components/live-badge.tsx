import { cn } from "@/lib/utils";

/**
 * The live plate: solid hi-vis with ink text. Static by design; the only motion
 * in the app is a score that changes.
 */
export function LiveBadge({ className, label = "Live", detail }: { className?: string; label?: string; detail?: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-[3px] bg-live px-1.5 py-0.5 text-[13px] font-bold leading-tight text-live-foreground", className)}>
      <span aria-hidden className="size-2 rounded-full bg-live-foreground" />
      <span>{label}</span>
      {detail ? <span className="font-medium">{detail}</span> : null}
    </span>
  );
}

const plate = "inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[13px] font-bold leading-tight whitespace-nowrap";

export function DelayedPlate({ children = "Delayed", className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cn(plate, "hatch border border-strong/60 text-foreground", className)}>{children}</span>;
}

export function ResultPlate({ children = "Result", className }: { children?: React.ReactNode; className?: string }) {
  return <span className={cn(plate, "border border-strong text-foreground", className)}>{children}</span>;
}

export function WalkoverPlate({ className }: { className?: string }) {
  return <span className={cn(plate, "border border-dashed border-strong text-foreground", className)}>Walkover</span>;
}
