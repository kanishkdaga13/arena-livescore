"use client";
import { useNow } from "@/hooks/use-now";

export function Countdown({ to, className }: { to: string; className?: string }) {
  const now = useNow();
  if (now == null) return <span className={className}>&nbsp;</span>;
  const s = Math.max(0, Math.floor((Date.parse(to) - now) / 1000));
  if (s === 0) return <span className={className}>Starting</span>;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const text = h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(sec).padStart(2, "0")}`;
  return (
    <span className={className} role="timer" aria-label={`Starts in ${h ? `${h} hours ` : ""}${m} minutes`}>
      {text}
    </span>
  );
}
