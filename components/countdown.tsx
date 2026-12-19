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

/** Board-style "in 7 min" / "in 2 h 5 min", updated every second but only changes per minute. */
export function MinutesUntil({ to, className }: { to: string; className?: string }) {
  const now = useNow();
  if (now == null) return <span className={className}>&nbsp;</span>;
  const min = Math.ceil((Date.parse(to) - now) / 60_000);
  if (min <= 0) return <span className={className}>Starting</span>;
  const h = Math.floor(min / 60);
  const text = h ? `in ${h} h${min % 60 ? ` ${min % 60} min` : ""}` : `in ${min} min`;
  return <span className={className}>{text}</span>;
}
