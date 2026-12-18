// The access rules against a real database (a throwaway one, see testDb.ts):
// the allowlist, closed logins (even with an old session), never zero owners,
// closing with handovers, and addresses. The pure parts are tested in
// identityRules.test.ts.

import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import { emptyTestDatabase, useTestDatabase } from "./testDb";

process.env.AUTH_SECRET ??= "test-secret-for-notes";

type Viewer = import("./auth/look").Viewer;

// Loaded once the test database is ready: these read DATABASE_URL when imported.
let url: string;
let db: typeof import("./db").db;
let checkGoogleSignIn: typeof import("./auth/door").checkGoogleSignIn;
let openNote: typeof import("./auth/note").openNote;
let personAdapter: typeof import("./auth/adapter").personAdapter;
let lookUpToken: typeof import("./auth/look").lookUpToken;
let identity: typeof import("./identity");
let person_: typeof import("./person");

const asViewer = (p: { id: string; name: string; role: "owner" | "staff" }): Viewer => ({ ...p, fullName: p.name, initials: "XX", title: "", image: null });

async function person(name: string, data: Partial<{ role: "owner" | "staff"; status: "invited" | "active" | "closed"; email: string; googleSub: string }> = {}) {
  return db.person.create({
    data: { name, fullName: name, initials: name.slice(0, 2).toUpperCase(), email: `${name.toLowerCase()}@example.com`, role: "staff", status: "active", ...data },
    select: { id: true, name: true, role: true },
  });
}

async function session(personId: string, days = 30) {
  const token = `token-${personId}-${Math.random()}`;
  await db.session.create({ data: { sessionToken: token, personId, expires: new Date(Date.now() + days * 86_400_000) } });
  return token;
}

const google = (email: string, sub = `sub-${email}`, verified = true) => ({ email, email_verified: verified, sub, picture: "https://example.com/photo.jpg" });

before(async () => {
  url = await useTestDatabase();
  ({ db } = await import("./db"));
  ({ checkGoogleSignIn } = await import("./auth/door"));
  ({ openNote } = await import("./auth/note"));
  ({ personAdapter } = await import("./auth/adapter"));
  ({ lookUpToken } = await import("./auth/look"));
  identity = await import("./identity");
  person_ = await import("./person");
});
beforeEach(async () => {
  await emptyTestDatabase(url);
});
after(async () => {
  await db.$disconnect();
});

describe("the allowlist", () => {
  it("lets in an invited address, links the Google account and marks them active", async () => {
    const neha = await person("Neha", { status: "invited" });
    assert.equal(await checkGoogleSignIn(google("Neha@Example.com", "g-neha")), true);
    const after = await db.person.findUniqueOrThrow({ where: { id: neha.id } });
    assert.equal(after.status, "active");
    assert.equal(after.googleSub, "g-neha");
    assert.ok(after.firstSignInAt);
    assert.equal(after.googleImage, "https://example.com/photo.jpg");
    const history = await db.personChange.findMany({ where: { personId: neha.id } });
    assert.deepEqual(history.map((h) => [h.field, h.from, h.to]), [["status", "invited", "active"]]);
    // Auth.js then finds them by that account, and never creates anyone.
    const adapter = personAdapter();
    assert.equal((await adapter.getUserByAccount!({ provider: "google", providerAccountId: "g-neha" }))?.id, neha.id);
    await assert.rejects(async () => adapter.createUser!({ id: "x", email: "x@example.com", emailVerified: null }));
  });

  it("keeps the first sign-in date on later visits", async () => {
    const anjali = await person("Anjali");
    await checkGoogleSignIn(google("anjali@example.com"));
    const first = (await db.person.findUniqueOrThrow({ where: { id: anjali.id } })).firstSignInAt;
    await checkGoogleSignIn(google("anjali@example.com"));
    assert.deepEqual((await db.person.findUniqueOrThrow({ where: { id: anjali.id } })).firstSignInAt, first);
    assert.equal(await db.personChange.count(), 0);
  });

  it("turns away an address that isn't on the list, creating nobody, and keeps the address for the page", async () => {
    const answer = await checkGoogleSignIn(google("stranger@example.com"));
    assert.equal(typeof answer, "string");
    const to = new URL(answer as string, "http://x");
    assert.equal(to.pathname, "/signin");
    assert.equal(to.searchParams.get("state"), "not-listed");
    assert.equal(openNote(to.searchParams.get("note")), "stranger@example.com");
    assert.equal(await db.person.count(), 0);
  });

  it("turns away a closed login", async () => {
    await person("Rahul", { status: "closed" });
    const to = new URL((await checkGoogleSignIn(google("rahul@example.com"))) as string, "http://x");
    assert.equal(to.searchParams.get("state"), "closed");
  });

  it("turns away an address Google hasn't verified", async () => {
    await person("Anjali");
    assert.equal(await checkGoogleSignIn(google("anjali@example.com", "g", false)), "/signin?state=stuck");
  });

  it("stores addresses lowercase, so one address can't be added twice", async () => {
    await assert.rejects(db.person.create({ data: { name: "X", initials: "X", email: "Upper@Example.com" } }), /Person_email_lowercase|check constraint/i);
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    await person("Karthik", { email: "karthik.edits@example.com" });
    const again = await identity.invitePerson(ravi, { fullName: "Karthik S", title: "", email: "Karthik.Edits@example.com", joinedOn: new Date(), salary: null, role: "staff" });
    assert.deepEqual(again, { ok: false, problem: "Karthik already signs in with this address.", field: "email" });
  });
});

