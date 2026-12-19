"use client";
import { useState, useTransition } from "react";
import { addParticipant, saveParticipants, setStatus } from "@/app/admin/_actions/scoring";
import { formatResult, liftTotal, parseTime, type Attempt, type LiftDetails } from "@/lib/scoring/individual";
import { templateOf, type Match, type Participant, type Team } from "@/lib/types";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";

type Row = { team_id: string; name: string; lane: number | null; input: string; details: LiftDetails; qualified: boolean };
const LIFTS = ["squat", "bench", "deadlift"] as const;

/** Results entry for heats, finals and lifting flights. */
export function ResultsSheet({ match, participants, teams }: { match: Match; participants: Participant[]; teams: Team[] }) {
  const t = templateOf(match) as "race" | "field" | "lifting";
  const [rows, setRows] = useState<Row[]>(
    participants.map((p) => ({
      team_id: p.team_id,
      name: p.team?.name ?? "",
      lane: p.lane,
      input: p.result == null ? "" : t === "race" ? formatResult("race", p.result) : String(p.result),
      details: (p.details ?? {}) as LiftDetails,
      qualified: p.qualified,
    })),
  );
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [status, setSt] = useState(match.status);
  const [add, setAdd] = useState("");

  const upd = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const setAttempt = (i: number, lift: (typeof LIFTS)[number], k: number, a: Partial<Attempt>) =>
    setRows((rs) =>
      rs.map((r, j) => {
        if (j !== i) return r;
        const list = [...(r.details[lift] ?? [{ kg: 0, good: null }, { kg: 0, good: null }, { kg: 0, good: null }])];
        list[k] = { ...list[k], ...a };
        return { ...r, details: { ...r.details, [lift]: list } };
      }),
    );

  const save = (finalize: boolean) =>
    start(async () => {
      setMsg(null);
      const payload = rows.map((r) => ({
        team_id: r.team_id,
        lane: r.lane,
        result: t === "race" ? parseTime(r.input) : t === "field" ? (r.input ? Number(r.input) : null) : null,
        details: t === "lifting" ? r.details : undefined,
        qualified: r.qualified,
      }));
      const res = await saveParticipants(match.id, payload, finalize);
      if (!res.ok) return setMsg(res.error);
      if (finalize) setSt("completed");
      setMsg(finalize ? "Results confirmed and published." : "Saved. Live on the site.");
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {status === "scheduled" || status === "delayed" ? (
          <Button disabled={pending} onClick={() => start(async () => { const r = await setStatus(match.id, "live"); if (r.ok) setSt("live"); })}>Start event</Button>
        ) : null}
        <Button variant="secondary" disabled={pending} onClick={() => save(false)}>Save results</Button>
        <Button variant="outline" disabled={pending} onClick={() => save(true)}>Confirm final results</Button>
      </div>
      {msg ? <p role="status" className="text-sm font-semibold">{msg}</p> : null}
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={r.team_id} className="rounded-lg border bg-card p-3">
            <div className="flex items-center gap-2">
              <Input className="w-14" inputMode="numeric" aria-label="Lane" value={r.lane ?? ""} onChange={(e) => upd(i, { lane: e.target.value ? Number(e.target.value) : null })} />
              <span className="flex-1 truncate font-semibold">{r.name}</span>
              {t !== "lifting" ? (
                <Input
                  className="w-32 text-right font-mono text-lg"
                  inputMode="decimal"
                  placeholder={t === "race" ? "1:02.45" : "6.85"}
                  aria-label={`Result for ${r.name}`}
                  value={r.input}
                  onChange={(e) => upd(i, { input: e.target.value })}
                />
              ) : (
                <span className="font-mono font-bold">{liftTotal(r.details) || "—"} kg</span>
              )}
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={r.qualified} onChange={(e) => upd(i, { qualified: e.target.checked })} />Q</label>
            </div>
            {t === "lifting" ? (
              <div className="mt-2 grid gap-1">
                {LIFTS.map((lift) => (
                  <div key={lift} className="grid grid-cols-[70px_repeat(3,1fr)] items-center gap-1 text-xs">
                    <span className="font-semibold capitalize">{lift}</span>
                    {[0, 1, 2].map((k) => {
                      const a = r.details[lift]?.[k] ?? { kg: 0, good: null };
                      return (
                        <div key={k} className="flex gap-1">
                          <Input className="h-9 px-2" inputMode="decimal" aria-label={`${lift} attempt ${k + 1}`} value={a.kg || ""} onChange={(e) => setAttempt(i, lift, k, { kg: Number(e.target.value) || 0 })} />
                          <button type="button" className={`w-9 rounded-md border text-base ${a.good === true ? "bg-emerald-600 text-white" : a.good === false ? "bg-red-600 text-white" : ""}`} aria-label={`Mark ${lift} attempt ${k + 1}`} onClick={() => setAttempt(i, lift, k, { good: a.good === true ? false : a.good === false ? null : true })}>
                            {a.good === true ? "✓" : a.good === false ? "✗" : "·"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <NativeSelect value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Add entrant">
          <option value="">Add an entrant…</option>
          {teams.filter((t) => !rows.some((r) => r.team_id === t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </NativeSelect>
        <Button
          variant="outline"
          disabled={!add || pending}
          onClick={() =>
            start(async () => {
              const r = await addParticipant(match.id, add);
              if (!r.ok) return setMsg(r.error);
              const team = teams.find((t) => t.id === add)!;
              setRows((rs) => [...rs, { team_id: team.id, name: team.name, lane: rs.length + 1, input: "", details: {}, qualified: false }]);
              setAdd("");
            })
          }
        >
          Add
        </Button>
      </div>
    </div>
  );
}
