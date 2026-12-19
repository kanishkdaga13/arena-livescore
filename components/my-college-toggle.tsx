"use client";
import { Check, Shield } from "lucide-react";
import { setMyCollege, useMyCollege, type MyCollege } from "@/hooks/use-my-college";
import { Button } from "./ui/button";

/** Sets this college as the spectator's own: it then leads Home and the bottom bar. */
export function MyCollegeToggle({ college }: { college: MyCollege }) {
  const mine = useMyCollege();
  const on = mine?.id === college.id;
  return (
    <Button variant={on ? "default" : "outline"} onClick={() => setMyCollege(on ? null : college)} aria-pressed={on}>
      {on ? <Check /> : <Shield />}
      {on ? "My college" : "Make this my college"}
    </Button>
  );
}
