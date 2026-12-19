"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Flag, Pause, Play, SkipForward, Undo2 } from "lucide-react";
import { clockAction, recordEvent, setStatus, undoLast } from "@/app/admin/_actions/scoring";
import type { SquadMember } from "@/lib/queries";
import type { ScoreEvent, Side } from "@/lib/scoring";
import type { CricketState } from "@/lib/scoring/cricket";
import type { ChessState } from "@/lib/scoring/chess";
import { configOf, templateOf, type Match, type MatchEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MatchClock } from "../match-clock";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";

type Picker = { side: Side; title: string; onPick: (playerId: string | null) => void } | null;

export function Scorer({ match: initial, events: initialEvents, squads }: { match: Match; events: MatchEvent[]; squads: SquadMember[] }) {
  const [match, setMatch] = useState(initial);
  const [events, setEvents] = useState(initialEvents);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [picker, setPicker] = useState<Picker>(null);
  const [askPlayers, setAskPlayers] = useState(true);
  const [ending, setEnding] = useState(false);
  const template = templateOf(match);
  const config = configOf(match);
  const live = match.status === "live" || match.status === "delayed";
  const d = match.score?.display;

  const squad = (side: Side) => squads.filter((s) => s.team_id === (side === "home" ? match.home_team_id : match.away_team_id));
  const name = (side: Side) => (side === "home" ? match.home?.name : match.away?.name) ?? side;

  const run = (fn: () => Promise<{ ok: true; match: Match; events?: MatchEvent[] } | { ok: false; error: string }>) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) {
        setError(r.error);
        if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
        return;
      }
      setMatch(r.match);
      if (r.events) setEvents([...r.events].reverse().slice(0, 30));
      if (navigator.vibrate) navigator.vibrate(15);
    });

  const send = (ev: ScoreEvent) => run(() => recordEvent(match.id, ev));

  /** Ask for a player (optional) then send. */
  const withPlayer = (side: Side, title: string, build: (pid: string | null) => ScoreEvent) => {
    if (!askPlayers || !squad(side).length) return send(build(null));
    setPicker({ side, title, onPick: (pid) => send(build(pid)) });
  };

  return (
    <div className="mx-auto max-w-xl pb-28">
      {/* sticky scoreboard */}
      <div className="sticky top-0 z-30 -mx-4 border-b bg-background/95 px-4 py-3 backdrop-blur">
        <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
          <Link href="/admin/matches" className="inline-flex items-center gap-1 hover:text-foreground"><ArrowLeft className="size-3.5" />Matches</Link>
          <span>{match.category?.sport.name} · {match.category?.name} · {match.title}</span>
          <span className={cn("font-bold uppercase", live && "text-live")}>{match.status}</span>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <p className="truncate text-left font-display text-lg font-bold">{match.home?.name ?? "TBD"}</p>
          <p className="font-display text-4xl font-black tabular-nums">
            {d?.home ?? 0}<span className="mx-1 text-muted-foreground">–</span>{d?.away ?? 0}
          </p>
          <p className="truncate text-right font-display text-lg font-bold">{match.away?.name ?? "TBD"}</p>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{d?.homeSub}</span>
          <span className="text-center">{live ? <MatchClock clock={match.clock} template={template} className="font-semibold text-live" /> : null} {d?.detail}</span>
          <span>{d?.awaySub}</span>
        </div>
      </div>

      {error ? <p role="alert" className="mt-3 rounded-lg bg-destructive/15 p-3 text-sm font-semibold text-destructive">{error}</p> : null}

      {/* match controls */}
      <div className="mt-3 grid grid-cols-4 gap-2">
        {match.status === "scheduled" || match.status === "delayed" ? (
          <Button size="lg" className="col-span-2" disabled={pending} onClick={() => run(() => setStatus(match.id, "live"))}><Play />Start match</Button>
        ) : null}
        {live && ["goals", "basketball", "kabaddi", "points", "goals"].includes(template) ? (
          <>
            {match.clock?.running ? (
              <Button size="lg" variant="secondary" disabled={pending} onClick={() => run(() => clockAction(match.id, "pause"))}><Pause />Pause</Button>
            ) : (
              <Button size="lg" variant="secondary" disabled={pending} onClick={() => run(() => clockAction(match.id, "start"))}><Play />Clock</Button>
            )}
            <Button size="lg" variant="secondary" disabled={pending} onClick={() => run(() => clockAction(match.id, "next_period", Number(config.period_minutes ?? 0) * 60 || undefined))}>
              <SkipForward />Period
            </Button>
          </>
        ) : null}
        {live ? <Button size="lg" variant="outline" disabled={pending} onClick={() => setEnding(true)}><Flag />End</Button> : null}
        {match.status === "scheduled" ? (
          <Button size="lg" variant="outline" disabled={pending} onClick={() => run(() => setStatus(match.id, "delayed", { note: "Delayed" }))}>Delay</Button>
        ) : null}
        <Button size="lg" variant="outline" disabled={pending || !events.length} onClick={() => run(() => undoLast(match.id))} aria-label="Undo last action">
          <Undo2 />Undo
        </Button>
      </div>

      {live ? (
        <>
          <label className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={askPlayers} onChange={(e) => setAskPlayers(e.target.checked)} className="size-4 accent-[var(--primary)]" />
            Ask which player
          </label>
          <div className="mt-3" aria-busy={pending}>
            <TemplatePad template={template} match={match} config={config} send={send} withPlayer={withPlayer} name={name} squad={squad} disabled={pending} />
          </div>
          <NoteBox disabled={pending} onSend={(text, key) => send({ type: "note", payload: { text, key } })} />
        </>
      ) : null}

      <h2 className="mt-6 mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Recent</h2>
      <ol className="space-y-1 text-sm">
        {events.filter((e) => !e.undone).slice(0, 15).map((e, i) => (
          <li key={e.id} className={cn("rounded-md bg-card px-3 py-1.5", i === 0 && "ring-1 ring-primary")}>{e.description ?? e.type}</li>
        ))}
      </ol>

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

function Big({ children, className, ...p }: React.ComponentProps<typeof Button>) {
  return <Button size="xl" className={cn("h-20 w-full text-xl font-black", className)} {...p}>{children}</Button>;
}

function SideCols({ name, render }: { name: (s: Side) => string; render: (s: Side) => React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["home", "away"] as const).map((s) => (
        <div key={s} className="space-y-2">
          <p className="truncate text-center text-sm font-bold">{name(s)}</p>
          {render(s)}
        </div>
      ))}
    </div>
  );
}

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
              <Big disabled={disabled} onClick={() => withPlayer(s, "Who scored?", (pid) => ({ type: "goal", side: s, player_id: pid, payload: { kind: "open_play" } }))}>GOAL</Big>
              <div className="grid grid-cols-2 gap-2">
                <Button size="lg" variant="outline" disabled={disabled} onClick={() => withPlayer(s, "Penalty scored by", (pid) => ({ type: "goal", side: s, player_id: pid, payload: { kind: "penalty" } }))}>Pen goal</Button>
                <Button size="lg" variant="outline" disabled={disabled} onClick={() => send({ type: "goal", side: s, payload: { kind: "own_goal" } })}>Own goal</Button>
                <Button size="lg" variant="outline" className="border-yellow-400/60" disabled={disabled} onClick={() => withPlayer(s, "Yellow card", (pid) => ({ type: "card", side: s, player_id: pid, payload: { color: "yellow" } }))}>Yellow</Button>
                <Button size="lg" variant="outline" className="border-red-500/60" disabled={disabled} onClick={() => withPlayer(s, "Red card", (pid) => ({ type: "card", side: s, player_id: pid, payload: { color: "red" } }))}>Red</Button>
                {p.match.category?.sport.slug === "hockey" ? (
                  <Button size="lg" variant="outline" className="col-span-2 border-green-500/60" disabled={disabled} onClick={() => withPlayer(s, "Green card", (pid) => ({ type: "card", side: s, player_id: pid, payload: { color: "green" } }))}>Green card</Button>
                ) : null}
              </div>
              <details className="rounded-lg border p-2 text-sm">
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
              <Big key={v} disabled={disabled} variant={v === 2 ? "default" : "secondary"} onClick={() => withPlayer(s, `+${v} by`, (pid) => ({ type: "points", side: s, player_id: pid, payload: { value: v } }))}>+{v}</Big>
            ))}
            <Button size="lg" variant="outline" className="w-full" disabled={disabled} onClick={() => withPlayer(s, "Foul by", (pid) => ({ type: "foul", side: s, player_id: pid }))}>Foul</Button>
          </>
        )} />
      );
    case "sets":
    case "tennis":
      return <SideCols name={name} render={(s) => <Big className="h-36 text-3xl" disabled={disabled} onClick={() => send({ type: "point", side: s })}>POINT</Big>} />;
    case "points":
      return (
        <SideCols name={name} render={(s) => (
          <>
            <Big className="h-28 text-3xl" disabled={disabled} onClick={() => withPlayer(s, "Point by", (pid) => ({ type: "score", side: s, player_id: pid, payload: { value: 1 } }))}>+1</Big>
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
              <Button key={`t${v}`} size="xl" variant="secondary" className="h-16 text-lg" disabled={disabled} onClick={() => withPlayer(s, v === 2 ? "Super tackle" : "Tackle", (pid) => ({ type: "kabaddi_points", side: s, player_id: pid, payload: { kind: "tackle", value: v } }))}>T+{v}</Button>
            ))}
            <Button size="xl" variant="secondary" className="h-16 text-lg" disabled={disabled} onClick={() => withPlayer(s, "Bonus", (pid) => ({ type: "kabaddi_points", side: s, player_id: pid, payload: { kind: "bonus", value: 1 } }))}>Bonus</Button>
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
                <Button key={v} size="xl" variant="secondary" className="h-16" disabled={disabled} onClick={() => send({ type: "frame_points", side: s, payload: { value: v } })}>+{v}</Button>
              ))}
            </div>
            <Big disabled={disabled} onClick={() => send({ type: "frame_won", side: s })}>{unit} won</Big>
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
            <li key={i} className="flex items-center gap-2 rounded-lg border p-2">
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

  if (s?.finished) return <p className="rounded-lg border p-4 text-center font-semibold">Both innings complete. Tap End to confirm the result.</p>;

  const ball = (runs: number) => {
    send({ type: "ball", payload: { runs, ...(extra ? { extra } : {}), ...(wicket ? { wicket: { kind: wicket, who } } : {}) } });
    setExtra(null);
    setWicket(null);
    setWho("striker");
  };

  return (
    <div className="space-y-3">
      {needBatters || needBowler ? (
        <div className="space-y-2 rounded-lg border border-primary/50 bg-primary/5 p-3">
          <p className="text-sm font-bold">Set up</p>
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
          <b>{nameOf.get(inn.striker ?? "") ?? "Striker"}*</b> · {nameOf.get(inn.nonStriker ?? "") ?? "Non-striker"} · bowling <b>{nameOf.get(inn.bowler ?? "") ?? "—"}</b>
        </p>
      ) : null}
      <div className="grid grid-cols-4 gap-2">
        {(["wd", "nb", "b", "lb"] as const).map((x) => (
          <Button key={x} size="lg" variant={extra === x ? "default" : "outline"} onClick={() => setExtra(extra === x ? null : x)} aria-pressed={extra === x}>
            {x.toUpperCase()}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3, 4, 6].map((r) => (
          <Button key={r} size="xl" className={cn("h-20 text-3xl font-black", (r === 4 || r === 6) && "bg-primary")} variant={r === 4 || r === 6 ? "default" : "secondary"} disabled={disabled} onClick={() => ball(r)}>
            {r === 0 ? "•" : r}
          </Button>
        ))}
        <Button size="xl" className="col-span-2 h-20 text-2xl font-black" variant={wicket ? "destructive" : "outline"} onClick={() => setWicket(wicket ? null : "bowled")} aria-pressed={!!wicket}>
          WICKET
        </Button>
      </div>
      {wicket ? (
        <div className="space-y-2 rounded-lg border border-destructive/60 p-3">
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
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Commentary note…" aria-label="Commentary note" maxLength={280} />
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={key} onChange={(e) => setKey(e.target.checked)} />Key</label>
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
