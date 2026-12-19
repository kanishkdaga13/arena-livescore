import { requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Audit log" };

type Row = { id: number; table_name: string; row_id: string | null; action: string; actor: string | null; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; created_at: string };

const KEYS = ["status", "home_score", "away_score", "winner_team_id", "result_summary", "type", "description", "undone", "result", "position", "role", "points"];

function diff(r: Row) {
  if (r.action === "insert") return KEYS.filter((k) => r.new_data && k in r.new_data && r.new_data[k] != null).map((k) => `${k}: ${JSON.stringify(r.new_data![k])}`).join(", ");
  if (r.action === "delete") return "deleted";
  return Object.keys(r.new_data ?? {})
    .filter((k) => !["updated_at", "clock", "score"].includes(k) && JSON.stringify(r.old_data?.[k]) !== JSON.stringify(r.new_data?.[k]))
    .map((k) => `${k}: ${JSON.stringify(r.old_data?.[k])} → ${JSON.stringify(r.new_data?.[k])}`)
    .join(", ");
}

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireStaff();
  const sp = await searchParams;
  const supabase = await serverClient();
  let q = supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(200);
  if (typeof sp.row === "string") q = q.eq("row_id", sp.row);
  const { data } = await q;
  const rows = (data ?? []) as Row[];
  const actors = [...new Set(rows.map((r) => r.actor).filter(Boolean))] as string[];
  const { data: people } = actors.length ? await supabase.from("profiles").select("id, email").in("id", actors) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p.email]));
  return (
    <div>
      <h1 className="mb-4 font-display text-4xl font-black uppercase">Audit log</h1>
      <Table>
        <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Who</TableHead><TableHead>What</TableHead><TableHead>Change</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="text-xs">{fmtDateTime(r.created_at)}</TableCell>
              <TableCell className="text-xs">{r.actor ? who.get(r.actor) ?? r.actor.slice(0, 8) : "system"}</TableCell>
              <TableCell className="text-xs">{r.action} {r.table_name}</TableCell>
              <TableCell className="max-w-xl whitespace-normal font-mono text-xs">{diff(r)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!rows.length ? <p className="mt-6 text-sm text-muted-foreground">No entries visible to you.</p> : null}
    </div>
  );
}
