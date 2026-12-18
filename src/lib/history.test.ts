import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  firstOpenMonth,
  halfDayCost,
  isWorkingDay,
  lopDivisor,
  readRule,
  rulesFor,
  salaryFor,
  STARTING_RULES,
  workingDaysIn,
  writeRule,
  type SettingEntry,
} from "./history";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string) => new Date(`${iso}T10:00:00Z`);

describe("salary for a month", () => {
  const history = [
    { monthlyAmount: 28000, effectiveMonth: d("2024-03-01"), createdAt: at("2024-03-04") },
    { monthlyAmount: 32000, effectiveMonth: d("2026-04-01"), createdAt: at("2026-03-28") },
  ];
  it("is the latest change on or before the month", () => {
    assert.equal(salaryFor(history, d("2026-03-01")), 28000);
    assert.equal(salaryFor(history, d("2026-04-01")), 32000);
    assert.equal(salaryFor(history, d("2026-12-15")), 32000);
  });
  it("is nothing before the first change: not on the pay run", () => {
    assert.equal(salaryFor(history, d("2024-02-01")), null);
    assert.equal(salaryFor([], d("2026-12-01")), null);
  });
  it("lets a later correction to the same month win", () => {
    const fixed = [...history, { monthlyAmount: 33000, effectiveMonth: d("2026-04-01"), createdAt: at("2026-04-02") }];
    assert.equal(salaryFor(fixed, d("2026-05-01")), 33000);
  });
  it("takes someone off the run from a month with 0", () => {
    const off = [...history, { monthlyAmount: 0, effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-19") }];
    assert.equal(salaryFor(off, d("2026-12-01")), 32000);
    assert.equal(salaryFor(off, d("2027-01-01")), null);
  });
});

describe("rules for a month", () => {
  const log: SettingEntry[] = [
    { key: "lopRule", newValue: "calendar_days", effectiveMonth: d("2026-11-01"), createdAt: at("2026-11-01") },
    { key: "workingDays", newValue: "1,2,3,4,5,6", effectiveMonth: d("2026-11-01"), createdAt: at("2026-11-01") },
    { key: "workingDays", newValue: "1,2,3,4,5", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-02") },
    { key: "lopRule", newValue: "working_days", effectiveMonth: d("2026-12-01"), createdAt: at("2026-12-10") },
    { key: "name", newValue: "Studio Kite", effectiveMonth: null, createdAt: at("2026-12-11") },
  ];
  it("reads each rule as it stood that month", () => {
    const nov = rulesFor(log, d("2026-11-01"));
    assert.equal(nov.lopRule, "calendar_days");
    assert.deepEqual(nov.workingDays, [1, 2, 3, 4, 5, 6]);
    const dec = rulesFor(log, d("2026-12-01"));
    assert.equal(dec.lopRule, "working_days");
    assert.deepEqual(dec.workingDays, [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(rulesFor(log, d("2027-02-01")).workingDays, [1, 2, 3, 4, 5]);
  });
  it("applies a name change at once, whatever the month", () => {
    assert.equal(rulesFor(log, d("2026-11-01")).name, "Studio Kite");
  });
  it("with no month, gives the rules as they stand after the last change", () => {
    assert.deepEqual(rulesFor(log, null).workingDays, [1, 2, 3, 4, 5]);
  });
  it("keeps the starting value for a rule never set", () => {
    assert.equal(rulesFor([], d("2026-12-01")).paidLeaveDaysPerYear, STARTING_RULES.paidLeaveDaysPerYear);
  });
  it("ignores a value it can't read", () => {
    assert.equal(rulesFor([{ key: "lopRule", newValue: "hourly", effectiveMonth: d("2026-12-01"), createdAt: at("2026-12-01") }], d("2026-12-01")).lopRule, "calendar_days");
  });
  it("writes and reads every rule the same way", () => {
    for (const key of Object.keys(STARTING_RULES) as (keyof typeof STARTING_RULES)[]) {
      assert.deepEqual(readRule(key, writeRule(key, STARTING_RULES[key])), STARTING_RULES[key]);
    }
    assert.equal(writeRule("workingDays", [6, 1, 3]), "1,3,6");
  });
});

describe("working days and loss of pay", () => {
  const monToSat = { workingDays: [1, 2, 3, 4, 5, 6] };
  const christmas = new Set(["2026-12-25"]);
  it("counts the working weekdays less holidays", () => {
    // December 2026: 31 days, 4 Sundays, Christmas on a Friday.
    assert.equal(workingDaysIn(d("2026-12-01"), monToSat, new Set()).length, 27);
    assert.equal(workingDaysIn(d("2026-12-01"), monToSat, christmas).length, 26);
    assert.equal(isWorkingDay(d("2026-12-25"), monToSat, christmas), false);
    assert.equal(isWorkingDay(d("2026-12-26"), monToSat, christmas), true);
    assert.equal(isWorkingDay(d("2026-12-26"), { workingDays: [1, 2, 3, 4, 5] }, christmas), false);
  });
  it("divides by the days in the month, or by its working days", () => {
    assert.equal(lopDivisor(d("2026-12-01"), { ...monToSat, lopRule: "calendar_days" }, christmas), 31);
    assert.equal(lopDivisor(d("2026-12-01"), { ...monToSat, lopRule: "working_days" }, christmas), 26);
    assert.equal(lopDivisor(d("2026-02-01"), { ...monToSat, lopRule: "calendar_days" }, new Set()), 28);
  });
  it("costs a half day by the agency's rule", () => {
    assert.equal(halfDayCost("half"), 0.5);
    assert.equal(halfDayCost("full"), 1);
    assert.equal(halfDayCost("none"), 0);
  });
});

describe("the first open month", () => {
  const today = d("2026-12-19");
  it("is the month after the last confirmed one", () => {
    assert.deepEqual(firstOpenMonth([d("2026-11-01")], d("2026-11-01"), today), d("2026-12-01"));
  });
  it("is an earlier month still waiting to be confirmed", () => {
    assert.deepEqual(firstOpenMonth([], d("2026-11-01"), today), d("2026-11-01"));
  });
  it("is this month when there is no data yet", () => {
    assert.deepEqual(firstOpenMonth([], null, today), d("2026-12-01"));
  });
});
