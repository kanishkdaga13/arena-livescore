"use client";
import { useRouter } from "next/navigation";
import { setMyCollege, type MyCollege } from "@/hooks/use-my-college";
import { TeamBadge } from "./team-badge";

export function CollegePicker({ colleges }: { colleges: (MyCollege & { name: string })[] }) {
  const router = useRouter();
  return (
    <ul className="ruled -mx-4 sm:mx-0 sm:border-x">
      {colleges.map((c) => (
        <li key={c.id} className="bg-card">
          <button
            type="button"
            onClick={() => {
              setMyCollege({ id: c.id, short_name: c.short_name, color: c.color });
              router.push(`/colleges/${c.id}`);
            }}
            className="flex min-h-14 w-full items-center gap-3 px-4 text-left hover:bg-accent/60"
          >
            <TeamBadge college={c} size="lg" />
            <span className="font-display text-xl">{c.short_name}</span>
            <span className="truncate text-sm text-muted-foreground">{c.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
