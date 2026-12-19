"use client";
import { useSyncExternalStore } from "react";

/** Shared 1-second ticker. Returns null during SSR/hydration so markup matches. */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let now = Date.now();

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => now, () => null);
}

/** Read a browser value (localStorage, location.hash…) without a hydration mismatch. */
export function useBrowserValue<T>(read: () => T, subscribeTo: (cb: () => void) => () => void, server: T): T {
  return useSyncExternalStore(subscribeTo, read, () => server);
}

/** A yes/no that depends on the time. Checked every second, but re-renders only when the answer changes. */
export function useTimeCheck(check: () => boolean): boolean {
  return useSyncExternalStore(subscribe, check, () => false);
}
