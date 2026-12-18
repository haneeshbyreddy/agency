// Derived values from CLAUDE.md §6. These are computed, never typed in.

import type { Stage } from "@/generated/prisma/enums";
import { agencyDateOf, daysBetween } from "./dates";

type Event = { to: Stage; at: Date };

/** Balance = agreed − sum of payments. */
export function balance(agreed: number, payments: { amount: number }[]): number {
  return agreed - payments.reduce((sum, p) => sum + p.amount, 0);
}

function lastMoveInto(stage: Stage, events: Event[]): Date | null {
  let last: Date | null = null;
  for (const e of events) if (e.to === stage && (!last || e.at > last)) last = e.at;
  return last;
}

/** Days with client = time since the last move into With client. */
export function daysWithClient(events: Event[], today: Date): number {
  const sent = lastMoveInto("with_client", events);
  return sent ? Math.max(0, daysBetween(agencyDateOf(sent), today)) : 0;
}

/** Revision round = number of times the job entered With client. */
export function revisionRound(events: Event[]): number {
  return events.filter((e) => e.to === "with_client").length;
}

export const OVERDUE_AFTER_DAYS = 30;

/** Overdue = a balance on a job marked Done more than 30 days ago. */
export function isOverdue(stage: Stage, events: Event[], bal: number, today: Date): boolean {
  if (stage !== "done" || bal <= 0) return false;
  const doneAt = lastMoveInto("done", events);
  return !!doneAt && daysBetween(agencyDateOf(doneAt), today) > OVERDUE_AFTER_DAYS;
}

/** Loss of pay = salary ÷ days in month × unpaid days (a half day is 0.5). */
export function lossOfPay(salary: number, daysInMonth: number, unpaidDays: number): number {
  return Math.round((salary / daysInMonth) * unpaidDays);
}
