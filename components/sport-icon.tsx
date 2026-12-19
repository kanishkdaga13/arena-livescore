import {
  Basketball, BeachBall, ChessKnight, CircleDot, Disc, Disc2, Disc3, IceSkate, Dumbbell, Feather, Goal, HandFist, HockeyStick,
  PersonRunning, PersonSwimming, Swords, TableTennis, Target, TennisBall, Trophy, Volleyball, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Icon keys stored in sports.icon. Admins pick one when adding a sport. */
export const SPORT_ICONS: Record<string, LucideIcon> = {
  cricket: Swords,
  football: Goal,
  hockey: HockeyStick,
  basketball: Basketball,
  volleyball: Volleyball,
  throwball: BeachBall,
  badminton: Feather,
  "table-tennis": TableTennis,
  tennis: TennisBall,
  squash: CircleDot,
  kabaddi: HandFist,
  athletics: PersonRunning,
  swimming: PersonSwimming,
  chess: ChessKnight,
  powerlifting: Dumbbell,
  carrom: Disc,
  snooker: Target,
  "kho-kho": PersonRunning,
  frisbee: Disc3,
  skating: IceSkate,
  pool: Disc2,
  trophy: Trophy,
};

export function SportIcon({ icon, color, className, label }: { icon: string; color?: string; className?: string; label?: string }) {
  const Icon = SPORT_ICONS[icon] ?? Trophy;
  return <Icon aria-hidden={label ? undefined : true} aria-label={label} className={cn("size-4 shrink-0", className)} style={color ? { color } : undefined} />;
}

export function SportChip({ sport, className }: { sport: { name: string; icon: string; color: string }; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide", className)}>
      <span className="grid size-5 place-items-center rounded-md" style={{ background: `${sport.color}26` }}>
        <SportIcon icon={sport.icon} color={sport.color} className="size-3.5" />
      </span>
      {sport.name}
    </span>
  );
}
