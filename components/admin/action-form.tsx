"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "../ui/button";
import { cn } from "@/lib/utils";

export type ActionState = { ok: boolean; message: string } | null;
export type FormAction = (prev: ActionState, data: FormData) => Promise<ActionState>;

function Submit({ label, variant }: { label: string; variant?: "default" | "destructive" | "outline" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} variant={variant}>
      {pending ? "Saving…" : label}
    </Button>
  );
}

/** Server-action form with inline success/error message. */
export function ActionForm({ action, children, submit = "Save", className, variant, resetOnSuccess }: { action: FormAction; children?: React.ReactNode; submit?: string; className?: string; variant?: "default" | "destructive" | "outline" | "secondary"; resetOnSuccess?: boolean }) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={cn("space-y-3", className)}>
      {children}
      <div className="flex items-center gap-3">
        <Submit label={submit} variant={variant} />
        {state ? (
          <p role={state.ok ? "status" : "alert"} className={cn("text-sm font-semibold", state.ok ? "text-emerald-500" : "text-destructive")}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
      {hint ? <span className="text-xs font-normal text-muted-foreground">{hint}</span> : null}
    </label>
  );
}
