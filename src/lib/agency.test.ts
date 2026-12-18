import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  changeWords,
  cleanName,
  holidayText,
  holidayYear,
  lineText,
  logLines,
  lopExample,
  monthChoices,
  nameProblem,
  planRuleChanges,
  plannedNotes,
  readEdits,
  readHoliday,
  readHolidayInput,
  weekWords,
  whenWords,
  type LogEntry,
} from "./agency";
import { rulesFor, STARTING_RULES, writeRule, type RuleKey, type SettingEntry } from "./history";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string) => new Date(`${iso}T06:00:00Z`);
const today = d("2026-12-19");

/** The log the migration starts with: every rule, from November 2026, by nobody. */
const START: SettingEntry[] = (Object.keys(STARTING_RULES) as RuleKey[]).map((key) => ({
  key,
  newValue: writeRule(key, STARTING_RULES[key]),
  effectiveMonth: key === "name" ? null : d("2026-11-01"),
  createdAt: at("2026-11-09"),
}));

describe("the working week in words", () => {
  it("joins days next to each other", () => {
    assert.equal(weekWords([1, 2, 3, 4, 5, 6]), "Monday to Saturday");
    assert.equal(weekWords([1, 2, 3, 4, 5]), "Monday to Friday");
    assert.equal(weekWords([0, 1, 2, 3, 4, 5, 6]), "Every day");
  });
  it("lists days apart, Monday first", () => {
    assert.equal(weekWords([5, 1, 3]), "Monday, Wednesday and Friday");
    assert.equal(weekWords([0, 1, 2, 3, 4, 5]), "Monday to Friday and Sunday");
    assert.equal(weekWords([1, 2]), "Monday and Tuesday");
    assert.equal(weekWords([6]), "Saturday");
  });
});

describe("the agency's name", () => {
  it("is tidied: spaces closed up, no full stop of its own", () => {
    assert.equal(cleanName("  Studio   Ravi. "), "Studio Ravi");
    assert.equal(cleanName("Kite & Co..."), "Kite & Co");
  });
  it("must be there and fit the header", () => {
    assert.equal(nameProblem(""), "Give the agency a name.");
    assert.match(nameProblem("x".repeat(31))!, /30 letters/);
    assert.equal(nameProblem("Studio Ravi"), null);
  });
});

describe("reading a save", () => {
  it("reads each rule from its text", () => {
    assert.deepEqual(readEdits({ payDay: "5", workingDays: "5,1,2", lopRule: "working_days", carryOverCap: "6" }), {
      edits: { workingDays: [1, 2, 5], payDay: 5, lopRule: "working_days", carryOverCap: 6 },
    });
  });
  it("leaves out what wasn't sent", () => {
    assert.deepEqual(readEdits({ name: " Kite. " }), { edits: { name: "Kite" } });
  });
  it("says what's wrong, for the field it's about", () => {
    assert.deepEqual(readEdits({ workingDays: "" }), { problem: "Pick at least one working day.", field: "workingDays" });
    assert.deepEqual(readEdits({ payDay: "12" }), { problem: "Pick a pay day.", field: "payDay" });
    assert.equal((readEdits({ paidLeaveDaysPerYear: "61" }) as { field: string }).field, "paidLeaveDaysPerYear");
    assert.equal((readEdits({ paidLeaveDaysPerYear: "1.5" }) as { field: string }).field, "paidLeaveDaysPerYear");
    assert.equal((readEdits({ carryOverCap: "" }) as { field: string }).field, "carryOverCap");
    assert.equal((readEdits({ halfDayRule: "most" }) as { field: string }).field, "halfDayRule");
    assert.equal((readEdits({ name: "..." }) as { field: string }).field, "name");
    assert.equal((readEdits({ payDay: 5 }) as { field: string }).field, "payDay");
    assert.ok("problem" in readEdits(null));
  });
});

