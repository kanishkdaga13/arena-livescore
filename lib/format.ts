const TZ = "Asia/Kolkata";

export const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));

export const fmtDateTime = (iso: string) => `${fmtDay(iso)}, ${fmtTime(iso)}`;

/** yyyy-mm-dd in IST, used for "day" filters */
export const istDate = (iso: string | Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

export const festDayNumber = (iso: string, startsOn: string | null) => {
  if (!startsOn) return null;
  const d = (Date.parse(istDate(iso)) - Date.parse(startsOn)) / 86_400_000;
  return Math.round(d) + 1;
};

export const relative = (iso: string) => {
  const diff = (Date.parse(iso) - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
};

export const STAGE_LABEL: Record<string, string> = {
  league: "League",
  group: "Group stage",
  swiss: "Swiss",
  round_of_32: "Round of 32",
  round_of_16: "Round of 16",
  quarter_final: "Quarter-final",
  semi_final: "Semi-final",
  third_place: "Bronze medal",
  final: "Final",
  heat: "Heat",
  semi: "Semi",
  event_final: "Final",
};

export const STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  live: "Live",
  delayed: "Delayed",
  completed: "Full time",
  cancelled: "Cancelled",
  walkover: "Walkover",
};

/** "Today", "Tomorrow" or a short date, in IST. */
export const dayWord = (iso: string, now = new Date()) => {
  const d = istDate(iso);
  if (d === istDate(now)) return "Today";
  if (d === istDate(new Date(now.getTime() + 86_400_000))) return "Tomorrow";
  return fmtDay(iso);
};
