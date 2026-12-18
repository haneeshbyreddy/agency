import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addMonths,
  dayName,
  dayOffWords,
  daysInMonth,
  daysWord,
  dueAround,
  gridRow,
  halves,
  lastDayOf,
  leaveHelp,
  leaveLength,
  leaveSoFarWords,
  monthDays,
  monthEnd,
  monthKey,
  monthLabel,
  offWords,
  parseMonthKey,
  stintNote,
  summarise,
  unmarkedDays,
  withAgencyIn,
  withAgencyOn,
  type MonthCalendar,
} from "./attendance";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const december = d("2026-12-01");
const november = d("2026-11-01");
const today = d("2026-12-18"); // a Friday

/** Monday to Saturday, Christmas off, a half day costing half. */
const calendar: MonthCalendar = { workingDays: [1, 2, 3, 4, 5, 6], holidays: new Map([["2026-12-25", "Christmas"]]), halfDayCost: 0.5 };
const always = { joinedOn: d("2020-01-01"), lastDay: null };

describe("months", () => {
  it("reads a month from the address", () => {
    assert.deepEqual(parseMonthKey("2026-11"), d("2026-11-01"));
  });
  it("refuses anything that isn't a month", () => {
    for (const bad of ["2026-13", "2026-00", "2026-1", "november", "", "2026-11-02"]) assert.equal(parseMonthKey(bad), null, bad);
  });
  it("writes a month back the same way", () => {
    assert.equal(monthKey(december), "2026-12");
  });
  it("knows how long each month is, and its last day", () => {
    assert.deepEqual([daysInMonth(december), daysInMonth(november), daysInMonth(d("2028-02-01"))], [31, 30, 29]);
    assert.deepEqual(monthEnd(november), d("2026-11-30"));
  });
  it("steps across a year", () => {
    assert.equal(monthKey(addMonths(december, 1)), "2027-01");
    assert.equal(monthKey(addMonths(d("2027-01-01"), -1)), "2026-12");
  });
  it("names a month and a day", () => {
    assert.equal(monthLabel(december), "December 2026");
    assert.equal(dayName(d("2026-12-09")), "Wed 9 Dec");
  });
  it("lists the days, striping days off and holidays, and marks today", () => {
    const days = monthDays(december, today, calendar);
    assert.equal(days.length, 31);
    assert.deepEqual(days.filter((x) => x.off).map((x) => x.day), [6, 13, 20, 25, 27]);
    assert.deepEqual(days.filter((x) => x.today).map((x) => x.day), [18]);
    assert.equal(days[24].title, "Fri 25 Dec: Christmas, a holiday");
    assert.equal(days[5].title, "Sun 6 Dec: Day off");
    assert.equal(days[0].title, null);
  });
  it("follows the month's working week", () => {
    const fiveDays = monthDays(december, today, { ...calendar, workingDays: [1, 2, 3, 4, 5] });
    assert.deepEqual(fiveDays.filter((x) => x.off).map((x) => x.day), [5, 6, 12, 13, 19, 20, 25, 26, 27]);
  });
});

describe("halves", () => {
  it("writes half days as ½, never as decimals", () => {
    assert.deepEqual([0, 0.5, 1, 15.5, 3].map(halves), ["0", "½", "1", "15½", "3"]);
  });
  it("says days", () => {
    assert.deepEqual([0.5, 1, 2, 6.5].map(daysWord), ["½ day", "1 day", "2 days", "6½ days"]);
  });
});

describe("days off", () => {
  it("says why a day is off, or nothing for a working day", () => {
    assert.equal(dayOffWords(d("2026-12-25"), calendar), "Christmas, a holiday");
    assert.equal(dayOffWords(d("2026-12-06"), calendar), "Day off");
    assert.equal(dayOffWords(d("2026-12-07"), calendar), null);
  });
  it("names the striped days in the legend by the working week", () => {
    assert.equal(offWords({ workingDays: [1, 2, 3, 4, 5, 6] }, false), "Sunday");
    assert.equal(offWords({ workingDays: [1, 2, 3, 4, 5, 6] }, true), "Sunday or holiday");
    assert.equal(offWords({ workingDays: [1, 2, 3, 4, 5] }, true), "Weekend or holiday");
    assert.equal(offWords({ workingDays: [1, 2, 3, 4] }, false), "Day off");
  });
});

