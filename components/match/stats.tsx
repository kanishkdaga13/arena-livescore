"use client";
import type { BasketballState } from "@/lib/scoring/basketball";
import type { ChessState } from "@/lib/scoring/chess";
import { overs, type CricketState, type Innings } from "@/lib/scoring/cricket";
import type { FramesState } from "@/lib/scoring/frames";
import type { GoalsState } from "@/lib/scoring/goals";
import type { KabaddiState } from "@/lib/scoring/kabaddi";
import type { SetsState } from "@/lib/scoring/sets";
import type { TennisState } from "@/lib/scoring/tennis";
import type { ScoringTemplate } from "@/lib/scoring/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";
import { Empty } from "../section";
import { cn } from "@/lib/utils";

type Names = { home: string; away: string; player: (id: string | null | undefined) => string };

export function TemplateStats({ template, state, names }: { template: ScoringTemplate; state: unknown; names: Names }) {
  if (!state) return <Empty>Stats will appear once scoring begins.</Empty>;
  switch (template) {
    case "cricket":
      return <CricketCard s={state as CricketState} names={names} />;
    case "goals":
      return <GoalsStats s={state as GoalsState} names={names} />;
    case "basketball":
      return <BasketballStats s={state as BasketballState} names={names} />;
    case "sets":
    case "tennis":
      return <SetsTable sets={(state as SetsState | TennisState).sets} names={names} unit={template === "tennis" ? "Set" : "Set"} />;
    case "kabaddi":
      return <KabaddiStats s={state as KabaddiState} names={names} />;
    case "chess":
      return <ChessBoards s={state as ChessState} names={names} />;
    case "frames":
      return <SetsTable sets={(state as FramesState).frames.map((f) => f.score)} names={names} unit="Frame" />;
    default:
      return null;
  }
}

function CricketCard({ s, names }: { s: CricketState; names: Names }) {
  return (
    <div className="space-y-6">
      {s.innings.map((inn, i) => (
        <InningsCard key={i} inn={inn} n={i + 1} names={names} />
      ))}
    </div>
  );
}

/** One delivery as a chip: wickets in signal red, boundaries in ink. */
export const ballClass = (b: string) =>
  cn(
    "grid h-8 min-w-8 place-items-center rounded-full border border-strong/40 px-1 text-sm font-bold tabular-nums",
    b.startsWith("W") && b.length === 1 && "border-signal bg-signal text-white",
    b === "4" && "border-2 border-strong",
    b === "6" && "border-strong bg-foreground text-background",
  );

/** Live cricket panel: this over, the batters at the crease and the bowler. */
export function CricketNow({ state, names }: { state: unknown; names: Names }) {
  const s = state as CricketState | undefined;
  const inn = s?.innings?.[s.innings.length - 1];
  if (!inn || inn.closed) return null;
  const at = [inn.striker, inn.nonStriker].filter(Boolean) as string[];
  const bw = inn.bowler ? inn.bowlers[inn.bowler] : null;
  return (
    <dl className="grid grid-cols-[5.5rem_1fr] items-center gap-x-3 gap-y-2.5 border-b bg-card px-4 py-3 text-[15px]">
      <dt className="font-semibold text-muted-foreground">This over</dt>
      <dd className="flex flex-wrap gap-1.5" aria-label={`This over: ${inn.thisOver.join(", ") || "no balls yet"}`}>
        {inn.thisOver.length ? inn.thisOver.map((b, i) => <span key={i} className={ballClass(b)}>{b === "0" ? "·" : b}</span>) : <span className="text-muted-foreground">New over</span>}
      </dd>
      <dt className="font-semibold text-muted-foreground">Batting</dt>
      <dd className="space-y-0.5">
        {at.map((id) => {
          const b = inn.batters[id];
          return (
            <p key={id}>
              <span className="font-semibold">{names.player(id)}</span> {b?.runs ?? 0} ({b?.balls ?? 0}){id === inn.striker ? <span aria-label=" on strike">*</span> : null}
            </p>
          );
        })}
      </dd>
      {bw && inn.bowler ? (
        <>
          <dt className="font-semibold text-muted-foreground">Bowling</dt>
          <dd>
            <span className="font-semibold">{names.player(inn.bowler)}</span> {overs(bw.balls)}-{bw.maidens}-{bw.runs}-{bw.wickets}
          </dd>
        </>
      ) : null}
    </dl>
  );
}

