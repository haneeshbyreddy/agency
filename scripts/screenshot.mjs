// Screenshot a design artboard and the matching app screen, then put them side
// by side.
//
//   node scripts/screenshot.mjs                      # home, against http://localhost:3000
//   node scripts/screenshot.mjs job                  # the Job page (Store launch video)
//   node scripts/screenshot.mjs clients | client | files | office
//   node scripts/screenshot.mjs signin | welcome | not-listed | closed | stuck
//   node scripts/screenshot.mjs me | people | invite | person | agency
//   node scripts/screenshot.mjs flows | states       # boards only
//   node scripts/screenshot.mjs --design-only
//   node scripts/screenshot.mjs files --as=Anjali    # signed in as someone else (staff)
//   node scripts/screenshot.mjs files --phone        # 390 px wide, app only
//   node scripts/screenshot.mjs files --out=review/final --app-only
//   APP_URL=http://localhost:3001 node scripts/screenshot.mjs
//
// Writes review/<screen>-design.png, review/<screen>-app.png and
// review/<screen>-side-by-side.png. Both are taken at 1280 px wide with
// Reduce Motion on, so every animation is already in its final state.

import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "..");
const SCREENS = {
  home: { design: "01-home.html", path: "/", signInAs: "Ravi" },
  // Opened from its chip on Home, as someone would.
  job: { design: "02-job.html", path: "/", signInAs: "Ravi", open: /^Store launch video,/ },
  clients: { design: "03-clients.html", path: "/clients", signInAs: "Ravi" },
  // Seed ids are stable, so the client's page has a fixed address.
  client: { design: "04-client.html", path: "/clients/client-lakshmi", signInAs: "Ravi" },
  files: { design: "05-files.html", path: "/files", signInAs: "Ravi" },
  office: { design: "06-office.html", path: "/office", signInAs: "Ravi" },

  // Identity (design/source/identity). signInAs: null is signed out. `note`
  // is an address the sign-in page shows, sealed the way the app seals it.
  signin: { design: "identity/Signin.dc.html?screen=Come on in", path: "/signin", signInAs: null },
  // The welcome moment plays with motion on, and is caught before it moves on to Home.
  welcome: { design: "identity/Signin.dc.html?screen=Welcome moment", path: "/signin/welcome", signInAs: "Anjali", motion: true, catchAt: 1100 },
  "not-listed": { design: "identity/Signin.dc.html?screen=Not on the list", path: "/signin?state=not-listed", note: "someone.new@example.com", signInAs: null },
  closed: { design: "identity/Signin.dc.html?screen=Login closed", path: "/signin?state=closed", note: "rahul.kumar@example.com", signInAs: null },
  stuck: { design: "identity/Signin.dc.html?screen=Google did not answer", path: "/signin?state=stuck", signInAs: null },
  me: { design: "identity/SettingsMe.dc.html", path: "/settings/me", signInAs: "Anjali" },
  people: { design: "identity/SettingsPeople.dc.html", path: "/settings/people", signInAs: "Ravi" },
  invite: { design: "identity/SettingsInvite.dc.html", path: "/settings/people/new", signInAs: "Ravi" },
  person: { design: "identity/SettingsPerson.dc.html", path: "/settings/people/person-anjali", signInAs: "Ravi" },
  agency: { design: "identity/SettingsAgency.dc.html", path: "/settings/agency", signInAs: "Ravi" },
  // Boards with no one screen of their own, kept for reference: design only.
  flows: { design: "identity/Flows.dc.html", designOnly: true },
  states: { design: "identity/SettingsStates.dc.html", designOnly: true },
};

