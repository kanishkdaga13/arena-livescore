import Link from "next/link";
import { WifiOff } from "lucide-react";

export const dynamic = "force-static";
export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <WifiOff className="mx-auto size-12 text-primary" aria-hidden />
        <h1 className="mt-4 font-display text-4xl font-black uppercase italic">You&apos;re offline</h1>
        <p className="mt-2 max-w-sm text-muted-foreground">Campus wifi dropped out. Pages you&apos;ve already opened are still available, and scores will refresh when you&apos;re back online.</p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">Try again</Link>
      </div>
    </main>
  );
}
