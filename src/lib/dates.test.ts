import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agencyToday, dueWords, formatClock, formatLongDay } from "./dates";
import { formatRupees } from "./money";

const today = new Date("2026-12-18T00:00:00Z"); // a Friday
const day = (offset: number) => new Date(today.getTime() + offset * 86_400_000);

describe("agency day", () => {
  it("is India's date, not UTC's", () => {
    // 8 pm UTC on the 17th is already 1:30 am on the 18th in India.
    assert.equal(agencyToday(new Date("2026-12-17T20:00:00Z")).toISOString(), "2026-12-18T00:00:00.000Z");
  });
});

describe("due words", () => {
  it("says today", () => assert.equal(dueWords(day(0), today), "due today"));
  it("uses the weekday for the next two weeks", () => assert.equal(dueWords(day(1), today), "due Sat 19"));
  it("uses the date further out", () => assert.equal(dueWords(day(22), today), "due 9 Jan"));
  it("says when it was due once it has passed", () => assert.equal(dueWords(day(-2), today), "was due Wed 16"));
});

describe("formats", () => {
  it("writes the long day", () => assert.equal(formatLongDay(today), "Friday, 18 December"));
  it("writes a morning time plainly", () => assert.equal(formatClock(new Date("2026-12-18T04:12:00Z")), "9:42"));
  it("marks the afternoon", () => assert.equal(formatClock(new Date("2026-12-18T08:35:00Z")), "2:05 pm"));
  it("writes rupees the Indian way", () => assert.equal(formatRupees(310000), "₹3,10,000"));
});
