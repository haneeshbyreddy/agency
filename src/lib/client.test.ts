import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countJobs,
  deadlineCell,
  filesCount,
  isEarlierYear,
  jobsMeta,
  overdueSummary,
  parseClientDetails,
  paymentChoices,
  sameDetails,
  shortDate,
  sinceTag,
  sortJobs,
  stageNote,
  titleSentence,
  type JobFacts,
  type JobMoneyLine,
} from "./client";

const today = new Date("2026-12-18T00:00:00Z"); // a Friday
const DAY = 86_400_000;
/** A moment n days before `today`, at 3:30 pm in India. */
const ago = (n: number) => new Date(today.getTime() - n * DAY + 10 * 3_600_000);
const inDays = (n: number) => new Date(today.getTime() + n * DAY);

const job = (over: Partial<JobFacts> & Pick<JobFacts, "title">): JobFacts => ({
  id: over.title.toLowerCase().replace(/\s+/g, "-"),
  stage: "making",
  parkedAt: null,
  deadline: null,
  events: [],
  ...over,
});

describe("job order", () => {
  it("puts moving work first by deadline, then with the client by longest wait, then parked, then done newest first", () => {
    const jobs = [
      job({ title: "Done long ago", stage: "done", events: [{ to: "done", at: ago(200) }] }),
      job({ title: "Done lately", stage: "done", events: [{ to: "done", at: ago(10) }] }),
      job({ title: "Parked", stage: "brief", parkedAt: ago(30) }),
      job({ title: "Waiting 2 days", stage: "with_client", events: [{ to: "with_client", at: ago(2) }] }),
      job({ title: "Waiting 9 days", stage: "with_client", events: [{ to: "with_client", at: ago(9) }] }),
      job({ title: "No deadline", stage: "brief" }),
      job({ title: "Due Tuesday", deadline: inDays(4) }),
      job({ title: "Due tomorrow", deadline: inDays(1) }),
    ];
    assert.deepEqual(
      sortJobs(jobs).map((j) => j.title),
      ["Due tomorrow", "Due Tuesday", "No deadline", "Waiting 9 days", "Waiting 2 days", "Parked", "Done lately", "Done long ago"],
    );
  });

  it("counts the last time a job went to the client, not the first", () => {
    const resent = job({
      title: "Resent",
      stage: "with_client",
      events: [
        { to: "with_client", at: ago(20) },
        { to: "making", at: ago(15) },
        { to: "with_client", at: ago(1) },
      ],
    });
    const waiting = job({ title: "Waiting", stage: "with_client", events: [{ to: "with_client", at: ago(5) }] });
    assert.deepEqual(sortJobs([resent, waiting]).map((j) => j.title), ["Waiting", "Resent"]);
  });

  it("doesn't change the list it was given", () => {
    const jobs = [job({ title: "B", deadline: inDays(3) }), job({ title: "A", deadline: inDays(1) })];
    sortJobs(jobs);
    assert.equal(jobs[0].title, "B");
  });
});

describe("the words beside a stage", () => {
  it("says how long it has been with the client and which round", () => {
    const events = [
      { to: "with_client" as const, at: ago(9) },
      { to: "making" as const, at: ago(7) },
      { to: "with_client" as const, at: ago(3) },
    ];
    assert.equal(stageNote(job({ title: "x", stage: "with_client", events }), today), "3 days · round 2");
    assert.equal(stageNote(job({ title: "x", stage: "with_client", events: [{ to: "with_client", at: ago(0) }] }), today), "sent today · round 1");
  });

  it("says when a job was done, with the year only when it isn't this one", () => {
    assert.equal(stageNote(job({ title: "x", stage: "done", events: [{ to: "done", at: ago(36) }] }), today), "12 Nov");
    assert.equal(stageNote(job({ title: "x", stage: "done", events: [{ to: "done", at: ago(400) }] }), today), "13 Nov 2025");
  });

  it("says when a job was parked and the stage it waits in", () => {
    assert.equal(stageNote(job({ title: "x", stage: "making", parkedAt: ago(45) }), today), "3 Nov · in Making");
  });

  it("says nothing for work in progress", () => {
    assert.equal(stageNote(job({ title: "x", stage: "brief" }), today), null);
  });
});

