// The rules behind one person's page: what it says about them, what an owner
// may type for a new salary or a leave adjustment, and when a save writes
// nothing or is refused. Pure: no database.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LeaveYear } from "./leaveBalance";
import {
  adjustButtonWords,
  adjustmentLines,
  dayCount,
  handoverHint,
  handoverSentence,
  lastDayHint,
  lastInWords,
  latestStamp,
  leaveHeadline,
  leaveHint,
  leftPercent,
  nextSalaryWords,
  parseAdjustDays,
  parseAdjustReason,
  parseSalary,
  parseStartMonth,
  salaryDecision,
  salaryHeadline,
  salaryLines,
  salaryNow,
  startHint,
  startMonths,
  statusSentence,
  statusWords,
  tagWords,
  workWords,
} from "./person";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
/** A moment at hh:mm in India. */
const ist = (iso: string, hh: number, mm: number) => new Date(day(iso).getTime() + (hh * 60 + mm - 330) * 60_000);
const today = day("2026-12-19");
const ravi = { id: "ravi", name: "Ravi" };
const haneesh = { id: "haneesh", name: "Haneesh" };

const salary = (amount: number, month: string, created: string, by: { id: string; name: string } | null = ravi, note = "") => ({
  id: `${amount}-${month}-${created}`,
  monthlyAmount: amount,
  effectiveMonth: day(`${month}-01`),
  createdAt: day(created),
  createdBy: by,
  note,
});

describe("the top of the page", () => {
  it("tags someone with their role, title and since when", () => {
    assert.equal(tagWords({ role: "staff", title: "Designer", joinedOn: day("2024-03-04"), status: "active", lastWorkingDay: null }, today), "Staff · Designer · since March 2024");
    assert.equal(tagWords({ role: "owner", title: "", joinedOn: day("2015-06-01"), status: "active", lastWorkingDay: null }, today), "Owner · since June 2015");
  });

  it("says when someone invited starts, and the months a closed login covered", () => {
    assert.equal(tagWords({ role: "staff", title: "Video editor", joinedOn: day("2027-01-02"), status: "invited", lastWorkingDay: null }, today), "Staff · Video editor · starts January 2027");
    assert.equal(
      tagWords({ role: "staff", title: "Designer", joinedOn: day("2023-06-01"), status: "closed", lastWorkingDay: day("2026-11-30") }, today),
      "Staff · Designer · June 2023 to November 2026",
    );
  });

  it("reads their last day in from attendance", () => {
    assert.equal(lastInWords({ date: today, markedAt: ist("2026-12-19", 9, 42) }, today), "last in today 9:42");
    assert.equal(lastInWords({ date: today, markedAt: null }, today), "last in today");
    assert.equal(lastInWords({ date: day("2026-12-16"), markedAt: null }, today), "last in Wed 16");
    assert.equal(lastInWords({ date: day("2026-11-03"), markedAt: null }, today), "last in 3 Nov");
    assert.equal(lastInWords(null, today), null);
  });

  it("says what they're on beside the name", () => {
    assert.equal(workWords({ leads: 2, helps: 1, lastIn: "last in today 9:42", joinedOn: day("2024-03-04") }, today), "Leads 2 jobs · helps on 1 · last in today 9:42");
    assert.equal(workWords({ leads: 1, helps: 0, lastIn: null, joinedOn: day("2024-03-04") }, today), "Leads 1 job");
    assert.equal(workWords({ leads: 0, helps: 0, lastIn: null, joinedOn: day("2027-01-02") }, today), "Leads no jobs · starts 2 Jan");
  });

  it("has a sentence only for an invite not used yet or a closed login", () => {
    assert.equal(statusSentence({ name: "Neha", status: "invited" }), "Neha hasn't signed in yet.");
    assert.equal(statusSentence({ name: "Rahul", status: "closed" }), "Rahul's login is closed.");
    assert.equal(statusSentence({ name: "Anjali", status: "active" }), null);
  });

  it("says who closed a login, and when", () => {
    const closed = { status: "closed" as const, invitedAt: null, invitedBy: null, closedAt: ist("2026-11-30", 18, 30), closedBy: "Ravi", lastWorkingDay: day("2026-11-30") };
    assert.equal(statusWords(closed, today), "Closed by Ravi on 30 Nov · last working day 30 Nov");
    assert.equal(statusWords({ ...closed, closedBy: "you" }, today), "Closed by you on 30 Nov · last working day 30 Nov");
    const invited = { status: "invited" as const, invitedAt: ist("2026-12-16", 16, 0), invitedBy: "Ravi", closedAt: null, closedBy: null, lastWorkingDay: null };
    assert.equal(statusWords(invited, today), "Invited by Ravi on 16 Dec");
  });
});

