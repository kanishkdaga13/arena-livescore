"use client";
import { useEffect, useMemo, useState } from "react";
import { useBrowserValue } from "@/hooks/use-now";
import { Check } from "lucide-react";
import { browserClient } from "@/lib/supabase/client";
import { isConfigured } from "@/lib/supabase/env";
import type { Poll, PollOption } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

const deviceKey = () => {
  let k = localStorage.getItem("arena-device");
  if (!k) {
    k = crypto.randomUUID();
    localStorage.setItem("arena-device", k);
  }
  return k;
};

export function PollCard({ poll }: { poll: Poll }) {
  const [options, setOptions] = useState<PollOption[]>(poll.options);
  const stored = useBrowserValue<string | null>(
    () => localStorage.getItem(`arena-poll-${poll.id}`),
    (cb) => {
      window.addEventListener("storage", cb);
      return () => window.removeEventListener("storage", cb);
    },
    null,
  );
  const [justVoted, setVoted] = useState<string | null>(null);
  const voted = justVoted ?? stored;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // votes are only shown after voting, so only then is a live connection worth holding
  const watch = isConfigured && poll.is_open && Boolean(voted);
  useEffect(() => {
    if (!watch) return;
    const supabase = browserClient();
    const ch = supabase
      .channel(`poll-${poll.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "poll_options", filter: `poll_id=eq.${poll.id}` }, (p) => {
        const row = p.new as PollOption;
        setOptions((os) => os.map((o) => (o.id === row.id ? { ...o, votes: row.votes } : o)));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [poll.id, watch]);

  const total = useMemo(() => options.reduce((a, o) => a + o.votes, 0), [options]);
  const showResults = Boolean(voted) || !poll.is_open;

  async function vote(o: PollOption) {
    if (voted || busy || !poll.is_open) return;
    setBusy(true);
    setError(null);
    // through the server, which limits how many votes one network can send
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ option_id: o.id, device: deviceKey() }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { counted?: boolean; error?: string } | null;
    setBusy(false);
    if (!res?.ok) return setError(res?.status === 429 && data?.error ? data.error : "Couldn't record your vote. Try again.");
    localStorage.setItem(`arena-poll-${poll.id}`, o.id);
    setVoted(o.id);
    if (data?.counted) setOptions((os) => os.map((x) => (x.id === o.id ? { ...x, votes: x.votes + 1 } : x)));
  }

  return (
    <Card>
      <CardHeader>
        {!poll.is_open ? <p className="text-sm font-semibold text-muted-foreground">Voting closed</p> : null}
        <CardTitle>{poll.question}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2" aria-live="polite">
          {options.map((o) => {
            const pct = total ? Math.round((o.votes / total) * 100) : 0;
            const mine = voted === o.id;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={showResults || busy}
                  onClick={() => vote(o)}
                  className={cn(
                    "relative flex w-full items-center justify-between overflow-hidden rounded-lg border px-3 py-2.5 text-left text-sm font-semibold transition-colors enabled:hover:border-primary",
                    mine && "border-primary",
                  )}
                  aria-pressed={mine}
                >
                  {showResults ? <span aria-hidden className="absolute inset-y-0 left-0 bg-primary/20 transition-[width] duration-700" style={{ width: `${pct}%` }} /> : null}
                  <span className="relative flex items-center gap-2">
                    {mine ? <Check className="size-4 text-primary" aria-label="Your vote" /> : null}
                    {o.label}
                  </span>
                  {showResults ? <span className="relative tabular-nums">{pct}%</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">{total.toLocaleString("en-IN")} votes</p>
        {error ? <p role="alert" className="mt-1 text-xs text-destructive">{error}</p> : null}
      </CardContent>
    </Card>
  );
}
