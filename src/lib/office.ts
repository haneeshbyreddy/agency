import "server-only";
import {
  addMonths,
  daysInMonth,
  dueAround,
  gridRow,
  leaveHelp,
  leaveLength,
  leaveTaken,
  monthDays,
  monthKey,
  monthLabel,
  monthName,
  monthStart,
  parseMonthKey,
  unmarkedDays,
  type GridDay,
  type GridRow,
  type Mark,
  type TheirJob,
} from "./attendance";
import { loadClientMoney } from "./clientMoney";
import { addDays, agencyDateOf, agencyToday, formatDayMonth, formatDayRange, plural } from "./dates";
import { db } from "./db";
import { payLine, payStep, payTotals, unpaidDays, type PayLineView, type PayStep, type PayTotals } from "./payrun";
import { loadSalaries } from "./rules";
import type { Viewer } from "./viewer";

// Office: the owner's own page. Everything here is owner-only: for anyone else
// the loader reads nothing and returns null, and the page shows "Lost.".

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
  confirmedOn: string | null;
  paidOn: string | null;
  /** Past weekdays with no mark, for the people on the run. They count as paid. */
  unmarked: number;
  /** "1 Jan": the first day the month can be confirmed, once it is over. */
  opensOn: string;
};

export type OfficeData = {
  month: OfficeMonth;
  needs: Needs;
  requests: LeaveAsk[];
  comingUp: LeaveAhead[];
  money: { due: number; overdue: number; rows: MoneyRow[] };
  grid: { days: GridDay[]; rows: GridRow[]; locked: boolean };
  pay: PayView;
};

const yearOf = (d: Date) => d.getUTCFullYear();
/** "12 Dec", or "12 Dec 2025" when it isn't this year. */
const dayMonthYear = (date: Date, today: Date) => `${formatDayMonth(date)}${yearOf(date) === yearOf(today) ? "" : ` ${yearOf(date)}`}`;

/**
 * Which months Office can show: from the first month anything was recorded
 * to this month. Null for an address that isn't one of them.
 */
async function pickMonth(text: string | undefined, today: Date) {
  const current = monthStart(today);
  const month = text === undefined ? current : parseMonthKey(text);
  if (!month || month > current) return null;
  const [firstMark, firstRun] = await Promise.all([
    db.attendance.findFirst({ orderBy: { date: "asc" }, select: { date: true } }),
    db.payRun.findFirst({ orderBy: { month: "asc" }, select: { month: true } }),
  ]);
  const earliest = [firstMark?.date, firstRun?.month, current]
    .filter((d): d is Date => !!d)
    .map(monthStart)
    .reduce((a, b) => (a < b ? a : b));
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
  return { month, next, info };
}