// The sign-in page's sealed note, made by the app's own code (src/lib/auth/note.ts).
async function sealed(email) {
  const { execFileSync } = await import("node:child_process");
  const code = `import "dotenv/config"; import { sealNote } from "./src/lib/auth/note.ts"; process.stdout.write(sealNote(${JSON.stringify(email)}));`;
  return execFileSync("npx", ["tsx", "--eval", code], { cwd: ROOT, encoding: "utf8" }).trim();
}

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const screenName = args.find((a) => !a.startsWith("--")) ?? "home";
const designOnly = args.includes("--design-only") || SCREENS[screenName]?.designOnly;
const phone = args.includes("--phone");
const appOnly = args.includes("--app-only") || phone;
const screen = SCREENS[screenName];
if (!screen) throw new Error(`Unknown screen "${screenName}". Known: ${Object.keys(SCREENS).join(", ")}`);
const signInAs = flag("as") ?? screen.signInAs;
const appPath = screen.note ? `${screen.path}&note=${await sealed(screen.note)}` : screen.path;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const OUT = resolve(ROOT, flag("out") ?? "review");
const WIDTH = phone ? 390 : 1280;
// review/files-app.png; with --as or --phone, review/files-anjali-phone-app.png
const stem = [screenName, flag("as")?.toLowerCase(), phone && "phone"].filter(Boolean).join("-");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml", ".css": "text/css" };

function serveDesign() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const file =
      url.pathname.endsWith("/support.js")
        ? join(ROOT, "scripts/design-preview/support.js")
        : join(ROOT, "design/source", url.pathname.replace(/^\/+/, ""));
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

// Wait for fonts and for every animation to finish. (Some design artboards set
// animations inline, which Reduce Motion doesn't switch off.)
async function settle(page) {
  // A route with loading.tsx shows its placeholder first: wait for the real title.
  await page.locator("h1:not([aria-hidden])").first().waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('[role="status"] [aria-hidden="true"]'), null, { timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await page.waitForTimeout(150);
}

// Use Playwright's own browser if it is installed; otherwise the newest
// headless shell already in the cache (or CHROMIUM_PATH), to avoid a download.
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
      process.env.CHROMIUM_PATH ??
      (shells[0] && join(cache, shells[0], "chrome-headless-shell-mac-arm64/chrome-headless-shell"));
    if (!executablePath) throw error;
    return chromium.launch({ executablePath });
  }
}

const browser = await launch();
const context = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: phone ? 2 : 1 });
const motionContext = screen.motion ? await browser.newContext({ viewport: { width: WIDTH, height: 900 }, deviceScaleFactor: phone ? 2 : 1 }) : null;
const page = await context.newPage();
await mkdir(OUT, { recursive: true });

const designPng = join(OUT, `${screenName}-design.png`);
if (!appOnly) {
  const server = await serveDesign();
  const { port } = server.address();
  await page.goto(`http://127.0.0.1:${port}/${screen.design}`);
  await page.waitForSelector("html[data-rendered]");
  await settle(page);
  await page.screenshot({ path: designPng, fullPage: true });
  server.close();
  console.log("design:", designPng);
}

