import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { findClashes, loadBookings } from "@/lib/fixtures/load";
import type { Clash } from "@/lib/fixtures/clashes";
import { fmtDateTime } from "@/lib/format";
import { ActionForm } from "@/components/admin/action-form";
import { Input } from "@/components/ui/input";
import { saveCapacity } from "../_actions/fixtures";

export const metadata = { title: "Clashes" };

const KIND: Record<Clash["kind"], string> = { ground: "Ground in use", team: "Team playing twice", player: "Player in two matches" };

export default async function Clashes() {
  const staff = await requireStaff();
  if (!staff.isSuper && !staff.coordinatorSports.length) redirect("/admin?error=forbidden");
  const { slots, places } = await loadBookings(await serverClient());
  const clashes = findClashes(slots, places);
  const iso = (ms: number) => new Date(ms).toISOString();
  return (
    <div className="max-w-4xl space-y-8">
      <section>
        <h1 className="mb-2 font-display text-[28px] leading-8">Clashes</h1>
        <p className="mb-4 text-sm text-muted-foreground">
          {clashes.length ? `${clashes.length} double booking${clashes.length === 1 ? "" : "s"} among matches still to be played.` : "No double bookings among matches still to be played."}
        </p>
        <ul className="ruled text-sm">
          {clashes.map((c, i) => (
            <li key={i} className="bg-card p-3">
              <p className="font-semibold">{KIND[c.kind]}: {c.what}</p>
              {[c.a, c.b].map((s) => (
                <p key={s.id}><Link className="underline" href={`/admin/matches/${s.id}`}>{s.label}</Link>, {fmtDateTime(iso(s.start))}, {s.minutes} min</p>
              ))}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-1 font-display text-xl">Matches each ground can hold at once</h2>
        <p className="mb-3 text-sm text-muted-foreground">For example, 3 for a hall with three courts. {staff.isSuper ? "" : "Only a super admin can change these."}</p>
        <ul className="ruled">
          {[...places.venues].sort(([, a], [, b]) => a.name.localeCompare(b.name)).map(([id, v]) => (
            <li key={id} className="bg-card p-3">
              {staff.isSuper ? (
                <ActionForm action={saveCapacity} variant="outline" className="flex flex-wrap items-center gap-3 space-y-0">
                  <input type="hidden" name="id" value={id} />
                  <label className="flex flex-1 items-center justify-between gap-3 text-sm font-medium">{v.name}<Input name="capacity" type="number" min={1} max={50} defaultValue={v.capacity} className="w-20" /></label>
                </ActionForm>
              ) : <p className="flex justify-between text-sm"><span>{v.name}</span><b>{v.capacity}</b></p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
