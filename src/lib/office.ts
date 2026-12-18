import "server-only";
import { cache } from "react";
import {
  addMonths,
  daysInMonth,
  dueAround,
  gridRow,
  lastDayOf,
  leaveHelp,
  leaveLength,
  monthDays,
  monthEnd,
  monthKey,
  monthLabel,
  monthName,
  monthStart,
  offWords,
  parseMonthKey,
  stintNote,
  unmarkedDays,
  withAgencyIn,
  type GridDay,
  type GridRow,
  type Mark,
  type MonthCalendar,
  type Stint,
  type TheirJob,
} from "./attendance";
import { loadClientMoney } from "./clientMoney";
import { addDays, agencyDateOf, agencyToday, formatDayMonth, formatDayMonthYear, formatDayRange, isoDay, plural } from "./dates";
import { db } from "./db";
import { halfDayCost, rulesFor, type PayRunRules } from "./history";
import { draftLines, monthLines, monthRules, payRulesFor, payStep, payTotals, type PayLineView, type PayStep, type PayTotals } from "./payrun";
import { loadDataStart, loadLeaveBalances, loadRulesLog, loadSalaries } from "./rules";
import type { Viewer } from "./viewer";

// Office: the owner's own page. Everything here is owner-only: for anyone else
// the loader reads nothing and returns null, and the page shows "Lost.".
//
// Pay reads its history: a month's salary is the latest SalaryChange on or
// before it, its rules the latest SettingChange for each, its holidays from
// Holiday. A confirmed month reads nothing but its own PayLines and the rules
// it was confirmed with. One query per kind of data, never one per person.

/** The one thing that needs the owner most, for the sentence under the title. */
export type Needs =
  | { kind: "leave"; count: number }
  | { kind: "overdue"; amount: number; clients: number }
  | { kind: "calm" };

export type LeaveAsk = {
  id: string;
  name: string;
  initials: string;
  /** "Karthik asks for 2 to 3 Jan" */
  asks: string;
  /** "2 days · Cousin's wedding in Madurai" */
  detail: string;
  /** Derived, never typed: what's due around then, who else is off, leave so far. */
  help: string;
};

export type LeaveAhead = { id: string; name: string; when: string; reason: string };

export type MoneyRow = {
  clientId: string;
  name: string;
  due: number;
  overdue: number;
  /** Days since Done of the oldest overdue balance: money due by age. */
  oldestDays: number | null;
  lastPaid: string | null;
};

export type OfficeMonth = {
  key: string;
  /** "December" */
  name: string;
  /** "December 2026" */
  label: string;
  days: number;
  isCurrent: boolean;
  prev: { key: string; name: string } | null;
  next: { key: string; name: string } | null;
};

export type PayView = {
  step: PayStep;
  /** From the stored PayLines once confirmed; worked out from attendance before that. */
  lines: PayLineView[];
  totals: PayTotals;
  /** The rules the figures use: the month's own, or the ones it was confirmed with. Null for a run confirmed before runs kept them. */
  rules: PayRunRules | null;
  /** Someone on the run joined or left during the month. */
  partMonth: boolean;
  confirmedOn: string | null;
  paidOn: string | null;
  /** Past working days with no mark, for the people on the run. They count as paid. */
  unmarked: number;
  /** "1 Jan": the first day the month can be confirmed, once it is over. */
  opensOn: string;
};

export type OfficeGrid = {
  days: GridDay[];
  rows: GridRow[];
  locked: boolean;
  /** The legend's words for a striped day: "Sunday or holiday". */
  offLabel: string;
  /** Someone on the grid wasn't with the agency for part of the month, so some days are empty. */
  anyOut: boolean;
};

export type OfficeData = {
  month: OfficeMonth;
  needs: Needs;
  requests: LeaveAsk[];
  comingUp: LeaveAhead[];
  money: { due: number; overdue: number; rows: MoneyRow[] };
  grid: OfficeGrid;
  pay: PayView;
};

const yearOf = (d: Date) => d.getUTCFullYear();

/** What every pay and grid question needs to know about a person: who, and when they were with the agency. */
const PERSON_FACTS = { id: true, name: true, initials: true, role: true, status: true, joinedOn: true, lastWorkingDay: true, closedAt: true } as const;

type PersonFacts = { id: string; name: string; status: string; joinedOn: Date; lastWorkingDay: Date | null; closedAt: Date | null };

