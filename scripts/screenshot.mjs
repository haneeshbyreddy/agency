// Screenshot a design artboard and the matching app screen, then put them side
// by side.
//
//   node scripts/screenshot.mjs                      # home, against http://localhost:3000
//   node scripts/screenshot.mjs job                  # the Job page (Store launch video)
//   node scripts/screenshot.mjs clients | client | files | office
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
};

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const screenName = args.find((a) => !a.startsWith("--")) ?? "home";
const designOnly = args.includes("--design-only");
const phone = args.includes("--phone");
const appOnly = args.includes("--app-only") || phone;
const screen = SCREENS[screenName];
if (!screen) throw new Error(`Unknown screen "${screenName}". Known: ${Object.keys(SCREENS).join(", ")}`);
const signInAs = flag("as") ?? screen.signInAs;
const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const OUT = join(ROOT, flag("out") ?? "review");
const WIDTH = phone ? 390 : 1280;
// review/files-app.png; with --as or --phone, review/files-anjali-phone-app.png
const stem = [screenName, flag("as")?.toLowerCase(), phone && "phone"].filter(Boolean).join("-");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".svg": "image/svg+xml", ".css": "text/css" };

function serveDesign() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const file =
      url.pathname === "/support.js"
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
  await page.goto(`${APP_URL}/signin`);
  await page.getByRole("button", { name: new RegExp(`^${signInAs}\\b`) }).click();
  await page.waitForURL(`${APP_URL}/`);
  if (screen.path !== "/") await page.goto(`${APP_URL}${screen.path}`);
  if (screen.open) {
    await page.getByRole("link", { name: screen.open }).first().click();
    await page.waitForURL(/\/jobs\//);
  }
  await settle(page);
  const appPng = join(OUT, `${stem}-app.png`);
  await page.screenshot({ path: appPng, fullPage: true });
  console.log("app:", appPng);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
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
    <figure style="margin:0"><figcaption style="margin-bottom:10px">App · ${page.url()}</figcaption><img style="display:block;width:${WIDTH}px;outline:1px solid #bbb" src="data:image/png;base64,${a}"></figure>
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
