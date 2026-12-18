// The monthly pay run on Office: salary, unpaid days, loss of pay, to pay.
// Pure maths, tested on its own. No statutory payroll (CLAUDE.md §7): PF, ESI
// and TDS stay with the accountant.

import type { Mark } from "./attendance";
import { lossOfPay } from "./derive";

/** Unpaid days = absent days plus half of each half day. Approved leave is paid; a day with no mark is not unpaid. */
export function unpaidDays(marks: { status: Mark }[]): number {
  return marks.reduce((n, m) => n + (m.status === "absent" ? 1 : m.status === "half" ? 0.5 : 0), 0);
}

export type PayLineView = {
  personId: string;
  name: string;
  salary: number;
  unpaidDays: number;
  /** Loss of pay, in whole rupees. */
  lop: number;
  toPay: number;
};

/** One person's line. Loss of pay = salary ÷ days in the month × unpaid days, to the nearest rupee. */
export function payLine(person: { personId: string; name: string; salary: number }, unpaid: number, days: number): PayLineView {
  const lop = Math.min(person.salary, lossOfPay(person.salary, days, unpaid));
  return { ...person, unpaidDays: unpaid, lop, toPay: person.salary - lop };
}

export type PayTotals = { salary: number; unpaidDays: number; lop: number; toPay: number };

/** The footer: the sum of the lines as shown, so the total always adds up to the rows above it. */
export function payTotals(lines: PayLineView[]): PayTotals {
  return lines.reduce(
    (t, l) => ({ salary: t.salary + l.salary, unpaidDays: t.unpaidDays + l.unpaidDays, lop: t.lop + l.lop, toPay: t.toPay + l.toPay }),
    { salary: 0, unpaidDays: 0, lop: 0, toPay: 0 },
  );
}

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