describe("with the agency", () => {
  const pooja = { joinedOn: d("2026-11-02"), lastDay: null };
  const rahul = { joinedOn: d("2023-06-01"), lastDay: d("2026-11-30") };
  const neha = { joinedOn: d("2027-01-02"), lastDay: null };

  it("from the day they joined", () => {
    assert.equal(withAgencyOn(d("2026-11-01"), pooja), false);
    assert.equal(withAgencyOn(d("2026-11-02"), pooja), true);
  });
  it("to their last day", () => {
    assert.equal(withAgencyOn(d("2026-11-30"), rahul), true);
    assert.equal(withAgencyOn(d("2026-12-01"), rahul), false);
  });
  it("for a month: anyone there on any day of it", () => {
    assert.deepEqual(
      [pooja, rahul, neha].map((p) => [withAgencyIn(november, p), withAgencyIn(december, p)]),
      [
        [true, true],
        [true, false],
        [false, false],
      ],
    );
  });
  it("takes a last day only from a closed login: the last working day given, or the day it was closed", () => {
    const closedAt = new Date("2026-12-12T13:00:00Z"); // 6:30 pm in India
    assert.equal(lastDayOf({ status: "active", lastWorkingDay: null, closedAt: null }), null);
    assert.deepEqual(lastDayOf({ status: "closed", lastWorkingDay: d("2026-11-30"), closedAt }), d("2026-11-30"));
    assert.deepEqual(lastDayOf({ status: "closed", lastWorkingDay: null, closedAt }), d("2026-12-12"));
  });
  it("says so beside someone there for part of the month", () => {
    assert.equal(stintNote(december, { joinedOn: d("2026-12-14"), lastDay: null }), "Joined 14 Dec");
    assert.equal(stintNote(december, { joinedOn: d("2023-06-01"), lastDay: d("2026-12-12") }), "Last day 12 Dec");
    assert.equal(stintNote(december, { joinedOn: d("2026-12-02"), lastDay: d("2026-12-20") }), "Joined 2 Dec, last day 20 Dec");
    assert.equal(stintNote(november, rahul), null);
    assert.equal(stintNote(december, { joinedOn: december, lastDay: null }), null);
  });
});

