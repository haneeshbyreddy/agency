import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildClientsPage,
  clientsTag,
  leadsOf,
  orderClients,
  stageCounts,
  staffNote,
  yoursSentence,
  type ClientJobRow,
  type ClientRow,
  type SortFacts,
} from "./clients";
import type { ClientMoney } from "./derive";

const today = new Date("2026-12-18T00:00:00Z");
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

const PEOPLE = {
  ravi: { name: "Ravi", initials: "RV" },
  anjali: { name: "Anjali", initials: "AN" },
  karthik: { name: "Karthik", initials: "KA" },
};
type Who = keyof typeof PEOPLE;

let n = 0;
function job(over: Partial<Omit<ClientJobRow, "lead" | "leadId" | "helpers">> & { lead?: Who; helpers?: Who[] } = {}): ClientJobRow {
  const { lead = "anjali", helpers = [], ...rest } = over;
  return {
    id: `job-${++n}`,
    title: `Job ${n}`,
    stage: "making",
    deadline: null,
    parkedAt: null,
    stageEvents: [],
    ...rest,
    leadId: `person-${lead}`,
    lead: PEOPLE[lead],
    helpers: helpers.map((h) => ({ personId: `person-${h}` })),
  };
}

const client = (id: string, name: string, jobs: ClientJobRow[], over: Partial<ClientRow> = {}): ClientRow => ({
  id,
  name,
  kind: "School",
  contact: "Mrs Rao, principal",
  since: d("2020-01-01"),
  jobs,
  ...over,
});

const money = (over: Partial<ClientMoney>): ClientMoney => ({
  billed: 0,
  received: 0,
  due: 0,
  overdue: 0,
  oldestOverdueDays: null,
  jobs: 0,
  lastPaid: null,
  ...over,
});

const owner = { id: "person-ravi", role: "owner" as const };
const anjali = { id: "person-anjali", role: "staff" as const };

describe("the tag", () => {
  it("counts clients and those with work on", () => {
    assert.equal(clientsTag(8, 6), "8 clients · 6 with work on");
    assert.equal(clientsTag(1, 0), "1 client · 0 with work on");
    assert.equal(clientsTag(0, 0), "No clients yet");
  });
});

describe("a card's stages and leads", () => {
  it("counts only jobs that are on, in the order a job moves", () => {
    const jobs = [
      job({ stage: "with_client" }),
      job({ stage: "making" }),
      job({ stage: "making" }),
      job({ stage: "done" }),
      job({ stage: "brief", parkedAt: d("2026-11-03") }),
    ];
    assert.deepEqual(stageCounts(jobs), [
      { stage: "making", count: 2 },
      { stage: "with_client", count: 1 },
    ]);
  });

  it("names each lead once, soonest deadline first, and the viewer as you", () => {
    const jobs = [
      job({ lead: "karthik", deadline: d("2026-12-20") }),
      job({ lead: "anjali", deadline: d("2026-12-19") }),
      job({ lead: "anjali", deadline: d("2026-12-24") }),
      job({ lead: "ravi", stage: "done" }),
    ];
    assert.deepEqual(
      leadsOf(jobs, "person-karthik").map((l) => [l.initials, l.isYou]),
      [
        ["AN", false],
        ["KA", true],
      ],
    );
  });
});

describe("the staff line on a card", () => {
  it("shows the viewer's own next job first, with its due words", () => {
    const jobs = [job({ title: "Annual day reel", lead: "karthik", deadline: d("2026-12-19") }), job({ title: "Admissions brochure", deadline: d("2026-12-19"), helpers: [] })];
    assert.deepEqual(staffNote(jobs, "person-anjali", today), { label: "Next for you", job: "Admissions brochure", when: "due Sat 19", late: false });
  });

  it("counts a job you help on, and marks it late when due today or past, unless it's with the client", () => {
    const helping = [job({ title: "Sankranti posts", lead: "karthik", helpers: ["anjali"], deadline: d("2026-12-18") })];
    assert.equal(staffNote(helping, "person-anjali", today).late, true);
    const waiting = [job({ title: "Logo refresh", stage: "with_client", deadline: d("2026-12-16") })];
    assert.deepEqual(staffNote(waiting, "person-anjali", today), { label: "Next for you", job: "Logo refresh", when: "was due Wed 16", late: false });
  });

  it("falls back to the next job anyone has on, then the last one done, then what's parked", () => {
    assert.deepEqual(staffNote([job({ title: "Reel", lead: "karthik" })], "person-anjali", today), {
      label: "Next up",
      job: "Reel",
      when: "no deadline",
      late: false,
    });
    const done = [
      job({ title: "Diwali ads", stage: "done", stageEvents: [{ at: new Date("2026-11-12T10:00:00Z") }] }),
      job({ title: "Older", stage: "done", stageEvents: [{ at: new Date("2026-10-01T10:00:00Z") }] }),
    ];
    assert.deepEqual(staffNote(done, "person-anjali", today), { label: "Last done", job: "Diwali ads", when: "12 Nov", late: false });
    const parked = [job({ title: "Website", parkedAt: new Date("2026-11-03T08:00:00Z") })];
    assert.deepEqual(staffNote(parked, "person-anjali", today), { label: "Parked", job: "Website", when: "since 3 Nov", late: false });
    assert.equal(staffNote([], "person-anjali", today).label, "No jobs yet");
  });
});

