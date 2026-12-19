import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { getSports } from "@/lib/queries";
import { MediaUploader } from "@/components/admin/media-uploader";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteMedia } from "../_actions/content";
import type { Media } from "@/lib/types";

export const metadata = { title: "Media" };

export default async function MediaAdmin() {
  const staff = await requireStaff();
  const supabase = await serverClient();
  const [{ data: media }, sports, { data: matches }] = await Promise.all([
    supabase.from("media").select("*").order("created_at", { ascending: false }).limit(60),
    getSports(),
    supabase.from("matches").select("id, title, home:teams!matches_home_team_id_fkey(name), away:teams!matches_away_team_id_fkey(name)").in("status", ["live", "completed"]).order("scheduled_at", { ascending: false }).limit(100),
  ]);
  const matchOpts = ((matches ?? []) as unknown as { id: string; title: string; home: { name: string } | null; away: { name: string } | null }[]).map((m) => ({
    id: m.id,
    label: m.home ? `${m.home.name} vs ${m.away?.name ?? "TBD"} · ${m.title}` : m.title,
  }));
  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card>
        <CardHeader><CardTitle>Upload</CardTitle></CardHeader>
        <CardContent><MediaUploader sports={sports.map((s) => ({ id: s.id, name: s.name }))} matches={matchOpts} /></CardContent>
      </Card>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {((media ?? []) as Media[]).map((m) => (
          <li key={m.id} className="overflow-hidden rounded-lg border bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.thumb_url ?? m.url} alt={m.caption ?? ""} className="aspect-[3/2] w-full object-cover" loading="lazy" />
            <div className="flex items-center justify-between gap-1 p-2 text-xs">
              <span className="truncate">{m.kind === "video" ? "🎬 " : ""}{m.caption ?? "—"}</span>
              {staff.isSuper ? <form action={deleteMedia.bind(null, m.id)}><ConfirmButton size="sm" variant="ghost" message="Delete this item?">Delete</ConfirmButton></form> : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