describe("pay", () => {
  const anjali = [salary(45000, "2026-04", "2026-03-28"), salary(40000, "2024-03", "2024-03-04", ravi, "When they joined")];

  it("shows this month's salary and the month it started", () => {
    const now = salaryNow(anjali, today);
    assert.deepEqual(now, { amount: 45000, since: day("2026-04-01"), next: null });
    assert.deepEqual(salaryHeadline(now), { figure: "₹45,000", caption: "a month, since April 2026" });
  });

  it("is not on the pay run with no salary, or a salary of 0, and says when one is coming", () => {
    const neha = [salary(30000, "2027-01", "2026-12-16")];
    const now = salaryNow(neha, today);
    assert.equal(now.amount, null);
    assert.equal(salaryHeadline(now).caption, "Not on the pay run");
    assert.equal(nextSalaryWords(now.next), "Goes to ₹30,000 from January 2027.");
    assert.equal(salaryNow([salary(0, "2026-06", "2026-06-01"), ...anjali], today).amount, null);
    assert.equal(nextSalaryWords(salaryNow([salary(0, "2027-02", "2026-12-18"), ...anjali], today).next), "Comes off the pay run from February 2027.");
  });

  it("writes history newest first, with who and when, and the first entries as when the app started", () => {
    const rows = [salary(36000, "2027-01", "2026-12-19", haneesh), ...anjali, salary(28000, "2023-01", "2023-01-01", null)];
    const lines = salaryLines(rows, "ravi", today);
    assert.deepEqual(
      lines.map((l) => `${l.lead} ${l.rest} · ${l.who}`),
      [
        "₹36,000 from January 2027 · Haneesh on 19 Dec",
        "₹45,000 from April 2026 · you on 28 Mar",
        "₹40,000 from March 2024 · you on 4 Mar 2024 · When they joined",
        "₹28,000 from January 2023 · When the app started",
      ],
    );
  });

  it("says a line was replaced when a later change starts the same month", () => {
    const lines = salaryLines([salary(46000, "2026-04", "2026-03-29"), salary(45000, "2026-04", "2026-03-28")], "x", today);
    assert.equal(lines[0].who, "Ravi on 29 Mar");
    assert.equal(lines[1].who, "Ravi on 28 Mar · replaced by a later change");
  });

  it("offers the first open month and the eleven after it, never a confirmed one", () => {
    const months = startMonths(day("2026-12-01"));
    assert.equal(months.length, 12);
    assert.deepEqual(months[0], { value: "2026-12", label: "December 2026" });
    assert.deepEqual(months[11], { value: "2027-11", label: "November 2027" });
    assert.deepEqual(parseStartMonth("2027-01", day("2026-12-01")), { ok: true, value: day("2027-01-01") });
    assert.equal(parseStartMonth("2026-11", day("2026-12-01")).ok, false);
    assert.equal(parseStartMonth("2027-12", day("2026-12-01")).ok, false);
    assert.equal(parseStartMonth("december", day("2026-12-01")).ok, false);
  });

  it("takes whole rupees the way people write them, and 0", () => {
    assert.deepEqual(parseSalary("₹36,000"), { ok: true, value: 36000 });
    assert.deepEqual(parseSalary("0"), { ok: true, value: 0 });
    assert.deepEqual(parseSalary("36000.50"), { ok: false, reason: "Write the salary in whole rupees." });
    assert.deepEqual(parseSalary("-5000"), { ok: false, reason: "Write the salary in whole rupees." });
    assert.equal(parseSalary("  ").ok, false);
  });

  it("explains the month a new salary starts from", () => {
    assert.equal(
      startHint(day("2026-12-01"), day("2026-12-01"), anjali, "Anjali"),
      "December's pay run is still open, so the new salary counts from December. Confirmed months never change.",
    );
    assert.equal(startHint(day("2027-02-01"), day("2026-12-01"), anjali, "Anjali"), "The new salary counts from February 2027. Until then it stays at ₹45,000.");
    assert.equal(startHint(day("2027-02-01"), day("2026-12-01"), [], "Neha"), "The new salary counts from February 2027. Until then Neha isn't on the pay run.");
  });

  it("writes nothing when the month's salary wouldn't change, and refuses a stale form", () => {
    const was = latestStamp(anjali);
    assert.equal(was, day("2026-03-28").toISOString());
    assert.equal(salaryDecision(anjali, { amount: 45000, month: day("2027-01-01") }, was), "same");
    assert.equal(salaryDecision(anjali, { amount: 48000, month: day("2027-01-01") }, was), "write");
    assert.equal(salaryDecision(anjali, { amount: 48000, month: day("2027-01-01") }, day("2024-03-04").toISOString()), "conflict");
    // Nobody on the pay run yet: 0 changes nothing, the first salary writes.
    assert.equal(salaryDecision([], { amount: 0, month: day("2026-12-01") }, ""), "same");
    assert.equal(salaryDecision([], { amount: 20000, month: day("2026-12-01") }, ""), "write");
  });
});

