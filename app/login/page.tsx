import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { ArenaLogo } from "@/components/logo";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm">
        <ArenaLogo className="mb-6 text-3xl" />
        <h1 className="font-display text-3xl font-black uppercase">Staff sign in</h1>
        <p className="mb-6 text-sm text-muted-foreground">For admins, sport coordinators and scorers.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </main>
  );
}