const stintOf = (p: PersonFacts): Stint => ({ joinedOn: p.joinedOn, lastDay: lastDayOf(p) });

/**
 * Which months Office can show: from the first month anything was recorded
 * to this month. Null for an address that isn't one of them. Cached for the
 * request: the page asks first, to answer 404 before anything streams.
 */
const pickMonth = cache(async (text: string | undefined) => {
  const today = agencyToday();
  const current = monthStart(today);
  const month = text === undefined ? current : parseMonthKey(text);
  if (!month || month > current) return null;
  const start = await loadDataStart();
  const earliest = start && start < current ? start : current;
  if (month < earliest) return null;
  const prev = addMonths(month, -1);
  const next = addMonths(month, 1);
  const info: OfficeMonth = {
    key: monthKey(month),
    name: monthName(month),
    label: monthLabel(month),
    days: daysInMonth(month),
    isCurrent: month.getTime() === current.getTime(),
    prev: prev >= earliest ? { key: monthKey(prev), name: monthName(prev) } : null,
    next: next <= current ? { key: monthKey(next), name: monthName(next) } : null,
  };
  return { month, info };
});

/** Whether Office has a page for this month (`?month=2026-11`): not before the first month with data, not after this one. */
export async function officeHasMonth(text: string | undefined): Promise<boolean> {
  return (await pickMonth(text)) !== null;
}

/** A month's holidays with their names, "YYYY-MM-DD" → "Christmas". */
async function loadHolidayNames(month: Date): Promise<Map<string, string>> {
  const rows = await db.holiday.findMany({ where: { date: { gte: month, lte: monthEnd(month) } }, select: { date: true, name: true } });
  return new Map(rows.map((h) => [isoDay(h.date), h.name]));
}

