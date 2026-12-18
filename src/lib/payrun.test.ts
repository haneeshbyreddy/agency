import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Mark, Stint } from "./attendance";
import { rulesFor, salaryFor, type Rules, type SalaryEntry, type SettingEntry } from "./history";
import {
  draftLines,
  monthLines,
  monthRules,
  payLine,
  payRulesFor,
  payStep,
  payTotals,
  readPayRunRules,
  rulesWords,
  stepState,
  unpaidInMonth,
  type PayPerson,
} from "./payrun";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string) => new Date(`${iso}T10:00:00Z`);
const person = (name: string, salary: number) => ({ personId: `person-${name.toLowerCase()}`, name, salary });

// December 2026: 31 days, starts on a Tuesday. Sundays 6, 13, 20, 27. Christmas is a Friday.
const december = d("2026-12-01");
const november = d("2026-11-01");
const MON_SAT: Rules["workingDays"] = [1, 2, 3, 4, 5, 6];
const MON_FRI: Rules["workingDays"] = [1, 2, 3, 4, 5];
const base: Pick<Rules, "workingDays" | "lopRule" | "halfDayRule"> = { workingDays: MON_SAT, lopRule: "calendar_days", halfDayRule: "half" };
const rulesOf = (over: Partial<typeof base> = {}, holidays: string[] = []) => payRulesFor(december, { ...base, ...over }, new Set(holidays));
const always: Stint = { joinedOn: d("2020-01-01"), lastDay: null };
const marks = (...days: [string, Mark][]) => days.map(([iso, status]) => ({ date: d(iso), status }));

describe("a month's pay rules", () => {
  it("divide by every day of the month under the calendar rule", () => {
    assert.equal(rulesOf().divisor, 31);
    assert.equal(payRulesFor(november, base, new Set()).divisor, 30);
  });
  it("divide by the month's working days under the working-days rule", () => {
    // 31 days less 4 Sundays.
    assert.equal(rulesOf({ lopRule: "working_days" }).divisor, 27);
    // Monday to Friday: 31 less 4 Saturdays and 4 Sundays.
    assert.equal(rulesOf({ lopRule: "working_days", workingDays: MON_FRI }).divisor, 23);
  });
  it("leave a holiday out of the working days, and keep only the month's own holidays", () => {
    const rules = rulesOf({ lopRule: "working_days" }, ["2026-12-25", "2027-01-14", "2026-11-30"]);
    assert.equal(rules.divisor, 26);
    assert.deepEqual(rules.holidays, ["2026-12-25"]);
  });
  it("don't change the calendar divisor for a holiday", () => {
    assert.equal(rulesOf({}, ["2026-12-25"]).divisor, 31);
  });
  it("read back what a confirmed run kept", () => {
    const rules = rulesOf({ halfDayRule: "full" }, ["2026-12-25"]);
    assert.deepEqual(readPayRunRules(JSON.parse(JSON.stringify(rules))), rules);
  });
  it("read nothing from a run that kept none, or kept something else", () => {
    for (const bad of [null, undefined, "rules", [], { lopRule: "weekly" }, { ...rulesOf(), divisor: 0 }, { ...rulesOf(), holidays: ["25 Dec"] }]) {
      assert.equal(readPayRunRules(bad), null, JSON.stringify(bad));
    }
  });
  it("are said in words", () => {
    assert.equal(rulesWords(december, rulesOf()), "An unpaid day is the monthly salary ÷ 31, the days in December; a half day is half of one.");
    assert.equal(
      rulesWords(december, rulesOf({ lopRule: "working_days", halfDayRule: "none" })),
      "An unpaid day is the monthly salary ÷ 27, December's working days; a half day costs nothing.",
    );
    assert.equal(rulesWords(november, payRulesFor(november, { ...base, halfDayRule: "full" }, new Set()), true), "An unpaid day was the monthly salary ÷ 30, the days in November; a half day counted as a whole one.");
  });
});