describe("a person's month on the grid", () => {
  const meera = { id: "person-meera", name: "Meera", ...always };
  const marks = [
    { date: d("2026-12-01"), status: "in" as const },
    { date: d("2026-12-02"), status: "half" as const },
    { date: d("2026-12-03"), status: "absent" as const },
    { date: d("2026-12-04"), status: "leave" as const },
  ];
  const approved = [{ from: d("2026-12-19"), to: d("2026-12-21") }];
  const row = gridRow(meera, december, marks, approved, today, false, calendar);
  const cell = (day: number) => row.cells[day - 1];

  it("shows each mark as marked", () => {
    assert.deepEqual([1, 2, 3, 4].map((n) => cell(n).kind), ["in", "half", "absent", "leave"]);
  });
  it("leaves a working day with no mark as no mark", () => {
    assert.equal(cell(5).kind, "none");
  });
  it("shows days off as days off, even inside approved leave", () => {
    assert.equal(cell(6).kind, "off");
    assert.equal(cell(20).kind, "off");
  });
  it("shows a holiday as a holiday, named", () => {
    assert.equal(cell(25).kind, "holiday");
    assert.equal(cell(25).label, "Meera, Fri 25 Dec: Christmas, a holiday");
  });
  it("never shows a mark on a day off or a holiday, and never counts it", () => {
    const marked = gridRow(meera, december, [{ date: d("2026-12-06"), status: "absent" }, { date: d("2026-12-25"), status: "absent" }], [], today, false, calendar);
    assert.deepEqual([marked.cells[5].kind, marked.cells[24].kind], ["off", "holiday"]);
    assert.equal(marked.summary.unpaid, 0);
  });
  it("follows the month's working week: a Saturday is off under Monday to Friday", () => {
    const fiveDays = gridRow(meera, december, [], [], today, false, { ...calendar, workingDays: [1, 2, 3, 4, 5] });
    assert.equal(fiveDays.cells[4].kind, "off");
    assert.equal(fiveDays.cells[4].editable, false);
  });
  it("fills approved leave into days with no mark, future days included", () => {
    assert.deepEqual([cell(19).kind, cell(21).kind], ["leave", "leave"]);
    assert.equal(cell(21).fromRequest, true);
    assert.equal(cell(21).future, true);
  });
  it("lets a mark win over approved leave", () => {
    const marked = gridRow(meera, december, [{ date: d("2026-12-19"), status: "in" }], approved, d("2026-12-19"), false, calendar);
    assert.equal(marked.cells[18].kind, "in");
    assert.equal(marked.cells[18].fromRequest, false);
  });
  it("lets the owner correct past working days and today, but not days off, holidays or days to come", () => {
    const early = gridRow(meera, december, marks, approved, d("2026-12-28"), false, calendar);
    assert.deepEqual([cell(3).editable, cell(18).editable, cell(13).editable, cell(19).editable], [true, true, false, false]);
    assert.equal(early.cells[24].editable, false);
  });
  it("locks every day once the month's pay is confirmed", () => {
    const locked = gridRow(meera, december, marks, approved, today, true, calendar);
    assert.equal(locked.cells.some((c) => c.editable), false);
  });
  it("marks today", () => {
    assert.deepEqual(row.cells.filter((c) => c.today).map((c) => c.date), ["2026-12-18"]);
  });
  it("says each day in words", () => {
    assert.equal(cell(3).label, "Meera, Thu 3 Dec: Absent, unpaid");
    assert.equal(cell(6).label, "Meera, Sun 6 Dec: Day off");
    assert.equal(cell(19).label, "Meera, Sat 19 Dec: Paid leave (approved)");
    assert.equal(cell(22).label, "Meera, Tue 22 Dec: Not yet");
  });
  it("sums in, leave and unpaid, counting a half day in halves", () => {
    // In: 1 + ½. Leave: the 4th plus the 19th and 21st. Unpaid: ½ + 1.
    assert.deepEqual(row.summary, { in: 1.5, leave: 3, unpaid: 1.5 });
    assert.equal(row.summaryText, "1½ · 3 · 1½");
  });
  it("costs a half day by the month's rule", () => {
    const full = gridRow(meera, december, marks, approved, today, false, { ...calendar, halfDayCost: 1 });
    const none = gridRow(meera, december, marks, approved, today, false, { ...calendar, halfDayCost: 0 });
    assert.deepEqual([full.summary.unpaid, none.summary.unpaid], [2, 1]);
    assert.equal(full.summary.in, 1.5);
  });
  it("counts past working days nobody marked, not days off, today or days to come", () => {
    // 5, 7–12, 14–17: eleven working days before the 18th with no mark.
    assert.equal(unmarkedDays(row), 11);
  });

  describe("someone who joined or left during the month", () => {
    const pooja = gridRow({ id: "person-pooja", name: "Pooja", joinedOn: d("2026-12-14"), lastDay: null }, december, [], [], today, false, calendar);
    const rahul = gridRow({ id: "person-rahul", name: "Rahul", joinedOn: d("2023-06-01"), lastDay: d("2026-12-09") }, december, [], [], today, false, calendar);

    it("leaves the days before they joined empty, and not to be corrected", () => {
      assert.deepEqual(pooja.cells.slice(0, 13).map((c) => c.kind), Array(13).fill("out"));
      assert.equal(pooja.cells[13].kind, "none");
      assert.equal(pooja.cells.slice(0, 13).some((c) => c.editable), false);
      assert.equal(pooja.cells[0].label, "Pooja, Tue 1 Dec: Before joining on 14 Dec");
    });
    it("leaves the days after their last day empty", () => {
      assert.equal(rahul.cells[8].kind, "none");
      assert.equal(rahul.cells[9].kind, "out");
      assert.equal(rahul.cells[9].label, "Rahul, Thu 10 Dec: After their last day, 9 Dec");
    });
    it("counts no-mark days only while they were with the agency", () => {
      // 14–17 Dec.
      assert.equal(unmarkedDays(pooja), 4);
      // 1–5, 7–9 Dec.
      assert.equal(unmarkedDays(rahul), 8);
    });
    it("doesn't count the empty days in the grid's sum: the pay run does", () => {
      assert.deepEqual(pooja.summary, { in: 0, leave: 0, unpaid: 0 });
    });
  });
});

