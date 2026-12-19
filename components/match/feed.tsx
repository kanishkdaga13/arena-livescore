import { cricket } from "@/lib/scoring/cricket";
import { sets as setsEngine } from "@/lib/scoring/sets";
import { tennis as tennisEngine } from "@/lib/scoring/tennis";
import type { ScoringTemplate, TemplateConfig } from "@/lib/scoring/types";
import type { MatchEvent } from "@/lib/types";
import { fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Empty } from "../section";
import { TeamBadge } from "../team-badge";
import { ballClass } from "./stats";

type Side = {
  name: string;
  college?: { short_name: string; color: string } | null;
};
type Sides = { home: Side; away: Side };

const RALLY = new Set<ScoringTemplate>(["frames", "basketball", "points"]);

/** Events the engines don't describe fall back to their type name ("set bowler"); those are bookkeeping, not news. */
const isBookkeeping = (e: MatchEvent) =>
  !e.is_key && (!e.description || e.description === e.type.replace(/_/g, " "));

export function EventFeed({
  events,
  template,
  config,
  sides,
}: {
  events: MatchEvent[];
  template: ScoringTemplate;
  config: TemplateConfig;
  sides: Sides;
}) {
  if (template === "cricket")
    return <CricketFeed events={events} config={config} sides={sides} />;
  if (template === "sets" || template === "tennis")
    return (
      <RallyFeed
        events={events}
        config={config}
        sides={sides}
        tennis={template === "tennis"}
      />
    );
  // Rally sports log every point; keep the latest dozen plus every key moment so the timeline stays readable.
  const rally = RALLY.has(template);
  const visible = events
    .filter((e) => !isBookkeeping(e))
    .filter((e, i) => !rally || e.is_key || i < 12);
  if (!visible.length)
    return <Empty>The timeline fills in as soon as the match starts.</Empty>;
  return (
    <ol
      className="ruled -mx-4 sm:mx-0 sm:border-x"
      aria-live="polite"
      aria-relevant="additions"
    >
      {visible.map((e) => {
        const minute =
          e.clock_seconds != null &&
          [
            "goal",
            "card",
            "points",
            "kabaddi_points",
            "foul",
            "score",
          ].includes(e.type)
            ? `${Math.floor(e.clock_seconds / 60) + 1}'`
            : null;
        const side =
          e.side === "home" || e.side === "away" ? sides[e.side] : null;
        return (
          <li
            key={e.id}
            className={cn(
              "flex items-start gap-3 bg-card px-4 py-2.5 text-[15px]",
              e.is_key && "border-l-4 border-signal pl-3 font-semibold",
            )}
          >
            <span className="w-16 shrink-0 pt-0.5 text-sm font-medium whitespace-nowrap tabular-nums text-muted-foreground">
              {minute ?? fmtTime(e.created_at)}
            </span>
            {side ? (
              <TeamBadge college={side.college} size="sm" className="mt-0.5" />
            ) : (
              <span className="w-1.5 shrink-0" />
            )}
            <span className="flex-1">
              {e.is_key ? <span className="sr-only">Key moment: </span> : null}
              {e.description}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type Over = {
  id: number;
  key: string;
  innings: number;
  over: number;
  balls: string[];
  score: string;
  batting: string;
  moments: MatchEvent[];
};

/** Cricket: one line per over with its balls, plus the moments that mattered inside it. */
function CricketFeed({
  events,
  config,
  sides,
}: {
  events: MatchEvent[];
  config: TemplateConfig;
  sides: Sides;
}) {
  const engine = cricket;
  let state = engine.init(config);
  const overs: Over[] = [];
  const loose: MatchEvent[] = [];
  const chrono = [...events].sort((a, b) => a.id - b.id);

  for (const e of chrono) {
    const before = state.innings[state.innings.length - 1];
    const ballsBefore = before?.balls ?? 0;
    state = engine.apply(state, e, config);
    if (e.type !== "ball") {
      if (!isBookkeeping(e)) loose.push(e);
      continue;
    }
    const n = state.innings.length;
    const inn = state.innings[n - 1];
    const over = Math.floor(ballsBefore / 6) + 1;
    const key = `${n}-${over}`;
    let row = overs[overs.length - 1];
    if (!row || row.key !== key) {
      row = {
        id: e.id,
        key,
        innings: n,
        over,
        balls: [],
        score: "",
        batting: sides[inn.batting].name,
        moments: [],
      };
      overs.push(row);
    }
    const p = e.payload ?? {};
    const runs = Number(p.runs ?? 0);
    const extra = p.extra as string | undefined;
    row.balls.push(
      p.wicket
        ? extra
          ? `W+${extra}`
          : "W"
        : extra
          ? `${runs || ""}${extra}`
          : runs === 0
            ? "•"
            : String(runs),
    );
    row.score = `${inn.runs}/${inn.wickets}`;
    if (e.is_key || /^(Six|Four)/.test(e.description ?? ""))
      row.moments.push(e);
  }

  if (!overs.length && !loose.length)
    return <Empty>Ball-by-ball updates start with the first delivery.</Empty>;
  return (
    <ol
      className="ruled -mx-4 sm:mx-0 sm:border-x"
      aria-live="polite"
      aria-relevant="additions"
    >
      {[
        ...overs.map((o) => ({ kind: "over" as const, id: o.id, o })),
        ...loose.map((e) => ({ kind: "event" as const, id: e.id, e })),
      ]
        .sort((a, b) => b.id - a.id)
        .map((item) =>
          item.kind === "event" ? (
            <li
              key={`e${item.e.id}`}
              className="bg-card px-4 py-2.5 text-[15px] font-semibold"
            >
              {item.e.description}
            </li>
          ) : (
            <OverRow
              key={item.o.key}
              o={item.o}
              showInnings={state.innings.length > 1}
            />
          ),
        )}
    </ol>
  );
}

function OverRow({ o, showInnings }: { o: Over; showInnings: boolean }) {
  return (
    <li className="bg-card px-4 py-2.5">
      <div className="grid grid-cols-[4.25rem_1fr_auto] items-center gap-3">
        <span className="text-sm font-semibold text-muted-foreground">
          {showInnings ? (
            <span className="block text-xs">Inns {o.innings}</span>
          ) : null}
          Over {o.over}
        </span>
        <span
          className="flex flex-wrap gap-1.5"
          aria-label={`Balls: ${o.balls.join(", ")}`}
        >
          {o.balls.map((b, i) => (
            <span key={i} className={ballClass(b)}>
              {b}
            </span>
          ))}
        </span>
        <span className="text-right">
          <span className="block font-score text-2xl">{o.score}</span>
          <span className="block text-xs text-muted-foreground">
            {o.batting}
          </span>
        </span>
      </div>
      {o.moments.length ? (
        <ul className="mt-2 space-y-1">
          {o.moments.map((e) => (
            <li
              key={e.id}
              className={cn(
                "border-l-4 pl-2.5 text-[15px]",
                e.is_key ? "border-signal font-semibold" : "border-strong/40",
              )}
            >
              {e.description}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

type SetRow = {
  id: number;
  n: number;
  points: ("home" | "away")[];
  score: [number, number];
  done: boolean;
};

/**
 * Volleyball, badminton, squash, tennis: one row per set with a run of points as small
 * kit-coloured marks (who won each rally, in order), and the set score.
 */
function RallyFeed({
  events,
  config,
  sides,
  tennis,
}: {
  events: MatchEvent[];
  config: TemplateConfig;
  sides: Sides;
  tennis: boolean;
}) {
  const rows: SetRow[] = [];
  const loose: MatchEvent[] = [];
  const chrono = [...events].sort((a, b) => a.id - b.id);
  let st: unknown = tennis
    ? tennisEngine.init(config)
    : setsEngine.init(config);
  for (const e of chrono) {
    const doneBefore = (st as { sets: unknown[] }).sets.length;
    st = tennis
      ? tennisEngine.apply(st as never, e, config)
      : setsEngine.apply(st as never, e, config);
    if (e.type !== "point" || (e.side !== "home" && e.side !== "away")) {
      if (!isBookkeeping(e)) loose.push(e);
      continue;
    }
    const n = doneBefore + 1;
    let row = rows[rows.length - 1];
    if (!row || row.n !== n) {
      row = { id: e.id, n, points: [], score: [0, 0], done: false };
      rows.push(row);
    }
    row.points.push(e.side);
    const s = st as {
      sets: [number, number][];
      current?: [number, number];
      games?: [number, number];
    };
    const finished = s.sets.length > doneBefore;
    row.done = finished;
    row.score = finished
      ? s.sets[s.sets.length - 1]
      : ((tennis ? s.games : s.current) ?? [0, 0]);
  }
  if (!rows.length && !loose.length)
    return <Empty>The timeline fills in as soon as the match starts.</Empty>;
  const items = [
    ...rows.map((r) => ({ id: r.id, r })),
    ...loose.map((e) => ({ id: e.id, e })),
  ].sort((a, b) => b.id - a.id);
  return (
    <ol
      className="ruled -mx-4 sm:mx-0 sm:border-x"
      aria-live="polite"
      aria-relevant="additions"
    >
      {items.map((item) =>
        "e" in item ? (
          <li
            key={`e${item.e.id}`}
            className="bg-card px-4 py-2.5 text-[15px] font-semibold"
          >
            {item.e.description}
          </li>
        ) : (
          <li key={`s${item.r.n}`} className="bg-card px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[15px] font-bold">
                Set {item.r.n}
                <span className="ml-2 text-sm font-medium text-muted-foreground">
                  {item.r.done
                    ? `won by ${sides[item.r.score[0] > item.r.score[1] ? "home" : "away"].name}`
                    : "in play"}
                </span>
              </span>
              <span className="font-score text-2xl">
                {item.r.score[0]}-{item.r.score[1]}
              </span>
            </div>
            <p className="sr-only">
              {sides.home.name} won{" "}
              {item.r.points.filter((x) => x === "home").length}{" "}
              {tennis ? "points" : "rallies"}, {sides.away.name} won{" "}
              {item.r.points.filter((x) => x === "away").length}.
            </p>
            <div aria-hidden className="mt-2 flex flex-wrap gap-[3px]">
              {item.r.points.map((side, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-3 w-2 rounded-[1px] ring-1 ring-strong/30",
                    side === "away" && "translate-y-1.5",
                  )}
                  style={{
                    background:
                      sides[side].college?.color ?? "var(--foreground)",
                  }}
                />
              ))}
            </div>
            {item.r.n === rows[rows.length - 1].n ? (
              <p
                aria-hidden
                className="mt-2.5 flex gap-4 text-xs text-muted-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-3 w-2 rounded-[1px]"
                    style={{ background: sides.home.college?.color }}
                  />
                  {sides.home.name} (upper row)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-3 w-2 rounded-[1px]"
                    style={{ background: sides.away.college?.color }}
                  />
                  {sides.away.name} (lower row)
                </span>
              </p>
            ) : null}
          </li>
        ),
      )}
    </ol>
  );
}
