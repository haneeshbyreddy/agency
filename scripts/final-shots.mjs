// Every screen, as the owner and as staff, at laptop and phone widths, plus the
// states worth seeing (a form open, a search, an empty result, "Lost."). For
// the review folder; `scripts/screenshot.mjs` is the one that compares with the
// design.
//
//   APP_URL=http://localhost:3100 node scripts/final-shots.mjs [filter] [--out=review/polish/before]
//
// Writes review/final/<shot>.png (or into --out). Reduce Motion is on, so every animation is
// already in its final state. Warns if any page scrolls sideways.

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "..");
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const outArg = process.argv.find((a) => a.startsWith("--out="));
const OUT = resolve(ROOT, outArg ? outArg.slice("--out=".length) : "review/final");
const filter = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "";

const LAPTOP = { width: 1280, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2 };

const click = (name) => async (page) => {
  await page.getByRole("button", { name }).first().click();
  await page.waitForTimeout(400);
};

/** Opens a <details> by its summary's words (a summary isn't a button to the accessibility tree). */
const openDetails = (text) => async (page) => {
  await page.locator("summary", { hasText: text }).first().click();
  await page.waitForTimeout(800);
};

/** [file name, path, who, viewport, optional step before the shot] */
const SHOTS = [
  ["01-home-owner", "/", "Ravi", LAPTOP],
  ["01-home-staff", "/", "Anjali", LAPTOP],
  ["01-home-owner-phone", "/", "Ravi", PHONE],
  ["01-home-staff-phone", "/", "Karthik", PHONE],
  ["01-home-new-job", "/", "Ravi", LAPTOP, click(/^New job$/)],
  ["01-home-ask-for-leave", "/", "Karthik", LAPTOP, click(/^Ask for leave$/)],
  ["01-home-parked-open", "/", "Ravi", LAPTOP, openDetails(/^Parked/)],

  ["02-job-owner", "/jobs/job-store-launch-video", "Ravi", LAPTOP],
  ["02-job-staff", "/jobs/job-store-launch-video", "Karthik", LAPTOP],
  ["02-job-owner-phone", "/jobs/job-store-launch-video", "Ravi", PHONE],
  ["02-job-staff-phone", "/jobs/job-admissions-brochure", "Anjali", PHONE],
  ["02-job-done", "/jobs/job-diwali-print-ads", "Ravi", LAPTOP],
  ["02-job-parked", "/jobs/job-website-revamp", "Ravi", LAPTOP],

  ["03-clients-owner", "/clients", "Ravi", LAPTOP],
  ["03-clients-staff", "/clients", "Anjali", LAPTOP],
  ["03-clients-owner-phone", "/clients", "Ravi", PHONE],
  ["03-clients-staff-phone", "/clients", "Anjali", PHONE],
  ["03-clients-new-client", "/clients", "Ravi", LAPTOP, click(/^New client$/)],

  ["04-client-owner", "/clients/client-lakshmi", "Ravi", LAPTOP],
  ["04-client-staff", "/clients/client-lakshmi", "Anjali", LAPTOP],
  ["04-client-owner-phone", "/clients/client-lakshmi", "Ravi", PHONE],
  ["04-client-staff-phone", "/clients/client-lakshmi", "Anjali", PHONE],
  ["04-client-record-payment", "/clients/client-lakshmi", "Ravi", LAPTOP, click(/^Record payment$/)],
  ["04-client-quiet", "/clients/client-vivek", "Ravi", LAPTOP],

  ["05-files", "/files", "Ravi", LAPTOP],
  ["05-files-staff", "/files", "Anjali", LAPTOP],
  ["05-files-phone", "/files", "Anjali", PHONE],
  ["05-files-search", "/files?q=launch", "Ravi", LAPTOP],
  ["05-files-final-only", "/files?final=1", "Ravi", LAPTOP],
  ["05-files-client", "/files?client=client-lakshmi", "Ravi", LAPTOP],
  ["05-files-nothing-found", "/files?q=zebra", "Ravi", LAPTOP],

  ["06-office", "/office", "Ravi", LAPTOP],
  ["06-office-phone", "/office", "Ravi", PHONE],
  ["06-office-november", "/office?month=2026-11", "Ravi", LAPTOP],
  ["06-office-staff-gets-lost", "/office", "Anjali", LAPTOP],

  ["07-lost", "/no-such-page", "Ravi", LAPTOP],
  ["07-lost-job", "/jobs/no-such-job", "Ravi", LAPTOP],
  ["07-lost-phone", "/no-such-page", "Ravi", PHONE],

  ["08-signin", "/signin", null, LAPTOP],
  ["08-signin-phone", "/signin", null, PHONE],
  ["08-signin-not-listed", "/signin?state=not-listed", null, LAPTOP],
  ["08-signin-closed", "/signin?state=closed", null, LAPTOP],

  ["09-me-owner", "/settings/me", "Ravi", LAPTOP],
  ["09-me-staff", "/settings/me", "Anjali", LAPTOP],
  ["09-me-staff-phone", "/settings/me", "Anjali", PHONE],
  ["09-people", "/settings/people", "Ravi", LAPTOP],
  ["09-people-phone", "/settings/people", "Ravi", PHONE],
  ["09-invite", "/settings/people/new", "Ravi", LAPTOP],
  ["09-person", "/settings/people/person-anjali", "Ravi", LAPTOP],
  ["09-person-phone", "/settings/people/person-anjali", "Ravi", PHONE],
  ["09-person-closed", "/settings/people/person-rahul", "Ravi", LAPTOP],
  ["09-agency", "/settings/agency", "Ravi", LAPTOP],
  ["09-agency-phone", "/settings/agency", "Ravi", PHONE],
  ["09-avatar-menu", "/", "Ravi", LAPTOP, click(/^Your profile and settings$/)],
];