if (!designOnly) {
  const app = motionContext ? await motionContext.newPage() : page;
  if (signInAs) {
    await app.goto(`${APP_URL}/signin/dev`);
    await app.getByRole("button", { name: new RegExp(`^${signInAs}\\b`) }).click();
    await app.waitForURL(`${APP_URL}/`);
  }
  if (appPath !== "/") await app.goto(`${APP_URL}${appPath}`);
  if (screen.open) {
    await app.getByRole("link", { name: screen.open }).first().click();
    await app.waitForURL(/\/jobs\//);
  }
  if (screen.catchAt) await app.waitForTimeout(screen.catchAt);
  else await settle(app);
  const appPng = join(OUT, `${stem}-app.png`);
  await app.screenshot({ path: appPng, fullPage: true });
  console.log("app:", appPng);
  const sideways = await app.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (sideways > 0) console.log(`WARNING: the page scrolls sideways by ${sideways}px`);
}

if (!designOnly && !appOnly) {
  const appPng = join(OUT, `${stem}-app.png`);

  const b64 = async (p) => (await readFile(p)).toString("base64");
  const [d, a] = [await b64(designPng), await b64(appPng)];
  const sbs = await context.newPage();
  await sbs.setViewportSize({ width: WIDTH * 2 + 72, height: 900 });
  await sbs.setContent(`<!doctype html><html><body style="margin:0;padding:24px;background:#e7e5e1;font:600 18px system-ui;display:flex;gap:24px;align-items:flex-start">
    <figure style="margin:0"><figcaption style="margin-bottom:10px">Design · design/source/${screen.design}</figcaption><img style="display:block;width:${WIDTH}px;outline:1px solid #bbb" src="data:image/png;base64,${d}"></figure>
    <figure style="margin:0"><figcaption style="margin-bottom:10px">App · ${APP_URL}${screen.path}</figcaption><img style="display:block;width:${WIDTH}px;outline:1px solid #bbb" src="data:image/png;base64,${a}"></figure>
  </body></html>`);
  const sbsPng = join(OUT, `${stem}-side-by-side.png`);
  await sbs.screenshot({ path: sbsPng, fullPage: true });
  console.log("side by side:", sbsPng);

  // Pixel diff: the design faded, with every differing pixel in red. Also
  // lists the bands of rows that differ, so each one can be looked at.
  const diff = await sbs.evaluate(
    async ({ d, a }) => {
      const load = (b64) =>
        new Promise((ok) => {
          const img = new Image();
          img.onload = () => ok(img);
          img.src = `data:image/png;base64,${b64}`;
        });
      const [di, ai] = await Promise.all([load(d), load(a)]);
      const w = Math.max(di.width, ai.width);
      const h = Math.max(di.height, ai.height);
      const pixels = (img) => {
        const c = new OffscreenCanvas(w, h);
        const x = c.getContext("2d");
        x.fillStyle = "#fff";
        x.fillRect(0, 0, w, h);
        x.drawImage(img, 0, 0);
        return x.getImageData(0, 0, w, h).data;
      };
      const [pd, pa] = [pixels(di), pixels(ai)];
      const out = new OffscreenCanvas(w, h);
      const ox = out.getContext("2d");
      const od = ox.createImageData(w, h);
      let count = 0;
      const rows = new Uint8Array(h);
      for (let i = 0; i < pd.length; i += 4) {
        const delta = Math.abs(pd[i] - pa[i]) + Math.abs(pd[i + 1] - pa[i + 1]) + Math.abs(pd[i + 2] - pa[i + 2]);
        const grey = 255 - (255 - (pd[i] + pd[i + 1] + pd[i + 2]) / 3) * 0.25;
        if (delta > 48) {
          count++;
          rows[Math.floor(i / 4 / w)] = 1;
          od.data.set([230, 30, 60, 255], i);
        } else od.data.set([grey, grey, grey, 255], i);
      }
      ox.putImageData(od, 0, 0);
      const bands = [];
      for (let y = 0; y < h; y++) {
        if (!rows[y]) continue;
        const last = bands[bands.length - 1];
        if (last && y - last[1] <= 8) last[1] = y;
        else bands.push([y, y]);
      }
      const blob = await out.convertToBlob({ type: "image/png" });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return { count, total: w * h, size: [di.width, di.height, ai.width, ai.height], bands, png: btoa(bin) };
    },
    { d, a },
  );
  const { writeFile } = await import("node:fs/promises");
  const diffPng = join(OUT, `${stem}-diff.png`);
  await writeFile(diffPng, Buffer.from(diff.png, "base64"));
  console.log("diff:", diffPng);
  console.log(`sizes: design ${diff.size[0]}×${diff.size[1]}, app ${diff.size[2]}×${diff.size[3]}`);
  console.log(`${diff.count} of ${diff.total} pixels differ (${((diff.count / diff.total) * 100).toFixed(3)}%)`);
  console.log("rows that differ:", diff.bands.map(([s, e]) => (s === e ? `${s}` : `${s}–${e}`)).join(", ") || "none");
}

await browser.close();