describe("sorting", () => {
  const f = (id: string, over: Partial<SortFacts> = {}): SortFacts => ({ id, name: id, on: 0, mine: null, money: null, ...over });

  it("owner, needs you first: most overdue, then most due, then work on, then quiet; A to Z breaks ties", () => {
    const facts = [
      f("Quiet B"),
      f("Quiet A"),
      f("Working", { on: 2, money: { due: 0, overdue: 0 } }),
      f("Due small", { on: 1, money: { due: 25_000, overdue: 0 } }),
      f("Due big", { on: 1, money: { due: 45_000, overdue: 0 } }),
      f("Overdue small", { money: { due: 85_000, overdue: 5_000 } }),
      f("Overdue big", { money: { due: 60_000, overdue: 35_000 } }),
    ].map((x) => (x.money ? x : { ...x, money: { due: 0, overdue: 0 } }));
    assert.deepEqual(orderClients(facts, "needs"), ["Overdue big", "Overdue small", "Due big", "Due small", "Working", "Quiet A", "Quiet B"]);
  });

  it("staff, needs you first: yours by your soonest deadline, then others with work on, then quiet", () => {
    const facts = [f("Quiet"), f("Busy", { on: 3 }), f("Mine later", { on: 1, mine: d("2026-12-23").getTime() }), f("Mine soon", { on: 2, mine: d("2026-12-19").getTime() }), f("Mine undated", { on: 1, mine: Infinity })];
    assert.deepEqual(orderClients(facts, "needs"), ["Mine soon", "Mine later", "Mine undated", "Busy", "Quiet"]);
  });

  it("A to Z ignores case; Most work on puts the busiest first", () => {
    const facts = [f("spice Route", { on: 1 }), f("Apex", { on: 2 }), f("little Oaks", { on: 2 })];
    assert.deepEqual(orderClients(facts, "az"), ["Apex", "little Oaks", "spice Route"]);
    assert.deepEqual(orderClients(facts, "most"), ["Apex", "little Oaks", "spice Route"]);
  });
});

describe("the sentence for staff", () => {
  it("names one or two clients, and counts more", () => {
    assert.equal(yoursSentence([]), "None of them has work on with you right now.");
    assert.equal(yoursSentence(["Little Oaks"]), "You have work on with Little Oaks.");
    assert.equal(yoursSentence(["Little Oaks", "Spice Route"]), "You have work on with Little Oaks and Spice Route.");
    assert.equal(yoursSentence(["A", "B", "C"]), "You have work on with 3 of them.");
  });
});

describe("the whole page", () => {
  const rows = [
    client("client-oaks", "Little Oaks", [job({ lead: "anjali", deadline: d("2026-12-19") }), job({ lead: "karthik", stage: "with_client" })]),
    client("client-apex", "Apex Motors", [job({ lead: "ravi", stage: "brief" })], { kind: "Car showroom", contact: "Nikhil, marketing" }),
    client("client-vivek", "Vivek Dental", [], { kind: "", contact: "", since: d("2026-12-18") }),
  ];
  const owed = new Map([
    ["client-oaks", money({ due: 60_000, overdue: 35_000, lastPaid: d("2026-12-09") })],
    ["client-apex", money({ due: 70_000, overdue: 0 })],
  ]);

  it("owner: due and overdue add up across clients, and every card has its money line", () => {
    const page = buildClientsPage(rows, owed, owner, today);
    assert.equal(page.tag, "3 clients · 2 with work on");
    assert.deepEqual(page.sentence, { kind: "money", due: "₹1,30,000", overdue: "₹35,000" });
    assert.deepEqual(page.orders.needs, ["client-oaks", "client-apex", "client-vivek"]);
    assert.deepEqual(page.cards[0].money, { balance: "₹60,000", overdue: "₹35,000 overdue", paid: "Paid 9 Dec" });
    assert.deepEqual(page.cards[2].money, { balance: "₹0", overdue: null, paid: "No payments yet" });
    assert.equal(page.cards[0].note, null);
    assert.equal(page.cards[1].about, "Car showroom · Nikhil, marketing");
    assert.equal(page.cards[2].about, "Added 18 Dec");
  });

  it("owner with nothing overdue gets no overdue part; with nothing due, says so", () => {
    const calm = new Map([["client-oaks", money({ due: 10_000 })]]);
    assert.deepEqual(buildClientsPage(rows, calm, owner, today).sentence, { kind: "money", due: "₹10,000", overdue: null });
    assert.deepEqual(buildClientsPage(rows, new Map(), owner, today).sentence, { kind: "nothing-due" });
  });

  it("staff: no money anywhere, even if some were passed in by mistake", () => {
    const page = buildClientsPage(rows, owed, anjali, today);
    assert.ok(page.cards.every((c) => c.money === null && c.note !== null));
    assert.deepEqual(page.sentence, { kind: "yours", text: "You have work on with Little Oaks." });
    assert.equal(page.orders.needs[0], "client-oaks");
    assert.equal(page.cards[0].ledBy, "Led by you and Karthik");
    assert.ok(!JSON.stringify(page).includes("₹"));
  });
});
