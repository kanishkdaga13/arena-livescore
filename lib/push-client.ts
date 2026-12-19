"use client";

export type FollowTarget = { type: "college" | "sport" | "team"; id: string; label: string };

const KEY = "arena-follows";

export function readFollows(): FollowTarget[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeFollows(list: FollowTarget[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("arena-follows"));
}

const urlB64ToUint8Array = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** Ensure a push subscription exists and is stored server-side. Returns the endpoint. */
export async function ensureSubscription(): Promise<string> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) throw new Error("Push is not configured on this server.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notifications are blocked. Enable them in your browser settings.");
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(key) }));
  const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
  if (!res.ok) throw new Error("Could not save your subscription.");
  return sub.endpoint;
}

export async function setFollow(target: FollowTarget, follow: boolean) {
  const endpoint = await ensureSubscription();
  const res = await fetch("/api/push/follow", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint, target_type: target.type, target_id: target.id, follow }),
  });
  if (!res.ok) throw new Error("Could not update your alerts.");
  const list = readFollows().filter((f) => !(f.type === target.type && f.id === target.id));
  writeFollows(follow ? [...list, target] : list);
}
