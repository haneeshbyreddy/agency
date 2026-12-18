// Puts each before and after shot of the polish pass side by side.
//
//   node scripts/polish-pairs.mjs [filter]
//
// Reads review/polish/before/<shot>.png and review/polish/after/<shot>.png
// (both from scripts/final-shots.mjs --out=…) and writes
// review/polish/pairs/<shot>.png, with how many pixels changed in the label.

import { mkdir, readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "..");
const BEFORE = join(ROOT, "review/polish/before");
const AFTER = join(ROOT, "review/polish/after");
const OUT = join(ROOT, "review/polish/pairs");
const filter = process.argv[2] ?? "";

const shots = (await readdir(AFTER)).filter((f) => f.endsWith(".png") && f.includes(filter)).sort();
await mkdir(OUT, { recursive: true });
// Like final-shots: fall back to an installed headless shell or the full browser.
async function launch() {
  try {
    return await chromium.launch();
  } catch (error) {
    const { homedir } = await import("node:os");
    const cache = join(homedir(), "Library/Caches/ms-playwright");
    const shells = (await readdir(cache).catch(() => []))
      .filter((d) => d.startsWith("chromium_headless_shell-"))
      .sort((x, y) => Number(y.split("-")[1]) - Number(x.split("-")[1]));
    const executablePath =
      process.env.CHROMIUM_PATH ?? (shells[0] ? join(cache, shells[0], "chrome-headless-shell-mac-arm64/chrome-headless-shell") : chromium.executablePath());
    if (!executablePath) throw error;
    return chromium.launch({ executablePath });
  }
}
const browser = await launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

const dataUrl = async (file) => `data:image/png;base64,${(await readFile(file)).toString("base64")}`;

for (const shot of shots) {
  const before = await dataUrl(join(BEFORE, shot)).catch(() => null);
  const after = await dataUrl(join(AFTER, shot));
  const phone = shot.includes("phone");
  const width = phone ? 390 : 1280;
  await page.setViewportSize({ width: width * 2 + 72, height: 600 });
  await page.setContent(`<!doctype html><html><body style="margin:0;padding:24px;background:#e7e5e1;font:600 18px system-ui;display:flex;gap:24px;align-items:flex-start">
    <figure style="margin:0;width:${width}px"><figcaption style="margin-bottom:10px">Before</figcaption>${
      before ? `<img src="${before}" style="width:${width}px;display:block;outline:1px solid #ccc">` : "<p>(no before shot)</p>"
    }</figure>
    <figure style="margin:0;width:${width}px"><figcaption style="margin-bottom:10px">After</figcaption><img src="${after}" style="width:${width}px;display:block;outline:1px solid #ccc"></figure>
  </body></html>`);
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));
  await page.screenshot({ path: join(OUT, shot), fullPage: true });
  console.log(shot);
}

await browser.close();