describe("sessions", () => {
  it("reads role and status from the database on every request, not from the cookie", async () => {
    const anjali = await person("Anjali");
    const token = await session(anjali.id);
    assert.equal((await lookUpToken(token)).kind, "in");
    await db.person.update({ where: { id: anjali.id }, data: { role: "owner" } });
    const look = await lookUpToken(token);
    assert.equal(look.kind === "in" && look.viewer.role, "owner");
  });

  it("ends when it runs out, and knows no stranger", async () => {
    const anjali = await person("Anjali");
    assert.equal((await lookUpToken(await session(anjali.id, -1))).kind, "ended");
    assert.equal((await lookUpToken("made-up")).kind, "out");
    assert.equal((await lookUpToken(null)).kind, "out");
  });

  it("stops working the moment a login is closed, even an old one", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const anjali = await person("Anjali");
    const token = await session(anjali.id);
    const closed = await identity.closeLogin(ravi, anjali.id, { handovers: {}, lastWorkingDay: new Date() });
    assert.equal(closed.ok, true);
    assert.equal((await lookUpToken(token)).kind, "ended");
    assert.equal(await personAdapter().getSessionAndUser!(token), null);
    // And the door stays shut.
    assert.match((await checkGoogleSignIn(google("anjali@example.com"))) as string, /state=closed/);
  });

  it("signs out on every device", async () => {
    const anjali = await person("Anjali");
    await session(anjali.id);
    await session(anjali.id);
    await identity.endAllSessions(anjali.id);
    assert.equal(await db.session.count({ where: { personId: anjali.id } }), 0);
  });
});

describe("never zero owners", () => {
  it("won't make the only active owner staff", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const outcome = await identity.changeRole(ravi, ravi.id, "staff");
    assert.equal(outcome.ok, false);
    assert.equal((await db.person.findUniqueOrThrow({ where: { id: ravi.id } })).role, "owner");
  });

  it("lets one of two owners make the other staff, and writes it down", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const haneesh = await person("Haneesh", { role: "owner" });
    assert.equal((await identity.changeRole(ravi, haneesh.id, "staff")).ok, true);
    const history = await db.personChange.findMany({ where: { personId: haneesh.id } });
    assert.deepEqual(history.map((h) => [h.field, h.from, h.to, h.byId]), [["role", "owner", "staff", ravi.id]]);
  });

  it("holds when two owners demote each other at the same moment", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const haneesh = asViewer(await person("Haneesh", { role: "owner" }));
    const outcomes = await Promise.all([identity.changeRole(ravi, haneesh.id, "staff"), identity.changeRole(haneesh, ravi.id, "staff")]);
    assert.equal(outcomes.filter((o) => o.ok).length, 1);
    assert.equal(await db.person.count({ where: { role: "owner", status: "active" } }), 1);
  });

  it("won't close the last owner's login, even with two owners closing each other at once", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const haneesh = asViewer(await person("Haneesh", { role: "owner" }));
    const day = new Date();
    const outcomes = await Promise.all([
      identity.closeLogin(ravi, haneesh.id, { handovers: {}, lastWorkingDay: day }),
      identity.closeLogin(haneesh, ravi.id, { handovers: {}, lastWorkingDay: day }),
    ]);
    assert.equal(outcomes.filter((o) => o.ok).length, 1);
    assert.equal(await db.person.count({ where: { role: "owner", status: "active" } }), 1);
  });
});

