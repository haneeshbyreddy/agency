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

/** What a job adds to its client's money. Stage events only need the moves into Done. */
export type JobMoneyFacts = {
  stage: Stage;
  parked: boolean;
  agreed: number;
  payments: { amount: number; date: Date }[];
  events: Event[];
};

export type ClientMoney = {
  /** Agreed, across the jobs that aren't parked. */
  billed: number;
  /** Paid, on those same jobs. */
  received: number;
  /** The sum of positive balances on jobs that aren't parked: the client's share of "Due from clients". */
  due: number;
  /** The part of `due` on jobs marked Done more than 30 days ago. */
  overdue: number;
  /** How long the oldest overdue balance has been waiting since Done, in days. Null when nothing is overdue. */
  oldestOverdueDays: number | null;
  /** Jobs that count (not parked). */
  jobs: number;
  /** The latest payment from this client on any job, parked ones included. */
  lastPaid: Date | null;
};

/**
 * One client's money, by the same rules as Home's "Due from clients" (§6):
 * parked jobs don't count, a job's balance counts only when positive, and
 * overdue is a balance on a job marked Done more than 30 days ago.
 */
export function clientMoney(jobs: JobMoneyFacts[], today: Date): ClientMoney {
  const money: ClientMoney = { billed: 0, received: 0, due: 0, overdue: 0, oldestOverdueDays: null, jobs: 0, lastPaid: null };
  for (const job of jobs) {
    for (const p of job.payments) if (!money.lastPaid || p.date > money.lastPaid) money.lastPaid = p.date;
    if (job.parked) continue;
    const paid = job.payments.reduce((sum, p) => sum + p.amount, 0);
    const bal = job.agreed - paid;
    money.jobs += 1;
    money.billed += job.agreed;
    money.received += paid;
    if (bal > 0) money.due += bal;
    if (isOverdue(job.stage, job.events, bal, today)) {
      money.overdue += bal;
      const doneAt = lastMoveInto("done", job.events)!;
      const waited = daysBetween(agencyDateOf(doneAt), today);
      money.oldestOverdueDays = Math.max(money.oldestOverdueDays ?? 0, waited);
    }
  }
  return money;
}
