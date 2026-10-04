// Calendar days in Paris time ("YYYY-MM-DD"), shared by the admin server page and its date picker.

const TZ = "Europe/Paris";
export const DAY_MS = 86_400_000;

/** The Paris calendar day of an instant */
export function parisDay(ms: number) {
  return new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });
}

/** Paris wall clock minus UTC at that instant (1 or 2 hours) */
function offset(ms: number) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(ms)
      .map((x) => [x.type, Number(x.value)]),
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}

/** Midnight in Paris at the start of `day` */
export function dayStart(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d);
  return utc - offset(utc - offset(utc));
}

export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Inclusive number of days from `from` to `to` */
export function daysBetween(from: string, to: string) {
  const [a, b] = [from, to].map((s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
  return Math.round((b - a) / DAY_MS) + 1;
}

/** 0 = Monday … 6 = Sunday */
export function weekday(day: string) {
  return (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
}

export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
