import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { overlaps, parseLeaveDates } from "./leave";

const today = new Date("2026-12-18T00:00:00Z");
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("asking for leave", () => {
  it("takes a range from today on", () => {
    const r = parseLeaveDates("2026-12-28", "2026-12-29", today);
    assert.ok(r.ok && r.from.toISOString().startsWith("2026-12-28") && r.to.toISOString().startsWith("2026-12-29"));
  });
  it("takes one day when there's no last day", () => {
    const r = parseLeaveDates("2026-12-18", "", today);
    assert.ok(r.ok && r.from.getTime() === r.to.getTime());
  });
  it("refuses a day that has gone", () => assert.equal(parseLeaveDates("2026-12-17", "2026-12-18", today).ok, false));
  it("refuses a range that ends before it starts", () => assert.equal(parseLeaveDates("2026-12-29", "2026-12-28", today).ok, false));
  it("refuses more than 30 days at a time", () => assert.equal(parseLeaveDates("2026-12-20", "2027-01-19", today).ok, false));
  it("refuses something that isn't a date", () => assert.equal(parseLeaveDates("tomorrow", "", today).ok, false));
});

describe("overlapping leave", () => {
  it("sees a shared day", () => assert.ok(overlaps({ from: d("2027-01-02"), to: d("2027-01-03") }, { from: d("2027-01-03"), to: d("2027-01-05") })));
  it("lets back-to-back ranges be", () => assert.ok(!overlaps({ from: d("2027-01-02"), to: d("2027-01-03") }, { from: d("2027-01-04"), to: d("2027-01-05") })));
});