function InningsCard({ inn, n, names }: { inn: Innings; n: number; names: Names }) {
  const team = inn.batting === "home" ? names.home : names.away;
  const extras = inn.extras.wd + inn.extras.nb + inn.extras.b + inn.extras.lb;
  return (
    <section aria-label={`Innings ${n}: ${team}`} className="rounded-md border bg-card">
      <header className="flex items-baseline justify-between border-b px-3 py-2">
        <h3 className="font-display text-lg font-bold">{team}</h3>
        <p className="font-display text-xl font-black tabular-nums">
          {inn.runs}/{inn.wickets} <span className="text-sm font-semibold text-muted-foreground">({overs(inn.balls)} ov)</span>
        </p>
      </header>
      {inn.thisOver.length && !inn.closed ? (
        <div className="flex flex-wrap items-center gap-1.5 border-b px-3 py-2" aria-label="This over">
          <span className="mr-1 text-xs font-semibold text-muted-foreground">This over</span>
          {inn.thisOver.map((b, i) => (
            <span key={i} className={ballClass(b)}>
              {b}
            </span>
          ))}
        </div>
      ) : null}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Batter</TableHead>
            <TableHead className="text-right">R</TableHead>
            <TableHead className="text-right">B</TableHead>
            <TableHead className="text-right">4s</TableHead>
            <TableHead className="text-right">6s</TableHead>
            <TableHead className="text-right">SR</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {inn.order.map((id) => {
            const b = inn.batters[id];
            const onStrike = id === inn.striker;
            const atCrease = onStrike || id === inn.nonStriker;
            return (
              <TableRow key={id}>
                <TableCell>
                  <span className={cn("font-semibold", atCrease && "underline decoration-2 underline-offset-4")}>
                    {names.player(id)}
                    {onStrike ? " *" : ""}
                  </span>
                  <span className="block text-xs text-muted-foreground">{b.out ? b.out.replace("_", " ") : atCrease ? "not out" : ""}</span>
                </TableCell>
                <TableCell className="text-right font-bold">{b.runs}</TableCell>
                <TableCell className="text-right">{b.balls}</TableCell>
                <TableCell className="text-right">{b.fours}</TableCell>
                <TableCell className="text-right">{b.sixes}</TableCell>
                <TableCell className="text-right">{b.balls ? ((b.runs / b.balls) * 100).toFixed(1) : "–"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        Extras {extras} (wd {inn.extras.wd}, nb {inn.extras.nb}, b {inn.extras.b}, lb {inn.extras.lb})
        {inn.fallOfWickets.length ? `. Fall of wickets: ${inn.fallOfWickets.map((f) => `${f.runs}-${f.wicket}`).join(", ")}` : ""}
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Bowler</TableHead>
            <TableHead className="text-right">O</TableHead>
            <TableHead className="text-right">M</TableHead>
            <TableHead className="text-right">R</TableHead>
            <TableHead className="text-right">W</TableHead>
            <TableHead className="text-right">Econ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {inn.bowlerOrder.map((id) => {
            const b = inn.bowlers[id];
            return (
              <TableRow key={id}>
                <TableCell className={cn("font-semibold", id === inn.bowler && "underline decoration-2 underline-offset-4")}>{names.player(id)}</TableCell>
                <TableCell className="text-right">{overs(b.balls)}</TableCell>
                <TableCell className="text-right">{b.maidens}</TableCell>
                <TableCell className="text-right">{b.runs}</TableCell>
                <TableCell className="text-right font-bold">{b.wickets}</TableCell>
                <TableCell className="text-right">{b.balls ? (b.runs / (b.balls / 6)).toFixed(2) : "–"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}

function TwoCol({ names, home, away }: { names: Names; home: React.ReactNode; away: React.ReactNode }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {[["home", home], ["away", away]].map(([side, node]) => (
        <div key={side as string} className="rounded-md border bg-card p-3">
          <h3 className="mb-2 font-display text-lg font-bold">{side === "home" ? names.home : names.away}</h3>
          {node as React.ReactNode}
        </div>
      ))}
    </div>
  );
}

function GoalsStats({ s, names }: { s: GoalsState; names: Names }) {
  const list = (side: "home" | "away") => (
    <ul className="space-y-1 text-sm">
      {s.goals.filter((g) => g.side === side).map((g, i) => (
        <li key={`g${i}`}>
          {names.player(g.player_id) || "Goal"} {g.minute ? <span className="text-muted-foreground">{g.minute}&apos;</span> : null}
          {g.kind === "penalty" ? " (pen)" : g.kind === "own_goal" ? " (OG)" : ""}
        </li>
      ))}
      {s.cards.filter((c) => c.side === side).map((c, i) => (
        <li key={`c${i}`} className="flex items-center gap-2">
          <span aria-label={`${c.color} card`} className={cn("inline-block h-3.5 w-2.5 rounded-sm ring-1 ring-strong/40", c.color === "red" ? "bg-signal" : c.color === "green" ? "bg-green-600" : "bg-hivis")} />
          {names.player(c.player_id) || "Card"} {c.minute ? <span className="text-muted-foreground">{c.minute}&apos;</span> : null}
        </li>
      ))}
      {!s.goals.some((g) => g.side === side) && !s.cards.some((c) => c.side === side) ? <li className="text-muted-foreground">No goals or cards</li> : null}
    </ul>
  );
  return (
    <div className="space-y-3">
      <TwoCol names={names} home={list("home")} away={list("away")} />
      {s.shootout ? (
        <div className="rounded-md border bg-card p-3 text-sm">
          <h3 className="mb-2 font-display text-lg font-bold">Penalty shoot-out</h3>
          {(["home", "away"] as const).map((side) => (
            <p key={side} className="flex items-center gap-2">
              <span className="w-28 truncate font-semibold">{side === "home" ? names.home : names.away}</span>
              {s.shootout![side].map((k, i) => (
                <span key={i} aria-label={k ? "scored" : "missed"} className={cn("size-4 rounded-full border-2 border-strong", k ? "bg-foreground" : "bg-transparent")} />
              ))}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function BasketballStats({ s, names }: { s: BasketballState; names: Names }) {
  const top = (side: "home" | "away") =>
    Object.entries(s.players).filter(([, p]) => p.side === side).sort((a, b) => b[1].pts - a[1].pts).slice(0, 5);
  return (
    <div className="space-y-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Team</TableHead>
            {s.periods.map((_, i) => <TableHead key={i} className="text-right">{i < 4 ? `Q${i + 1}` : `OT${i - 3}`}</TableHead>)}
            <TableHead className="text-right">T</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(["home", "away"] as const).map((side, idx) => (
            <TableRow key={side}>
              <TableCell className="font-semibold">{side === "home" ? names.home : names.away}</TableCell>
              {s.periods.map((p, i) => <TableCell key={i} className="text-right">{p[idx]}</TableCell>)}
              <TableCell className="text-right font-black">{s[side]}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TwoCol
        names={names}
        home={<TopList rows={top("home").map(([id, p]) => [names.player(id), `${p.pts} pts, ${p.fouls} fouls`])} />}
        away={<TopList rows={top("away").map(([id, p]) => [names.player(id), `${p.pts} pts, ${p.fouls} fouls`])} />}
      />
    </div>
  );
}

function TopList({ rows }: { rows: [string, string][] }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">No individual stats yet</p>;
  return (
    <ol className="space-y-1 text-sm">
      {rows.map(([n, v], i) => (
        <li key={i} className="flex justify-between gap-2">
          <span className="truncate">{n}</span>
          <span className="tabular-nums text-muted-foreground">{v}</span>
        </li>
      ))}
    </ol>
  );
}

function KabaddiStats({ s, names }: { s: KabaddiState; names: Names }) {
  const kinds = ["raid", "tackle", "bonus", "all_out", "extra"] as const;
  const top = (side: "home" | "away") =>
    Object.entries(s.players).filter(([, p]) => p.side === side).sort((a, b) => b[1].raid + b[1].tackle - (a[1].raid + a[1].tackle)).slice(0, 5);
  return (
    <div className="space-y-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Team</TableHead>
            {kinds.map((k) => <TableHead key={k} className="text-right capitalize">{k.replace("_", " ")}</TableHead>)}
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(["home", "away"] as const).map((side) => (
            <TableRow key={side}>
              <TableCell className="font-semibold">{side === "home" ? names.home : names.away}</TableCell>
              {kinds.map((k) => <TableCell key={k} className="text-right">{s.breakdown[side][k]}</TableCell>)}
              <TableCell className="text-right font-black">{s[side]}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TwoCol
        names={names}
        home={<TopList rows={top("home").map(([id, p]) => [names.player(id), `${p.raid} raid, ${p.tackle} tackle`])} />}
        away={<TopList rows={top("away").map(([id, p]) => [names.player(id), `${p.raid} raid, ${p.tackle} tackle`])} />}
      />
    </div>
  );
}

function SetsTable({ sets, names, unit }: { sets: [number, number][]; names: Names; unit: string }) {
  if (!sets.length) return <Empty>No completed {unit.toLowerCase()}s yet.</Empty>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{unit}</TableHead>
          <TableHead className="text-right">{names.home}</TableHead>
          <TableHead className="text-right">{names.away}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sets.map(([h, a], i) => (
          <TableRow key={i}>
            <TableCell>{unit} {i + 1}</TableCell>
            <TableCell className={cn("text-right", h > a && "font-black")}>{h}</TableCell>
            <TableCell className={cn("text-right", a > h && "font-black")}>{a}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ChessBoards({ s, names }: { s: ChessState; names: Names }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Board</TableHead>
          <TableHead>{names.home}</TableHead>
          <TableHead className="text-center">Result</TableHead>
          <TableHead className="text-right">{names.away}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {s.boards.map((b, i) => (
          <TableRow key={i}>
            <TableCell>{i + 1}</TableCell>
            <TableCell>{b.home_player ?? "–"}</TableCell>
            <TableCell className="text-center font-bold">{b.result ?? "in play"}</TableCell>
            <TableCell className="text-right">{b.away_player ?? "–"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
