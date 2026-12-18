import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { balance, clientMoney, daysWithClient, isOverdue, lossOfPay, revisionRound, type JobMoneyFacts } from "./derive";

const today = new Date("2026-12-18T00:00:00Z");
/** A moment n days before `today`, at 3:30 pm in India. */
const ago = (n: number) => new Date(today.getTime() - n * 86_400_000 + 10 * 3_600_000);

describe("balance", () => {
  it("is agreed minus everything paid", () => {
    assert.equal(balance(120000, [{ amount: 60000 }, { amount: 15000 }]), 45000);
  });
  it("is the full amount with no payments", () => {
    assert.equal(balance(28000, []), 28000);
  });
  it("goes negative when overpaid, rather than hiding it", () => {
    assert.equal(balance(10000, [{ amount: 12000 }]), -2000);
  });
});

describe("days with client", () => {
  it("counts from the last move into With client", () => {
    const events = [
      { to: "with_client" as const, at: ago(9) },
      { to: "making" as const, at: ago(7) },
      { to: "with_client" as const, at: ago(3) },
    ];
    assert.equal(daysWithClient(events, today), 3);
  });
  it("is 0 on the day it was sent", () => {
    assert.equal(daysWithClient([{ to: "with_client", at: ago(0) }], today), 0);
  });
  it("uses the agency's calendar day, not UTC", () => {
    // 11:30 pm IST on the 17th is still the 17th in India (18:00 UTC).
    const lateEvening = new Date("2026-12-17T18:00:00Z");
    assert.equal(daysWithClient([{ to: "with_client", at: lateEvening }], today), 1);
  });
});

describe("revision round", () => {
  it("is the number of times the job entered With client", () => {
    const events = [
      { to: "with_client" as const, at: ago(28) },
      { to: "with_client" as const, at: ago(18) },
      { to: "with_client" as const, at: ago(5) },
    ];
    assert.equal(revisionRound(events), 3);
  });
  it("is 0 before it has ever gone to the client", () => {
    assert.equal(revisionRound([]), 0);
  });
});

describe("overdue", () => {
  const done = (n: number) => [{ to: "done" as const, at: ago(n) }];
  it("is a balance on a job marked Done more than 30 days ago", () => {
    assert.equal(isOverdue("done", done(31), 35000, today), true);
  });
  it("is not overdue at exactly 30 days", () => {
    assert.equal(isOverdue("done", done(30), 35000, today), false);
  });
  it("needs a balance", () => {
    assert.equal(isOverdue("done", done(60), 0, today), false);
  });
  it("only applies to Done jobs", () => {
    assert.equal(isOverdue("with_client", done(60), 35000, today), false);
  });
  it("counts from the last time it was marked Done", () => {
    const reopened = [{ to: "done" as const, at: ago(60) }, { to: "done" as const, at: ago(10) }];
    assert.equal(isOverdue("done", reopened, 35000, today), false);
  });
});

describe("loss of pay", () => {
  it("is salary ÷ days in month × unpaid days", () => {
    assert.equal(lossOfPay(36000, 30, 1), 1200);
  });
  it("counts a half day as 0.5", () => {
    assert.equal(lossOfPay(36000, 30, 0.5), 600);
  });
  it("rounds to the rupee", () => {
    assert.equal(lossOfPay(35000, 30, 1), 1167);
  });
});

describe("client money", () => {
  const job = (over: Partial<JobMoneyFacts>): JobMoneyFacts => ({
    stage: "making",
    parked: false,
    agreed: 0,
    payments: [],
    events: [],
    ...over,
  });
  const paid = (amount: number, daysAgo: number) => ({ amount, date: new Date(today.getTime() - daysAgo * 86_400_000) });

  it("adds up billed, received and due across jobs", () => {
    const m = clientMoney(
      [job({ agreed: 85000, payments: [paid(45000, 20), paid(30000, 8)] }), job({ agreed: 35000 })],
      today,
    );
    assert.deepEqual([m.billed, m.received, m.due, m.jobs], [120000, 75000, 45000, 2]);
  });

  it("leaves parked jobs out of the money, but not out of when they last paid", () => {
    const m = clientMoney([job({ agreed: 200000, parked: true, payments: [paid(50000, 3)] }), job({ agreed: 10000 })], today);
    assert.deepEqual([m.billed, m.received, m.due, m.jobs], [10000, 0, 10000, 1]);
    assert.equal(m.lastPaid?.toISOString().slice(0, 10), "2026-12-15");
  });

  it("doesn't let an overpaid job hide another job's balance", () => {
    const m = clientMoney([job({ agreed: 10000, payments: [paid(12000, 1)] }), job({ agreed: 5000 })], today);
    assert.equal(m.due, 5000);
  });

  it("counts a balance as overdue only after 30 days in Done, and says how old it is", () => {
    const m = clientMoney(
      [
        job({ stage: "done", agreed: 85000, payments: [paid(50000, 60)], events: [{ to: "done", at: ago(36) }] }),
        job({ stage: "done", agreed: 70000, payments: [paid(30000, 40)], events: [{ to: "done", at: ago(12) }] }),
      ],
      today,
    );
    assert.deepEqual([m.due, m.overdue, m.oldestOverdueDays], [75000, 35000, 36]);
  });

  it("has nothing overdue and no age when everything is paid", () => {
    const m = clientMoney([job({ stage: "done", agreed: 5000, payments: [paid(5000, 50)], events: [{ to: "done", at: ago(60) }] })], today);
    assert.deepEqual([m.due, m.overdue, m.oldestOverdueDays], [0, 0, null]);
  });
});
