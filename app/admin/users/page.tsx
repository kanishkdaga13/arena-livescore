import { requireSuper } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { getSports } from "@/lib/queries";
import { ActionForm, Field } from "@/components/admin/action-form";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { grantRole, revokeRole } from "../_actions/content";

export const metadata = { title: "Users & roles" };

export default async function UsersPage() {
  const me = await requireSuper();
  const supabase = await serverClient();
  const [{ data: roles }, sports] = await Promise.all([
    supabase.from("user_roles").select("id, role, user_id, sport:sports(name), profile:profiles!inner(email)").order("created_at"),
    getSports(),
  ]);
  type R = { id: string; role: string; user_id: string; sport: { name: string } | null; profile: { email: string | null } };
  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <Card>
        <CardHeader><CardTitle>Grant a role</CardTitle></CardHeader>
        <CardContent>
          <ActionForm action={grantRole} submit="Grant" resetOnSuccess>
            <Field label="Email" hint="They must have signed in once at /login"><Input name="email" type="email" required /></Field>
            <Field label="Role">
              <NativeSelect name="role" defaultValue="scorer">
                <option value="scorer">Scorer (assigned matches only)</option>
                <option value="sport_coordinator">Sport coordinator (one sport)</option>
                <option value="super_admin">Super admin (everything)</option>
              </NativeSelect>
            </Field>
            <Field label="Sport (coordinators)">
              <NativeSelect name="sport_id" defaultValue="">
                <option value="">—</option>
                {sports.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </Field>
          </ActionForm>
        </CardContent>
      </Card>
      <Table>
        <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Role</TableHead><TableHead>Sport</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>
          {((roles ?? []) as unknown as R[]).map((r) => (
            <TableRow key={r.id}>
              <TableCell>{r.profile.email}</TableCell>
              <TableCell>{r.role.replace("_", " ")}</TableCell>
              <TableCell>{r.sport?.name ?? "—"}</TableCell>
              <TableCell className="text-right">
                {r.user_id === me.userId && r.role === "super_admin" ? null : (
                  <form action={revokeRole.bind(null, r.id)}><ConfirmButton size="sm" variant="ghost" message="Revoke this role?">Revoke</ConfirmButton></form>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
