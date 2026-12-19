"use client";
import { PageShell } from "@/components/section";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageShell className="py-20 text-center">
      <h1 className="font-display text-3xl font-bold uppercase">Couldn&apos;t load this page</h1>
      <p className="mt-2 text-muted-foreground">The connection may be weak. Try again in a moment.</p>
      <Button className="mt-6" onClick={reset}>Retry</Button>
    </PageShell>
  );
}
