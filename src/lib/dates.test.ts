import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { agencyToday, dueWords, formatClock, formatDayMonth, formatDayRange, formatLongDay } from "./dates";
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

describe("short months", () => {
  it("always uses three letters, September included", () => assert.equal(formatDayMonth(new Date("2026-09-29T00:00:00Z")), "29 Sep"));
});

describe("day ranges", () => {
  it("names the month once inside one month", () => assert.equal(formatDayRange(day(15), day(16)), "2 to 3 Jan"));
  it("names both months across a month end", () => assert.equal(formatDayRange(day(13), day(15)), "31 Dec to 2 Jan"));
  it("is just the day for one day", () => assert.equal(formatDayRange(day(1), day(1)), "19 Dec"));
});

describe("when something happened", () => {
  const now = new Date("2026-12-19T10:00:00Z"); // 3:30 pm in India
  it("reads like a person says it", async () => {
    const { agoWords } = await import("./dates");
    assert.equal(agoWords(new Date("2026-12-19T09:59:40Z"), now), "just now");
    assert.equal(agoWords(new Date("2026-12-19T09:58:50Z"), now), "a minute ago");
    assert.equal(agoWords(new Date("2026-12-19T09:48:00Z"), now), "12 minutes ago");
    assert.equal(agoWords(new Date("2026-12-19T04:12:00Z"), now), "at 9:42");
    assert.equal(agoWords(new Date("2026-12-18T12:00:00Z"), now), "yesterday");
    assert.equal(agoWords(new Date("2026-11-03T12:00:00Z"), now), "on 3 Nov");
  });
});
