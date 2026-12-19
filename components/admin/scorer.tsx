"use client";
import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Check, CloudOff, Flag, Pause, Play, RefreshCw, SkipForward, Undo2 } from "lucide-react";
import { clockAction, setStatus } from "@/app/admin/_actions/scoring";
import type { SquadMember } from "@/lib/queries";
import type { ScoreEvent, Side } from "@/lib/scoring";
import { project } from "@/lib/scoring/queue";
import { ScoreSync, SyncError, type ScoringState, type SyncReply, type SyncRequest, type SyncSnapshot } from "@/lib/scoring/sync";
import type { CricketState } from "@/lib/scoring/cricket";
import type { ChessState } from "@/lib/scoring/chess";
import { configOf, templateOf, type Match, type MatchEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MatchStatusPill } from "../match-card";
import { ScoreNumber } from "../score-number";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";

type Picker = { side: Side; title: string; onPick: (playerId: string | null) => void } | null;

async function postTaps(matchId: string, body: SyncRequest): Promise<SyncReply> {
  let res: Response;
  try {
    res = await fetch(`/api/score/${matchId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12_000) });
  } catch {
    throw new SyncError("offline", "No connection");
  }
  if (res.ok) return res.json();
  const message = ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "The server refused the taps";
  if (res.status === 401) throw new SyncError("signin", "You have been signed out");
  throw res.status >= 500 ? new SyncError("offline", "The server isn't answering") : new SyncError("rejected", message);
}

/** Seconds on the match clock right now, so a tap sent later still carries the right minute. */
const clockNow = (c: Match["clock"] | null) =>
  !c ? null : (c.base_seconds ?? 0) + (c.running && c.started_at ? Math.max(0, Math.floor((Date.now() - Date.parse(c.started_at)) / 1000)) : 0);

export function Scorer({ match: initial, state, squads }: { match: Match; state: ScoringState; squads: SquadMember[] }) {
  const ctx = useMemo(() => {
    const names = new Map(squads.map((s) => [s.player.id, s.player.full_name]));
    return {
      homeName: initial.home?.name ?? "Home",
      awayName: initial.away?.name ?? "Away",
      playerName: (id: string | null | undefined) => (id ? names.get(id) ?? null : null),
    };
  }, [initial, squads]);
  const [sync] = useState(() => new ScoreSync(initial, state, ctx, (r) => postTaps(initial.id, r)));
  const snap = useSyncExternalStore(sync.subscribe, sync.getSnapshot, sync.getServerSnapshot);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState<Picker>(null);
  const [askPlayers, setAskPlayers] = useState(true);
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    let store: Storage | null = null;
    try {
      store = window.localStorage;
    } catch {
      // storage blocked: taps are kept in memory only
    }
    sync.start(store);
    const wake = () => document.visibilityState === "visible" && void sync.flush();
    const leaving = (e: BeforeUnloadEvent) => sync.getSnapshot().ops.length && e.preventDefault();
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("beforeunload", leaving);
    return () => {
      sync.stop();
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("beforeunload", leaving);
    };
  }, [sync]);

  // the score on screen includes taps that are still waiting to be sent
  const view = useMemo(() => project(snap.match, snap.base, snap.ops, ctx), [snap.match, snap.base, snap.ops, ctx]);
  const match = useMemo<Match>(
    () => (snap.ops.length && view.score ? { ...snap.match, score: { state: view.score.state, display: view.score.display } } : snap.match),
    [snap.match, snap.ops.length, view],
  );
  const events = useMemo(() => [...view.events].reverse(), [view]);
  const template = templateOf(match);
  const config = configOf(match);
  const live = match.status === "live" || match.status === "delayed";
  const d = match.score?.display;

  const squad = (side: Side) => squads.filter((s) => s.team_id === (side === "home" ? match.home_team_id : match.away_team_id));
  const name = (side: Side) => (side === "home" ? match.home?.name : match.away?.name) ?? side;

  /** Clock and status changes need the server, and every earlier tap has to be in first. */
  const run = (fn: () => ReturnType<typeof setStatus>) =>
    start(async () => {
      setError(null);
      const fail = (message: string) => {
        setError(message);
        if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      };
      await sync.flush();
      if (sync.getSnapshot().ops.length) return fail("Your taps haven't been sent yet. Scoring still works, but the clock and match status need a connection.");
      try {
        const r = await fn();
        if (!r.ok) return fail(r.error);
        if (r.state) sync.adopt(r.state);
        if (navigator.vibrate) navigator.vibrate(30);
      } catch {
        fail("No connection. Scoring still works, but the clock and match status need a connection.");
      }
    });

  const send = (ev: ScoreEvent) => {
    setError(null);
    sync.tap({ ...ev, period: ev.period ?? match.clock?.period ?? null, clock_seconds: ev.clock_seconds ?? clockNow(match.clock) });
    if (navigator.vibrate) navigator.vibrate(30);
  };

  /** Ask for a player (optional) then send. */
  const withPlayer = (side: Side, title: string, build: (pid: string | null) => ScoreEvent) => {
    if (!askPlayers || !squad(side).length) return send(build(null));
    setPicker({ side, title, onPick: (pid) => send(build(pid)) });
  };

  const last = events.find((e) => !e.undone);
  const isShort = (v: string | undefined) => !v || /^\d{1,3}$/.test(v);
  const sideBySide = isShort(d?.home) && isShort(d?.away);
  const clocked = ["goals", "basketball", "kabaddi", "points"].includes(template);
  const college = (side: Side) => (side === "home" ? match.home?.college : match.away?.college);

  return (
    <div className="daylight -mx-4 -my-6 min-h-dvh bg-background px-4 pb-28 text-foreground">
      <div className="mx-auto max-w-xl">
        {/* top bar: exit, what this is, status and clock */}
        <div className="flex items-center gap-2 border-b py-2 text-[15px]">
          <Link href="/admin/matches" className="inline-flex min-h-11 items-center gap-1 pr-2 font-semibold">
            <ArrowLeft className="size-4" aria-hidden />
            Exit
          </Link>
          <span className="min-w-0 flex-1 truncate text-center font-semibold">
            {match.category?.sport.name}, {match.category?.name}
          </span>
          <span className="shrink-0">
            <MatchStatusPill match={match} />
          </span>
        </div>

        {/* score: side by side for short scores, stacked rows for cricket-style totals */}
        {sideBySide ? (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-3" aria-live="polite" aria-atomic>
            <div className="min-w-0">
              <span className="block h-1.5 w-full rounded-full ring-1 ring-strong/40" style={{ background: college("home")?.color }} aria-hidden />
              <p className="mt-1.5 truncate font-display text-xl">{match.home?.name ?? "Home"}</p>
              {d?.homeSub ? <p className="text-sm font-semibold text-muted-foreground">{d.homeSub}</p> : null}
            </div>
            <p className="font-score text-[72px] leading-none">
              <ScoreNumber value={d?.home ?? 0} />
              <span className="mx-1.5 text-muted-foreground">-</span>
              <ScoreNumber value={d?.away ?? 0} />
            </p>
            <div className="min-w-0 text-right">
              <span className="block h-1.5 w-full rounded-full ring-1 ring-strong/40" style={{ background: college("away")?.color }} aria-hidden />
              <p className="mt-1.5 truncate font-display text-xl">{match.away?.name ?? "Away"}</p>
              {d?.awaySub ? <p className="text-sm font-semibold text-muted-foreground">{d.awaySub}</p> : null}
            </div>
          </div>
        ) : (
          <div className="py-2" aria-live="polite" aria-atomic>
            {(["home", "away"] as const).map((side) => {
              const v = d?.[side] ?? "0";
              return (
                <div key={side} className="flex items-center gap-3 py-1">
                  <span className="h-10 w-1.5 shrink-0 rounded-full ring-1 ring-strong/40" style={{ background: college(side)?.color }} aria-hidden />
                  <p className="min-w-0 flex-1 truncate font-display text-xl">{name(side)}</p>
                  {side === "home" ? (d?.homeSub ? <span className="text-sm font-semibold text-muted-foreground">{d.homeSub}</span> : null) : d?.awaySub ? <span className="text-sm font-semibold text-muted-foreground">{d.awaySub}</span> : null}
                  {isShort(v) || /^[\d/]+$/.test(v) ? <ScoreNumber value={v} className="font-score text-[56px] leading-none" /> : <span className="text-[17px] font-semibold text-muted-foreground">{v}</span>}
                </div>
              );
            })}
          </div>
        )}
        {d?.detail ? <p className="-mt-1 mb-2 text-center text-[15px] font-semibold">{d.detail}</p> : null}

        {error ? (
          <p role="alert" className="mb-2 rounded-md border-2 border-signal bg-card p-3 text-[15px] font-semibold text-signal">
            {error}
          </p>
        ) : null}

        {/* what was just recorded, and how to take it back */}
        <div className="overflow-hidden rounded-md border-2 border-strong">
          <p key={last?.client_id ?? last?.id ?? "none"} className={cn("bg-foreground px-3 py-2.5 text-[17px] font-bold text-background", last && "recorded-flash")} role="status">
            {pending ? "Saving…" : last ? <>Recorded: {scorerText(last, name)}</> : "Nothing recorded yet"}
          </p>
          <Button
            variant="ghost"
            className="h-14 w-full justify-start rounded-none bg-card text-[17px]"
            disabled={pending || !last}
            onClick={() => sync.undoLast()}
          >
            <Undo2 className="size-5" />
            <span className="truncate">{last ? `Undo: ${scorerText(last, name)}` : "Undo"}</span>
          </Button>
        </div>
        <SyncLine snap={snap} onRetry={() => void sync.flush()} onDiscard={() => sync.discard()} />

        {/* match controls */}
        <div className="mt-3 flex flex-wrap gap-2">
          {match.status === "scheduled" || match.status === "delayed" ? (
            <Button size="lg" className="flex-1" disabled={pending} onClick={() => run(() => setStatus(match.id, "live"))}>
              <Play />
              Start match
            </Button>
          ) : null}
          {live && clocked ? (
            <>
              {match.clock?.running ? (
                <Button size="lg" variant="outline" className="flex-1" disabled={pending} onClick={() => run(() => clockAction(match.id, "pause"))}>
                  <Pause />
                  Pause clock
                </Button>
              ) : (
                <Button size="lg" variant="outline" className="flex-1" disabled={pending} onClick={() => run(() => clockAction(match.id, "start"))}>
                  <Play />
                  Start clock
                </Button>
              )}
              <Button size="lg" variant="outline" className="flex-1" disabled={pending} onClick={() => run(() => clockAction(match.id, "next_period", Number(config.period_minutes ?? 0) * 60 || undefined))}>
                <SkipForward />
                Next period
              </Button>
            </>
          ) : null}
          {match.status === "scheduled" ? (
            <Button size="lg" variant="outline" disabled={pending} onClick={() => run(() => setStatus(match.id, "delayed", { note: "Delayed" }))}>
              Mark delayed
            </Button>
          ) : null}
        </div>

        {live ? (
          <>
            <div className="mt-4" aria-busy={pending}>
              <TemplatePad template={template} match={match} config={config} send={send} withPlayer={withPlayer} name={name} squad={squad} disabled={pending} />
            </div>
            <label className="mt-4 flex min-h-11 items-center gap-2 text-[15px]">
              <input type="checkbox" checked={askPlayers} onChange={(e) => setAskPlayers(e.target.checked)} className="size-5 accent-[var(--ink)]" />
              Ask which player after each tap
            </label>
            <NoteBox disabled={pending} onSend={(text, key) => send({ type: "note", payload: { text, key } })} />
            <Button size="lg" variant="outline" className="mt-6 w-full" disabled={pending} onClick={() => setEnding(true)}>
              <Flag />
              End match…
            </Button>
          </>
        ) : null}

        <h2 className="mb-2 mt-6 text-[15px] font-semibold text-muted-foreground">Earlier</h2>
        <ol className="ruled text-[15px]">
          {events.filter((e) => !e.undone).slice(1, 15).map((e) => (
            <li key={e.client_id ?? e.id} className="bg-card px-3 py-2">
              {scorerText(e, name)}
            </li>
          ))}
        </ol>
      </div>

      <Dialog open={!!picker} onOpenChange={(o) => !o && setPicker(null)}>
        <DialogContent>
          <DialogTitle>{picker?.title}</DialogTitle>
          <DialogDescription>{picker ? name(picker.side) : ""}</DialogDescription>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {picker
              ? squad(picker.side).map((s) => (
                  <Button key={s.player.id} variant="outline" size="lg" className="justify-start" onClick={() => { picker.onPick(s.player.id); setPicker(null); }}>
                    <span className="w-6 text-right tabular-nums text-muted-foreground">{s.jersey_no ?? ""}</span>
                    <span className="truncate">{s.player.full_name}</span>
                  </Button>
                ))
              : null}
          </div>
          <Button variant="secondary" size="lg" className="mt-3 w-full" onClick={() => { picker?.onPick(null); setPicker(null); }}>Skip player</Button>
        </DialogContent>
      </Dialog>

      <EndDialog open={ending} onClose={() => setEnding(false)} match={match} onEnd={(o) => { setEnding(false); run(() => setStatus(match.id, o.walkover ? "walkover" : "completed", o)); }} />
    </div>
  );
}

/** Whether the taps have reached the server, and what to do when they have not. */
function SyncLine({ snap, onRetry, onDiscard }: { snap: SyncSnapshot; onRetry: () => void; onDiscard: () => void }) {
  const n = snap.ops.length;
  const p = snap.problem;
  const taps = `${n} tap${n === 1 ? "" : "s"}`;
  if (!p || !n) {
    return (
      <p className="mt-1.5 flex min-h-6 items-center gap-1.5 text-[15px] text-muted-foreground">
        {n ? <><RefreshCw className="size-4" aria-hidden />Sending…</> : <><Check className="size-4" aria-hidden />All taps saved</>}
      </p>
    );
  }
  const text = {
    offline: `${p.message}. ${taps} kept on this phone and will send automatically. Keep scoring, and keep this page open.`,
    signin: `You have been signed out. ${taps} kept on this phone. Sign in again to send ${n === 1 ? "it" : "them"}.`,
    closed: `This match is no longer live, so ${taps} could not be saved. Ask a coordinator to correct the score if it is wrong.`,
    rejected: `${taps} could not be saved: ${p.message}`,
  }[p.kind];
  return (
    <div role="status" className="mt-2 rounded-md border-2 border-strong bg-card p-3 text-[15px]">
      <p className="flex gap-2 font-semibold"><CloudOff className="mt-0.5 size-5 shrink-0" aria-hidden />{text}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {p.kind === "signin" ? <Button asChild><Link href={`/login?next=/admin/score/${snap.match.id}`}>Sign in</Link></Button> : null}
        {p.kind === "offline" || p.kind === "rejected" ? <Button variant="outline" disabled={snap.sending} onClick={onRetry}>Try now</Button> : null}
        {p.kind === "closed" || p.kind === "rejected" ? (
          <Button variant="outline" onClick={() => confirm(`Discard ${taps}? This cannot be undone.`) && onDiscard()}>Discard {taps}</Button>
        ) : null}
      </div>
    </div>
  );
}

/** What the scorer just did, in words, even for events the public timeline treats as bookkeeping. */
function scorerText(e: MatchEvent, name: (s: Side) => string): string {
  const fallback = e.type.replace(/_/g, " ");
  if (e.description && e.description !== fallback) return e.description;
  const p = (e.payload ?? {}) as Record<string, unknown>;
  if (e.type === "ball") {
    const runs = Number(p.runs ?? 0);
    const extra = { wd: "wide", nb: "no ball", b: "bye", lb: "leg bye" }[String(p.extra ?? "")];
    const r = runs === 0 ? "dot ball" : `${runs} run${runs === 1 ? "" : "s"}`;
    return extra ? `${extra}${runs ? `, ${r}` : ""}` : r;
  }
  if (e.type === "set_bowler") return "bowler set";
  if (e.type === "new_batter") return "new batter in";
  if (e.type === "swap_strike") return "strike swapped";
  if (e.side === "home" || e.side === "away") return `${fallback}, ${name(e.side)}`;
  return fallback;
}

/** The main scoring button: at least 96 px tall, named with the team so a mis-tap shows in the banner. */
function Big({ children, className, ...p }: React.ComponentProps<typeof Button>) {
  return (
    <Button size="xl" className={cn("h-24 w-full whitespace-normal px-2 text-xl font-bold leading-tight", className)} {...p}>
      {children}
    </Button>
  );
}

/** Home is always the left column, away the right, each topped with its kit stripe. */
function SideCols({ name, render }: { name: (s: Side) => string; render: (s: Side) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {(["home", "away"] as const).map((s) => (
        <div key={s} className="min-w-0 space-y-2">
          <p className="truncate text-center text-[15px] font-bold">{name(s)}</p>
          {render(s)}
        </div>
      ))}
    </div>
  );
}

const CardSwatch = ({ color }: { color: "yellow" | "red" | "green" }) => (
  <span
    aria-hidden
    className="inline-block h-4 w-3 shrink-0 rounded-[2px] ring-1 ring-strong/50"
    style={{ background: color === "yellow" ? "var(--hivis)" : color === "red" ? "var(--signal)" : "#16a34a" }}
  />
);

type PadProps = {
  template: string;
  match: Match;
  config: Record<string, unknown>;
  send: (e: ScoreEvent) => void;
  withPlayer: (side: Side, title: string, build: (pid: string | null) => ScoreEvent) => void;
  name: (s: Side) => string;
  squad: (s: Side) => SquadMember[];
  disabled: boolean;
};

function TemplatePad(p: PadProps) {
  const { template, send, withPlayer, name, disabled } = p;
  switch (template) {
    case "goals":
      return (
        <div className="space-y-3">
          <SideCols name={name} render={(s) => (
            <>
              <Big disabled={disabled} onClick={() => withPlayer(s, "Who scored?", (pid) => ({ type: "goal", side: s, player_id: pid, payload: { kind: "open_play" } }))}>Goal {name(s)}</Big>
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" variant="outline" disabled={disabled} onClick={() => withPlayer(s, "Penalty scored by", (pid) => ({ type: "goal", side: s, player_id: pid, payload: { kind: "penalty" } }))}>Pen goal</Button>
                <Button size="lg" variant="outline" disabled={disabled} onClick={() => send({ type: "goal", side: s, payload: { kind: "own_goal" } })}>Own goal</Button>
                <Button size="lg" variant="outline" disabled={disabled} onClick={() => withPlayer(s, "Yellow card", (pid) => ({ type: "card", side: s, player_id: pid, payload: { color: "yellow" } }))}><CardSwatch color="yellow" />Yellow</Button>
                <Button size="lg" variant="outline" disabled={disabled} onClick={() => withPlayer(s, "Red card", (pid) => ({ type: "card", side: s, player_id: pid, payload: { color: "red" } }))}><CardSwatch color="red" />Red</Button>
                {p.match.category?.sport.slug === "hockey" ? (
                  <Button size="lg" variant="outline" className="col-span-2" disabled={disabled} onClick={() => withPlayer(s, "Green card", (pid) => ({ type: "card", side: s, player_id: pid, payload: { color: "green" } }))}><CardSwatch color="green" />Green card</Button>
                ) : null}
              </div>
              <details className="rounded-md border bg-card p-2 text-[15px]">
                <summary className="cursor-pointer font-semibold">Shoot-out</summary>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button variant="outline" disabled={disabled} onClick={() => send({ type: "shootout_kick", side: s, payload: { scored: true } })}>Scored</Button>
                  <Button variant="outline" disabled={disabled} onClick={() => send({ type: "shootout_kick", side: s, payload: { scored: false } })}>Missed</Button>
                </div>
              </details>
            </>
          )} />
        </div>
      );
    case "basketball":
      return (
        <SideCols name={name} render={(s) => (
          <>
            {[3, 2, 1].map((v) => (
              <Big key={v} disabled={disabled} variant={v === 2 ? "default" : "outline"} onClick={() => withPlayer(s, `+${v} by`, (pid) => ({ type: "points", side: s, player_id: pid, payload: { value: v } }))}>+{v} {name(s)}</Big>
            ))}
            <Button size="lg" variant="outline" className="w-full" disabled={disabled} onClick={() => withPlayer(s, "Foul by", (pid) => ({ type: "foul", side: s, player_id: pid }))}>Foul</Button>
          </>
        )} />
      );
    case "sets":
    case "tennis":
      return <SideCols name={name} render={(s) => <Big className="h-40 text-2xl" disabled={disabled} onClick={() => send({ type: "point", side: s })}>Point {name(s)}</Big>} />;
    case "points":
      return (
        <SideCols name={name} render={(s) => (
          <>
            <Big className="h-32 text-2xl" disabled={disabled} onClick={() => withPlayer(s, "Point by", (pid) => ({ type: "score", side: s, player_id: pid, payload: { value: 1 } }))}>+1 {name(s)}</Big>
            <div className="grid grid-cols-2 gap-2">
              {[2, 3].map((v) => <Button key={v} size="lg" variant="outline" disabled={disabled} onClick={() => send({ type: "score", side: s, payload: { value: v } })}>+{v}</Button>)}
            </div>
          </>
        )} />
      );
    case "kabaddi":
      return (
        <SideCols name={name} render={(s) => (
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((v) => (
              <Button key={`r${v}`} size="xl" className="h-16 text-lg" disabled={disabled} onClick={() => withPlayer(s, `Raid +${v}`, (pid) => ({ type: "kabaddi_points", side: s, player_id: pid, payload: { kind: "raid", value: v } }))}>R+{v}</Button>
            ))}
            {[1, 2].map((v) => (
              <Button key={`t${v}`} size="xl" variant="outline" className="h-16 text-lg" disabled={disabled} onClick={() => withPlayer(s, v === 2 ? "Super tackle" : "Tackle", (pid) => ({ type: "kabaddi_points", side: s, player_id: pid, payload: { kind: "tackle", value: v } }))}>T+{v}</Button>
            ))}
            <Button size="xl" variant="outline" className="h-16 text-lg" disabled={disabled} onClick={() => withPlayer(s, "Bonus", (pid) => ({ type: "kabaddi_points", side: s, player_id: pid, payload: { kind: "bonus", value: 1 } }))}>Bonus</Button>
            <Button size="lg" variant="outline" className="col-span-2" disabled={disabled} onClick={() => send({ type: "kabaddi_points", side: s, payload: { kind: "all_out", value: 2 } })}>All out +2</Button>
            <Button size="lg" variant="outline" disabled={disabled} onClick={() => send({ type: "kabaddi_points", side: s, payload: { kind: "extra", value: 1 } })}>Tech</Button>
          </div>
        )} />
      );
    case "frames": {
      const unit = String(p.config.unit ?? "Frame");
      return (
        <SideCols name={name} render={(s) => (
          <>
            <div className="grid grid-cols-3 gap-2">
              {(unit === "Frame" ? [1, 4, 7] : [1, 2, 3]).map((v) => (
                <Button key={v} size="xl" variant="outline" className="h-16" disabled={disabled} onClick={() => send({ type: "frame_points", side: s, payload: { value: v } })}>+{v}</Button>
              ))}
            </div>
            <Big disabled={disabled} onClick={() => send({ type: "frame_won", side: s })}>{unit} to {name(s)}</Big>
          </>
        )} />
      );
    }
    case "chess": {
      const state = p.match.score?.state as ChessState | undefined;
      const boards = Number(p.config.boards ?? 4);
      return (
        <ul className="space-y-2">
          {Array.from({ length: boards }, (_, i) => (
            <li key={i} className="flex items-center gap-2 rounded-md border bg-card p-2">
              <span className="w-16 text-sm font-bold">Board {i + 1}</span>
              {(["1-0", "½-½", "0-1"] as const).map((r) => (
                <Button key={r} size="lg" className="flex-1" variant={state?.boards[i]?.result === r ? "default" : "outline"} disabled={disabled} onClick={() => send({ type: "board_result", payload: { board: i + 1, result: r } })}>{r}</Button>
              ))}
            </li>
          ))}
        </ul>
      );
    }
    case "cricket":
      return <CricketPad {...p} />;
    default:
      return <p className="text-sm text-muted-foreground">This event is scored on the results sheet.</p>;
  }
}

const WICKETS = ["bowled", "caught", "lbw", "run_out", "stumped", "hit_wicket"];

function CricketPad({ match, send, squad, disabled }: PadProps) {
  const s = match.score?.state as CricketState | undefined;
  const inn = s?.innings[s.innings.length - 1];
  const batting: Side = inn?.batting ?? "home";
  const bowling: Side = batting === "home" ? "away" : "home";
  const [extra, setExtra] = useState<"wd" | "nb" | "b" | "lb" | null>(null);
  const [wicket, setWicket] = useState<string | null>(null);
  const [who, setWho] = useState<"striker" | "non_striker">("striker");
  const bat = squad(batting);
  const bowl = squad(bowling);
  const nameOf = useMemo(() => new Map([...bat, ...bowl].map((m) => [m.player.id, m.player.full_name])), [bat, bowl]);
  const needBatters = !inn || !inn.striker || !inn.nonStriker;
  const needBowler = !inn?.bowler;
  const out = new Set(inn ? Object.entries(inn.batters).filter(([, b]) => b.out).map(([id]) => id) : []);
  const available = bat.filter((m) => !out.has(m.player.id) && m.player.id !== inn?.striker && m.player.id !== inn?.nonStriker);

  if (s?.finished) return <p className="rounded-md border-2 border-strong p-4 text-center font-semibold">Both innings are complete. Tap End match to confirm the result.</p>;

  const ball = (runs: number) => {
    send({ type: "ball", payload: { runs, ...(extra ? { extra } : {}), ...(wicket ? { wicket: { kind: wicket, who } } : {}) } });
    setExtra(null);
    setWicket(null);
    setWho("striker");
  };

  return (
    <div className="space-y-3">
      {needBatters || needBowler ? (
        <div className="space-y-2 rounded-md border-2 border-strong bg-card p-3">
          <p className="text-[15px] font-bold">Who is batting and bowling?</p>
          {!inn?.striker ? (
            <NativeSelect aria-label="Striker" value="" disabled={disabled} onChange={(e) => e.target.value && send({ type: "new_batter", player_id: e.target.value })}>
              <option value="">{inn?.nonStriker ? "New batter…" : "Striker…"}</option>
              {available.map((m) => <option key={m.player.id} value={m.player.id}>{m.player.full_name}</option>)}
            </NativeSelect>
          ) : null}
          {inn?.striker && !inn.nonStriker ? (
            <NativeSelect aria-label="Non-striker" value="" disabled={disabled} onChange={(e) => e.target.value && send({ type: "new_batter", player_id: e.target.value })}>
              <option value="">New batter…</option>
              {available.map((m) => <option key={m.player.id} value={m.player.id}>{m.player.full_name}</option>)}
            </NativeSelect>
          ) : null}
          {needBowler ? (
            <NativeSelect aria-label="Bowler" value="" disabled={disabled} onChange={(e) => e.target.value && send({ type: "set_bowler", player_id: e.target.value })}>
              <option value="">Bowler for this over…</option>
              {bowl.map((m) => <option key={m.player.id} value={m.player.id}>{m.player.full_name}</option>)}
            </NativeSelect>
          ) : null}
          <p className="text-xs text-muted-foreground">You can score without players; batting and bowling cards will be blank.</p>
        </div>
      ) : null}
      {inn ? (
        <p className="text-center text-sm">
          <b>{nameOf.get(inn.striker ?? "") ?? "Striker"}*</b> and {nameOf.get(inn.nonStriker ?? "") ?? "non-striker"}, bowler <b>{nameOf.get(inn.bowler ?? "") ?? "not set"}</b>
        </p>
      ) : null}
      <div className="grid grid-cols-4 gap-2">
        {(["wd", "nb", "b", "lb"] as const).map((x) => (
          <Button key={x} size="lg" variant={extra === x ? "default" : "outline"} onClick={() => setExtra(extra === x ? null : x)} aria-pressed={extra === x}>
            {{ wd: "Wide", nb: "No ball", b: "Bye", lb: "Leg bye" }[x]}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2, 3, 4, 6].map((r) => (
          <Button key={r} size="xl" className="h-20 font-score text-4xl" variant={r === 4 || r === 6 ? "default" : "outline"} disabled={disabled} onClick={() => ball(r)} aria-label={r === 0 ? "Dot ball" : `${r} runs`}>
            {r === 0 ? "•" : r}
          </Button>
        ))}
        <Button size="xl" className="col-span-3 h-16 text-xl font-bold" variant={wicket ? "destructive" : "outline"} onClick={() => setWicket(wicket ? null : "bowled")} aria-pressed={!!wicket}>
          {wicket ? "Wicket on this ball: pick how, then the runs" : "Wicket"}
        </Button>
      </div>
      {wicket ? (
        <div className="space-y-2 rounded-md border-2 border-signal p-3">
          <div className="grid grid-cols-3 gap-2">
            {WICKETS.map((w) => (
              <Button key={w} variant={wicket === w ? "destructive" : "outline"} onClick={() => setWicket(w)}>{w.replace("_", " ")}</Button>
            ))}
          </div>
          {wicket === "run_out" ? (
            <div className="grid grid-cols-2 gap-2">
              {(["striker", "non_striker"] as const).map((w) => <Button key={w} variant={who === w ? "default" : "outline"} onClick={() => setWho(w)}>{w.replace("_", "-")} out</Button>)}
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">Now tap the runs completed on this ball (usually •).</p>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={disabled} onClick={() => send({ type: "swap_strike" })}>Swap strike</Button>
        <Button variant="outline" disabled={disabled} onClick={() => confirm("End this innings?") && send({ type: "end_innings" })}>End innings</Button>
      </div>
    </div>
  );
}

function NoteBox({ onSend, disabled }: { onSend: (text: string, key: boolean) => void; disabled: boolean }) {
  const [text, setText] = useState("");
  const [key, setKey] = useState(false);
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        onSend(text.trim(), key);
        setText("");
        setKey(false);
      }}
    >
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note to the timeline" aria-label="Commentary note" maxLength={280} />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={key} onChange={(e) => setKey(e.target.checked)} className="size-5" />Key</label>
      <Button type="submit" disabled={disabled}>Post</Button>
    </form>
  );
}

function EndDialog({ open, onClose, match, onEnd }: { open: boolean; onClose: () => void; match: Match; onEnd: (o: { winner?: Side | null; draw?: boolean; summary?: string; walkover?: boolean }) => void }) {
  const [choice, setChoice] = useState<"auto" | "home" | "away" | "draw">("auto");
  const [summary, setSummary] = useState("");
  const [walkover, setWalkover] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogTitle>End match</DialogTitle>
        <DialogDescription>The result is worked out from the score. Override it only for walkovers or a referee&apos;s decision; every change is logged.</DialogDescription>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {([["auto", "From score"], ["home", match.home?.name ?? "Home"], ["away", match.away?.name ?? "Away"], ["draw", "Draw / tie"]] as const).map(([v, l]) => (
            <Button key={v} variant={choice === v ? "default" : "outline"} onClick={() => setChoice(v)} className="truncate">{l}</Button>
          ))}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={walkover} onChange={(e) => setWalkover(e.target.checked)} />Walkover</label>
        <Input className="mt-3" placeholder="Result text (optional), e.g. won on Super Over" value={summary} onChange={(e) => setSummary(e.target.value)} />
        <Button
          size="lg"
          className="mt-4 w-full"
          onClick={() =>
            onEnd({
              ...(choice === "auto" ? {} : choice === "draw" ? { winner: null, draw: true } : { winner: choice, draw: false }),
              summary: summary || undefined,
              walkover,
            })
          }
        >
          Confirm result
        </Button>
      </DialogContent>
    </Dialog>
  );
}
