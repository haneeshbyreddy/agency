import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  appUrlFrom,
  buildPeoplePage,
  closedDetail,
  firstNameOf,
  joinedWords,
  leaveWords,
  orderClosed,
  orderPeople,
  parseInvite,
  peopleSentence,
  statusWords,
  welcomeNote,
  whatsAppLink,
  type InviteFields,
  type PersonFacts,
} from "./people";
import type { LeaveYear } from "./leaveBalance";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const TODAY = day("2026-12-19");

let n = 0;
function person(over: Partial<PersonFacts> & { name: string }): PersonFacts {
  n += 1;
  return {
    id: `person-${over.name.toLowerCase()}`,
    fullName: over.name,
    initials: over.name.slice(0, 2).toUpperCase(),
    title: "Designer",
    email: `${over.name.toLowerCase()}@example.com`,
    role: "staff",
    status: "active",
    joinedOn: day("2024-03-04"),
    createdAt: new Date(Date.UTC(2018, 0, n)),
    invitedAt: null,
    avatarMode: "initials",
    googleImage: null,
    closedAt: null,
    ...over,
  };
}

const balance = (left: number, total: number): LeaveYear => ({ year: 2026, entitlement: total, carried: 0, adjustments: 0, taken: total - left, booked: 0, left, total });

describe("the headline", () => {
  const ravi = person({ name: "Ravi", role: "owner" });
  const anjali = person({ name: "Anjali" });
  const neha = person({ name: "Neha", status: "invited" });
  const arun = person({ name: "Arun", status: "invited" });
  const tara = person({ name: "Tara", status: "invited" });

  it("counts everyone on the list and names the one who hasn't signed in", () => {
    assert.deepEqual(peopleSentence([ravi, anjali, neha], ravi.id), {
      kind: "list",
      count: "3 people.",
      waiting: { who: "Neha", verb: "hasn't" },
    });
  });

  it("names two, and counts three or more", () => {
    const two = peopleSentence([ravi, neha, arun], ravi.id);
    assert.deepEqual(two.kind === "list" && two.waiting, { who: "Neha and Arun", verb: "haven't" });
    const three = peopleSentence([ravi, neha, arun, tara], ravi.id);
    assert.deepEqual(three.kind === "list" && three.waiting, { who: "3 people", verb: "haven't" });
  });

  it("has nothing that needs the owner when everyone has signed in", () => {
    assert.deepEqual(peopleSentence([ravi, anjali], ravi.id), { kind: "list", count: "2 people.", waiting: null });
  });

  it("is just you when nobody else is on the list", () => {
    assert.deepEqual(peopleSentence([ravi], ravi.id), { kind: "just-you" });
  });

  it("says one person, not one people", () => {
    const s = peopleSentence([anjali], ravi.id);
    assert.equal(s.kind === "list" && s.count, "1 person.");
  });
});

describe("the order", () => {
  it("puts you first, then the other owners, then staff, each in the order they were added", () => {
    const anjali = person({ name: "Anjali" });
    const ravi = person({ name: "Ravi", role: "owner" });
    const karthik = person({ name: "Karthik" });
    const haneesh = person({ name: "Haneesh", role: "owner" });
    const neha = person({ name: "Neha", status: "invited" });
    const order = orderPeople([neha, karthik, haneesh, anjali, ravi], ravi.id).map((p) => p.name);
    assert.deepEqual(order, ["Ravi", "Haneesh", "Anjali", "Karthik", "Neha"]);
    // Seen by the other owner: they come first instead.
    assert.deepEqual(orderPeople([neha, karthik, haneesh, anjali, ravi], haneesh.id).map((p) => p.name), ["Haneesh", "Ravi", "Anjali", "Karthik", "Neha"]);
  });

  it("lists closed logins most recently closed first", () => {
    const a = person({ name: "Rahul", status: "closed", closedAt: new Date("2026-11-30T13:00:00Z") });
    const b = person({ name: "Vikram", status: "closed", closedAt: new Date("2026-12-10T10:00:00Z") });
    assert.deepEqual(orderClosed([a, b]).map((p) => p.name), ["Vikram", "Rahul"]);
  });
});

