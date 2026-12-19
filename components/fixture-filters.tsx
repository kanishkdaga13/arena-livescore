"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { NativeSelect } from "./ui/native-select";
import { Button } from "./ui/button";

type Opt = { value: string; label: string };

export function FixtureFilters({ sports, categories, days, venues, colleges, defaultDay }: { sports: Opt[]; categories: (Opt & { sport: string })[]; days: Opt[]; venues: Opt[]; colleges: Opt[]; defaultDay?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "sport") next.delete("category");
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  const v = (k: string) => params.get(k) ?? (k === "day" ? defaultDay ?? "" : "");
  const sport = v("sport");
  const field = (key: string, label: string, options: Opt[], all: string) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
      {label}
      <NativeSelect value={v(key)} onChange={(e) => set(key, e.target.value)} aria-label={label}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
    </label>
  );

  return (
    <form role="search" aria-label="Filter fixtures" aria-busy={pending} className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" onSubmit={(e) => e.preventDefault()}>
      {field("status", "Status", [
        { value: "live", label: "Live" },
        { value: "upcoming", label: "Upcoming" },
        { value: "results", label: "Results" },
      ], "All")}
      {field("sport", "Sport", sports, "All sports")}
      {field("category", "Category", categories.filter((c) => !sport || c.sport === sport), "All categories")}
      {field("day", "Day", days, "All days")}
      {field("venue", "Venue", venues, "All venues")}
      {field("college", "College", colleges, "All colleges")}
      {params.size ? (
        <Button type="button" variant="ghost" size="sm" className="col-span-full justify-self-start" onClick={() => start(() => router.replace(pathname))}>
          Clear filters
        </Button>
      ) : null}
    </form>
  );
}
