// The agency works in one time zone. Calendar dates (deadlines, attendance,
// leave) are stored as Postgres DATE, which Prisma hands back as UTC midnight.

export const AGENCY_TZ = "Asia/Kolkata";
const DAY_MS = 86_400_000;

/** Today's calendar date in the agency's time zone, as UTC midnight. */
export function agencyToday(now: Date = new Date()): Date {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: AGENCY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${iso}T00:00:00Z`);
}

/** The agency calendar date a moment falls on, as UTC midnight. */
export function agencyDateOf(moment: Date): Date {
  return agencyToday(moment);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Whole calendar days from `from` to `to` (both calendar dates). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

const fmt = (opts: Intl.DateTimeFormatOptions, tz = "UTC") =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...opts });

const longDay = fmt({ weekday: "long", day: "numeric", month: "long" });
const shortWeekday = fmt({ weekday: "short" });
const dayOfMonth = fmt({ day: "numeric" });
// Three-letter months, always: some ICU versions write September as "Sept".
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayMonth = { format: (date: Date) => `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}` };

/** "Friday, 18 December" */
export function formatLongDay(date: Date): string {
  const parts = longDay.formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")}`;
}

/** A deadline near today reads "Sat 19"; further away it reads "9 Jan". */
export function formatDeadline(date: Date, today: Date): string {
  const d = daysBetween(today, date);
  if (d >= -6 && d <= 13) return `${shortWeekday.format(date)} ${dayOfMonth.format(date)}`;
  return dayMonth.format(date);
}

/** "due today", "due Sat 19", "due 9 Jan", or "was due Wed 16" once it has passed. */
export function dueWords(deadline: Date, today: Date): string {
  const d = daysBetween(today, deadline);
  if (d === 0) return "due today";
  return `${d < 0 ? "was due" : "due"} ${formatDeadline(deadline, today)}`;
}

/** A calendar date as "2026-12-19", the way date inputs and the history store it. */
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "2026-12-19" back to a calendar date, or null if it isn't a real one. */
export function parseIsoDay(text: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || isoDay(date) !== text ? null : date;
}

/** "3 Nov" */
export function formatDayMonth(date: Date): string {
  return dayMonth.format(date);
}

/** "28 Mar" in today's year, "4 Mar 2024" in any other. */
export function formatDayMonthYear(date: Date, today: Date): string {
  const words = dayMonth.format(date);
  return date.getUTCFullYear() === today.getUTCFullYear() ? words : `${words} ${date.getUTCFullYear()}`;
}

/** "9:42", or "2:05 pm" in the afternoon. */
export function formatClock(moment: Date): string {
  const parts = fmt({ hour: "numeric", minute: "2-digit", hour12: true }, AGENCY_TZ).formatToParts(moment);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const pm = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toLowerCase().startsWith("p");
  return `${hour}:${minute}${pm ? " pm" : ""}`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "2 to 3 Jan", "31 Dec to 2 Jan", or "2 Jan" for one day. */
export function formatDayRange(from: Date, to: Date): string {
  if (from.getTime() === to.getTime()) return dayMonth.format(from);
  const sameMonth = from.getUTCMonth() === to.getUTCMonth() && from.getUTCFullYear() === to.getUTCFullYear();
  return `${sameMonth ? dayOfMonth.format(from) : dayMonth.format(from)} to ${dayMonth.format(to)}`;
}

/**
 * When something happened, said the way a person would: "just now", "a minute
 * ago", "12 minutes ago", "at 9:42" earlier today, "yesterday", "on 3 Nov".
 */
export function agoWords(moment: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - moment.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 2) return "a minute ago";
  if (minutes < 60) return `${minutes} minutes ago`;
  const days = daysBetween(agencyDateOf(moment), agencyToday(now));
  if (days === 0) return `at ${formatClock(moment)}`;
  if (days === 1) return "yesterday";
  return `on ${formatDayMonth(agencyDateOf(moment))}`;
}
