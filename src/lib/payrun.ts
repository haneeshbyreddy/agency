// The monthly pay run on Office: salary, unpaid days, loss of pay, to pay.
// Pure maths, tested on its own: src/lib/office.ts loads the facts (salaries
// and rules from their dated history). No statutory payroll (CLAUDE.md §7):
// PF, ESI and TDS stay with the accountant.

import { addDays, isoDay } from "./dates";
import { lossOfPay } from "./derive";
import { halfDayCost, lopDivisor, type PayRunRules, type Rules } from "./history";
import { daysInMonth, monthKey, monthStart, stintNote, withAgencyIn, withAgencyOn, type Mark, type Stint } from "./attendance";

// ── A month's rules ───────────────────────────────────────

/**
 * The rules a month's pay is worked out with, in the shape a confirmed run
 * keeps them (PayRun.rules): its working week, its holidays, the loss-of-pay
 * and half-day rules, and what one day's pay is divided from.
 */
export function payRulesFor(month: Date, rules: Pick<Rules, "workingDays" | "lopRule" | "halfDayRule">, holidays: Set<string>): PayRunRules {
  const key = monthKey(month);
  const inMonth = [...holidays].filter((iso) => iso.startsWith(`${key}-`)).sort();
  const workingDays = [...rules.workingDays].sort((a, b) => a - b);
  return {
    lopRule: rules.lopRule,
    halfDayRule: rules.halfDayRule,
    workingDays,
    holidays: inMonth,
    divisor: lopDivisor(monthStart(month), { workingDays, lopRule: rules.lopRule }, new Set(inMonth)),
  };
}

const isIsoDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** A confirmed run's rules back from PayRun.rules. Null for a run confirmed before runs kept them, or anything unreadable. */
export function readPayRunRules(json: unknown): PayRunRules | null {
  if (!json || typeof json !== "object" || Array.isArray(json)) return null;
  const r = json as Record<string, unknown>;
  const lopOk = r.lopRule === "calendar_days" || r.lopRule === "working_days";
  const halfOk = r.halfDayRule === "half" || r.halfDayRule === "full" || r.halfDayRule === "none";
  const daysOk = Array.isArray(r.workingDays) && r.workingDays.every((d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6);
  const holidaysOk = Array.isArray(r.holidays) && r.holidays.every(isIsoDay);
  const divisorOk = typeof r.divisor === "number" && r.divisor > 0;
  if (!lopOk || !halfOk || !daysOk || !holidaysOk || !divisorOk) return null;
  return {
    lopRule: r.lopRule as PayRunRules["lopRule"],
    halfDayRule: r.halfDayRule as PayRunRules["halfDayRule"],
    workingDays: r.workingDays as number[],
    holidays: r.holidays as string[],
    divisor: r.divisor as number,
  };
}

// ── Unpaid days ───────────────────────────────────────────

export type Unpaid = {
  /** Everything unpaid: absent days, what half days cost, and the days they weren't with the agency. */
  unpaid: number;
  /** Of those, the days before they joined or after their last day. */
  outside: number;
};

/**
 * One person's unpaid days in a month, under that month's rules.
 *
 * - An absent working day is 1; a half day costs ½, 1 or nothing, by the rule.
 * - Approved leave is paid, and a working day with no mark is not unpaid.
 * - Days off in the working week and holidays never count, whatever is marked on them.
 * - The days before they joined, or after their last day, are unpaid: they
 *   weren't with the agency then. They are counted the way the month's pay is
 *   divided (every day, or working days only), so the pay is their share of
 *   the month.
 */
export function unpaidInMonth(month: Date, rules: PayRunRules, stint: Stint, marks: { date: Date; status: Mark }[]): Unpaid {
  const start = monthStart(month);
  const holidays = new Set(rules.holidays);
  const byDay = new Map(marks.map((m) => [isoDay(m.date), m.status]));
  const halfCost = halfDayCost(rules.halfDayRule);
  let unpaid = 0;
  let outside = 0;
  for (let i = 0; i < daysInMonth(start); i++) {
    const date = addDays(start, i);
    const iso = isoDay(date);
    const working = rules.workingDays.includes(date.getUTCDay()) && !holidays.has(iso);
    if (!withAgencyOn(date, stint)) {
      if (working || rules.lopRule === "calendar_days") outside += 1;
      continue;
    }
    if (!working) continue;
    const mark = byDay.get(iso);
    if (mark === "absent") unpaid += 1;
    if (mark === "half") unpaid += halfCost;
  }
  return { unpaid: unpaid + outside, outside };
}

// ── Lines ─────────────────────────────────────────────────

export type PayLineView = {
  personId: string;
  name: string;
  salary: number;
  unpaidDays: number;
  /** Loss of pay, in whole rupees. */
  lop: number;
  toPay: number;
  /** "Joined 14 Dec": why someone has unpaid days they didn't take. */
  note: string | null;
};

/** One person's line. Loss of pay = salary ÷ the month's divisor × unpaid days, to the nearest rupee, never more than the salary. */
export function payLine(person: { personId: string; name: string; salary: number; note?: string | null }, unpaid: number, divisor: number): PayLineView {
  const lop = Math.min(person.salary, lossOfPay(person.salary, divisor, unpaid));
  return { personId: person.personId, name: person.name, salary: person.salary, unpaidDays: unpaid, lop, toPay: person.salary - lop, note: person.note ?? null };
}

export type PayPerson = Stint & {
  personId: string;
  name: string;
  /** The month's salary from its history; null means not on the run that month. */
  salary: number | null;
};

/**
 * A month's lines before it is confirmed, worked out from attendance as it is
 * now: one per person with a salary that month who was with the agency on any
 * day of it, in the order given.
 */
export function draftLines(month: Date, rules: PayRunRules, people: PayPerson[], marks: { personId: string; date: Date; status: Mark }[]): PayLineView[] {
  const byPerson = new Map<string, { date: Date; status: Mark }[]>();
  for (const m of marks) byPerson.set(m.personId, [...(byPerson.get(m.personId) ?? []), m]);
  return people
    .filter((p): p is PayPerson & { salary: number } => p.salary !== null && p.salary > 0 && withAgencyIn(month, p))
    .map((p) => {
      const { unpaid } = unpaidInMonth(month, rules, p, byPerson.get(p.personId) ?? []);
      return payLine({ personId: p.personId, name: p.name, salary: p.salary, note: stintNote(month, p) }, unpaid, rules.divisor);
    });
}

/** A PayLine as stored when the month was confirmed (unpaid days come back from the database as a decimal). */
export type StoredLine = Omit<PayLineView, "unpaidDays"> & { unpaidDays: number | { toString(): string } };

/**
 * A month's lines: once confirmed, exactly what was stored, never worked out
 * again from today's salaries, rules or attendance; before that, the draft.
 */
export function monthLines(run: { confirmedAt: Date | null; lines: StoredLine[] } | null, draft: () => PayLineView[]): PayLineView[] {
  if (!run?.confirmedAt) return draft();
  return run.lines.map((l) => ({ ...l, unpaidDays: Number(l.unpaidDays) }));
}

/** A month's rules: once confirmed, the copy kept with it (null if it has none); before that, the month's rules from their history. */
export function monthRules(run: { confirmedAt: Date | null; rules: unknown } | null, fresh: () => PayRunRules): PayRunRules | null {
  return run?.confirmedAt ? readPayRunRules(run.rules) : fresh();
}

export type PayTotals = { salary: number; unpaidDays: number; lop: number; toPay: number };

/** The footer: the sum of the lines as shown, so the total always adds up to the rows above it. */
export function payTotals(lines: PayLineView[]): PayTotals {
  return lines.reduce(
    (t, l) => ({ salary: t.salary + l.salary, unpaidDays: t.unpaidDays + l.unpaidDays, lop: t.lop + l.lop, toPay: t.toPay + l.toPay }),
    { salary: 0, unpaidDays: 0, lop: 0, toPay: 0 },
  );
}

// ── Steps ─────────────────────────────────────────────────

/**
 * Where a month's pay is. Derived, never typed: while the month is still
 * running you are reviewing it; once it has ended it is waiting to be
 * confirmed; confirmed, it is waiting to be paid; then it is paid.
 */
export type PayStep = "review" | "confirm" | "pay" | "paid";

export function payStep(run: { confirmedAt: Date | null; paidAt: Date | null } | null, monthEnded: boolean): PayStep {
  if (run?.paidAt) return "paid";
  if (run?.confirmedAt) return "pay";
  return monthEnded ? "confirm" : "review";
}

/** The three steps shown above the table. */
export const PAY_STEPS: { step: Exclude<PayStep, "paid">; label: string }[] = [
  { step: "review", label: "Review" },
  { step: "confirm", label: "Confirm" },
  { step: "pay", label: "Mark paid" },
];

/** Each step is done, the one you're on, or still to come. Once paid, all three are done. */
export function stepState(current: PayStep, step: Exclude<PayStep, "paid">): "done" | "current" | "todo" {
  const order: PayStep[] = ["review", "confirm", "pay", "paid"];
  const at = order.indexOf(current);
  const i = order.indexOf(step);
  return i < at ? "done" : i === at ? "current" : "todo";
}

// ── Saying the rules ──────────────────────────────────────

/** "An unpaid day is the monthly salary ÷ 31, the days in December; a half day is half of one." */
export function rulesWords(month: Date, rules: PayRunRules, past = false): string {
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long" }).format(month);
  const is = past ? "was" : "is";
  const from = rules.lopRule === "working_days" ? `${name}'s working days` : `the days in ${name}`;
  const half =
    rules.halfDayRule === "full" ? `a half day ${past ? "counted" : "counts"} as a whole one` : rules.halfDayRule === "none" ? `a half day ${past ? "cost" : "costs"} nothing` : `a half day ${is} half of one`;
  return `An unpaid day ${is} the monthly salary ÷ ${rules.divisor}, ${from}; ${half}.`;
}
