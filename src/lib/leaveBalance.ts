// Paid leave for a year: the agency's yearly days (a share of them for someone
// who joined that year), plus what carried over, plus adjustments, minus the
// days taken and the days already booked. Pure: src/lib/rules.ts loads the
// facts, so this is tested on its own.

import { addDays, isoDay } from "./dates";

/** Paid leave is counted in halves: 6.5 days, never 6.4. */
export const toHalves = (n: number) => Math.round(n * 2) / 2;

/**
 * The year's days. Someone who joins mid-year gets a share by whole months,
 * counting the month they join: joining in October (3 of 12 months) with 12 a
 * year is 3 days. Nothing for a year before they joined.
 */
export function entitlementFor(year: number, perYear: number, joinedOn: Date): number {
  const joinYear = joinedOn.getUTCFullYear();
  if (year < joinYear) return 0;
  if (year > joinYear) return perYear;
  const months = 12 - joinedOn.getUTCMonth();
  return toHalves((perYear * months) / 12);
}

export type LeaveYear = {
  year: number;
  /** This year's share of the agency's yearly days. */
  entitlement: number;
  /** Unused days from last year, up to the carry-over cap. */
  carried: number;
  /** Days an owner added (or took away). */
  adjustments: number;
  /** Days of paid leave so far this year, up to today. */
  taken: number;
  /** Approved leave still to come this year. */
  booked: number;
  /** What's left to ask for: the total less taken and booked. Can go below 0. */
  left: number;
  /** entitlement + carried + adjustments: the "of 12". */
  total: number;
};

export type LeaveFacts = {
  joinedOn: Date;
  /** Every day of paid leave, any year, as "YYYY-MM-DD" (see paidLeaveDays). */
  leaveDays: Set<string>;
  adjustments: { year: number; days: number }[];
  /** The agency's yearly days and carry-over cap that apply to a year. */
  perYear: (year: number) => number;
  carryCap: (year: number) => number;
  /** No carry-over into years before this one: there's no record of them. */
  firstYear: number;
};

const countIn = (days: Set<string>, year: number, test: (iso: string) => boolean) => {
  let n = 0;
  for (const iso of days) if (iso.startsWith(`${year}-`) && test(iso)) n += 1;
  return n;
};

/** A person's paid leave for a year, as of today. */
export function leaveBalance(year: number, today: Date, facts: LeaveFacts): LeaveYear {
  const todayIso = isoDay(today);
  const entitlement = entitlementFor(year, facts.perYear(year), facts.joinedOn);
  const adjustments = facts.adjustments.filter((a) => a.year === year).reduce((n, a) => n + a.days, 0);
  const taken = countIn(facts.leaveDays, year, (iso) => iso <= todayIso);
  const booked = countIn(facts.leaveDays, year, (iso) => iso > todayIso);
  const carried = carriedInto(year, facts);
  const total = toHalves(entitlement + carried + adjustments);
  return { year, entitlement, carried, adjustments, taken, booked, left: toHalves(total - taken - booked), total };
}

/** Unused days of last year, up to last year's cap. Nothing before the first year on record, or before they joined. */
function carriedInto(year: number, facts: LeaveFacts): number {
  const prev = year - 1;
  if (prev < facts.firstYear || prev < facts.joinedOn.getUTCFullYear()) return 0;
  const cap = facts.carryCap(prev);
  if (cap <= 0) return 0;
  const before = leaveBalanceAtYearEnd(prev, facts);
  return Math.min(cap, Math.max(0, before));
}

function leaveBalanceAtYearEnd(year: number, facts: LeaveFacts): number {
  const entitlement = entitlementFor(year, facts.perYear(year), facts.joinedOn);
  const adjustments = facts.adjustments.filter((a) => a.year === year).reduce((n, a) => n + a.days, 0);
  const used = countIn(facts.leaveDays, year, () => true);
  return toHalves(entitlement + carriedInto(year, facts) + adjustments - used);
}

/**
 * The days that count as paid leave: a day marked leave, or a day of approved
 * leave with no mark (a mark wins, as on the attendance grid). Only working
 * days count: a Sunday or a holiday inside someone's leave costs nothing.
 */
export function paidLeaveDays(
  marks: { date: Date; status: string }[],
  approved: { from: Date; to: Date }[],
  isWorkingDay: (date: Date) => boolean,
): Set<string> {
  const markOf = new Map(marks.map((m) => [isoDay(m.date), m.status]));
  const days = new Set<string>();
  for (const [iso, status] of markOf) if (status === "leave" && isWorkingDay(new Date(`${iso}T00:00:00Z`))) days.add(iso);
  for (const r of approved) {
    for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
      const iso = isoDay(d);
      if (!markOf.has(iso) && isWorkingDay(d)) days.add(iso);
    }
  }
  return days;
}
