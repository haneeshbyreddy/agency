import "server-only";
import { addDays, agencyToday, isoDay } from "./dates";
import { db } from "./db";
import { firstOpenMonth, isWorkingDay, monthOf, nextMonth, rulesFor, salaryFor, type Rules, type SalaryEntry, type SettingEntry } from "./history";
import { leaveBalance, paidLeaveDays, type LeaveYear } from "./leaveBalance";

// The database side of src/lib/history.ts and src/lib/leaveBalance.ts: the
// facts those pure rules read. Salaries and pay are owner-only: callers that
// can be reached by staff must not call loadSalaries (law 2).

/** Every rule change, oldest first. Holidays are read from Holiday. */
export async function loadRulesLog(): Promise<SettingEntry[]> {
  return db.settingChange.findMany({
    where: { key: { notIn: ["holidayAdded", "holidayRemoved"] } },
    orderBy: { createdAt: "asc" },
    select: { key: true, newValue: true, effectiveMonth: true, createdAt: true },
  });
}

/** Holidays between two days, both included, as "YYYY-MM-DD". */
export async function loadHolidays(from: Date, to: Date): Promise<Set<string>> {
  const rows = await db.holiday.findMany({ where: { date: { gte: from, lte: to } }, select: { date: true } });
  return new Set(rows.map((h) => isoDay(h.date)));
}

/** A month's rules and its holidays. */
export async function loadMonthRules(month: Date): Promise<{ rules: Rules; holidays: Set<string> }> {
  const start = monthOf(month);
  const [log, holidays] = await Promise.all([loadRulesLog(), loadHolidays(start, addDays(nextMonth(start), -1))]);
  return { rules: rulesFor(log, start), holidays };
}

/** The first month with any data: attendance, a pay run, or the first rule. */
export async function loadDataStart(): Promise<Date | null> {
  const [mark, run, rule] = await Promise.all([
    db.attendance.findFirst({ orderBy: { date: "asc" }, select: { date: true } }),
    db.payRun.findFirst({ orderBy: { month: "asc" }, select: { month: true } }),
    db.settingChange.findFirst({ where: { effectiveMonth: { not: null } }, orderBy: { effectiveMonth: "asc" }, select: { effectiveMonth: true } }),
  ]);
  const dates = [mark?.date, run?.month, rule?.effectiveMonth].filter((d): d is Date => !!d);
  return dates.length ? monthOf(dates.reduce((a, b) => (a < b ? a : b))) : null;
}

/** The first month a change to pay or rules may start from (default for every "starts from" picker). */
export async function loadFirstOpenMonth(today = agencyToday()): Promise<Date> {
  const [confirmed, start] = await Promise.all([
    db.payRun.findMany({ where: { confirmedAt: { not: null } }, select: { month: true } }),
    loadDataStart(),
  ]);
  return firstOpenMonth(
    confirmed.map((r) => r.month),
    start,
    today,
  );
}

/** Owner only. Each person's salary history, latest first. */
export async function loadSalaryHistory(personIds: string[]) {
  return db.salaryChange.findMany({
    where: { personId: { in: personIds } },
    orderBy: [{ effectiveMonth: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      personId: true,
      monthlyAmount: true,
      effectiveMonth: true,
      note: true,
      createdAt: true,
      createdBy: { select: { id: true, name: true } },
    },
  });
}

/** Owner only. Each person's salary for a month; missing means not on the pay run. */
export async function loadSalaries(personIds: string[], month: Date): Promise<Map<string, number>> {
  const rows = await db.salaryChange.findMany({
    where: { personId: { in: personIds }, effectiveMonth: { lte: monthOf(month) } },
    select: { personId: true, monthlyAmount: true, effectiveMonth: true, createdAt: true },
  });
  const byPerson = new Map<string, SalaryEntry[]>();
  for (const r of rows) byPerson.set(r.personId, [...(byPerson.get(r.personId) ?? []), r]);
  const out = new Map<string, number>();
  for (const [id, changes] of byPerson) {
    const salary = salaryFor(changes, month);
    if (salary !== null) out.set(id, salary);
  }
  return out;
}

/**
 * Paid leave for a year, per person. Not money: staff may see their own.
 * Working days follow each month's rules; holidays inside leave cost nothing.
 */
export async function loadLeaveBalances(personIds: string[], year: number, today = agencyToday()): Promise<Map<string, LeaveYear>> {
  if (personIds.length === 0) return new Map();
  const [people, log, firstRule] = await Promise.all([
    db.person.findMany({ where: { id: { in: personIds } }, select: { id: true, joinedOn: true } }),
    loadRulesLog(),
    db.settingChange.findFirst({ where: { effectiveMonth: { not: null } }, orderBy: { effectiveMonth: "asc" }, select: { effectiveMonth: true } }),
  ]);
  const firstYear = Math.min(year, firstRule?.effectiveMonth?.getUTCFullYear() ?? year);
  const from = new Date(Date.UTC(firstYear, 0, 1));
  const to = new Date(Date.UTC(year, 11, 31));
  const [marks, approved, adjustments, holidays] = await Promise.all([
    // Every mark, not only leave: a mark inside approved leave wins, as on the grid.
    db.attendance.findMany({ where: { personId: { in: personIds }, date: { gte: from, lte: to } }, select: { personId: true, date: true, status: true } }),
    db.leaveRequest.findMany({ where: { personId: { in: personIds }, status: "approved", to: { gte: from }, from: { lte: to } }, select: { personId: true, from: true, to: true } }),
    db.leaveAdjustment.findMany({ where: { personId: { in: personIds }, year: { gte: firstYear, lte: year } }, select: { personId: true, year: true, days: true } }),
    loadHolidays(from, to),
  ]);
  const monthRules = new Map<number, Rules>();
  const rulesOf = (date: Date) => {
    const key = monthOf(date).getTime();
    if (!monthRules.has(key)) monthRules.set(key, rulesFor(log, monthOf(date)));
    return monthRules.get(key)!;
  };
  const working = (date: Date) => isWorkingDay(date, rulesOf(date), holidays);
  const yearEnd = (y: number) => rulesFor(log, new Date(Date.UTC(y, 11, 1)));

  const out = new Map<string, LeaveYear>();
  for (const p of people) {
    const leaveDays = paidLeaveDays(
      marks.filter((m) => m.personId === p.id),
      approved.filter((a) => a.personId === p.id),
      working,
    );
    out.set(
      p.id,
      leaveBalance(year, today, {
        joinedOn: p.joinedOn,
        leaveDays,
        adjustments: adjustments.filter((a) => a.personId === p.id).map((a) => ({ year: a.year, days: Number(a.days) })),
        perYear: (y) => rulesFor(log, new Date(Date.UTC(y, 0, 1))).paidLeaveDaysPerYear,
        carryCap: (y) => yearEnd(y).carryOverCap,
        firstYear,
      }),
    );
  }
  return out;
}
