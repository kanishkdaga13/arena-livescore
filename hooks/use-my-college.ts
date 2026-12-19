"use client";
import { useMemo } from "react";
import { useBrowserValue } from "./use-now";

/** The spectator's own college. Stored on the device only; push alerts are a separate opt-in. */
export type MyCollege = { id: string; short_name: string; color: string };

const KEY = "arena-my-college";
const EVENT = "arena-my-college";

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function setMyCollege(c: MyCollege | null) {
  try {
    if (c) localStorage.setItem(KEY, JSON.stringify(c));
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function useMyCollege(): MyCollege | null {
  const raw = useBrowserValue(read, subscribe, null);
  return useMemo(() => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as MyCollege;
    } catch {
      return null;
    }
  }, [raw]);
}
