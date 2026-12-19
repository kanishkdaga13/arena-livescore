"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { browserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Only ever a path on this site. */
const pathOr = (p: string | null, fallback: string) => (p && /^\/(?![/\\])/.test(p) ? p : fallback);

export function LoginForm() {
  const params = useSearchParams();
  const router = useRouter();
  const next = pathOr(params.get("next"), "/admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [withPassword, setWithPassword] = useState(false);
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState<string | null>(
    params.get("error") === "link" ? "That link didn't work. It may be old, already used, or opened in a different browser. Ask for a new one and open it in this browser." : null,
  );
  const [busy, setBusy] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const supabase = browserClient();
    if (withPassword) {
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
      if (error) setMsg(error.message);
      else setSent(true);
    }
  }

  if (sent) {
    return (
      <div role="status" className="space-y-3">
        <p className="text-lg font-semibold">Check your email</p>
        <p className="text-[15px]">We sent a sign-in link to {email}. Open it in this browser. You don&apos;t need a password.</p>
        <Button type="button" variant="outline" onClick={() => setSent(false)}>Use a different email or send again</Button>
      </div>
    );
  }

  return (
    <form onSubmit={signIn} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {withPassword ? (
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? (withPassword ? "Signing in…" : "Sending…") : withPassword ? "Sign in" : "Email me a sign-in link"}
      </Button>
      {msg ? <p role="alert" className="text-sm font-medium">{msg}</p> : null}
      <button type="button" className="min-h-10 text-sm font-semibold underline underline-offset-4" onClick={() => { setWithPassword(!withPassword); setMsg(null); }}>
        {withPassword ? "Email me a link instead" : "I have a password"}
      </button>
    </form>
  );
}
