// Measures where each block's ink starts, in CSS px, against the page margin (or, in an app row, the column beside
// its icon). Text should land at 0: its margin-left in styles.css cancels its first letter's side bearing.
// Photos and icons read -1 from their soft shadow. Usage: node ink.mjs <repo>
// Run from a directory where playwright-core is installed, as shot.mjs is.
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
const { chromium } = createRequire(join(process.cwd(), "noop.js"))("playwright-core");
// An optional second argument is a policy page, such as /shortstories/privacy/, to measure its subtitle and every
// paragraph instead of the home page.
const [site, pagePath = "/"] = process.argv.slice(2);
const policy = pagePath !== "/";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png" };
const b = await chromium.launch({ channel: "chrome" });
for (const width of [390, 1440]) {
  const scale = 4;
  const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, reducedMotion: "reduce" });
  await ctx.route("https://site.local/**", async (r) => { let p = new URL(r.request().url()).pathname; if (p.endsWith("/")) p += "index.html"; try { r.fulfill({ body: await readFile(join(site, p)), contentType: types[extname(p)] }); } catch { r.fulfill({ status: 404 }); } });
  const page = await ctx.newPage();
  await page.goto(`https://site.local${pagePath}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  // Hide the lens and make backgrounds plain so only ink counts.
  await page.addStyleTag({ content: ".lens{display:none} *{animation:none!important;transition:none!important} .js [data-reveal]>*{opacity:1!important;transform:none!important}" });
  await page.waitForTimeout(300);
  const mainLeft = await page.evaluate(() => { const m = document.querySelector("main"); return m.getBoundingClientRect().left + parseFloat(getComputedStyle(m).paddingLeft); });
  const colLeft = await page.evaluate(() => document.querySelector(".app > div")?.getBoundingClientRect().left ?? NaN);
  const out = [];
  const paragraphs = policy ? await page.locator(".policy > p").count() : 0;
  const selectors = policy
    ? [".title", ".subtitle", ...Array.from({ length: paragraphs }, (_, i) => `.policy > p:nth-of-type(${i + 1})`), ".pills .pill"]
    : [".photo", ".display", ".subtitle", ".pills .pill", "#startups", "#experience", "#apps", ".logo.thrif", ".logo.google", ".app .icon", "footer p", ".app h3", ".app p", ".app .pills .pill"];
  for (const sel of selectors) {
    const el = page.locator(sel).first();
    const box = await el.boundingBox();
    // Only a text's first line counts: a later line can start further left or right.
    const firstLine = await el.evaluate((e) => { const s = getComputedStyle(e); return e.tagName === "IMG" ? Infinity : parseFloat(s.paddingTop) + (parseFloat(s.lineHeight) || Infinity); });
    const buf = await page.screenshot({ fullPage: true, clip: { x: Math.max(0, box.x - 8), y: box.y, width: Math.min(box.width + 8, 300), height: Math.min(box.height, firstLine) } });
    // Decode the PNG in the page to find the first non-background column.
    const ink = await page.evaluate(async (b64) => {
      const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
      const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, img.width, img.height).data;
      const bg = [d[0], d[1], d[2]];
      for (let x = 0; x < img.width; x++) for (let y = 0; y < img.height; y++) {
        const i = (y * img.width + x) * 4;
        if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60) return x;
      }
      return -1;
    }, buf.toString("base64"));
    const inkX = Math.max(0, box.x - 8) + ink / scale;
    const ref = sel.startsWith(".app ") && sel !== ".app .icon" ? colLeft : mainLeft;
    out.push(`${sel.padEnd(28)} ink at ${(inkX - ref).toFixed(2)}px from ${ref === colLeft ? "its column" : "the margin"} (font-size ${await el.evaluate((e) => getComputedStyle(e).fontSize)})`);
  }
  console.log(`--- ${width}px wide`); console.log(out.join("\n"));
  await ctx.close();
}
await b.close();
