import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { getSports } from "@/lib/queries";
import { ActionForm, Field } from "@/components/admin/action-form";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDateTime } from "@/lib/format";
import type { Post } from "@/lib/types";
import { createPost, deletePost, togglePost } from "../_actions/content";

export const metadata = { title: "Announcements & news" };

export default async function PostsPage() {
  const staff = await requireStaff();
  const supabase = await serverClient();
  const [{ data }, sports] = await Promise.all([supabase.from("posts").select("*").order("published_at", { ascending: false }).limit(100), getSports()]);
  const posts = (data ?? []) as Post[];
  const allowedSports = staff.isSuper ? sports : sports.filter((s) => staff.coordinatorSports.includes(s.id));
  return (
    <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
      <Card>
        <CardHeader><CardTitle>New post</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={createPost} submit="Publish" resetOnSuccess>
            <Field label="Type">
              <NativeSelect name="kind" defaultValue="announcement">
                <option value="announcement">Announcement</option>
                <option value="news">News story</option>
              </NativeSelect>
            </Field>
            <Field label="Title"><Input name="title" required maxLength={200} /></Field>
            <Field label="Body" hint="Supports **bold**, - lists and ## headings"><Textarea name="body" rows={5} /></Field>
            <Field label="Cover image URL"><Input name="cover_url" type="url" /></Field>
            <Field label="Sport" hint={staff.isSuper ? "Optional" : "Coordinators post for their sport"}>
              <NativeSelect name="sport_id" defaultValue="" required={!staff.isSuper}>
                {staff.isSuper ? <option value="">All sports</option> : null}
                {allowedSports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_ticker" />Show in the scrolling ticker</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_pinned" />Pin to top</label>
          </ActionForm>
        </CardContent>
      </Card>
      <ul className="space-y-2">
        {posts.map((p) => (
          <li key={p.id} className="rounded-md border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{p.kind} · {fmtDateTime(p.published_at)}{p.is_ticker ? " · ticker" : ""}{p.is_pinned ? " · pinned" : ""}{!p.published ? " · hidden" : ""}</p>
                <p className="font-semibold">{p.title}</p>
              </div>
              {staff.isSuper ? (
                <div className="flex flex-wrap gap-1">
                  <form action={togglePost.bind(null, p.id, "published", !p.published)}><Button size="sm" variant="outline">{p.published ? "Hide" : "Publish"}</Button></form>
                  <form action={togglePost.bind(null, p.id, "is_ticker", !p.is_ticker)}><Button size="sm" variant="outline">{p.is_ticker ? "Untick" : "Ticker"}</Button></form>
                  <form action={deletePost.bind(null, p.id)}><ConfirmButton size="sm" variant="ghost" message="Delete this post?">Delete</ConfirmButton></form>
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
