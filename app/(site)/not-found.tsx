import Link from "next/link";
import { PageShell } from "@/components/section";

export default function NotFound() {
  return (
    <PageShell className="py-20 text-center">
      <p className="font-display text-8xl font-black italic text-primary">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold uppercase">Out of bounds</h1>
      <p className="mt-2 text-muted-foreground">That page isn&apos;t on the scoresheet.</p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">Back to live scores</Link>
    </PageShell>
  );
}
