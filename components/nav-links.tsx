"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {items.map((i) => {
        const active = path === i.href || (i.href !== "/" && i.href !== "/admin" && path.startsWith(`${i.href}/`));
        return (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-md px-2.5 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground", active && "bg-secondary text-foreground")}
            >
              {i.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