export async function loadOffice(viewer: Viewer, monthText?: string): Promise<OfficeData | null> {
  if (viewer.role !== "owner") return null;
  const today = agencyToday();
  const picked = await pickMonth(monthText);
  if (!picked) return null;
  const { month, info } = picked;
  const lastDay = monthEnd(month);
  const yearStart = new Date(Date.UTC(yearOf(today), 0, 1));

  const [everyone, marks, approved, pending, run, clientMoney, clients, log, holidayNames] = await Promise.all([
    db.person.findMany({ orderBy: { createdAt: "asc" }, select: PERSON_FACTS }),
    db.attendance.findMany({
      where: { date: { gte: month, lte: lastDay } },
      select: { personId: true, date: true, status: true },
    }),
    // Approved leave touching this month, or from the start of this year: the grid, who else is off, and what's coming up.
    db.leaveRequest.findMany({
      where: { status: "approved", to: { gte: month < yearStart ? month : yearStart } },
      orderBy: { from: "asc" },
      select: { id: true, personId: true, from: true, to: true, reason: true, person: { select: { name: true, status: true } } },
    }),
    db.leaveRequest.findMany({
      where: { status: "pending", person: { status: { not: "closed" } } },
      orderBy: { createdAt: "asc" },
      select: { id: true, personId: true, from: true, to: true, reason: true, person: { select: { name: true, initials: true } } },
    }),
    db.payRun.findUnique({
      where: { month },
      select: {
        confirmedAt: true,
        paidAt: true,
        rules: true,
        lines: {
          orderBy: { person: { createdAt: "asc" } },
          select: {
            personId: true,
            salary: true,
            unpaidDays: true,
            lop: true,
            toPay: true,
            person: { select: { name: true, status: true, joinedOn: true, lastWorkingDay: true, closedAt: true } },
          },
        },
      },
    }),
    loadClientMoney(viewer),
    db.client.findMany({ select: { id: true, name: true } }),
    loadRulesLog(),
    loadHolidayNames(month),
  ]);

  const confirmed = !!run?.confirmedAt;
  // Everyone with the agency on any day of the month: joined by its last day, and not gone before its first.
  const withUs = everyone.filter((p) => withAgencyIn(month, stintOf(p)));
  const askers = [...new Set(pending.map((p) => p.personId))];

  const [salaries, theirJobs, balances] = await Promise.all([
    // A confirmed month reads its stored lines, never today's salaries.
    confirmed ? Promise.resolve(new Map<string, number>()) : loadSalaries(withUs.map((p) => p.id), month),
    askers.length
      ? db.job.findMany({
          where: {
            stage: { not: "done" },
            parkedAt: null,
            deadline: { not: null },
            OR: [{ leadId: { in: askers } }, { helpers: { some: { personId: { in: askers } } } }],
          },
          select: { title: true, deadline: true, leadId: true, helpers: { select: { personId: true } } },
        })
      : Promise.resolve([]),
    loadLeaveBalances(askers, yearOf(today), today),
  ]);

  const approvedOf = (personId: string) => approved.filter((l) => l.personId === personId);

  // ── Leave requests, and what helps answer them ──
  const requests: LeaveAsk[] = pending.map((r) => {
    const name = r.person.name;
    const jobs: TheirJob[] = theirJobs
      .filter((j) => j.leadId === r.personId || j.helpers.some((h) => h.personId === r.personId))
      .map((j) => ({ title: j.title, deadline: j.deadline!, leads: j.leadId === r.personId }));
    const othersOff = [
      ...new Set(approved.filter((l) => l.personId !== r.personId && l.person.status !== "closed" && l.from <= r.to && r.from <= l.to).map((l) => l.person.name)),
    ];
    const balance = balances.get(r.personId);
    const days = leaveLength(r.from, r.to);
    return {
      id: r.id,
      name,
      initials: r.person.initials,
      asks: `${name} asks for ${formatDayRange(r.from, r.to)}`,
      detail: [plural(days, "day"), r.reason].filter(Boolean).join(" · "),
      help: leaveHelp({
        name,
        jobs: dueAround(jobs, r.from, r.to),
        othersOff,
        leave: { taken: balance?.taken ?? 0, left: balance?.left ?? 0, total: balance?.total ?? 0 },
        today,
      }),
    };
  });

  const comingUp: LeaveAhead[] = approved
    .filter((l) => l.to >= today && l.person.status !== "closed")
    .map((l) => ({
      id: l.id,
      name: l.person.name,
      when:
        l.from <= today
          ? l.to.getTime() === today.getTime()
            ? "today"
            : `today to ${formatDayMonth(l.to)}`
          : formatDayRange(l.from, l.to),
      reason: l.reason,
    }));

  // ── Money due from clients: the same figures as Home and Clients ──
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  const rows: MoneyRow[] = [...(clientMoney ?? new Map()).entries()]
    .filter(([, m]) => m.due > 0)
    .map(([clientId, m]) => ({
      clientId,
      name: clientName.get(clientId) ?? "A client",
      due: m.due,
      overdue: m.overdue,
      oldestDays: m.oldestOverdueDays,
      lastPaid: m.lastPaid ? formatDayMonthYear(m.lastPaid, today) : null,
    }))
    // Most overdue first, then most due.
    .sort((a, b) => b.overdue - a.overdue || b.due - a.due || a.name.localeCompare(b.name));
  const due = rows.reduce((n, r) => n + r.due, 0);
  const overdue = rows.reduce((n, r) => n + r.overdue, 0);

  // ── The month's rules: as confirmed, or from their history ──
  const fresh = () => payRulesFor(month, rulesFor(log, month), new Set(holidayNames.keys()));
  const stored = monthRules(run, fresh);
  // A run confirmed before runs kept their rules still draws its grid: its month's rules can't have changed since.
  const rules = stored ?? fresh();
  const calendar: MonthCalendar = {
    workingDays: rules.workingDays,
    holidays: new Map(rules.holidays.map((iso) => [iso, holidayNames.get(iso) ?? "Holiday"])),
    halfDayCost: halfDayCost(rules.halfDayRule),
  };

  // ── Pay: stored lines once confirmed, worked out from attendance before ──
  const typedMarks = marks.map((m) => ({ personId: m.personId, date: m.date, status: m.status as Mark }));
  const lines: PayLineView[] = monthLines(
    run && {
      confirmedAt: run.confirmedAt,
      lines: run.lines.map((l) => ({
        personId: l.personId,
        name: l.person.name,
        salary: l.salary,
        unpaidDays: l.unpaidDays,
        lop: l.lop,
        toPay: l.toPay,
        note: stintNote(month, stintOf({ id: l.personId, ...l.person })),
      })),
    },
    () =>
      draftLines(
        month,
        rules,
        withUs.map((p) => ({ personId: p.id, name: p.name, salary: salaries.get(p.id) ?? null, ...stintOf(p) })),
        typedMarks,
      ),
  );
  const onRun = new Set(lines.map((l) => l.personId));

  // ── Who came in: staff, and anyone else whose pay reads the grid, in the order they joined ──
  const locked = confirmed;
  const marksOf = (personId: string) => typedMarks.filter((m) => m.personId === personId);
  const gridRows = withUs
    .filter((p) => p.role === "staff" || onRun.has(p.id))
    .map((p) => gridRow({ id: p.id, name: p.name, ...stintOf(p) }, month, marksOf(p.id), approvedOf(p.id), today, locked, calendar));
  const unmarked = confirmed ? 0 : gridRows.filter((r) => onRun.has(r.personId)).reduce((n, r) => n + unmarkedDays(r), 0);

  const needs: Needs =
    pending.length > 0
      ? { kind: "leave", count: pending.length }
      : overdue > 0
        ? { kind: "overdue", amount: overdue, clients: rows.filter((r) => r.overdue > 0).length }
        : { kind: "calm" };

  return {
    month: info,
    needs,
    requests,
    comingUp,
    money: { due, overdue, rows },
    grid: {
      days: monthDays(month, today, calendar),
      rows: gridRows,
      locked,
      offLabel: offWords(calendar, calendar.holidays.size > 0),
      anyOut: gridRows.some((r) => r.cells.some((c) => c.kind === "out")),
    },
    pay: {
      step: payStep(run, today > lastDay),
      lines,
      totals: payTotals(lines),
      rules: stored,
      partMonth: lines.some((l) => l.note !== null),
      confirmedOn: run?.confirmedAt ? formatDayMonthYear(agencyDateOf(run.confirmedAt), today) : null,
      paidOn: run?.paidAt ? formatDayMonthYear(agencyDateOf(run.paidAt), today) : null,
      unmarked,
      opensOn: formatDayMonth(addDays(lastDay, 1)),
    },
  };
}

