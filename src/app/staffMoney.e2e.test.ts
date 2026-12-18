// Law 2: money never leaves the server for staff. This signs in as every staff
// member against the running app and reads every page they can reach (the
// HTML carries each page's whole server payload), looking for any salary, pay
// line, agreed amount or payment the database holds, written any way the app
// writes money. It also checks that every owner page answers staff with 404.
//
// It needs the app running (APP_URL, default http://localhost:3100) on the
// database in .env; without one it is skipped, and says so.

import "dotenv/config";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";
import pg from "pg";

const APP = process.env.APP_URL ?? "http://localhost:3100";
let reachable = false;

const inr = new Intl.NumberFormat("en-IN");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const tokens: string[] = [];

type Staff = { id: string; name: string; token: string };
let staff: Staff[] = [];
let ownerToken = "";
let money: number[] = [];
let clientIds: string[] = [];
let jobIds: string[] = [];
let personIds: string[] = [];

/** Every way an amount could show: "₹45,000", "45,000" and 45000 in the page's data. */
function patterns(amount: number): RegExp[] {
  const grouped = inr.format(amount).replace(/,/g, "\\,");
  return [new RegExp(`₹\\s?${grouped}(?![\\d,])`), new RegExp(`(?<![\\w.,])${grouped}(?![\\d,])`), new RegExp(`(?<![\\w.])${amount}(?![\\w.])`)];
}

async function page(token: string, path: string) {
  const res = await fetch(`${APP}${path}`, { headers: { cookie: `agency.session=${token}` }, redirect: "manual" });
  return { status: res.status, body: await res.text() };
}

describe("staff never receive money", () => {
  before(async () => {
    reachable = await fetch(`${APP}/signin`, { redirect: "manual" }).then(
      (r) => r.status < 500,
      () => false,
    );
    if (!reachable) return;
    await db.connect();
    const people = await db.query<{ id: string; name: string }>(`SELECT id, name FROM "Person" WHERE role = 'staff' AND status = 'active'`);
    staff = [];
    for (const p of people.rows) {
      const token = `test-${randomBytes(24).toString("base64url")}`;
      tokens.push(token);
      await db.query(`INSERT INTO "Session" (id, "sessionToken", "personId", expires) VALUES ($1, $1, $2, now() + interval '1 hour')`, [token, p.id]);
      staff.push({ ...p, token });
    }
    const owner = await db.query<{ id: string }>(`SELECT id FROM "Person" WHERE role = 'owner' AND status = 'active' LIMIT 1`);
    ownerToken = `test-${randomBytes(24).toString("base64url")}`;
    tokens.push(ownerToken);
    await db.query(`INSERT INTO "Session" (id, "sessionToken", "personId", expires) VALUES ($1, $1, $2, now() + interval '1 hour')`, [ownerToken, owner.rows[0].id]);
    // Amounts under ₹10,000 are left out: as bare numbers they could be anything.
    const amounts = await db.query<{ n: number }>(`
      SELECT DISTINCT n FROM (
        SELECT "monthlyAmount" AS n FROM "SalaryChange"
        UNION SELECT salary FROM "PayLine" UNION SELECT "toPay" FROM "PayLine"
        UNION SELECT "agreedAmount" FROM "Job" UNION SELECT amount FROM "Payment"
      ) m WHERE n >= 10000`);
    money = amounts.rows.map((r) => Number(r.n));
    clientIds = (await db.query<{ id: string }>(`SELECT id FROM "Client"`)).rows.map((r) => r.id);
    jobIds = (await db.query<{ id: string }>(`SELECT id FROM "Job"`)).rows.map((r) => r.id);
    personIds = (await db.query<{ id: string }>(`SELECT id FROM "Person"`)).rows.map((r) => r.id);
  });

  after(async () => {
    if (!reachable) return;
    if (tokens.length) await db.query(`DELETE FROM "Session" WHERE "sessionToken" = ANY($1)`, [tokens]);
    await db.end();
  });

  const needsApp = (t: { skip: (why: string) => void }) => {
    if (!reachable) t.skip(`no app answering at ${APP}`);
    return reachable;
  };

  it("has staff and money to look for", (t) => {
    if (!needsApp(t)) return;
    assert.ok(staff.length > 0, "no active staff in the database");
    assert.ok(money.length > 0, "no amounts in the database");
  });

  // The control: the same search finds money where an owner is meant to see it,
  // so a pass below means there was none, not that the search can't see any.
  it("finds money on an owner's pages", async (t) => {
    if (!needsApp(t)) return;
    for (const path of ["/office", `/settings/people/${staff[0].id}`, ...clientIds.slice(0, 1).map((id) => `/clients/${id}`)]) {
      const { status, body } = await page(ownerToken, path);
      assert.equal(status, 200, `owner ${path} answered ${status}`);
      assert.ok(money.some((amount) => patterns(amount).some((p) => p.test(body))), `no amount found on the owner's ${path}`);
    }
  });

  it("shows no amount on any page staff can reach", async (t) => {
    if (!needsApp(t)) return;
    const paths = [
      "/",
      "/clients",
      "/clients?sort=az",
      "/clients?sort=work",
      "/files",
      "/files?final=1",
      "/settings/me",
      ...clientIds.map((id) => `/clients/${id}`),
      ...jobIds.map((id) => `/jobs/${id}`),
    ];
    const found: string[] = [];
    for (const s of staff) {
      // Every page for the first person; their own pages (Home, Me) for the rest.
      const theirs = s === staff[0] ? paths : ["/", "/settings/me", "/clients"];
      for (const path of theirs) {
        const { status, body } = await page(s.token, path);
        assert.equal(status, 200, `${s.name} ${path} answered ${status}`);
        for (const amount of money) {
          const hit = patterns(amount).find((p) => p.test(body));
          if (hit) found.push(`${s.name} ${path}: ${amount} (${hit.source})`);
        }
      }
    }
    assert.deepEqual(found, [], `money reached a staff browser:\n${found.join("\n")}`);
  });

  it("answers every owner page with 404 and no money", async (t) => {
    if (!needsApp(t)) return;
    const owner = ["/office", "/office?month=2026-11", "/settings/people", "/settings/people/new", "/settings/agency", ...personIds.map((id) => `/settings/people/${id}`)];
    const s = staff[0];
    for (const path of owner) {
      const { status, body } = await page(s.token, path);
      assert.equal(status, 404, `${path} answered ${status} for ${s.name}`);
      for (const amount of money) assert.ok(!patterns(amount).some((p) => p.test(body)), `${path} carried ${amount}`);
    }
  });
});