describe("the deadline column", () => {
  it("reads like the rest of the app", () => {
    assert.deepEqual(deadlineCell(job({ title: "x", deadline: inDays(4) }), today), { text: "Tue 22", soft: false });
    assert.deepEqual(deadlineCell(job({ title: "x", deadline: inDays(22) }), today), { text: "9 Jan", soft: false });
    assert.deepEqual(deadlineCell(job({ title: "x", deadline: today }), today), { text: "Today", soft: false });
    assert.deepEqual(deadlineCell(job({ title: "x", deadline: inDays(-2) }), today), { text: "Was due Wed 16", soft: false });
  });

  it("goes quiet when the deadline no longer matters", () => {
    assert.deepEqual(deadlineCell(job({ title: "x", stage: "done", deadline: inDays(-40) }), today), { text: "Done", soft: true });
    assert.deepEqual(deadlineCell(job({ title: "x", parkedAt: ago(3), deadline: inDays(3) }), today), { text: "On hold", soft: true });
    assert.deepEqual(deadlineCell(job({ title: "x" }), today), { text: "None yet", soft: true });
  });
});

describe("counting a client's jobs", () => {
  const jobs = [
    job({ title: "Making", deadline: inDays(2) }),
    job({ title: "With client", stage: "with_client", events: [{ to: "with_client", at: ago(3) }] }),
    job({ title: "Parked", parkedAt: ago(3) }),
    job({ title: "Done this year", stage: "done", events: [{ to: "done", at: ago(48) }] }),
    job({ title: "Done last year", stage: "done", events: [{ to: "done", at: ago(400) }] }),
  ];

  it("counts jobs with the client as moving, and only this year's done jobs", () => {
    assert.deepEqual(countJobs(jobs, today), { moving: 2, doneThisYear: 1, parked: 1, total: 5 });
    assert.equal(jobsMeta(countJobs(jobs, today)), "2 moving · 1 done this year · 1 parked");
  });

  it("says when nothing is moving, and says nothing when there are no jobs", () => {
    assert.equal(jobsMeta({ moving: 0, doneThisYear: 3, parked: 0, total: 3 }), "Nothing moving · 3 done this year");
    assert.equal(jobsMeta({ moving: 0, doneThisYear: 0, parked: 0, total: 0 }), "");
  });

  it("folds away only done jobs from earlier years", () => {
    assert.deepEqual(
      jobs.filter((j) => isEarlierYear(j, today)).map((j) => j.title),
      ["Done last year"],
    );
  });
});

describe("the sentence under the name", () => {
  const counts = (moving: number, total = moving) => ({ moving, doneThisYear: 0, parked: 0, total });

  it("says what they are, who to talk to, and what's on", () => {
    assert.equal(
      titleSentence({ kind: "Jewellery shop", contact: "Venkatesh, owner", counts: counts(2) }),
      "Jewellery shop · talk to Venkatesh, owner. 2 jobs moving.",
    );
    assert.equal(titleSentence({ kind: "", contact: "Dr Vivek", counts: counts(1) }), "Talk to Dr Vivek. 1 job moving.");
    assert.equal(titleSentence({ kind: "Clinic", contact: "", counts: counts(0, 2) }), "Clinic. Nothing moving right now.");
  });

  it("says plainly when nobody to talk to is written down, as for a client added with a new job", () => {
    assert.equal(titleSentence({ kind: "", contact: "", counts: counts(0) }), "Nobody to talk to written down yet. No jobs yet.");
  });

  it("puts the year they came in the tag", () => {
    assert.equal(sinceTag(new Date("2018-09-01T00:00:00Z")), "Client since 2018");
  });

  it("counts files across jobs", () => {
    assert.equal(filesCount(28, 4), "28 files across 4 jobs");
    assert.equal(filesCount(1, 1), "1 file on one job");
    assert.equal(filesCount(0, 0), "Nothing here yet");
  });

  it("writes the year only when it isn't this one", () => {
    assert.equal(shortDate(new Date("2026-03-04T00:00:00Z"), today), "4 Mar");
    assert.equal(shortDate(new Date("2025-03-04T00:00:00Z"), today), "4 Mar 2025");
  });
});

