import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { balance, daysWithClient, isOverdue, lossOfPay, revisionRound } from "./derive";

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
