// Attendance and leave on Office: the month, the grid (which is also the leave
// calendar), and the line that helps the owner answer a leave request. Pure:
// nothing here reads the database, so it is tested on its own.

import { addDays, agencyDateOf, daysBetween, dueWords, formatDayMonth, isoDay } from "./dates";
import { isWorkingDay } from "./history";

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

/** The last day of a month. */
export function monthEnd(month: Date): Date {
  return addDays(addMonths(monthStart(month), 1), -1);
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

/** "Wed 9 Dec": a day in the grid, said in full for a screen reader or a tooltip. */
export function dayName(date: Date): string {
  return `${weekday.format(date)} ${date.getUTCDate()} ${monthName(date).slice(0, 3)}`;
}

/** 15.5 → "15½", 0.5 → "½", 3 → "3". Half days are counted in halves, never as decimals. */
export function halves(n: number): string {
  if (n < 0) return `−${halves(-n)}`;
  const whole = Math.floor(n);
  const half = n - whole >= 0.5;
  if (!half) return String(whole);
  return whole === 0 ? "½" : `${whole}½`;
}

/** "1 day", "½ day", "6½ days". */
export function daysWord(n: number): string {
  return `${halves(n)} ${n === 1 || n === 0.5 ? "day" : "days"}`;
}

// ── Who was with the agency ───────────────────────────────

/** When someone was with the agency: from the day they joined to their last day (none while their login is open). */
export type Stint = { joinedOn: Date; lastDay: Date | null };

/**
 * Their last day with the agency. Only a closed login has one: the last
 * working day the owner gave when closing it, or the day it was closed.
 * Reopening a login clears it.
 */
export function lastDayOf(person: { status: string; lastWorkingDay: Date | null; closedAt: Date | null }): Date | null {
  if (person.status !== "closed") return null;
  return person.lastWorkingDay ?? (person.closedAt ? agencyDateOf(person.closedAt) : null);
}

/** With the agency on that day: joined by then, and not gone yet. */
export function withAgencyOn(date: Date, stint: Stint): boolean {
  return stint.joinedOn <= date && (!stint.lastDay || date <= stint.lastDay);
}

/** With the agency on any day of the month: joined by its last day, and not gone before its first. */
export function withAgencyIn(month: Date, stint: Stint): boolean {
  return stint.joinedOn <= monthEnd(month) && (!stint.lastDay || stint.lastDay >= monthStart(month));
}

/** "Joined 14 Dec", "Last day 12 Dec": said beside someone who was only with the agency for part of the month. */
export function stintNote(month: Date, stint: Stint): string | null {
  const parts: string[] = [];
  if (stint.joinedOn > monthStart(month) && stint.joinedOn <= monthEnd(month)) parts.push(`joined ${formatDayMonth(stint.joinedOn)}`);
  if (stint.lastDay && stint.lastDay >= monthStart(month) && stint.lastDay < monthEnd(month)) parts.push(`last day ${formatDayMonth(stint.lastDay)}`);
  if (parts.length === 0) return null;
  const text = parts.join(", ");
  return text[0].toUpperCase() + text.slice(1);
}

// ── The month's calendar ──────────────────────────────────

/** What a month's grid is drawn from: its working week, its holidays, and its half-day rule. */
export type MonthCalendar = {
  /** 0 = Sunday … 6 = Saturday */
  workingDays: number[];
  /** "2026-12-25" → "Christmas" */
  holidays: Map<string, string>;
  /** What a half day costs in unpaid days: ½, 1 or 0, by the month's rule. */
  halfDayCost: number;
};

/** A day everyone works under the month's calendar. */
export function isWorkDay(date: Date, calendar: Pick<MonthCalendar, "workingDays" | "holidays">): boolean {
  return isWorkingDay(date, calendar, new Set(calendar.holidays.keys()));
}

/** Why a day is off for everyone, or null for a working day: the holiday's name, or "Day off". */
export function dayOffWords(date: Date, calendar: Pick<MonthCalendar, "workingDays" | "holidays">): string | null {
  const holiday = calendar.holidays.get(isoDay(date));
  if (holiday) return `${holiday}, a holiday`;
  return calendar.workingDays.includes(date.getUTCDay()) ? null : "Day off";
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The legend's words for a striped day: "Sunday", "Weekend or holiday", "Day off". */
export function offWords(calendar: Pick<MonthCalendar, "workingDays">, anyHoliday: boolean): string {
  const off = [0, 1, 2, 3, 4, 5, 6].filter((d) => !calendar.workingDays.includes(d));
  const days = off.length === 0 ? null : off.length === 1 ? WEEKDAY_NAMES[off[0]] : off.join() === "0,6" ? "Weekend" : "Day off";
  if (!days) return "Holiday";
  return anyHoliday ? `${days} or holiday` : days;
}

// ── The grid ──────────────────────────────────────────────

/**
 * What a day shows. Days the person wasn't with the agency are left empty;
 * holidays and days off in the working week are striped and never count.
 * On a working day a mark wins; with no mark a day of approved leave is leave
 * (so the grid is also the leave calendar, future days included), and
 * anything else has no mark yet.
 */
export type CellKind = Mark | "off" | "holiday" | "out" | "none";

export type GridCell = {
  /** "2026-12-09" */
  date: string;
  kind: CellKind;
  /** Leave filled in from an approved request, not marked on the day. */
  fromRequest: boolean;
  today: boolean;
  future: boolean;
  /** The owner can correct it: a past working day or today, while they were with the agency and the month is open. */
  editable: boolean;
  /** "Karthik, Wed 9 Dec: Absent, unpaid" */
  label: string;
};

export type GridDay = {
  date: string;
  day: number;
  /** Striped for everyone: a day off in the working week, or a holiday. */
  off: boolean;
  /** "Fri 25 Dec: Christmas, a holiday", for a day off; null for a working day. */
  title: string | null;
  today: boolean;
};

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
  off: "Day off",
  holiday: "Holiday",
  out: "Not with the agency",
  none: "No mark",
};

export function monthDays(month: Date, today: Date, calendar: Pick<MonthCalendar, "workingDays" | "holidays">): GridDay[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => {
    const date = addDays(month, i);
    const off = dayOffWords(date, calendar);
    return {
      date: isoDay(date),
      day: i + 1,
      off: off !== null,
      title: off ? `${dayName(date)}: ${off}` : null,
      today: date.getTime() === today.getTime(),
    };
  });
}

