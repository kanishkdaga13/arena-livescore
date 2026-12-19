import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { serverClient } from "./supabase/server";
import type { AppRole } from "./types";

export interface Staff {
  userId: string;
  email: string | null;
  roles: { role: AppRole; sport_id: string | null }[];
  isSuper: boolean;
  coordinatorSports: string[];
  isScorer: boolean;
}

export const getStaff = cache(async (): Promise<Staff | null> => {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: roles } = await supabase.from("user_roles").select("role, sport_id").eq("user_id", data.user.id);
  const list = (roles ?? []) as Staff["roles"];
  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    roles: list,
    isSuper: list.some((r) => r.role === "super_admin"),
    coordinatorSports: list.filter((r) => r.role === "sport_coordinator").map((r) => r.sport_id!),
    isScorer: list.some((r) => r.role === "scorer"),
  };
});

export async function requireStaff(): Promise<Staff> {
  const s = await getStaff();
  if (!s) redirect("/login?next=/admin");
  if (!s.roles.length) redirect("/login?error=no-role");
  return s;
}

export async function requireSuper(): Promise<Staff> {
  const s = await requireStaff();
  if (!s.isSuper) redirect("/admin?error=forbidden");
  return s;
}

export const canManageSport = (s: Staff, sportId: string) => s.isSuper || s.coordinatorSports.includes(sportId);