/**
 * The pay lines a month would be confirmed with, and the rules they used,
 * worked out on the server from attendance and history as they are now. The
 * confirm action stores both, never figures sent from the browser.
 */
export async function draftPay(month: Date): Promise<{ lines: PayLineView[]; rules: PayRunRules }> {
  const [everyone, marks, log, holidayNames] = await Promise.all([
    db.person.findMany({ orderBy: { createdAt: "asc" }, select: PERSON_FACTS }),
    db.attendance.findMany({ where: { date: { gte: month, lte: monthEnd(month) } }, select: { personId: true, date: true, status: true } }),
    loadRulesLog(),
    loadHolidayNames(month),
  ]);
  const withUs = everyone.filter((p) => withAgencyIn(month, stintOf(p)));
  const salaries = await loadSalaries(
    withUs.map((p) => p.id),
    month,
  );
  const rules = payRulesFor(month, rulesFor(log, month), new Set(holidayNames.keys()));
  const lines = draftLines(
    month,
    rules,
    withUs.map((p) => ({ personId: p.id, name: p.name, salary: salaries.get(p.id) ?? null, ...stintOf(p) })),
    marks.map((m) => ({ personId: m.personId, date: m.date, status: m.status as Mark })),
  );
  return { lines, rules };
}

/**
 * Whether a day on the grid can take a mark: the person was with the agency
 * then, and it's a working day under that month's rules. A reason in words
 * when it can't. For the correct-a-day action.
 */
export async function dayProblem(personId: string, date: Date): Promise<string | null> {
  const month = monthStart(date);
  const [person, log, holidayNames] = await Promise.all([
    db.person.findUnique({ where: { id: personId }, select: PERSON_FACTS }),
    loadRulesLog(),
    loadHolidayNames(month),
  ]);
  if (!person) return "That person isn't on the list.";
  const stint = stintOf(person);
  if (date < stint.joinedOn) return `${person.name} ${stint.joinedOn > agencyToday() ? "starts" : "joined"} on ${formatDayMonth(stint.joinedOn)}.`;
  if (stint.lastDay && date > stint.lastDay) return `${person.name}'s last day was ${formatDayMonth(stint.lastDay)}.`;
  const holiday = holidayNames.get(isoDay(date));
  if (holiday) return `${formatDayMonth(date)} is a holiday: ${holiday}.`;
  if (!rulesFor(log, month).workingDays.includes(date.getUTCDay())) return "That's a day off for everyone.";
  return null;
}