describe("unpaid days", () => {
  const rules = rulesOf({}, ["2026-12-25"]);
  it("count an absent day as one", () => {
    assert.equal(unpaidInMonth(december, rules, always, marks(["2026-12-01", "in"], ["2026-12-02", "absent"], ["2026-12-03", "absent"])).unpaid, 2);
  });
  it("never count paid leave, a day in, or a day with no mark", () => {
    assert.equal(unpaidInMonth(december, rules, always, marks(["2026-12-01", "leave"], ["2026-12-02", "in"])).unpaid, 0);
    assert.equal(unpaidInMonth(december, rules, always, []).unpaid, 0);
  });

  describe("a half day, by the month's rule", () => {
    const halfDays = marks(["2026-12-02", "half"], ["2026-12-03", "half"], ["2026-12-04", "absent"]);
    it("costs half a day", () => {
      assert.equal(unpaidInMonth(december, rulesOf({ halfDayRule: "half" }), always, halfDays).unpaid, 2);
    });
    it("costs a whole day", () => {
      assert.equal(unpaidInMonth(december, rulesOf({ halfDayRule: "full" }), always, halfDays).unpaid, 3);
    });
    it("costs nothing", () => {
      assert.equal(unpaidInMonth(december, rulesOf({ halfDayRule: "none" }), always, halfDays).unpaid, 1);
    });
  });

  describe("days off and holidays", () => {
    it("never count as absent, whatever is marked on them", () => {
      // Sunday the 6th, and Christmas.
      assert.equal(unpaidInMonth(december, rules, always, marks(["2026-12-06", "absent"], ["2026-12-25", "absent"], ["2026-12-26", "half"])).unpaid, 0.5);
    });
    it("follow the month's working week: a Saturday off under Monday to Friday", () => {
      const fiveDays = rulesOf({ workingDays: MON_FRI });
      assert.equal(unpaidInMonth(december, fiveDays, always, marks(["2026-12-05", "absent"])).unpaid, 0);
      assert.equal(unpaidInMonth(december, rules, always, marks(["2026-12-05", "absent"])).unpaid, 1);
    });
  });

  describe("joiners and leavers", () => {
    const joiner: Stint = { joinedOn: d("2026-12-14"), lastDay: null };
    const leaver: Stint = { joinedOn: d("2023-06-01"), lastDay: d("2026-12-12") };
    it("count every day before joining as unpaid under the calendar rule", () => {
      assert.deepEqual(unpaidInMonth(december, rules, joiner, []), { unpaid: 13, outside: 13 });
    });
    it("count only the working days before joining under the working-days rule", () => {
      // 1–13 Dec less two Sundays (6th and 13th).
      const working = rulesOf({ lopRule: "working_days" }, ["2026-12-25"]);
      assert.deepEqual(unpaidInMonth(december, working, joiner, []), { unpaid: 11, outside: 11 });
    });
    it("count the days after a closed login's last day as unpaid", () => {
      assert.deepEqual(unpaidInMonth(december, rules, leaver, []), { unpaid: 19, outside: 19 });
    });
    it("add an absence while they were with the agency, and ignore marks outside it", () => {
      const m = marks(["2026-12-10", "absent"], ["2026-12-15", "absent"]);
      assert.deepEqual(unpaidInMonth(december, rules, joiner, m), { unpaid: 14, outside: 13 });
    });
    it("leave nothing outside for someone with the agency all month", () => {
      assert.equal(unpaidInMonth(december, rules, { joinedOn: december, lastDay: d("2026-12-31") }, []).outside, 0);
    });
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
  it("divides by the working days under that rule", () => {
    // ₹27,000 over 27 working days is ₹1,000 a day.
    assert.equal(payLine(person("Divya", 27000), 1, rulesOf({ lopRule: "working_days" }).divisor).lop, 1000);
  });
  it("never takes more than the salary", () => {
    assert.equal(payLine(person("Pooja", 15000), 40, 31).toPay, 0);
  });
});

describe("a month's draft lines", () => {
  const rules = rulesOf({}, ["2026-12-25"]);
  const p = (name: string, salary: number | null, stint: Stint = always): PayPerson => ({ personId: `person-${name.toLowerCase()}`, name, salary, ...stint });

  it("read each salary from its history: a raise counts from its month, not before", () => {
    const anjali: SalaryEntry[] = [
      { monthlyAmount: 40000, effectiveMonth: d("2024-03-01"), createdAt: at("2024-03-04") },
      { monthlyAmount: 45000, effectiveMonth: d("2026-12-01"), createdAt: at("2026-11-28") },
    ];
    const line = (month: Date) => draftLines(month, payRulesFor(month, base, new Set()), [p("Anjali", salaryFor(anjali, month))], [])[0];
    assert.equal(line(november).salary, 40000);
    assert.equal(line(december).salary, 45000);
    assert.equal(line(d("2027-01-01")).salary, 45000);
  });

  it("leave out anyone with no salary that month", () => {
    const lines = draftLines(december, rules, [p("Ravi", null), p("Anjali", 45000), p("Off", salaryFor([{ monthlyAmount: 0, effectiveMonth: december, createdAt: at("2026-12-01") }], december))], []);
    assert.deepEqual(
      lines.map((l) => l.name),
      ["Anjali"],
    );
  });

  it("leave out anyone not with the agency on any day of the month", () => {
    const neha = p("Neha", 30000, { joinedOn: d("2027-01-02"), lastDay: null });
    const rahul = p("Rahul", 40000, { joinedOn: d("2023-06-01"), lastDay: d("2026-11-30") });
    assert.deepEqual(
      draftLines(december, rules, [neha, rahul], []).map((l) => l.name),
      [],
    );
    // Rahul's last month is November, and he is paid for all of it.
    const nov = draftLines(november, payRulesFor(november, base, new Set()), [neha, rahul], []);
    assert.deepEqual(
      nov.map((l) => [l.name, l.unpaidDays, l.toPay, l.note]),
      [["Rahul", 0, 40000, null]],
    );
  });

  it("pay a joiner their share of the month, and say why", () => {
    const [line] = draftLines(december, rules, [p("Pooja", 31000, { joinedOn: d("2026-12-14"), lastDay: null })], []);
    // 13 days before joining at ₹1,000 a day.
    assert.deepEqual([line.unpaidDays, line.lop, line.toPay, line.note], [13, 13000, 18000, "Joined 14 Dec"]);
  });

  it("pay a leaver up to their last day, and say why", () => {
    const [line] = draftLines(december, rules, [p("Rahul", 31000, { joinedOn: d("2023-06-01"), lastDay: d("2026-12-12") })], marks(["2026-12-03", "absent"]).map((m) => ({ ...m, personId: "person-rahul" })));
    assert.deepEqual([line.unpaidDays, line.toPay, line.note], [20, 11000, "Last day 12 Dec"]);
  });

  it("read each person's own marks", () => {
    const lines = draftLines(december, rules, [p("Karthik", 31000), p("Imran", 31000)], [
      { personId: "person-karthik", date: d("2026-12-02"), status: "absent" },
      { personId: "person-imran", date: d("2026-12-02"), status: "half" },
    ]);
    assert.deepEqual(
      lines.map((l) => [l.name, l.unpaidDays, l.lop]),
      [
        ["Karthik", 1, 1000],
        ["Imran", 0.5, 500],
      ],
    );
  });
});

describe("a confirmed month", () => {
  // November was confirmed at ₹40,000 a month, the calendar rule and half a day for a half day.
  const kept = payRulesFor(november, base, new Set());
  const stored = [{ personId: "person-anjali", name: "Anjali", salary: 40000, unpaidDays: { toString: () => "1.5" }, lop: 2000, toPay: 38000, note: null }];
  const run = { confirmedAt: at("2026-11-30"), rules: JSON.parse(JSON.stringify(kept)) as unknown, lines: stored };

  // Since then: a raise, and new rules, both written as if from November.
  const salary: SalaryEntry[] = [
    { monthlyAmount: 40000, effectiveMonth: d("2024-03-01"), createdAt: at("2024-03-04") },
    { monthlyAmount: 50000, effectiveMonth: november, createdAt: at("2026-12-10") },
  ];
  const log: SettingEntry[] = [
    { key: "lopRule", newValue: "working_days", effectiveMonth: november, createdAt: at("2026-12-10") },
    { key: "halfDayRule", newValue: "full", effectiveMonth: november, createdAt: at("2026-12-10") },
  ];
  const redraft = () =>
    draftLines(november, payRulesFor(november, rulesFor(log, november), new Set()), [{ personId: "person-anjali", name: "Anjali", salary: salaryFor(salary, november), ...always }], [
      { personId: "person-anjali", date: d("2026-11-10"), status: "absent" },
      { personId: "person-anjali", date: d("2026-11-11"), status: "half" },
    ]);

  it("would come out differently if it were worked out again today", () => {
    assert.notDeepEqual(
      redraft().map((l) => [l.salary, l.unpaidDays, l.lop]),
      [[40000, 1.5, 2000]],
    );
  });
  it("reads its stored lines, never today's salaries or rules", () => {
    let drafted = false;
    const lines = monthLines(run, () => {
      drafted = true;
      return redraft();
    });
    assert.equal(drafted, false);
    assert.deepEqual(lines, [{ ...stored[0], unpaidDays: 1.5 }]);
  });
  it("reads the rules it was confirmed with", () => {
    const rules = monthRules(run, () => payRulesFor(november, rulesFor(log, november), new Set()));
    assert.deepEqual(rules, kept);
    assert.equal(rules?.lopRule, "calendar_days");
  });
  it("has no rules to show if it was confirmed before runs kept them", () => {
    assert.equal(monthRules({ ...run, rules: null }, () => kept), null);
  });
  it("is drafted from today's history until it is confirmed", () => {
    assert.deepEqual(monthLines(null, redraft), redraft());
    assert.deepEqual(monthLines({ confirmedAt: null, lines: [] }, redraft), redraft());
    assert.equal(monthRules({ confirmedAt: null, rules: kept }, () => ({ ...kept, divisor: 21 }))?.divisor, 21);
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
  const moment = new Date("2026-12-31T12:30:00Z");
  it("is review while the month is running", () => {
    assert.equal(payStep(null, false), "review");
  });
  it("waits to be confirmed once the month has ended", () => {
    assert.equal(payStep(null, true), "confirm");
  });
  it("waits to be paid once confirmed", () => {
    assert.equal(payStep({ confirmedAt: moment, paidAt: null }, false), "pay");
  });
  it("is paid once marked paid", () => {
    assert.equal(payStep({ confirmedAt: moment, paidAt: moment }, true), "paid");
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