async function launch() {
  try {
    return await chromium.launch();
  } catch (error) {
    const { readdir } = await import("node:fs/promises");
    const { homedir } = await import("node:os");
    const cache = join(homedir(), "Library/Caches/ms-playwright");
    const shells = (await readdir(cache).catch(() => []))
      .filter((d) => d.startsWith("chromium_headless_shell-"))
      .sort((x, y) => Number(y.split("-")[1]) - Number(x.split("-")[1]));
    const executablePath =
      process.env.CHROMIUM_PATH ?? (shells[0] && join(cache, shells[0], "chrome-headless-shell-mac-arm64/chrome-headless-shell"));
    if (!executablePath) throw error;
    return chromium.launch({ executablePath });
  }
}

async function settle(page) {
  // A route with loading.tsx shows its placeholder first: wait for the real title.
  await page.locator("h1:not([aria-hidden])").first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('[role="status"] [aria-hidden="true"]'), null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await page.waitForTimeout(150);
}

const browser = await launch();
await mkdir(OUT, { recursive: true });
// One signed-in context per person and viewport.
const contexts = new Map();
async function contextFor(who, viewport) {
  const key = `${who}:${viewport.width}`;
  if (contexts.has(key)) return contexts.get(key);
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.deviceScaleFactor,
    reducedMotion: "reduce",
  });
  contexts.set(key, context);
  if (!who) return context; // the door, signed out
  const page = await context.newPage();
  await page.goto(`${APP_URL}/signin/dev`);
  await page.getByRole("button", { name: new RegExp(`^${who}\\b`) }).click();
  await page.waitForURL(`${APP_URL}/`);
  await page.close();
  return context;
}

let failed = 0;
for (const [name, path, who, viewport, before] of SHOTS) {
  if (filter && !name.includes(filter)) continue;
  const context = await contextFor(who, viewport);
  const page = await context.newPage();
  try {
    await page.goto(`${APP_URL}${path}`);
    await settle(page);
    if (before) {
      await before(page);
      await settle(page);
    }
    const file = join(OUT, `${name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    console.log(`${name}${sideways > 0 ? `  WARNING: scrolls sideways by ${sideways}px` : ""}`);
  } catch (error) {
    failed++;
    console.log(`${name}  FAILED: ${error.message.split("\n")[0]}`);
  } finally {
    await page.close();
  }
}

await browser.close();
if (failed) process.exit(1);