describe("paid leave", () => {
  const year = (y: Partial<LeaveYear>): LeaveYear => ({ year: 2026, entitlement: 12, carried: 0, adjustments: 0, taken: 5, booked: 0, left: 7, total: 12, ...y });

  it("says what's left of the year's days, and what was taken and booked", () => {
    assert.deepEqual(leaveHeadline(year({})), { figure: "7 of 12", caption: "days left · 5 taken" });
    assert.deepEqual(leaveHeadline(year({ taken: 2, booked: 2, left: 8 })), { figure: "8 of 12", caption: "days left · 2 taken · 2 booked" });
    assert.deepEqual(leaveHeadline(year({ total: 3, left: 1, taken: 1.5, booked: 0.5 })).figure, "1 of 3");
    assert.equal(leaveHeadline(year({ total: 3, left: 1 })).caption.startsWith("day left"), true);
    assert.equal(leftPercent(year({})), 58);
    assert.equal(leftPercent(year({ left: -1 })), 0);
    assert.equal(leftPercent(year({ total: 0, left: 0 })), 0);
  });

  it("says where the days come from: the agency's rule, a share for someone new, and what carried over", () => {
    assert.equal(leaveHint(year({}), 12, { name: "Anjali", joinedOn: day("2024-03-04") }), "12 a year comes from Agency settings. Someone who joins mid-year gets a share.");
    assert.equal(
      leaveHint(year({ entitlement: 2, total: 2 }), 12, { name: "Pooja", joinedOn: day("2026-11-02") }),
      "12 a year comes from Agency settings. Pooja joined in November, so 2026's share is 2.",
    );
    assert.equal(leaveHint(year({ entitlement: 0, total: 0 }), 12, { name: "Neha", joinedOn: day("2027-01-02") }), "Neha starts in 2027, so paid leave starts then.");
    assert.match(leaveHint(year({ carried: 1.5 }), 12, { name: "Anjali", joinedOn: day("2024-03-04") }), /1\.5 days carried over from 2025\.$/);
  });

  it("counts days in halves, added or taken away", () => {
    assert.deepEqual(parseAdjustDays("1.5", "add"), { ok: true, value: 1.5 });
    assert.deepEqual(parseAdjustDays("0,5", "take"), { ok: true, value: -0.5 });
    assert.equal(parseAdjustDays("1.25", "add").ok, false);
    assert.equal(parseAdjustDays("0", "add").ok, false);
    assert.equal(parseAdjustDays("-2", "add").ok, false);
    assert.equal(parseAdjustDays("61", "add").ok, false);
    assert.equal(parseAdjustDays("", "add").ok, false);
    assert.equal(dayCount(0.5), "half a day");
    assert.equal(dayCount(-1), "1 day");
    assert.equal(dayCount(2.5), "2.5 days");
    assert.equal(adjustButtonWords("1.5", "add"), "Add 1.5 days");
    assert.equal(adjustButtonWords("0.5", "take"), "Take away half a day");
    assert.equal(adjustButtonWords("", "take"), "Take away days");
  });

  it("needs a reason", () => {
    assert.deepEqual(parseAdjustReason("  Worked   the Diwali shoot "), { ok: true, value: "Worked the Diwali shoot" });
    assert.equal(parseAdjustReason("   ").ok, false);
    assert.equal(parseAdjustReason("x".repeat(121)).ok, false);
  });

  it("writes each adjustment as a line with why, who and when", () => {
    const lines = adjustmentLines(
      [
        { id: "a", days: -0.5, reason: "Counted twice", createdAt: day("2026-12-18"), createdBy: haneesh },
        { id: "b", days: 1, reason: "Worked the Diwali weekend shoot", createdAt: day("2026-11-29"), createdBy: ravi },
      ],
      "ravi",
      today,
    );
    assert.deepEqual(
      lines.map((l) => `${l.lead} ${l.rest} · ${l.who}`),
      ["Took away half a day · Counted twice · Haneesh on 18 Dec", "Added 1 day · Worked the Diwali weekend shoot · you on 29 Nov"],
    );
  });
});

