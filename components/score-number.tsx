"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Renders a score and flashes it hi-vis when the value changes. */
export function ScoreNumber({ value, className }: { value: string | number | null | undefined; className?: string }) {
  const prev = useRef(value);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setTick((t) => t + 1);
    }
  }, [value]);
  return (
    <span key={tick} className={cn("inline-block tabular-nums", tick > 0 && "score-pop", className)}>
      {value ?? "–"}
    </span>
  );
}