describe("money on the client's page", () => {
  const line = (over: Partial<JobMoneyLine> & Pick<JobMoneyLine, "title">): JobMoneyLine => ({
    id: over.title,
    balance: 0,
    overdue: false,
    doneAt: null,
    parked: false,
    ...over,
  });

  it("names the job when one is overdue, and counts them when several are", () => {
    const wedding = line({ title: "Wedding collection shoot", balance: 5000, overdue: true, doneAt: ago(40) });
    assert.deepEqual(overdueSummary([wedding, line({ title: "Sankranti posts", balance: 35000 })]), {
      amount: 5000,
      on: "Wedding collection shoot",
    });
    assert.deepEqual(overdueSummary([wedding, line({ title: "Diwali ads", balance: 60000, overdue: true, doneAt: ago(48) })]), {
      amount: 65000,
      on: "2 jobs",
    });
    assert.equal(overdueSummary([line({ title: "Paid", balance: 0 })]), null);
  });

  it("offers the oldest overdue job first, then what's still owed, then the rest", () => {
    const choices = paymentChoices([
      line({ title: "Sankranti posts", balance: 35000 }),
      line({ title: "Paid off", balance: 0 }),
      line({ title: "Wedding shoot", balance: 5000, overdue: true, doneAt: ago(40) }),
      line({ title: "Diwali ads", balance: 60000, overdue: true, doneAt: ago(48) }),
      line({ title: "Overpaid", balance: -2000 }),
    ]);
    assert.deepEqual(
      choices.map((c) => c.label),
      [
        "Diwali ads · ₹60,000 overdue",
        "Wedding shoot · ₹5,000 overdue",
        "Sankranti posts · ₹35,000 due",
        "Paid off · paid in full",
        "Overpaid · paid in full",
      ],
    );
    assert.deepEqual(
      choices.map((c) => c.owing),
      [true, true, true, false, false],
    );
    assert.equal(choices[4].balance, 0);
  });
});

describe("a client's details", () => {
  it("tidies what was typed", () => {
    assert.deepEqual(parseClientDetails({ name: "  Sri  Lakshmi Jewellers ", kind: " Jewellery shop", contact: "Venkatesh,  owner " }), {
      ok: true,
      value: { name: "Sri Lakshmi Jewellers", kind: "Jewellery shop", contact: "Venkatesh, owner" },
    });
  });

  it("needs a name; what they are and who to talk to may stay empty", () => {
    assert.deepEqual(parseClientDetails({ name: "  ", kind: "", contact: "" }), { ok: false, reason: "Give them a name." });
    assert.equal(parseClientDetails({ name: "Vivek Dental", kind: "", contact: "" }).ok, true);
  });

  it("refuses anything too long, saying which", () => {
    const tooLong = (n: number) => "x".repeat(n + 1);
    assert.equal(parseClientDetails({ name: tooLong(100), kind: "", contact: "" }).ok, false);
    assert.match((parseClientDetails({ name: "A", kind: tooLong(60), contact: "" }) as { reason: string }).reason, /what they are/);
    assert.match((parseClientDetails({ name: "A", kind: "", contact: tooLong(100) }) as { reason: string }).reason, /who to talk to/);
  });

  it("treats a change of spacing as no change, and a change of case as a change", () => {
    const was = { name: "Spice Route", kind: "Restaurant", contact: "Farah, owner" };
    assert.equal(sameDetails(was, { name: "Spice  Route ", kind: "Restaurant", contact: "Farah, owner" }), true);
    assert.equal(sameDetails(was, { name: "Spice route", kind: "Restaurant", contact: "Farah, owner" }), false);
  });
});
