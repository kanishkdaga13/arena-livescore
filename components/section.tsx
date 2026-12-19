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
        <h1 className="font-display text-[28px] leading-8 sm:text-4xl">{title}</h1>
        {kicker ? <p className="mt-1 text-[15px] text-muted-foreground">{kicker}</p> : null}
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
        <h2 id={headingId} className="flex items-center gap-2 font-display text-xl leading-6">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="inline-flex min-h-10 items-center text-sm font-semibold underline decoration-2 underline-offset-4 hover:decoration-4">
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
  return <p className="border-y border-dashed border-strong/50 bg-card px-4 py-5 text-[15px] text-muted-foreground">{children}</p>;
}
