"use client";
import { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { pushSupported, readFollows, setFollow, type FollowTarget } from "@/lib/push-client";
import { Button } from "./ui/button";

export function FollowButton({ target, size = "default" }: { target: FollowTarget; size?: "default" | "sm" }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setOn(readFollows().some((f) => f.type === target.type && f.id === target.id));
    sync();
    window.addEventListener("arena-follows", sync);
    return () => window.removeEventListener("arena-follows", sync);
  }, [target.type, target.id]);

  async function toggle() {
    setMsg(null);
    if (!pushSupported()) {
      setMsg("This browser can't receive alerts. On iPhone, add Arena to your Home Screen first.");
      return;
    }
    setBusy(true);
    try {
      await setFollow(target, !on);
      setOn(!on);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button variant={on ? "default" : "outline"} size={size} onClick={toggle} disabled={busy} aria-pressed={on}>
        {on ? <BellRing /> : <Bell />}
        {on ? "Alerts on" : "Get alerts"}
        <span className="sr-only"> {target.label} for live alerts</span>
      </Button>
      {msg ? <p role="status" className="max-w-56 text-right text-xs text-muted-foreground">{msg}</p> : null}
    </div>
  );
}
