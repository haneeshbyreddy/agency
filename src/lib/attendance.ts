// Attendance and leave on Office: the month, the grid (which is also the leave
// calendar), and the line that helps the owner answer a leave request. Pure:
// nothing here reads the database, so it is tested on its own.

import { addDays, daysBetween, dueWords, isoDay, plural } from "./dates";

export type Mark = "in" | "half" | "leave" | "absent";

// ── Months ────────────────────────────────────────────────

/** The first day of the month a calendar date falls in. */
export function monthStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function addMonths(month: Date, n: number): Date {
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + n, 1));
}

export function daysInMonth(month: Date): number {
  return daysBetween(month, addMonths(month, 1));
}

/** "2026-12": how a month is written in the address (`/office?month=2026-12`). */
export function monthKey(month: Date): string {
  return isoDay(month).slice(0, 7);
}

/** "2026-11" back to its first day, or null if it isn't a month. */
export function parseMonthKey(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})$/.exec(text);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return new Date(Date.UTC(Number(m[1]), month - 1, 1));
}

const monthOnly = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long" });
const weekday = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" });

/** "December" */
export function monthName(month: Date): string {
  return monthOnly.format(month);
}

/** "December 2026" */
export function monthLabel(month: Date): string {
  return `${monthName(month)} ${month.getUTCFullYear()}`;
}

export const isSunday = (date: Date) => date.getUTCDay() === 0;

/** "Wed 9 Dec": a day in the grid, said in full for a screen reader or a tooltip. */
export function dayName(date: Date): string {
  return `${weekday.format(date)} ${date.getUTCDate()} ${monthName(date).slice(0, 3)}`;
}

/** 15.5 → "15½", 0.5 → "½", 3 → "3". Half days are counted in halves, never as decimals. */
export function halves(n: number): string {
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  if (!half) return String(whole);
  return whole === 0 ? "½" : `${whole}½`;
}

// ── The grid ──────────────────────────────────────────────

/**
 * What a day shows. A mark wins; with no mark a Sunday is a Sunday, a day of
 * approved leave is leave (so the grid is also the leave calendar, future days
 * included), and anything else has no mark yet.
 */
export type CellKind = Mark | "sunday" | "none";

export type GridCell = {
  /** "2026-12-09" */
  date: string;
  kind: CellKind;
  /** Leave filled in from an approved request, not marked on the day. */
  fromRequest: boolean;
  today: boolean;
  future: boolean;
  /** The owner can correct it: a past day or today, not a Sunday, while the month is open. */
  editable: boolean;
  /** "Karthik, Wed 9 Dec: Absent, unpaid" */
  label: string;
};

export type GridDay = { date: string; day: number; sunday: boolean; today: boolean };

export type GridSummary = { in: number; leave: number; unpaid: number };

export type GridRow = {
  personId: string;
  name: string;
  cells: GridCell[];
  summary: GridSummary;
  /** "14 · 2 · 1½" */
  summaryText: string;
};

type Range = { from: Date; to: Date };

const within = (date: Date, ranges: Range[]) => ranges.some((r) => r.from <= date && date <= r.to);

export const KIND_WORDS: Record<CellKind, string> = {
  in: "In",
  half: "Half day",
  leave: "Paid leave",
  absent: "Absent, unpaid",
  sunday: "Sunday",
  none: "No mark",
};

export function monthDays(month: Date, today: Date): GridDay[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => {
    const date = addDays(month, i);
    return { date: isoDay(date), day: i + 1, sunday: isSunday(date), today: date.getTime() === today.getTime() };
  });
}

