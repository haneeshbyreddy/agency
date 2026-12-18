import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { payLine, payStep, payTotals, stepState, unpaidDays } from "./payrun";

const person = (name: string, salary: number) => ({ personId: `person-${name.toLowerCase()}`, name, salary });

describe("unpaid days", () => {
  it("counts an absent day as one", () => {
    assert.equal(unpaidDays([{ status: "in" }, { status: "absent" }, { status: "absent" }]), 2);
  });
  it("counts a half day as half", () => {
    assert.equal(unpaidDays([{ status: "half" }, { status: "absent" }, { status: "half" }, { status: "half" }]), 2.5);
  });
  it("never counts paid leave or a day in", () => {
    assert.equal(unpaidDays([{ status: "leave" }, { status: "leave" }, { status: "in" }]), 0);
  });
  it("is zero with no marks: a day with no mark is not unpaid", () => {
    assert.equal(unpaidDays([]), 0);
  });
});

describe("a pay line", () => {
  // The design's own figures: December has 31 days.
  it("takes one day's pay per unpaid day", () => {
    const line = payLine(person("Karthik", 38000), 1, 31);
    assert.equal(line.lop, 1226);
    assert.equal(line.toPay, 36774);
  });
  it("rounds loss of pay to the nearest rupee", () => {
    assert.equal(payLine(person("Imran", 35000), 2, 31).toPay, 32742);
  });
  it("takes half a day's pay for a half day", () => {
    const line = payLine(person("Meera", 26000), 0.5, 31);
    assert.equal(line.lop, 419);
    assert.equal(line.toPay, 25581);
  });
  it("pays the whole salary with nothing unpaid", () => {
    const line = payLine(person("Anjali", 32000), 0, 31);
    assert.deepEqual([line.lop, line.toPay], [0, 32000]);
  });
  it("divides by the days in that month", () => {
    assert.equal(payLine(person("Divya", 30000), 1, 30).lop, 1000);
  });
  it("never takes more than the salary", () => {
    assert.equal(payLine(person("Pooja", 15000), 40, 31).toPay, 0);
  });
});

describe("pay totals", () => {
  it("add up the lines as shown, so the footer matches the rows", () => {
    const lines = [payLine(person("Karthik", 38000), 1, 31), payLine(person("Imran", 35000), 2, 31), payLine(person("Meera", 26000), 0.5, 31)];
    assert.deepEqual(payTotals(lines), { salary: 99000, unpaidDays: 3.5, lop: 1226 + 2258 + 419, toPay: 36774 + 32742 + 25581 });
  });
  it("are zero for an empty run", () => {
    assert.deepEqual(payTotals([]), { salary: 0, unpaidDays: 0, lop: 0, toPay: 0 });
  });
});

describe("pay steps", () => {
  const at = new Date("2026-12-31T12:30:00Z");
  it("is review while the month is running", () => {
    assert.equal(payStep(null, false), "review");
  });
  it("waits to be confirmed once the month has ended", () => {
    assert.equal(payStep(null, true), "confirm");
  });
  it("waits to be paid once confirmed", () => {
    assert.equal(payStep({ confirmedAt: at, paidAt: null }, false), "pay");
  });
  it("is paid once marked paid", () => {
    assert.equal(payStep({ confirmedAt: at, paidAt: at }, true), "paid");
  });
  it("marks earlier steps done and later ones still to come", () => {
    assert.deepEqual(
      (["review", "confirm", "pay"] as const).map((s) => stepState("confirm", s)),
      ["done", "current", "todo"],
    );
  });
  it("marks every step done once paid", () => {
    assert.deepEqual(
      (["review", "confirm", "pay"] as const).map((s) => stepState("paid", s)),
      ["done", "done", "done"],
    );
  });
});
