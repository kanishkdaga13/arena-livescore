"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";
import { addMedia } from "@/app/admin/_actions/content";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";

/** Downscale photos in the browser before upload: saves campus bandwidth and storage. */
async function resize(file: File, max: number, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res) => canvas.toBlob((b) => res(b ?? file), "image/webp", quality));
}

export function MediaUploader({ sports, matches }: { sports: { id: string; name: string }[]; matches: { id: string; label: string }[] }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [video, setVideo] = useState("");
  const [caption, setCaption] = useState("");
  const [sport, setSport] = useState("");
  const [match, setMatch] = useState("");
  const [day, setDay] = useState("");
  const [highlight, setHighlight] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const meta = () => ({ caption: caption || null, sport_id: sport || null, match_id: match || null, fest_day: day ? Number(day) : null, is_highlight: highlight });

  const upload = () =>
    start(async () => {
      setMsg(null);
      const supabase = browserClient();
      let done = 0;
      for (const f of files) {
        const id = crypto.randomUUID();
        const [full, thumb] = await Promise.all([resize(f, 1920), resize(f, 480, 0.7)]);
        const base = `gallery/${new Date().toISOString().slice(0, 10)}/${id}`;
        const a = await supabase.storage.from("media").upload(`${base}.webp`, full, { contentType: "image/webp", cacheControl: "31536000" });
        const b = await supabase.storage.from("media").upload(`${base}-thumb.webp`, thumb, { contentType: "image/webp", cacheControl: "31536000" });
        if (a.error || b.error) {
          setMsg(`Upload failed: ${(a.error ?? b.error)!.message}`);
          return;
        }
        const url = supabase.storage.from("media").getPublicUrl(`${base}.webp`).data.publicUrl;
        const thumb_url = supabase.storage.from("media").getPublicUrl(`${base}-thumb.webp`).data.publicUrl;
        const r = await addMedia({ url, thumb_url, kind: "photo", ...meta() });
        if (!r.ok) return setMsg(r.error);
        done++;
      }
      if (video) {
        const r = await addMedia({ url: video, kind: "video", ...meta() });
        if (!r.ok) return setMsg(r.error);
        done++;
      }
      setFiles([]);
      setVideo("");
      setMsg(`Added ${done} item${done === 1 ? "" : "s"}.`);
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <input type="file" accept="image/*" multiple onChange={(e) => setFiles([...(e.target.files ?? [])])} aria-label="Photos" className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:font-semibold" />
      <Input placeholder="…or a video link (YouTube or .mp4)" value={video} onChange={(e) => setVideo(e.target.value)} type="url" />
      <Input placeholder="Caption" value={caption} onChange={(e) => setCaption(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <NativeSelect value={sport} onChange={(e) => setSport(e.target.value)} aria-label="Sport">
          <option value="">Sport…</option>
          {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </NativeSelect>
        <NativeSelect value={day} onChange={(e) => setDay(e.target.value)} aria-label="Fest day">
          <option value="">Day…</option>
          {[1, 2, 3, 4].map((d) => <option key={d} value={d}>Day {d}</option>)}
        </NativeSelect>
      </div>
      <NativeSelect value={match} onChange={(e) => setMatch(e.target.value)} aria-label="Match">
        <option value="">Match (optional)…</option>
        {matches.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </NativeSelect>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} />Highlight (shown large)</label>
      <Button disabled={pending || (!files.length && !video)} onClick={upload}>{pending ? "Uploading…" : `Upload ${files.length ? `${files.length} photo${files.length > 1 ? "s" : ""}` : ""}`}</Button>
      {msg ? <p role="status" className="text-sm font-semibold">{msg}</p> : null}
    </div>
  );
}