describe("closing and reopening a login", () => {
  async function jobFor(leadId: string, helperIds: string[] = []) {
    const client = await db.client.upsert({ where: { id: "c" }, update: {}, create: { id: "c", name: "Apex Motors", since: new Date() } });
    return db.job.create({
      data: { title: `Job ${Math.random()}`, clientId: client.id, leadId, stage: "making", helpers: { create: helperIds.map((personId) => ({ personId })) } },
      select: { id: true, title: true },
    });
  }

  it("needs a new lead for every moving job first", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const anjali = await person("Anjali");
    const job = await jobFor(anjali.id);
    const outcome = await identity.closeLogin(ravi, anjali.id, { handovers: {}, lastWorkingDay: new Date() });
    assert.deepEqual(outcome, { ok: false, problem: `Pick a lead for ${job.title} first.`, field: job.id });
    assert.equal((await db.person.findUniqueOrThrow({ where: { id: anjali.id } })).status, "active");
  });

  it("hands jobs over, takes them off jobs they help on, and writes each job's history", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const anjali = await person("Anjali");
    const meera = await person("Meera");
    const led = await jobFor(anjali.id, [meera.id]);
    const helped = await jobFor(meera.id, [anjali.id]);
    const outcome = await identity.closeLogin(ravi, anjali.id, { handovers: { [led.id]: meera.id }, lastWorkingDay: new Date() });
    assert.equal(outcome.ok, true);
    const ledNow = await db.job.findUniqueOrThrow({ where: { id: led.id }, select: { leadId: true, helpers: true } });
    assert.equal(ledNow.leadId, meera.id);
    assert.equal(ledNow.helpers.length, 0, "Meera leads it now, so she isn't also helping");
    assert.equal(await db.jobHelper.count({ where: { jobId: helped.id } }), 0);
    const changes = await db.jobChange.findMany({ orderBy: { field: "asc" } });
    assert.deepEqual(
      changes.map((c) => [c.jobId, c.field, c.from, c.to]),
      [
        [led.id, "lead", anjali.id, meera.id],
        [helped.id, "helpers", anjali.id, null],
      ],
    );
    const closed = await db.person.findUniqueOrThrow({ where: { id: anjali.id } });
    assert.equal(closed.status, "closed");
    assert.equal(closed.closedById, ravi.id);
  });

  it("reopens as active, or as invited for someone who never signed in", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const anjali = await person("Anjali");
    await db.person.update({ where: { id: anjali.id }, data: { firstSignInAt: new Date() } });
    const neha = await person("Neha", { status: "invited" });
    for (const p of [anjali, neha]) await identity.closeLogin(ravi, p.id, { handovers: {}, lastWorkingDay: new Date() });
    await identity.reopenLogin(ravi, anjali.id);
    await identity.reopenLogin(ravi, neha.id);
    assert.equal((await db.person.findUniqueOrThrow({ where: { id: anjali.id } })).status, "active");
    assert.equal((await db.person.findUniqueOrThrow({ where: { id: neha.id } })).status, "invited");
  });
});

describe("a new Google address", () => {
  it("lets only the new account in: the old link and every session go", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const anjali = await person("Anjali", { googleSub: "g-old" });
    await session(anjali.id);
    const outcome = await identity.changeEmail(ravi, anjali.id, "Anjali.New@example.com");
    assert.deepEqual(outcome, { ok: true, value: { email: "anjali.new@example.com" } });
    const after = await db.person.findUniqueOrThrow({ where: { id: anjali.id } });
    assert.equal(after.googleSub, null);
    assert.equal(await db.session.count({ where: { personId: anjali.id } }), 0);
    assert.match((await checkGoogleSignIn(google("anjali@example.com", "g-old"))) as string, /not-listed/);
    assert.equal(await checkGoogleSignIn(google("anjali.new@example.com", "g-new")), true);
  });
});