describe("summarise", () => {
  it("ignores days off, holidays, empty days and days with no mark", () => {
    assert.deepEqual(summarise(["off", "holiday", "out", "none", "in"]), { in: 1, leave: 0, unpaid: 0 });
  });
});

describe("answering a leave request", () => {
  it("counts the days as asked", () => {
    assert.equal(leaveLength(d("2027-01-02"), d("2027-01-03")), 2);
    assert.equal(leaveLength(d("2027-01-02"), d("2027-01-02")), 1);
  });

  const jobs = [
    { title: "Annual day reel", deadline: d("2026-12-20"), leads: true },
    { title: "Logo refresh", deadline: d("2026-12-30"), leads: false },
    { title: "Store launch video", deadline: d("2027-01-05"), leads: true },
  ];

  it("finds their jobs due during the leave or just before", () => {
    const around = dueAround(jobs, d("2027-01-02"), d("2027-01-05"));
    assert.deepEqual(around.map((j) => j.title), ["Logo refresh", "Store launch video"]);
  });
  it("finds nothing when nothing is due near it", () => {
    assert.deepEqual(dueAround(jobs, d("2027-02-01"), d("2027-02-02")), []);
  });

  describe("their leave this year", () => {
    it("says what's taken and what's left of the year's days", () => {
      assert.equal(leaveSoFarWords({ taken: 4, left: 8, total: 12 }), "4 days of leave taken this year, 8 of 12 left.");
      assert.equal(leaveSoFarWords({ taken: 1, left: 10.5, total: 11.5 }), "1 day of leave taken this year, 10½ of 11½ left.");
    });
    it("says all are left when none are taken or booked", () => {
      assert.equal(leaveSoFarWords({ taken: 0, left: 12, total: 12 }), "No leave taken this year, all 12 days left.");
    });
    it("counts booked leave against what's left", () => {
      assert.equal(leaveSoFarWords({ taken: 0, left: 10, total: 12 }), "No leave taken this year, 10 of 12 left.");
    });
    it("says when they have gone over", () => {
      assert.equal(leaveSoFarWords({ taken: 14, left: -2, total: 12 }), "14 days of leave taken this year, 2 over the 12.");
    });
    it("says when there's no paid leave to take", () => {
      assert.equal(leaveSoFarWords({ taken: 0, left: 0, total: 0 }), "No leave taken this year, and no paid leave to take.");
    });
  });

  const twelve = { taken: 0, left: 12, total: 12 };

  it("says when nothing of theirs is due", () => {
    assert.equal(leaveHelp({ name: "Karthik", jobs: [], othersOff: [], leave: twelve, today }), "Nothing of Karthik's is due then. No leave taken this year, all 12 days left.");
  });
  it("names the one job due and whether they lead it", () => {
    assert.equal(
      leaveHelp({ name: "Sneha", jobs: [jobs[1]], othersOff: ["Anjali"], leave: { taken: 1, left: 11, total: 12 }, today }),
      "Sneha helps on Logo refresh, due Wed 30. Anjali is off then too. 1 day of leave taken this year, 11 of 12 left.",
    );
  });
  it("lists several jobs with when each is due", () => {
    assert.equal(
      leaveHelp({ name: "Karthik", jobs: [jobs[0], jobs[2]], othersOff: ["Anjali", "Pooja"], leave: { taken: 4, left: 8, total: 12 }, today }),
      "Karthik is on 2 jobs due around then: Annual day reel (due Sun 20) and Store launch video (due 5 Jan). Anjali and Pooja are off then too. 4 days of leave taken this year, 8 of 12 left.",
    );
  });
  it("never uses a pronoun", () => {
    const line = leaveHelp({ name: "Divya", jobs: [jobs[0]], othersOff: [], leave: { taken: 2, left: 10, total: 12 }, today });
    assert.doesNotMatch(line, /\b(he|she|his|her|him)\b/i);
  });
});
