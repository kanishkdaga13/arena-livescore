import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { isConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";
import { signOut } from "../admin/_actions/auth";
import { ArenaLogo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const staff = isConfigured ? await getStaff() : null;
  const to = typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "/admin";
  if (staff?.roles.length) redirect(to);
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm">
        <ArenaLogo className="mb-6 text-3xl" />
        {staff ? (
          <>
            <h1 className="font-display text-3xl font-black">You&apos;re signed in</h1>
            <p className="mt-2 text-[15px]">
              {staff.email} has no staff role yet, so there is nothing to open. Ask a super admin to add you under Admin, Users. Then press the button below.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href={to} prefetch={false}>Check again</Link></Button>
              <form action={signOut}><Button size="lg" variant="outline">Use a different email</Button></form>
            </div>
          </>
        ) : (
          <>
            <h1 className="font-display text-3xl font-black">Staff sign in</h1>
            <p className="mb-6 text-sm text-muted-foreground">For admins, sport coordinators and scorers.</p>
            <LoginForm />
          </>
        )}
      </div>
    </main>
  );
}