describe("closing a login", () => {
  const leads = [
    { id: "a", title: "Admissions brochure" },
    { id: "m", title: "Menu redesign" },
  ];

  it("says what has to happen first", () => {
    assert.equal(
      handoverSentence("Anjali", 2, 1),
      "Anjali leads 2 jobs that are still moving. Pick who takes each one. Anjali also helps on 1 job and comes off it.",
    );
    assert.equal(handoverSentence("Neha", 0, 0), "Neha leads no jobs that are still moving, so there is nothing to hand over.");
  });

  it("waits for a lead on every moving job, naming the first one without", () => {
    assert.equal(handoverHint(leads, {}), "Pick a lead for Admissions brochure first.");
    assert.equal(handoverHint(leads, { a: "meera" }), "Pick a lead for Menu redesign first.");
    assert.equal(handoverHint(leads, { a: "meera", m: "ravi" }), null);
    assert.equal(handoverHint([], {}), null);
  });

  it("says what the last working day does to their pay", () => {
    assert.equal(lastDayHint("Anjali", day("2026-12-31")), "Anjali's December pay counts days up to here. After it, Anjali leaves the pay run.");
  });
});

describe("a closed login and an owner's tag", () => {
  it("says a closed login was paid up to its last working day", () => {
    const now = salaryNow([salary(40000, "2023-06", "2023-06-01")], today);
    assert.deepEqual(salaryHeadline(now, { lastWorkingDay: day("2026-11-30"), today }), { figure: "₹40,000", caption: "a month, until 30 Nov" });
  });

  it("doesn't say Owner twice", () => {
    assert.equal(tagWords({ role: "owner", title: "Owner", joinedOn: day("2015-06-01"), status: "active", lastWorkingDay: null }, today), "Owner · since June 2015");
  });
});
