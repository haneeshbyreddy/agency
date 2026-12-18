import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addMonths,
  dayName,
  daysInMonth,
  dueAround,
  gridRow,
  halves,
  leaveHelp,
  leaveLength,
  leaveTaken,
  monthDays,
  monthKey,
  monthLabel,
  parseMonthKey,
  summarise,
  unmarkedDays,
} from "./attendance";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const december = d("2026-12-01");
const today = d("2026-12-18"); // a Friday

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
  it("knows how long each month is", () => {
    assert.deepEqual([daysInMonth(december), daysInMonth(d("2026-11-01")), daysInMonth(d("2028-02-01"))], [31, 30, 29]);
  });
  it("steps across a year", () => {
    assert.equal(monthKey(addMonths(december, 1)), "2027-01");
    assert.equal(monthKey(addMonths(d("2027-01-01"), -1)), "2026-12");
  });
  it("names a month and a day", () => {
    assert.equal(monthLabel(december), "December 2026");
    assert.equal(dayName(d("2026-12-09")), "Wed 9 Dec");
  });
  it("lists the days with Sundays and today", () => {
    const days = monthDays(december, today);
    assert.equal(days.length, 31);
    assert.deepEqual(days.filter((x) => x.sunday).map((x) => x.day), [6, 13, 20, 27]);
    assert.deepEqual(days.filter((x) => x.today).map((x) => x.day), [18]);
  });
});

describe("halves", () => {
  it("writes half days as ½, never as decimals", () => {
    assert.deepEqual([0, 0.5, 1, 15.5, 3].map(halves), ["0", "½", "1", "15½", "3"]);
  });
});

describe("a person's month on the grid", () => {
  const meera = { id: "person-meera", name: "Meera" };
  const marks = [
    { date: d("2026-12-01"), status: "in" as const },
    { date: d("2026-12-02"), status: "half" as const },
    { date: d("2026-12-03"), status: "absent" as const },
    { date: d("2026-12-04"), status: "leave" as const },
  ];
  const approved = [{ from: d("2026-12-19"), to: d("2026-12-21") }];
  const row = gridRow(meera, december, marks, approved, today, false);
  const cell = (day: number) => row.cells[day - 1];

  it("shows each mark as marked", () => {
    assert.deepEqual([1, 2, 3, 4].map((n) => cell(n).kind), ["in", "half", "absent", "leave"]);
  });
  it("leaves a weekday with no mark as no mark", () => {
    assert.equal(cell(5).kind, "none");
  });
  it("shows Sundays as Sundays, even inside approved leave", () => {
    assert.equal(cell(6).kind, "sunday");
    assert.equal(cell(20).kind, "sunday");
  });
  it("fills approved leave into days with no mark, future days included", () => {
    assert.deepEqual([cell(19).kind, cell(21).kind], ["leave", "leave"]);
    assert.equal(cell(21).fromRequest, true);
    assert.equal(cell(21).future, true);
  });
  it("lets a mark win over approved leave", () => {
    const marked = gridRow(meera, december, [{ date: d("2026-12-19"), status: "in" }], approved, d("2026-12-19"), false);
    assert.equal(marked.cells[18].kind, "in");
    assert.equal(marked.cells[18].fromRequest, false);
  });
  it("lets the owner correct past days and today, but not Sundays or days to come", () => {
    assert.deepEqual([cell(3).editable, cell(18).editable, cell(13).editable, cell(19).editable], [true, true, false, false]);
  });
  it("locks every day once the month's pay is confirmed", () => {
    const locked = gridRow(meera, december, marks, approved, today, true);
    assert.equal(locked.cells.some((c) => c.editable), false);
  });
  it("marks today", () => {
    assert.deepEqual(row.cells.filter((c) => c.today).map((c) => c.date), ["2026-12-18"]);
  });
  it("says each day in words", () => {
    assert.equal(cell(3).label, "Meera, Thu 3 Dec: Absent, unpaid");
    assert.equal(cell(19).label, "Meera, Sat 19 Dec: Paid leave (approved)");
    assert.equal(cell(22).label, "Meera, Tue 22 Dec: Not yet");
  });
  it("sums in, leave and unpaid, counting a half day in halves", () => {
    // In: 1 + ½. Leave: the 4th plus the 19th and 21st. Unpaid: ½ + 1.
    assert.deepEqual(row.summary, { in: 1.5, leave: 3, unpaid: 1.5 });
    assert.equal(row.summaryText, "1½ · 3 · 1½");
  });
  it("counts past weekdays nobody marked, not today or days to come", () => {
    // 5, 7–12, 14–17: eleven weekdays before the 18th with no mark.
    assert.equal(unmarkedDays(row), 11);
  });
});

describe("summarise", () => {
  it("ignores Sundays and days with no mark", () => {
    assert.deepEqual(summarise(["sunday", "none", "in"]), { in: 1, leave: 0, unpaid: 0 });
  });
});

describe("answering a leave request", () => {
  it("counts the days as asked", () => {
    assert.equal(leaveLength(d("2027-01-02"), d("2027-01-03")), 2);
    assert.equal(leaveLength(d("2027-01-02"), d("2027-01-02")), 1);
  });

  it("counts leave taken this year from marks and approved leave, a mark winning, Sundays not", () => {
    const marks = [
      { date: d("2026-11-10"), status: "leave" as const },
      { date: d("2026-12-08"), status: "in" as const }, // came in after all
    ];
    const approved = [
      { from: d("2026-12-07"), to: d("2026-12-08") }, // the 8th was marked in
      { from: d("2026-12-12"), to: d("2026-12-14") }, // the 13th is a Sunday
      { from: d("2026-12-28"), to: d("2026-12-29") }, // not taken yet
      { from: d("2025-12-29"), to: d("2026-01-02") }, // only this year's part counts (1 and 2 Jan)
    ];
    assert.equal(leaveTaken(marks, approved, today), 1 + 1 + 2 + 2);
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

  it("says when nothing of theirs is due", () => {
    assert.equal(
      leaveHelp({ name: "Karthik", jobs: [], othersOff: [], taken: 0, today }),
      "Nothing of Karthik's is due then. No days of leave so far this year.",
    );
  });
  it("names the one job due and whether they lead it", () => {
    assert.equal(
      leaveHelp({ name: "Sneha", jobs: [jobs[1]], othersOff: ["Anjali"], taken: 1, today }),
      "Sneha helps on Logo refresh, due Wed 30. Anjali is off then too. 1 day of leave so far this year.",
    );
  });
  it("lists several jobs with when each is due", () => {
    assert.equal(
      leaveHelp({ name: "Karthik", jobs: [jobs[0], jobs[2]], othersOff: ["Anjali", "Pooja"], taken: 4, today }),
      "Karthik is on 2 jobs due around then: Annual day reel (due Sun 20) and Store launch video (due 5 Jan). Anjali and Pooja are off then too. 4 days of leave so far this year.",
    );
  });
  it("never uses a pronoun", () => {
    const line = leaveHelp({ name: "Divya", jobs: [jobs[0]], othersOff: [], taken: 2, today });
    assert.doesNotMatch(line, /\b(he|she|his|her|him)\b/i);
  });
});
