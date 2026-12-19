import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 py-5 sm:py-8", className)}>{children}</div>;
}

export function PageTitle({ title, kicker, children }: { title: string; kicker?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker ? <div className="mb-1 text-xs font-bold uppercase tracking-widest text-primary">{kicker}</div> : null}
        <h1 className="font-display text-4xl font-black uppercase italic leading-none tracking-tight sm:text-5xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Section({ title, href, linkLabel = "See all", children, className, id }: { title: React.ReactNode; href?: string; linkLabel?: string; children: React.ReactNode; className?: string; id?: string }) {
  const headingId = id ?? (typeof title === "string" ? title.toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined);
  return (
    <section aria-labelledby={headingId} className={cn("mb-8", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-tight">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="inline-flex items-center text-sm font-semibold text-primary hover:underline">
            {linkLabel}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</p>;
}
