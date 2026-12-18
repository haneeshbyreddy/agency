import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { doorAnswer } from "./auth/doorRules";
import { openNote, sealNote } from "./auth/note";
import { refuseDevLoginInProduction } from "./auth/devGuard";
import { normalizeEmail } from "./email";
import { closeProblem, initialsOf, roleProblem, type CloseCheck } from "./identityRules";

process.env.AUTH_SECRET ??= "test-secret-for-notes";
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("the door (the allowlist)", () => {
  it("lets in an address on the list, invited or active", () => {
    assert.deepEqual(doorAnswer("neha.p@example.com", true, { status: "invited" }), { kind: "in" });
    assert.deepEqual(doorAnswer("neha.p@example.com", true, { status: "active" }), { kind: "in" });
  });
  it("turns away an address that isn't on the list, and says which", () => {
    assert.deepEqual(doorAnswer("someone@example.com", true, null), { kind: "not-listed", email: "someone@example.com" });
  });
  it("turns away a closed login", () => {
    assert.deepEqual(doorAnswer("rahul.kumar@example.com", true, { status: "closed" }), { kind: "closed", email: "rahul.kumar@example.com" });
  });
  it("needs Google to vouch for the address", () => {
    assert.deepEqual(doorAnswer("neha.p@example.com", false, { status: "active" }), { kind: "stuck" });
    assert.deepEqual(doorAnswer("", true, null), { kind: "stuck" });
  });
  it("reads addresses ignoring case and spaces", () => {
    assert.equal(normalizeEmail("  Neha.P@Gmail.COM "), "neha.p@gmail.com");
    assert.equal(normalizeEmail("not an address"), null);
    assert.equal(normalizeEmail("a@b"), null);
  });
});

describe("the note the sign-in page reads", () => {
  it("carries the address sealed, and opens again", () => {
    const note = sealNote("neha.p@example.com");
    assert.ok(!note.includes("neha"));
    assert.equal(openNote(note), "neha.p@example.com");
  });
  it("says nothing when made up, damaged or old", () => {
    assert.equal(openNote("made-up"), null);
    const note = sealNote("neha.p@example.com", Date.now() - 11 * 60_000);
    assert.equal(openNote(note), null);
    assert.equal(openNote(`${sealNote("neha.p@example.com").slice(0, -2)}AA`), null);
  });
});

describe("the dev picker in production", () => {
  it("stops the app", () => {
    assert.throws(() => refuseDevLoginInProduction({ NODE_ENV: "production", AUTH_DEV_LOGIN: "1" }), /AUTH_DEV_LOGIN/);
  });
  it("is fine in development, and in production without it", () => {
    refuseDevLoginInProduction({ NODE_ENV: "development", AUTH_DEV_LOGIN: "1" });
    refuseDevLoginInProduction({ NODE_ENV: "production" });
  });
});

describe("never zero owners: roles", () => {
  it("won't make the only active owner staff", () => {
    assert.match(roleProblem({ from: "owner", to: "staff", status: "active", activeOwners: 1, isYou: true })!, /only owner/);
  });
  it("lets another owner make an owner staff when there are two", () => {
    assert.equal(roleProblem({ from: "owner", to: "staff", status: "active", activeOwners: 2, isYou: false }), null);
  });
  it("won't let an owner make themselves staff", () => {
    assert.match(roleProblem({ from: "owner", to: "staff", status: "active", activeOwners: 2, isYou: true })!, /Another owner/);
  });
  it("doesn't count an invited owner as the one owner", () => {
    // Demoting an invited owner never leaves the agency without its active one.
    assert.equal(roleProblem({ from: "owner", to: "staff", status: "invited", activeOwners: 1, isYou: false }), null);
  });
  it("always lets someone become an owner, unless their login is closed", () => {
    assert.equal(roleProblem({ from: "staff", to: "owner", status: "active", activeOwners: 1, isYou: false }), null);
    assert.match(roleProblem({ from: "staff", to: "owner", status: "closed", activeOwners: 1, isYou: false })!, /Reopen/);
  });
});

describe("closing a login", () => {
  const base: CloseCheck = {
    isYou: false,
    status: "active",
    role: "staff",
    activeOwners: 1,
    leads: [
      { id: "j1", title: "Admissions brochure" },
      { id: "j2", title: "Menu redesign" },
    ],
    handovers: { j1: "meera", j2: "divya" },
    takers: new Set(["meera", "divya"]),
    lastWorkingDay: d("2026-12-31"),
    joinedOn: d("2024-03-04"),
  };
  it("can go ahead once every moving job they lead has a new lead", () => {
    assert.equal(closeProblem(base), null);
  });
  it("names the job that still needs a lead", () => {
    assert.deepEqual(closeProblem({ ...base, handovers: { j1: "meera" } }), { problem: "Pick a lead for Menu redesign first.", field: "j2" });
  });
  it("won't hand a job to someone who can't take it", () => {
    assert.ok(closeProblem({ ...base, handovers: { j1: "meera", j2: "rahul" } }));
  });
  it("won't close the only active owner, or your own login", () => {
    assert.match(closeProblem({ ...base, role: "owner", leads: [] })!.problem, /only owner/);
    assert.match(closeProblem({ ...base, isYou: true })!.problem, /Another owner/);
  });
  it("won't close a login twice, or end it before they joined", () => {
    assert.ok(closeProblem({ ...base, status: "closed" }));
    assert.equal(closeProblem({ ...base, lastWorkingDay: d("2024-01-01") })?.field, "lastWorkingDay");
  });
  it("makes initials from a name", () => {
    assert.equal(initialsOf("Neha P"), "NP");
    assert.equal(initialsOf("Anjali"), "AN");
    assert.equal(initialsOf("Karthik Subramanian Iyer"), "KI");
  });
});

describe("OWNER_EMAILS", () => {
  it("reads addresses, with or without a name, ignoring case and repeats", async () => {
    const { parseOwnerEmails } = await import("./ownerEmails");
    const { owners, problems } = parseOwnerEmails(" Haneesh Byreddy <Haneesh@Example.com>, ravi.varma@example.com ,haneesh@example.com");
    assert.deepEqual(problems, []);
    assert.deepEqual(owners, [
      { email: "haneesh@example.com", fullName: "Haneesh Byreddy", name: "Haneesh", initials: "HB" },
      { email: "ravi.varma@example.com", fullName: "Ravi Varma", name: "Ravi", initials: "RV" },
    ]);
  });
  it("says which entry isn't an address", async () => {
    const { parseOwnerEmails } = await import("./ownerEmails");
    assert.deepEqual(parseOwnerEmails("haneesh").problems, ['"haneesh" isn\'t an email address.']);
    assert.deepEqual(parseOwnerEmails(undefined).owners, []);
  });
});