/** One person's month: a cell per day and the "in · leave · unpaid" sum on the right. */
export function gridRow(
  person: { id: string; name: string },
  month: Date,
  marks: { date: Date; status: Mark }[],
  approved: Range[],
  today: Date,
  locked: boolean,
): GridRow {
  const byDay = new Map(marks.map((m) => [isoDay(m.date), m.status]));
  const cells = Array.from({ length: daysInMonth(month) }, (_, i): GridCell => {
    const date = addDays(month, i);
    const iso = isoDay(date);
    const mark = byDay.get(iso);
    const sunday = isSunday(date);
    const fromRequest = !mark && !sunday && within(date, approved);
    const kind: CellKind = mark ?? (sunday ? "sunday" : fromRequest ? "leave" : "none");
    const future = date > today;
    const words = kind === "none" && future ? "Not yet" : KIND_WORDS[kind];
    return {
      date: iso,
      kind,
      fromRequest,
      today: date.getTime() === today.getTime(),
      future,
      editable: !locked && !future && !sunday,
      label: `${person.name}, ${dayName(date)}: ${words}${fromRequest ? " (approved)" : ""}`,
    };
  });
  const summary = summarise(cells.map((c) => c.kind));
  return {
    personId: person.id,
    name: person.name,
    cells,
    summary,
    summaryText: `${halves(summary.in)} · ${halves(summary.leave)} · ${halves(summary.unpaid)}`,
  };
}

/** In counts a half day as half; unpaid is absent plus half of each half day; leave is every day of leave in the month. */
export function summarise(kinds: CellKind[]): GridSummary {
  const sum: GridSummary = { in: 0, leave: 0, unpaid: 0 };
  for (const k of kinds) {
    if (k === "in") sum.in += 1;
    if (k === "half") {
      sum.in += 0.5;
      sum.unpaid += 0.5;
    }
    if (k === "leave") sum.leave += 1;
    if (k === "absent") sum.unpaid += 1;
  }
  return sum;
}

/** Weekdays before today with no mark and no approved leave. They are not unpaid (no late-mark penalties), but the owner may want to look. */
export function unmarkedDays(row: GridRow): number {
  return row.cells.filter((c) => c.kind === "none" && !c.future && !c.today).length;
}

// ── Answering a leave request ─────────────────────────────

/** "Just before" the leave: a job due in the days before they go is still theirs to finish. */
export const JUST_BEFORE_DAYS = 3;

/** How many days they asked for, as they asked: "2 to 3 Jan" is 2 days. */
export function leaveLength(from: Date, to: Date): number {
  return daysBetween(from, to) + 1;
}

/**
 * Days of leave taken so far this year: a day marked leave, or a day of
 * approved leave with no mark (a mark wins, as on the grid). Sundays don't count.
 */
export function leaveTaken(marks: { date: Date; status: Mark }[], approved: Range[], today: Date): number {
  const yearStart = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
  const byDay = new Map(marks.map((m) => [isoDay(m.date), m.status]));
  let taken = 0;
  for (let d = yearStart; d <= today; d = addDays(d, 1)) {
    if (isSunday(d)) continue;
    const mark = byDay.get(isoDay(d));
    if (mark === "leave" || (!mark && within(d, approved))) taken += 1;
  }
  return taken;
}

export type TheirJob = { title: string; deadline: Date; leads: boolean };

/** Their jobs due while they're away, or in the few days just before. Soonest first. */
export function dueAround(jobs: TheirJob[], from: Date, to: Date): TheirJob[] {
  const start = addDays(from, -JUST_BEFORE_DAYS);
  return jobs.filter((j) => j.deadline >= start && j.deadline <= to).sort((a, b) => a.deadline.getTime() - b.deadline.getTime());
}

const andList = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

/**
 * One line that helps the owner decide, derived from what the app already
 * knows: what of theirs is due around then, who else is off, and how much
 * leave they've had this year. Names only, never pronouns.
 */
export function leaveHelp(args: { name: string; jobs: TheirJob[]; othersOff: string[]; taken: number; today: Date }): string {
  const { name, jobs, othersOff, taken, today } = args;
  const parts: string[] = [];

  if (jobs.length === 0) parts.push(`Nothing of ${name}'s is due then.`);
  else if (jobs.length === 1) {
    const [j] = jobs;
    parts.push(`${name} ${j.leads ? "leads" : "helps on"} ${j.title}, ${dueWords(j.deadline, today)}.`);
  } else {
    const list = andList.format(jobs.map((j) => `${j.title} (${dueWords(j.deadline, today)})`));
    parts.push(`${name} is on ${jobs.length} jobs due around then: ${list}.`);
  }

  if (othersOff.length > 0) parts.push(`${andList.format(othersOff)} ${othersOff.length === 1 ? "is" : "are"} off then too.`);

  parts.push(taken === 0 ? "No days of leave so far this year." : `${plural(taken, "day")} of leave so far this year.`);
  return parts.join(" ");
}