describe("months a change may start from", () => {
  it("are the first open month and the twelve after it", () => {
    const months = monthChoices(d("2026-12-01"), [d("2026-11-01")]);
    assert.equal(months.length, 13);
    assert.deepEqual(months[0], d("2026-12-01"));
    assert.deepEqual(months.at(-1), d("2027-12-01"));
  });
  it("never offer a confirmed month", () => {
    const months = monthChoices(d("2026-10-01"), [d("2026-11-01")]);
    assert.ok(!months.some((m) => m.getTime() === d("2026-11-01").getTime()));
    assert.deepEqual(months.slice(0, 2), [d("2026-10-01"), d("2026-12-01")]);
  });
});

describe("planning a save", () => {
  it("writes one line per rule that changes, from the month picked, and the new settings", () => {
    const { writes, rules } = planRuleChanges(START, { payDay: 5, halfDayRule: "half" }, d("2026-12-01"));
    assert.deepEqual(writes, [{ key: "payDay", oldValue: "1", newValue: "5", effectiveMonth: d("2026-12-01") }]);
    assert.equal(rules.payDay, 5);
  });
  it("writes nothing when nothing changes", () => {
    assert.deepEqual(planRuleChanges(START, { payDay: 1, workingDays: [6, 5, 4, 3, 2, 1] }, d("2026-12-01")).writes, []);
  });
  it("applies the name at once, with no month", () => {
    const { writes, rules } = planRuleChanges(START, { name: "Kite" }, null);
    assert.deepEqual(writes, [{ key: "name", oldValue: "agency", newValue: "Kite", effectiveMonth: null }]);
    assert.equal(rules.name, "Kite");
  });
  it("shows a later month's change as the setting, while the month before keeps its rule", () => {
    const { writes, rules } = planRuleChanges(START, { lopRule: "working_days" }, d("2027-01-01"));
    const log = [...START, ...writes.map((w) => ({ ...w, createdAt: at("2026-12-10") }))];
    assert.equal(rules.lopRule, "working_days");
    assert.equal(rulesFor(log, d("2026-12-01")).lopRule, "calendar_days");
    assert.equal(rulesFor(log, d("2027-01-01")).lopRule, "working_days");
  });
  it("from December means from December on: a change planned for January is overruled too", () => {
    const planned = [...START, { key: "payDay" as const, newValue: "5", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-10") }];
    const { writes, rules } = planRuleChanges(planned, { payDay: 0 }, d("2026-12-01"));
    assert.deepEqual(
      writes.map((w) => [w.oldValue, w.newValue, w.effectiveMonth]),
      [
        ["1", "0", d("2026-12-01")],
        ["5", "0", d("2027-01-01")],
      ],
    );
    assert.equal(rules.payDay, 0);
    const log = [...planned, ...writes.map((w) => ({ ...w, createdAt: at("2026-12-19") }))];
    assert.equal(rulesFor(log, d("2027-03-01")).payDay, 0);
  });
  it("starts a planned setting earlier: the same value from an earlier month", () => {
    const planned = [...START, { key: "halfDayRule" as const, newValue: "full", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-10") }];
    const { writes } = planRuleChanges(planned, { halfDayRule: "full" }, d("2026-12-01"));
    assert.deepEqual(writes, [{ key: "halfDayRule", oldValue: "half", newValue: "full", effectiveMonth: d("2026-12-01") }]);
  });
  it("calls off a planned change without touching the months before it", () => {
    const planned = [...START, { key: "lopRule" as const, newValue: "working_days", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-10") }];
    const { writes } = planRuleChanges(planned, { lopRule: "calendar_days" }, d("2026-12-01"));
    assert.deepEqual(writes, [{ key: "lopRule", oldValue: "working_days", newValue: "calendar_days", effectiveMonth: d("2027-01-01") }]);
  });
});

describe("which values apply when", () => {
  it("says nothing when every setting already applies", () => {
    assert.deepEqual(plannedNotes(START, d("2026-12-01")), {});
  });
  it("marks a setting that starts later, and what applies until then", () => {
    const log = [...START, { key: "lopRule" as const, newValue: "working_days", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-10") }];
    assert.deepEqual(plannedNotes(log, d("2026-12-01")), { lopRule: "From January 2027. Until then, salary ÷ days in that month." });
  });
  it("names the month the setting starts, after steps on the way", () => {
    const log = [
      ...START,
      { key: "paidLeaveDaysPerYear" as const, newValue: "15", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-10") },
      { key: "paidLeaveDaysPerYear" as const, newValue: "18", effectiveMonth: d("2027-04-01"), createdAt: at("2026-12-11") },
    ];
    assert.equal(plannedNotes(log, d("2026-12-01")).paidLeaveDaysPerYear, "From April 2027. Until then, 15 days.");
  });
});

describe("one unpaid day, worked out", () => {
  const christmas = new Set(["2026-12-25"]);
  it("divides by the days in the month", () => {
    assert.equal(lopExample(d("2026-12-01"), STARTING_RULES, christmas, "calendar_days"), "₹30,000 ÷ 31 days in December = ₹968 a day");
  });
  it("or by its working days, holidays left out", () => {
    assert.equal(lopExample(d("2026-12-01"), STARTING_RULES, christmas, "working_days"), "₹30,000 ÷ 26 working days in December = ₹1,154 a day");
  });
});

describe("holidays", () => {
  it("open on this year, or next year in December", () => {
    assert.equal(holidayYear(today), 2027);
    assert.equal(holidayYear(d("2026-06-03")), 2026);
  });
  it("are written as a day and a name, and read back", () => {
    assert.equal(holidayText(d("2027-01-14"), "Sankranti"), "2027-01-14 Sankranti");
    assert.deepEqual(readHoliday("2027-01-26 Republic Day"), { date: d("2027-01-26"), name: "Republic Day" });
    assert.equal(readHoliday(null), null);
  });
  it("need a real day this year or next, and a name", () => {
    assert.deepEqual(readHolidayInput({ date: "2027-01-14", name: "  Sankranti " }, today), { date: d("2027-01-14"), name: "Sankranti" });
    assert.deepEqual(readHolidayInput({ date: "2027-02-30", name: "x" }, today), { problem: "Pick the day.", field: "date" });
    assert.deepEqual(readHolidayInput({ date: "2029-01-01", name: "x" }, today), { problem: "Pick a day in 2026 or 2027.", field: "date" });
    assert.deepEqual(readHolidayInput({ date: "2027-01-14", name: " " }, today), { problem: "Name the holiday.", field: "name" });
  });
});

describe("what changed, in words", () => {
  it("says each rule plainly", () => {
    assert.equal(changeWords("workingDays", "1,2,3,4,5", "1,2,3,4,5,6", today), "made Saturday a working day");
    assert.equal(changeWords("workingDays", "1,2,3,4,5,6", "1,2,3,4,5", today), "made Saturday a day off");
    assert.equal(changeWords("workingDays", "1,2,3,4,5,6", "0,1,2,3,4", today), "set the working week to Monday to Thursday and Sunday");
    assert.equal(changeWords("payDay", "1", "5", today), "moved pay day to the 5th of the next month");
    assert.equal(changeWords("payDay", "1", "0", today), "moved pay day to the last day of the month");
    assert.equal(changeWords("paidLeaveDaysPerYear", "10", "12", today), "raised paid leave to 12 days a year");
    assert.equal(changeWords("paidLeaveDaysPerYear", "12", "10", today), "lowered paid leave to 10 days a year");
    assert.equal(changeWords("lopRule", "calendar_days", "working_days", today), "set one unpaid day to cost a working day's pay");
    assert.equal(changeWords("halfDayRule", "half", "full", today), "set a half day to count as a full unpaid day");
    assert.equal(changeWords("halfDayRule", "half", "none", today), "set a half day to cost nothing");
    assert.equal(changeWords("carryOverCap", "0", "6", today), "let up to 6 days of unused leave carry over");
    assert.equal(changeWords("carryOverCap", "6", "0", today), "made unused leave lapse at year end");
    assert.equal(changeWords("name", "agency", "Kite", today), "renamed the agency to “Kite”");
    assert.equal(changeWords("holidayAdded", null, "2027-01-14 Sankranti", today), "added a holiday: Sankranti on 14 Jan 2027");
    assert.equal(changeWords("holidayRemoved", "2026-12-25 Christmas", null, today), "removed a holiday: Christmas on 25 Dec");
  });
  it("says when as a day, not a time", () => {
    assert.equal(whenWords(new Date("2026-12-19T03:00:00Z"), today), "today");
    assert.equal(whenWords(new Date("2026-12-18T03:00:00Z"), today), "yesterday");
    assert.equal(whenWords(new Date("2026-12-10T03:00:00Z"), today), "10 Dec");
    assert.equal(whenWords(new Date("2025-12-20T03:00:00Z"), today), "20 Dec 2025");
    // 19:00 UTC on the 9th is already the 10th in India.
    assert.equal(whenWords(new Date("2026-12-09T19:00:00Z"), today), "10 Dec");
  });
});

describe("the log", () => {
  const ravi = { id: "person-ravi", name: "Ravi" };
  const haneesh = { id: "person-haneesh", name: "Haneesh" };
  const startEntries: LogEntry[] = START.map((e, i) => ({ ...e, id: `start-${i}`, oldValue: null, createdBy: null }));
  const entry = (id: string, rest: Partial<LogEntry>): LogEntry => ({
    id,
    key: "payDay",
    oldValue: "1",
    newValue: "5",
    effectiveMonth: d("2027-01-01"),
    createdAt: at("2026-12-10"),
    createdBy: haneesh,
    ...rest,
  });

  it("folds the rules the app started with into one line", () => {
    const lines = logLines(startEntries, ravi.id, today);
    assert.equal(lines.length, 1);
    assert.equal(
      lineText(lines[0]),
      "When the app started: called “agency”; open Monday to Saturday; paid on the 1st of the next month; 12 days of paid leave a year; unused leave lapses; an unpaid day costs a calendar day's pay; a half day counts as half an unpaid day · 9 Nov",
    );
  });

  it("puts the newest first, with who, from when, and the day", () => {
    const lines = logLines(
      [
        ...startEntries,
        entry("lop", { key: "lopRule", oldValue: "calendar_days", newValue: "working_days" }),
        entry("holiday", { key: "holidayAdded", oldValue: null, newValue: "2027-01-14 Sankranti", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-12"), createdBy: ravi }),
      ],
      ravi.id,
      today,
    ).map(lineText);
    assert.deepEqual(lines.slice(0, 2), [
      "You added a holiday: Sankranti on 14 Jan 2027 · 12 Dec",
      "Haneesh set one unpaid day to cost a working day's pay, from January 2027 · 10 Dec",
    ]);
    assert.match(lines[2], /^When the app started/);
  });

  it("reads a save that overruled a planned change as one line, from the earlier month", () => {
    const lines = logLines(
      [
        entry("dec", { oldValue: "1", newValue: "0", effectiveMonth: d("2026-12-01"), createdAt: at("2026-12-19") }),
        entry("jan", { oldValue: "5", newValue: "0", effectiveMonth: d("2027-01-01"), createdAt: at("2026-12-19") }),
      ],
      ravi.id,
      today,
    );
    assert.deepEqual(lines.map(lineText), ["Haneesh moved pay day to the last day of the month, from December 2026 · today"]);
  });

  it("keeps several rules changed in one save as a line each, in the page's order", () => {
    const lines = logLines(
      [entry("half", { key: "halfDayRule", oldValue: "half", newValue: "full" }), entry("pay", {})],
      haneesh.id,
      today,
    ).map(lineText);
    assert.deepEqual(lines, [
      "You moved pay day to the 5th of the next month, from January 2027 · 10 Dec",
      "You set a half day to count as a full unpaid day, from January 2027 · 10 Dec",
    ]);
  });

  it("gives a name change no month: it applied at once", () => {
    const [line] = logLines([entry("name", { key: "name", oldValue: "agency", newValue: "Kite", effectiveMonth: null })], ravi.id, today);
    assert.equal(lineText(line), "Haneesh renamed the agency to “Kite” · 10 Dec");
  });
});
