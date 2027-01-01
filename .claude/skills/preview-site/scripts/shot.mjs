// Screenshots the site at phone and desktop widths, in light and dark, and with reduced motion.
// The files are served from disk through request routing, so no server is needed.
//
// Run from a directory where playwright-core is installed (it's loaded from the working directory, so the repo
// stays free of node_modules):
//   node <repo>/.claude/skills/preview-site/scripts/shot.mjs <repo> <outDir>
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";

const { chromium } = createRequire(join(process.cwd(), "noop.js"))("playwright-core");
// An optional third argument is the page to open, such as /shortstories/privacy/; the home page by default.
const [site, out, pagePath = "/"] = process.argv.slice(2);
const types = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".png": "image/png",
};
const cases = [
    ["phone_light", { width: 390, height: 844 }, "light", "no-preference"],
    ["phone_dark", { width: 390, height: 844 }, "dark", "no-preference"],
    ["desktop_light", { width: 1440, height: 900 }, "light", "no-preference"],
    ["desktop_dark", { width: 1440, height: 900 }, "dark", "no-preference"],
    ["phone_reduced", { width: 390, height: 844 }, "light", "reduce"],
];

const browser = await chromium.launch({ channel: "chrome" });
for (const [name, viewport, colorScheme, reducedMotion] of cases) {
    const context = await browser.newContext({ viewport, colorScheme, reducedMotion, deviceScaleFactor: 2 });
    await context.route("https://site.local/**", async (route) => {
        let path = new URL(route.request().url()).pathname;
        if (path.endsWith("/")) path += "index.html";
        try {
            route.fulfill({ body: await readFile(join(site, decodeURIComponent(path))), contentType: types[extname(path)] });
        } catch {
            route.fulfill({ status: 404 });
        }
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    await page.goto(`https://site.local${pagePath}`, { waitUntil: "networkidle" });
    // Put the lens somewhere, then scroll through so every section reveals, and back to the top.
    await page.mouse.move(viewport.width * 0.7, viewport.height * 0.35);
    for (let y = 0; y < 3000; y += 400) {
        await page.evaluate((top) => scrollTo(0, top), y);
        await page.waitForTimeout(150);
    }
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${name}_top.png` });
    await page.screenshot({ path: `${out}/${name}_full.png`, fullPage: true });
    const font = await page.evaluate(() => document.fonts.check('500 40px "Inter"'));
    console.log(`${name}: font ${font ? "loaded" : "MISSING"}, errors: ${errors.join(" | ") || "none"}`);
    await context.close();
}
await browser.close();