export async function loadOffice(viewer: Viewer, monthText?: string): Promise<OfficeData | null> {
  if (viewer.role !== "owner") return null;
  const today = agencyToday();
  const picked = await pickMonth(monthText, today);
  if (!picked) return null;
  const { month, next: monthAfter, info } = picked;
  const yearStart = new Date(Date.UTC(yearOf(today), 0, 1));
  const lastDay = addDays(monthAfter, -1);

  const [people, marks, approved, pending, run, clientMoney, clients] = await Promise.all([
    db.person.findMany({
      where: { status: { not: "closed" } },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, initials: true, role: true },
    }),
    db.attendance.findMany({
      where: { date: { gte: month, lt: monthAfter } },
      select: { personId: true, date: true, status: true },
    }),
    // Approved leave touching this month, this year, or still to come.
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
        lines: {
          orderBy: { person: { createdAt: "asc" } },
          select: { personId: true, salary: true, unpaidDays: true, lop: true, toPay: true, person: { select: { name: true } } },
        },
      },
    }),
    loadClientMoney(viewer),
    db.client.findMany({ select: { id: true, name: true } }),
  ]);

  const approvedOf = (personId: string) => approved.filter((l) => l.personId === personId);

  // ── Leave requests, and what helps answer them ──
  const askers = [...new Set(pending.map((p) => p.personId))];
  const [theirJobs, theirMarks] = askers.length
    ? await Promise.all([
        db.job.findMany({
          where: {
            stage: { not: "done" },
            parkedAt: null,
            deadline: { not: null },
            OR: [{ leadId: { in: askers } }, { helpers: { some: { personId: { in: askers } } } }],
          },
          select: { title: true, deadline: true, leadId: true, helpers: { select: { personId: true } } },
        }),
        db.attendance.findMany({
          where: { personId: { in: askers }, date: { gte: yearStart, lte: today } },
          select: { personId: true, date: true, status: true },
        }),
      ])
    : [[], []];

  const requests: LeaveAsk[] = pending.map((r) => {
    const name = r.person.name;
    const jobs: TheirJob[] = theirJobs
      .filter((j) => j.leadId === r.personId || j.helpers.some((h) => h.personId === r.personId))
      .map((j) => ({ title: j.title, deadline: j.deadline!, leads: j.leadId === r.personId }));
    const othersOff = [
      ...new Set(approved.filter((l) => l.personId !== r.personId && l.person.status !== "closed" && l.from <= r.to && r.from <= l.to).map((l) => l.person.name)),
    ];
    const taken = leaveTaken(
      theirMarks.filter((m) => m.personId === r.personId),
      approvedOf(r.personId),
      today,
    );
    const days = leaveLength(r.from, r.to);
    return {
      id: r.id,
      name,
      initials: r.person.initials,
      asks: `${name} asks for ${formatDayRange(r.from, r.to)}`,
      detail: [plural(days, "day"), r.reason].filter(Boolean).join(" · "),
      help: leaveHelp({ name, jobs: dueAround(jobs, r.from, r.to), othersOff, taken, today }),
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
      lastPaid: m.lastPaid ? dayMonthYear(m.lastPaid, today) : null,
    }))
    // Most overdue first, then most due.
    .sort((a, b) => b.overdue - a.overdue || b.due - a.due || a.name.localeCompare(b.name));
  const due = rows.reduce((n, r) => n + r.due, 0);
  const overdue = rows.reduce((n, r) => n + r.overdue, 0);

  // ── Who came in: staff, in the order they joined ──
  const locked = !!run?.confirmedAt;
  const marksOf = (personId: string) =>
    marks.filter((m) => m.personId === personId).map((m) => ({ date: m.date, status: m.status as Mark }));
  const gridRows = people
    .filter((p) => p.role === "staff")
    .map((p) => gridRow(p, month, marksOf(p.id), approvedOf(p.id), today, locked));

  // ── Pay: stored lines once confirmed, worked out from attendance before ──
  const salaries = await loadSalaries(people.map((p) => p.id), month);
  const onRun = people.filter((p) => salaries.has(p.id)).map((p) => ({ ...p, monthlySalary: salaries.get(p.id)! }));
  const lines: PayLineView[] = run?.confirmedAt
    ? run.lines.map((l) => ({
        personId: l.personId,
        name: l.person.name,
        salary: l.salary,
        unpaidDays: Number(l.unpaidDays),
        lop: l.lop,
        toPay: l.toPay,
      }))
    : onRun.map((p) => payLine({ personId: p.id, name: p.name, salary: p.monthlySalary }, unpaidDays(marksOf(p.id)), info.days));
  const unmarked = run?.confirmedAt
    ? 0
    : onRun.reduce((n, p) => n + unmarkedDays(gridRow(p, month, marksOf(p.id), approvedOf(p.id), today, false)), 0);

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
    grid: { days: monthDays(month, today), rows: gridRows, locked },
    pay: {
      step: payStep(run, today > lastDay),
      lines,
      totals: payTotals(lines),
      confirmedOn: run?.confirmedAt ? dayMonthYear(agencyDateOf(run.confirmedAt), today) : null,
      paidOn: run?.paidAt ? dayMonthYear(agencyDateOf(run.paidAt), today) : null,
      unmarked,
      opensOn: formatDayMonth(addDays(lastDay, 1)),
    },
  };
}

/**
 * The pay lines a month would be confirmed with, worked out on the server from
 * attendance as it is now. The confirm action uses this, never figures sent
 * from the browser.
 */
export async function draftPayLines(month: Date): Promise<PayLineView[]> {
  const monthAfter = addMonths(month, 1);
  const [team, marks] = await Promise.all([
    db.person.findMany({
      where: { status: { not: "closed" } },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true },
    }),
    db.attendance.findMany({ where: { date: { gte: month, lt: monthAfter } }, select: { personId: true, status: true } }),
  ]);
  const salaries = await loadSalaries(team.map((p) => p.id), month);
  const people = team.filter((p) => salaries.has(p.id)).map((p) => ({ ...p, monthlySalary: salaries.get(p.id)! }));
  const days = daysInMonth(month);
  return people.map((p) =>
    payLine({ personId: p.id, name: p.name, salary: p.monthlySalary }, unpaidDays(marks.filter((m) => m.personId === p.id)), days),
  );
}
