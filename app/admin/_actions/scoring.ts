"use server";
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { notifyMatchFollowers } from "@/lib/push";
import { MATCH_SELECT } from "@/lib/queries";
import { ENGINES, describeEvent, replay, type ScoreEvent, type Side } from "@/lib/scoring";
import { formatResult, liftTotal, rank, type LiftDetails } from "@/lib/scoring/individual";
import { configOf, templateOf, type Match, type MatchClock, type MatchEvent } from "@/lib/types";

type Result<T = Match> = { ok: true; match: T; events?: MatchEvent[] } | { ok: false; error: string };

async function load(matchId: string) {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("matches").select(MATCH_SELECT).eq("id", matchId).single();
  if (error || !data) throw new Error("Match not found");
  return { supabase, match: data as Match };
}

function ctxFor(match: Match, names: Map<string, string>) {
  return {
    homeName: match.home?.name ?? "Home",
    awayName: match.away?.name ?? "Away",
    playerName: (id: string | null | undefined) => (id ? names.get(id) ?? null : null),
  };
}

async function playerNames(supabase: Awaited<ReturnType<typeof serverClient>>, match: Match) {
  const ids = [match.home_team_id, match.away_team_id].filter(Boolean) as string[];
  if (!ids.length) return new Map<string, string>();
  const { data } = await supabase.from("team_players").select("player:players(id, full_name)").in("team_id", ids);
  return new Map(((data ?? []) as unknown as { player: { id: string; full_name: string } }[]).map((r) => [r.player.id, r.player.full_name]));
}

const pageUrl = (id: string) => `/matches/${id}`;

/** Recompute score from all live events and persist it on the match row. */
async function rescore(supabase: Awaited<ReturnType<typeof serverClient>>, match: Match) {
  const { data: evs } = await supabase.from("match_events").select("*").eq("match_id", match.id).eq("undone", false).order("id");
  const events = (evs ?? []) as MatchEvent[];
  const r = replay(templateOf(match), configOf(match), events);
  if (!r) return { match, events };
  const { data, error } = await supabase
    .from("matches")
    .update({ score: { state: r.state, display: r.display }, home_score: r.totals[0], away_score: r.totals[1] })
    .eq("id", match.id)
    .select(MATCH_SELECT)
    .single();
  if (error) throw new Error(error.message);
  return { match: data as Match, events };
}