describe("the words in a row", () => {
  it("says the month someone joined, or the day they start", () => {
    assert.equal(joinedWords(day("2024-03-04"), TODAY), "Mar 2024");
    assert.equal(joinedWords(TODAY, TODAY), "Dec 2026");
    assert.equal(joinedWords(day("2027-01-02"), TODAY), "starts 2 Jan");
    assert.equal(joinedWords(day("2028-01-02"), TODAY), "starts 2 Jan 2028");
  });

  it("writes paid leave as what's left of the year, in halves", () => {
    assert.equal(leaveWords({ left: 7, total: 12 }), "7 of 12");
    assert.equal(leaveWords({ left: 6.5, total: 12 }), "6.5 of 12");
    assert.equal(leaveWords({ left: 1, total: 2 }), "1 of 2");
  });

  it("says when someone was invited, in the agency's day", () => {
    assert.equal(statusWords({ status: "active", invitedAt: null }), "Active");
    // 11 pm in India on the 16th is still the 16th there, though it is the 16th 17:30 UTC.
    assert.equal(statusWords({ status: "invited", invitedAt: new Date("2026-12-16T17:30:00Z") }), "Invited 16 Dec · not signed in");
    assert.equal(statusWords({ status: "invited", invitedAt: new Date("2026-12-16T19:00:00Z") }), "Invited 17 Dec · not signed in");
    assert.equal(statusWords({ status: "invited", invitedAt: null }), "Invited · not signed in");
  });

  it("says when a login closed and how many jobs they led", () => {
    const closedAt = new Date("2026-11-30T13:00:00Z");
    assert.equal(closedDetail({ title: "Designer", closedAt }, 14), "Designer · closed 30 Nov 2026 · led 14 jobs");
    assert.equal(closedDetail({ title: "Designer", closedAt }, 1), "Designer · closed 30 Nov 2026 · led 1 job");
    assert.equal(closedDetail({ title: "Designer", closedAt }, 0), "Designer · closed 30 Nov 2026");
    assert.equal(closedDetail({ title: "", closedAt }, 2), "closed 30 Nov 2026 · led 2 jobs");
  });
});

describe("the page", () => {
  const ravi = person({ name: "Ravi", fullName: "Ravi Varma", role: "owner", title: "Owner", joinedOn: day("2015-06-01") });
  const anjali = person({ name: "Anjali", fullName: "Anjali Rao", avatarMode: "google", googleImage: "https://example.com/a.jpg" });
  const neha = person({ name: "Neha", fullName: "Neha P", title: "Video editor", status: "invited", joinedOn: day("2027-01-02"), invitedAt: new Date("2026-12-16T05:00:00Z") });
  const rahul = person({ name: "Rahul", fullName: "Rahul Kumar", status: "closed", closedAt: new Date("2026-11-30T13:00:00Z") });
  const page = buildPeoplePage(
    {
      people: [rahul, neha, anjali, ravi],
      salaries: [
        { personId: anjali.id, monthlyAmount: 40000, effectiveMonth: day("2024-03-01"), createdAt: day("2024-03-01") },
        { personId: anjali.id, monthlyAmount: 45000, effectiveMonth: day("2026-04-01"), createdAt: day("2026-03-28") },
        // A raise that starts next month isn't this month's salary.
        { personId: anjali.id, monthlyAmount: 50000, effectiveMonth: day("2027-01-01"), createdAt: day("2026-12-18") },
        { personId: neha.id, monthlyAmount: 30000, effectiveMonth: day("2027-01-01"), createdAt: day("2026-12-16") },
      ],
      leave: new Map([
        [anjali.id, balance(7, 12)],
        [neha.id, balance(0, 0)],
        [ravi.id, balance(12, 12)],
      ]),
      led: new Map([[rahul.id, 14]]),
    },
    ravi.id,
    TODAY,
  );
  const row = (id: string) => page.rows.find((r) => r.id === id)!;

  it("lists everyone not closed, you first, and leaves closed logins for the drawer", () => {
    assert.deepEqual(page.rows.map((r) => r.name), ["Ravi Varma (you)", "Anjali Rao", "Neha P"]);
    assert.deepEqual(page.closed, [{ id: rahul.id, name: "Rahul Kumar", initials: "RA", detail: "Designer · closed 30 Nov 2026 · led 14 jobs" }]);
    assert.deepEqual(page.sentence, { kind: "list", count: "3 people.", waiting: { who: "Neha", verb: "hasn't" } });
  });

  it("shows this month's salary, and the one someone starts on", () => {
    assert.equal(row(anjali.id).salary, "₹45,000");
    assert.equal(row(neha.id).salary, "₹30,000");
    assert.equal(row(ravi.id).salary, null);
  });

  it("shows paid leave only for people on this month's pay run", () => {
    assert.equal(row(anjali.id).leave, "7 of 12");
    assert.equal(row(neha.id).leave, null, "starts next month");
    assert.equal(row(ravi.id).leave, null, "an owner with no salary");
  });

  it("says who is waiting to sign in, and links each row to the person", () => {
    assert.equal(row(neha.id).invited, true);
    assert.equal(row(neha.id).status, "Invited 16 Dec · not signed in");
    assert.equal(row(neha.id).joined, "starts 2 Jan");
    assert.equal(row(anjali.id).status, "Active");
    assert.equal(row(anjali.id).href, `/settings/people/${anjali.id}`);
    assert.equal(row(anjali.id).under, "Designer · anjali@example.com");
  });

  it("uses a Google photo only when they chose it", () => {
    assert.equal(row(anjali.id).image, "https://example.com/a.jpg");
    assert.equal(row(ravi.id).image, null);
    assert.equal(row(ravi.id).you, true);
  });
});

