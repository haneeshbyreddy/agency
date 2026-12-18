// Lighthouse on every screen of the production build, as the owner, as staff
// and signed out, on a phone (Lighthouse's own throttled mobile) and a laptop.
//
//   AUTH_DEV_LOGIN= npx next build
//   AUTH_DEV_LOGIN= npx next start -p 3200          (the "agency-prod-3200" launch config)
//   APP_URL=http://localhost:3200 node scripts/lighthouse.mjs --out=review/polish/lighthouse-before [filter]
//
// Signs in by writing a short-lived Session row for each person (removed at
// the end), so it needs the same database as the app. Writes <out>.json (every
// score, metric and failing audit) and <out>.md (the table).

import "dotenv/config";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import * as chromeLauncher from "chrome-launcher";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import pg from "pg";

const ROOT = resolve(import.meta.dirname, "..");
const APP_URL = process.env.APP_URL ?? "http://localhost:3200";
const outArg = process.argv.find((a) => a.startsWith("--out="));
const OUT = resolve(ROOT, outArg ? outArg.slice("--out=".length) : "review/polish/lighthouse");
const filter = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "";

if (/supabase|amazonaws|neon\.tech/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("This writes sign-in rows: point DATABASE_URL at a local database, not the live one.");
}

/** [name, path, who] */
const PAGES = [
  ["home-owner", "/", "person-ravi"],
  ["home-staff", "/", "person-anjali"],
  ["job-owner", "/jobs/job-store-launch-video", "person-ravi"],
  ["job-staff", "/jobs/job-admissions-brochure", "person-anjali"],
  ["clients-owner", "/clients", "person-ravi"],
  ["clients-staff", "/clients", "person-anjali"],
  ["client-owner", "/clients/client-lakshmi", "person-ravi"],
  ["files", "/files", "person-anjali"],
  ["office", "/office", "person-ravi"],
  ["signin", "/signin", null],
  ["me-staff", "/settings/me", "person-anjali"],
  ["people", "/settings/people", "person-ravi"],
  ["person", "/settings/people/person-anjali", "person-ravi"],
  ["invite", "/settings/people/new", "person-ravi"],
  ["agency", "/settings/agency", "person-ravi"],
];

const FORMS = [
  ["phone", undefined],
  ["laptop", desktopConfig],
];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const tokens = new Map();
async function cookieFor(personId) {
  if (!personId) return undefined;
  if (!tokens.has(personId)) {
    const token = `lighthouse-${randomBytes(16).toString("hex")}`;
    await db.query(
      `INSERT INTO "Session" (id, "sessionToken", "personId", expires) VALUES ($1, $1, $2, now() + interval '1 hour')`,
      [token, personId],
    );
    tokens.set(personId, token);
  }
  return `agency.session=${tokens.get(personId)}`;
}

const chrome = await chromeLauncher.launch({ chromeFlags: ["--headless=new", "--no-first-run"] });
const results = [];
try {
  for (const [name, path, who] of PAGES) {
    if (filter && !name.includes(filter)) continue;
    const cookie = await cookieFor(who);
    for (const [form, config] of FORMS) {
      const runner = await lighthouse(
        `${APP_URL}${path}`,
        {
          port: chrome.port,
          output: "json",
          logLevel: "error",
          onlyCategories: ["performance", "accessibility", "best-practices"],
          extraHeaders: cookie ? { Cookie: cookie } : undefined,
        },
        config,
      );
      const lhr = runner.lhr;
      const score = (id) => Math.round((lhr.categories[id]?.score ?? 0) * 100);
      const metric = (id) => lhr.audits[id]?.numericValue;
      const failing = (category) =>
        lhr.categories[category].auditRefs
          .map((ref) => lhr.audits[ref.id])
          .filter((a) => a && a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "notApplicable")
          .map((a) => ({
            id: a.id,
            title: a.title,
            score: a.score,
            value: a.displayValue,
            items: (a.details?.items ?? []).slice(0, 6).map((item) => item.node?.selector ?? item.node?.snippet ?? (item.description ? `${item.description} ${item.url ?? ""}` : item.url) ?? item.label ?? ""),
          }));
      const row = {
        name,
        form,
        path,
        url: lhr.finalDisplayedUrl,
        performance: score("performance"),
        accessibility: score("accessibility"),
        bestPractices: score("best-practices"),
        lcp: Math.round(metric("largest-contentful-paint") ?? 0),
        cls: Number((metric("cumulative-layout-shift") ?? 0).toFixed(3)),
        tbt: Math.round(metric("total-blocking-time") ?? 0),
        fcp: Math.round(metric("first-contentful-paint") ?? 0),
        failing: { performance: failing("performance"), accessibility: failing("accessibility"), bestPractices: failing("best-practices") },
      };
      results.push(row);
      console.log(
        `${name.padEnd(14)} ${form.padEnd(6)} perf ${row.performance}  a11y ${row.accessibility}  bp ${row.bestPractices}  LCP ${row.lcp}ms  CLS ${row.cls}  TBT ${row.tbt}ms` +
          (row.url.endsWith(path) ? "" : `  (landed on ${row.url})`),
      );
    }
  }
} finally {
  await chrome.kill();
  if (tokens.size) await db.query(`DELETE FROM "Session" WHERE id = ANY($1)`, [[...tokens.values()]]);
  await db.end();
}

await mkdir(dirname(OUT), { recursive: true });
await writeFile(`${OUT}.json`, JSON.stringify(results, null, 2) + "\n");
const lines = [
  "| Screen | Form | Performance | Accessibility | Best practices | LCP | CLS | TBT |",
  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...results.map(
    (r) => `| ${r.name} | ${r.form} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${(r.lcp / 1000).toFixed(1)} s | ${r.cls} | ${r.tbt} ms |`,
  ),
];
await writeFile(`${OUT}.md`, lines.join("\n") + "\n");
console.log(`\nWrote ${OUT}.json and ${OUT}.md`);
