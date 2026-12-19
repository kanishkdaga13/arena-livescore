"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "../ui/button";
import { cn } from "@/lib/utils";

/** `confirm`: nothing was saved yet; ticking this box and submitting again goes ahead. */
export type ActionState = { ok: boolean; message: string; confirm?: string } | null;
export type FormAction = (prev: ActionState, data: FormData) => Promise<ActionState>;

/** Server-action form with inline success/error message. */
export function ActionForm({ action, children, submit = "Save", className, variant, resetOnSuccess }: { action: FormAction; children?: React.ReactNode; submit?: string; className?: string; variant?: "default" | "destructive" | "outline" | "secondary"; resetOnSuccess?: boolean }) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      // submitted by hand: React clears the fields after an `action`, even when saving failed
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className={cn("space-y-3", className)}
    >
      {children}
      {state?.confirm ? (
        <div role="alert" className="rounded-md border-2 border-strong bg-card p-3 text-sm">
          <p className="whitespace-pre-line font-semibold">{state.message}</p>
          <label className="mt-2 flex min-h-10 items-center gap-2"><input type="checkbox" name="confirm" className="size-5" />{state.confirm}</label>
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending} variant={variant}>{pending ? "Saving…" : submit}</Button>
        {state && !state.confirm ? (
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
