"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = params.get("next")?.startsWith("/") ? params.get("next")! : "/admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(params.get("error") === "no-role" ? "Your account has no staff role yet. Ask a super admin to add you." : null);
  const [busy, setBusy] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const supabase = browserClient();
    if (password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg(error.message);
      router.replace(next);
      router.refresh();
    } else {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
      });
      setBusy(false);
      setMsg(error ? error.message : "Check your email for a sign-in link.");
    }
  }

  return (
    <form onSubmit={signIn} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password <span className="font-normal text-muted-foreground">(leave blank for a magic link)</span></Label>
        <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "Signing in…" : password ? "Sign in" : "Email me a link"}
      </Button>
      {msg ? <p role="status" className="text-sm text-muted-foreground">{msg}</p> : null}
    </form>
  );
}