describe("profile edits", () => {
  it("refuses a save over someone else's change, and writes nothing for no change", async () => {
    const ravi = asViewer(await person("Ravi", { role: "owner" }));
    const anjali = await person("Anjali");
    const opened = (await db.person.findUniqueOrThrow({ where: { id: anjali.id } })).updatedAt.toISOString();
    const first = await identity.updateProfile(ravi, anjali.id, { title: "Senior designer" }, opened);
    assert.equal(first.ok, true);
    const second = await identity.updateProfile(asViewer(anjali), anjali.id, { title: "Lead designer" }, opened);
    assert.equal(second.ok, false);
    assert.ok("conflict" in second && second.conflict.by === "Ravi");
    const now = (await db.person.findUniqueOrThrow({ where: { id: anjali.id } })).updatedAt.toISOString();
    const same = await identity.updateProfile(ravi, anjali.id, { title: "Senior designer" }, now);
    assert.equal(same.ok, true);
    assert.equal(await db.personChange.count({ where: { personId: anjali.id } }), 1);
  });
});

describe("pay and leave history", () => {
  const month = (iso: string) => new Date(`${iso}-01T00:00:00Z`);

  it("adds a salary from a month, says who, and writes nothing for the same salary again", async () => {
    const ravi = await person("Ravi", { role: "owner" });
    const anjali = await person("Anjali");
    const first = await person_.addSalaryChange(db, ravi, anjali.id, { amount: 45000, month: month("2027-01") }, "");
    assert.equal(first.ok, true);
    const rows = await db.salaryChange.findMany({ where: { personId: anjali.id } });
    assert.deepEqual(rows.map((r) => [r.monthlyAmount, r.createdById]), [[45000, ravi.id]]);
    const was = rows[0].createdAt.toISOString();
    assert.equal((await person_.addSalaryChange(db, ravi, anjali.id, { amount: 45000, month: month("2027-01") }, was)).ok, true);
    assert.equal(await db.salaryChange.count({ where: { personId: anjali.id } }), 1);
  });

  it("refuses a salary save over another owner's, without writing", async () => {
    const ravi = await person("Ravi", { role: "owner" });
    const haneesh = await person("Haneesh", { role: "owner" });
    const anjali = await person("Anjali");
    await person_.addSalaryChange(db, haneesh, anjali.id, { amount: 50000, month: month("2027-01") }, "");
    const stale = await person_.addSalaryChange(db, ravi, anjali.id, { amount: 48000, month: month("2027-01") }, "");
    assert.equal(stale.ok, false);
    assert.ok(!stale.ok && stale.conflict?.by === "Haneesh");
    assert.equal(await db.salaryChange.count({ where: { personId: anjali.id } }), 1);
  });

  it("never changes a confirmed month: a salary from it, or from before it, is refused", async () => {
    const ravi = await person("Ravi", { role: "owner" });
    const anjali = await person("Anjali");
    await db.payRun.create({ data: { month: month("2026-11"), confirmedAt: new Date() } });
    for (const from of ["2026-11", "2026-10"]) {
      const outcome = await person_.addSalaryChange(db, ravi, anjali.id, { amount: 60000, month: month(from) }, "");
      assert.equal(outcome.ok, false, `a salary from ${from} went through`);
    }
    assert.equal((await person_.addSalaryChange(db, ravi, anjali.id, { amount: 60000, month: month("2026-12") }, "")).ok, true);
  });

  it("adds paid leave days in halves with a reason, and refuses a stale save", async () => {
    const ravi = await person("Ravi", { role: "owner" });
    const anjali = await person("Anjali");
    assert.equal((await person_.addLeaveAdjustment(db, ravi, anjali.id, { days: 1.5, reason: "Worked the Diwali weekend", year: 2026 }, "")).ok, true);
    assert.equal((await person_.addLeaveAdjustment(db, ravi, anjali.id, { days: 1.25, reason: "x", year: 2026 }, "")).ok, false);
    assert.equal((await person_.addLeaveAdjustment(db, ravi, anjali.id, { days: 1, reason: "  ", year: 2026 }, "")).ok, false);
    assert.equal((await person_.addLeaveAdjustment(db, ravi, anjali.id, { days: -1, reason: "Taken twice", year: 2026 }, "")).ok, false, "a stale was must be refused");
    const rows = await db.leaveAdjustment.findMany({ where: { personId: anjali.id } });
    assert.deepEqual(rows.map((r) => [Number(r.days), r.reason, r.createdById]), [[1.5, "Worked the Diwali weekend", ravi.id]]);
  });
});