describe("Invite", () => {
  const fields = (over: Partial<InviteFields> = {}): InviteFields => ({
    fullName: "  Neha   P ",
    title: "Video editor",
    email: " Neha.P@Gmail.com ",
    joinedOn: "2027-01-02",
    salary: "₹30,000",
    role: "staff",
    ...over,
  });

  it("tidies what was typed", () => {
    const parsed = parseInvite(fields());
    assert.ok(parsed.ok);
    assert.deepEqual(parsed.value, { fullName: "Neha P", title: "Video editor", email: "neha.p@gmail.com", joinedOn: day("2027-01-02"), salary: 30000, role: "staff" });
  });

  it("takes an empty salary, or 0, as not on the pay run", () => {
    const empty = parseInvite(fields({ salary: "" }));
    assert.ok(empty.ok && empty.value.salary === null);
    const zero = parseInvite(fields({ salary: "0" }));
    assert.ok(zero.ok && zero.value.salary === null);
  });

  it("refuses under the field it is about", () => {
    const refusal = (over: Partial<InviteFields>) => {
      const parsed = parseInvite(fields(over));
      return parsed.ok ? null : [parsed.field, parsed.problem];
    };
    assert.deepEqual(refusal({ fullName: "  " }), ["fullName", "Write their full name."]);
    assert.deepEqual(refusal({ email: "" }), ["email", "Write the Google address they'll sign in with."]);
    assert.deepEqual(refusal({ email: "neha.p@gmail" })?.[0], "email");
    assert.deepEqual(refusal({ joinedOn: "" })?.[0], "joinedOn");
    assert.deepEqual(refusal({ joinedOn: "1899-01-02" }), ["joinedOn", "That date looks wrong. Check the year."]);
    assert.deepEqual(refusal({ salary: "30000.50" }), ["salary", "Write the salary in whole rupees, like 30,000."]);
    assert.deepEqual(refusal({ salary: "thirty" })?.[0], "salary");
    assert.deepEqual(refusal({ salary: "9999999999" })?.[0], "salary");
    assert.deepEqual(refusal({ role: "admin" }), ["role", "Pick Staff or Owner."]);
    assert.deepEqual(refusal({ title: "x".repeat(61) })?.[0], "title");
  });

  it("uses the first name on the button and in the note", () => {
    assert.equal(firstNameOf("  Neha  P "), "Neha");
    assert.equal(firstNameOf(""), "");
  });

  it("writes the note with the app's address and theirs", () => {
    const note = welcomeNote({ name: "Neha", email: "neha.p@gmail.com", appUrl: "https://studio.example.in" });
    assert.equal(
      note,
      "Hi Neha, welcome to the team!\nOpen https://studio.example.in and press Continue with Google.\nUse neha.p@gmail.com, that's the address on the list.",
    );
    assert.equal(whatsAppLink("Hi Neha, welcome!\nUse a & b"), "https://wa.me/?text=Hi%20Neha%2C%20welcome!%0AUse%20a%20%26%20b");
  });

  it("takes the app's address from AUTH_URL, or from the request", () => {
    const headers = (h: Record<string, string>) => ({ get: (name: string) => h[name] ?? null });
    assert.equal(appUrlFrom("https://studio.example.in/api/auth", headers({ host: "localhost:3100" })), "https://studio.example.in");
    assert.equal(appUrlFrom(undefined, headers({ host: "localhost:3100" })), "http://localhost:3100");
    assert.equal(appUrlFrom(undefined, headers({ host: "studio.example.in" })), "https://studio.example.in");
    assert.equal(appUrlFrom("", headers({ host: "internal:3000", "x-forwarded-host": "studio.example.in", "x-forwarded-proto": "https" })), "https://studio.example.in");
    assert.equal(appUrlFrom(undefined, headers({ host: "studio.example.in", "x-forwarded-proto": "https,http" })), "https://studio.example.in");
  });
});
