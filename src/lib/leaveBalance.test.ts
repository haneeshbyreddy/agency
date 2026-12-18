import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { entitlementFor, leaveBalance, paidLeaveDays, type LeaveFacts } from "./leaveBalance";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const notSunday = (date: Date) => date.getUTCDay() !== 0;

const facts = (over: Partial<LeaveFacts> = {}): LeaveFacts => ({
  joinedOn: d("2024-03-04"),
  leaveDays: new Set(),
  adjustments: [],
  perYear: () => 12,
  carryCap: () => 0,
  firstYear: 2026,
  ...over,
});

describe("a year's paid leave", () => {
  it("is the agency's yearly days for someone here all year", () => {
    assert.equal(entitlementFor(2026, 12, d("2024-03-04")), 12);
  });
  it("is a share by months for someone who joined that year, counting the month they joined", () => {
    assert.equal(entitlementFor(2026, 12, d("2026-11-02")), 2);
    assert.equal(entitlementFor(2026, 12, d("2026-10-15")), 3);
    assert.equal(entitlementFor(2026, 10, d("2026-07-01")), 5);
    assert.equal(entitlementFor(2026, 12, d("2026-02-01")), 11);
  });
  it("rounds a share to half days", () => {
    assert.equal(entitlementFor(2026, 10, d("2026-11-01")), 1.5);
  });
  it("is nothing before they joined", () => {
    assert.equal(entitlementFor(2025, 12, d("2026-11-02")), 0);
  });
});

describe("what's left", () => {
  const today = d("2026-12-19");
  it("takes away days taken and days already booked", () => {
    const days = new Set(["2026-11-10", "2026-11-11", "2026-12-29", "2026-12-30"]);
    const b = leaveBalance(2026, today, facts({ leaveDays: days }));
    assert.equal(b.taken, 2);
    assert.equal(b.booked, 2);
    assert.equal(b.left, 8);
    assert.equal(b.total, 12);
  });
  it("adds an owner's adjustments, halves included, and only for their year", () => {
    const b = leaveBalance(2026, today, facts({ adjustments: [{ year: 2026, days: 1.5 }, { year: 2025, days: 4 }] }));
    assert.equal(b.adjustments, 1.5);
    assert.equal(b.left, 13.5);
  });
  it("counts other years' leave in their own year", () => {
    const b = leaveBalance(2026, today, facts({ leaveDays: new Set(["2025-12-30", "2027-01-02"]) }));
    assert.equal(b.taken, 0);
    assert.equal(b.booked, 0);
  });
  it("lets unused days lapse when the rule says so", () => {
    const b = leaveBalance(2027, d("2027-01-10"), facts({ firstYear: 2026 }));
    assert.equal(b.carried, 0);
    assert.equal(b.total, 12);
  });
  it("carries unused days over, up to the cap", () => {
    const days = new Set(["2026-06-01", "2026-06-02"]); // 10 unused at the end of 2026
    const b = leaveBalance(2027, d("2027-01-10"), facts({ leaveDays: days, carryCap: () => 6, firstYear: 2026 }));
    assert.equal(b.carried, 6);
    assert.equal(b.total, 18);
  });
  it("carries nothing into a year when last year is before the records start", () => {
    const b = leaveBalance(2026, today, facts({ carryCap: () => 6, firstYear: 2026 }));
    assert.equal(b.carried, 0);
  });
  it("gives a mid-year joiner their share", () => {
    const b = leaveBalance(2026, today, facts({ joinedOn: d("2026-11-02"), leaveDays: new Set(["2026-12-19", "2026-12-21"]) }));
    assert.equal(b.entitlement, 2);
    assert.equal(b.taken, 1);
    assert.equal(b.booked, 1);
    assert.equal(b.left, 0);
  });
});

describe("which days count as paid leave", () => {
  it("counts approved days and leave marks, only on working days", () => {
    const days = paidLeaveDays(
      [{ date: d("2026-11-10"), status: "leave" }],
      [{ from: d("2026-12-26"), to: d("2026-12-28") }], // Sat, Sun, Mon
      notSunday,
    );
    assert.deepEqual([...days].sort(), ["2026-11-10", "2026-12-26", "2026-12-28"]);
  });
  it("lets a mark win over approved leave", () => {
    const days = paidLeaveDays([{ date: d("2026-12-28"), status: "in" }], [{ from: d("2026-12-28"), to: d("2026-12-29") }], notSunday);
    assert.deepEqual([...days], ["2026-12-29"]);
  });
  it("doesn't count a holiday inside someone's leave", () => {
    const working = (date: Date) => notSunday(date) && date.toISOString().slice(0, 10) !== "2026-12-25";
    const days = paidLeaveDays([], [{ from: d("2026-12-24"), to: d("2026-12-26") }], working);
    assert.deepEqual([...days].sort(), ["2026-12-24", "2026-12-26"]);
  });
});