export async function recordEvent(matchId: string, ev: ScoreEvent & { description?: string }): Promise<Result> {
  try {
    const { supabase, match } = await load(matchId);
    if (match.status !== "live" && match.status !== "delayed") return { ok: false, error: "Start the match before scoring." };
    const template = templateOf(match);
    const config = configOf(match);
    const engine = ENGINES[template];
    const names = await playerNames(supabase, match);

    // compute the description against the state after this event
    const { data: prior } = await supabase.from("match_events").select("*").eq("match_id", matchId).eq("undone", false).order("id");
    let state = engine?.init(config);
    for (const p of (prior ?? []) as MatchEvent[]) state = engine?.apply(state, p, config);
    const period = ev.period ?? match.clock?.period ?? null;
    const clockSeconds = ev.clock_seconds ?? clockNow(match.clock);
    const full: ScoreEvent = { ...ev, period, clock_seconds: clockSeconds };
    if (engine) state = engine.apply(state, full, config);
    const d = ev.description ? { text: ev.description, isKey: Boolean(ev.payload?.key) } : describeEvent(template, full, ctxFor(match, names), state);

    const { error } = await supabase.from("match_events").insert({
      match_id: matchId,
      type: ev.type,
      side: ev.side ?? null,
      player_id: ev.player_id ?? null,
      payload: ev.payload ?? {},
      period,
      clock_seconds: clockSeconds,
      description: d.text,
      is_key: d.isKey,
    });
    if (error) return { ok: false, error: error.message };
    const out = await rescore(supabase, match);
    if (d.isKey) {
      const disp = out.match.score?.display;
      void notifyMatchFollowers(matchId, {
        title: `${match.category?.sport.name}: ${match.home?.name ?? ""} ${disp?.home ?? ""}–${disp?.away ?? ""} ${match.away?.name ?? ""}`,
        body: d.text,
        url: pageUrl(matchId),
      }).catch(() => {});
    }
    revalidatePath(pageUrl(matchId));
    return { ok: true, ...out };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function undoLast(matchId: string): Promise<Result> {
  try {
    const { supabase, match } = await load(matchId);
    const { data: last } = await supabase.from("match_events").select("id").eq("match_id", matchId).eq("undone", false).order("id", { ascending: false }).limit(1).maybeSingle();
    if (!last) return { ok: false, error: "Nothing to undo." };
    const { error } = await supabase.from("match_events").update({ undone: true }).eq("id", last.id);
    if (error) return { ok: false, error: error.message };
    const out = await rescore(supabase, match);
    revalidatePath(pageUrl(matchId));
    return { ok: true, ...out };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

const clockNow = (c: MatchClock | null | undefined) => {
  if (!c) return null;
  const base = c.base_seconds ?? 0;
  return c.running && c.started_at ? base + Math.floor((Date.now() - Date.parse(c.started_at)) / 1000) : base;
};

export async function clockAction(matchId: string, action: "start" | "pause" | "next_period" | "reset", periodSeconds?: number): Promise<Result> {
  try {
    const { supabase, match } = await load(matchId);
    const c = match.clock ?? {};
    const now = new Date().toISOString();
    let next: MatchClock = c;
    let event: ScoreEvent | null = null;
    if (action === "start") {
      next = { ...c, running: true, period: c.period ?? 1, base_seconds: c.base_seconds ?? 0, started_at: now };
      if (!c.period) event = { type: "period_start", period: 1 };
    } else if (action === "pause") {
      next = { ...c, running: false, base_seconds: clockNow(c) ?? 0, started_at: undefined };
    } else if (action === "next_period") {
      const p = (c.period ?? 1) + 1;
      await supabase.from("match_events").insert({ match_id: matchId, type: "period_end", period: c.period ?? 1, description: `End of ${describeEvent(templateOf(match), { type: "period_start", period: c.period ?? 1 }, ctxFor(match, new Map()), null).text.replace(" under way", "")}` });
      next = { running: false, period: p, base_seconds: periodSeconds != null ? periodSeconds * (p - 1) : clockNow(c) ?? 0 };
      event = { type: "period_start", period: p };
    } else {
      next = { running: false, period: c.period ?? 1, base_seconds: 0 };
    }
    const { error } = await supabase.from("matches").update({ clock: next }).eq("id", matchId);
    if (error) return { ok: false, error: error.message };
    if (event) {
      const d = describeEvent(templateOf(match), event, ctxFor(match, new Map()), null);
      await supabase.from("match_events").insert({ match_id: matchId, type: event.type, period: event.period, description: d.text, is_key: false });
    }
    const { match: fresh } = await load(matchId);
    return { ok: true, match: fresh };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function setStatus(
  matchId: string,
  status: Match["status"],
  opts: { note?: string; winner?: Side | null; draw?: boolean; summary?: string } = {},
): Promise<Result> {
  try {
    const { supabase, match } = await load(matchId);
    const patch: Record<string, unknown> = { status, status_note: opts.note ?? null };
    const names = await playerNames(supabase, match);
    const ctx = ctxFor(match, names);
    let pushText: string | null = null;

    if (status === "live" && !match.started_at) {
      patch.started_at = new Date().toISOString();
      pushText = "Match has started";
    }
    if (status === "completed" || status === "walkover") {
      const template = templateOf(match);
      const engine = ENGINES[template];
      const out = engine && match.score?.state ? engine.outcome(match.score.state, configOf(match), ctx, true) : null;
      const winnerSide = opts.winner !== undefined ? opts.winner : out?.winner ?? null;
      const winnerId = winnerSide === "home" ? match.home_team_id : winnerSide === "away" ? match.away_team_id : null;
      const draw = opts.draw ?? (opts.winner === undefined ? out?.draw ?? false : !winnerSide);
      patch.ended_at = new Date().toISOString();
      patch.winner_team_id = winnerId;
      patch.is_draw = draw;
      patch.result_summary =
        opts.summary ||
        (status === "walkover" && winnerSide ? `${winnerSide === "home" ? ctx.homeName : ctx.awayName} won by walkover` : out?.summary ?? null);
      patch.clock = { ...match.clock, running: false };
      pushText = `Full time: ${patch.result_summary ?? "result confirmed"}`;
    }
    const { error } = await supabase.from("matches").update(patch).eq("id", matchId);
    if (error) return { ok: false, error: error.message };
    const text = pushText ?? `Match ${status}${opts.note ? `: ${opts.note}` : ""}`;
    await supabase.from("match_events").insert({ match_id: matchId, type: "status", payload: { status, text }, description: text, is_key: status !== "live" || Boolean(pushText) });
    if (pushText || status === "delayed" || status === "cancelled") {
      void notifyMatchFollowers(matchId, {
        title: `${match.category?.sport.name} · ${ctx.homeName} vs ${ctx.awayName}`,
        body: text,
        url: pageUrl(matchId),
      }).catch(() => {});
    }
    revalidatePath(pageUrl(matchId));
    revalidatePath("/");
    const { match: fresh } = await load(matchId);
    return { ok: true, match: fresh };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Save heat / final results. Positions are computed unless given. */
export async function saveParticipants(
  matchId: string,
  rows: { team_id: string; lane: number | null; result: number | null; details?: LiftDetails; qualified?: boolean }[],
  finalize: boolean,
): Promise<Result> {
  try {
    const { supabase, match } = await load(matchId);
    const t = templateOf(match) as "race" | "field" | "lifting";
    const withTotals = rows.map((r) => ({ ...r, result: t === "lifting" && r.details ? liftTotal(r.details) || null : r.result }));
    const ranked = rank(withTotals, t);
    const { error } = await supabase.from("match_participants").upsert(
      ranked.map((r) => ({
        match_id: matchId,
        team_id: r.team_id,
        lane: r.lane,
        result: r.result,
        result_display: r.result == null ? null : formatResult(t, r.result),
        position: r.position,
        qualified: r.qualified ?? false,
        details: r.details ?? {},
      })),
      { onConflict: "match_id,team_id" },
    );
    if (error) return { ok: false, error: error.message };
    if (finalize) return setStatus(matchId, "completed", { summary: `${match.title ?? "Event"} results confirmed` });
    revalidatePath(pageUrl(matchId));
    return { ok: true, match };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function addParticipant(matchId: string, teamId: string): Promise<Result> {
  const { supabase, match } = await load(matchId);
  const { error } = await supabase.from("match_participants").insert({ match_id: matchId, team_id: teamId });
  if (error) return { ok: false, error: error.message };
  return { ok: true, match };
}