function outWords(date: Date, stint: Stint): string {
  if (date < stint.joinedOn) return `Before joining on ${formatDayMonth(stint.joinedOn)}`;
  return `After their last day, ${formatDayMonth(stint.lastDay!)}`;
}

/** One person's month: a cell per day and the "in · leave · unpaid" sum on the right. */
export function gridRow(
  person: { id: string; name: string } & Stint,
  month: Date,
  marks: { date: Date; status: Mark }[],
  approved: Range[],
  today: Date,
  locked: boolean,
  calendar: MonthCalendar,
): GridRow {
  const byDay = new Map(marks.map((m) => [isoDay(m.date), m.status]));
  const cells = Array.from({ length: daysInMonth(month) }, (_, i): GridCell => {
    const date = addDays(month, i);
    const iso = isoDay(date);
    const future = date > today;
    const out = !withAgencyOn(date, person);
    const holiday = calendar.holidays.get(iso);
    const off = !calendar.workingDays.includes(date.getUTCDay());
    const mark = byDay.get(iso);
    const fromRequest = !out && !holiday && !off && !mark && within(date, approved);
    const kind: CellKind = out ? "out" : holiday ? "holiday" : off ? "off" : (mark ?? (fromRequest ? "leave" : "none"));
    const words =
      kind === "out"
        ? outWords(date, person)
        : kind === "holiday"
          ? `${holiday}, a holiday`
          : kind === "none" && future
            ? "Not yet"
            : KIND_WORDS[kind];
    return {
      date: iso,
      kind,
      fromRequest,
      today: date.getTime() === today.getTime(),
      future,
      editable: !locked && !future && kind !== "out" && kind !== "holiday" && kind !== "off",
      label: `${person.name}, ${dayName(date)}: ${words}${fromRequest ? " (approved)" : ""}`,
    };
  });
  const summary = summarise(
    cells.map((c) => c.kind),
    calendar.halfDayCost,
  );
  return {
    personId: person.id,
    name: person.name,
    cells,
    summary,
    summaryText: `${halves(summary.in)} · ${halves(summary.leave)} · ${halves(summary.unpaid)}`,
  };
}

/**
 * In counts a half day as half; leave is every day of leave in the month;
 * unpaid is each absent day plus what a half day costs by the month's rule.
 * Days off, holidays and days before joining count for nothing here: the grid
 * says what happened (the pay run adds the days someone wasn't with the agency).
 */
export function summarise(kinds: CellKind[], halfDayCost = 0.5): GridSummary {
  const sum: GridSummary = { in: 0, leave: 0, unpaid: 0 };
  for (const k of kinds) {
    if (k === "in") sum.in += 1;
    if (k === "half") {
      sum.in += 0.5;
      sum.unpaid += halfDayCost;
    }
    if (k === "leave") sum.leave += 1;
    if (k === "absent") sum.unpaid += 1;
  }
  return sum;
}

/** Working days before today with no mark and no approved leave. They are not unpaid (no late-mark penalties), but the owner may want to look. */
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

export type TheirJob = { title: string; deadline: Date; leads: boolean };

/** Their jobs due while they're away, or in the few days just before. Soonest first. */
export function dueAround(jobs: TheirJob[], from: Date, to: Date): TheirJob[] {
  const start = addDays(from, -JUST_BEFORE_DAYS);
  return jobs.filter((j) => j.deadline >= start && j.deadline <= to).sort((a, b) => a.deadline.getTime() - b.deadline.getTime());
}

const andList = new Intl.ListFormat("en-GB", { style: "long", type: "conjunction" });

/** Their paid leave this year, as src/lib/leaveBalance.ts works it out. */
export type LeaveSoFar = { taken: number; left: number; total: number };

/** "4 days of leave taken this year, 8 of 12 left." */
export function leaveSoFarWords({ taken, left, total }: LeaveSoFar): string {
  const first = taken === 0 ? "No leave taken this year" : `${daysWord(taken)} of leave taken this year`;
  if (total <= 0) return `${first}, and no paid leave to take.`;
  const second = left < 0 ? `${halves(-left)} over the ${halves(total)}` : left === total ? `all ${daysWord(total)} left` : `${halves(left)} of ${halves(total)} left`;
  return `${first}, ${second}.`;
}

/**
 * One line that helps the owner decide, derived from what the app already
 * knows: what of theirs is due around then, who else is off, and their paid
 * leave this year. Names only, never pronouns.
 */
export function leaveHelp(args: { name: string; jobs: TheirJob[]; othersOff: string[]; leave: LeaveSoFar; today: Date }): string {
  const { name, jobs, othersOff, leave, today } = args;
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

  parts.push(leaveSoFarWords(leave));
  return parts.join(" ");
}
