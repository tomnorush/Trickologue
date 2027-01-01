// Checks the installable web app (dist/web) in headless Chrome, served under a sub-path as
// GitHub Pages does: install files, offline use with the server gone, own tricks, EN / LT,
// backup and restore, two open pages, and an update. Screenshots go to tools/out/.
//
// Usage: node tools/build.mjs && node tools/test-web.mjs   (needs Playwright)
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { dirname, extname, join } from "node:path";
import assert from "node:assert/strict";
import { launch } from "./browser.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "tools/out");
const site = join(outDir, "site"); // a copy, so the update check can change it
rmSync(site, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
cpSync(join(root, "dist/web"), site, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml" };
let serverUp = true;
const server = createServer((req, res) => {
  if (!serverUp) return req.socket.destroy();
  const path = new URL(req.url, "http://x").pathname.replace(/^\/Trickologue\//, "").replace(/^$/, "index.html");
  const file = join(site, path);
  if (path.includes("..") || !existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(file)] }).end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = `${origin}/Trickologue/`;

const browser = await launch();
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-GB" };
const shot = (page, name) => page.screenshot({ path: join(outDir, `web-${name}.png`) });
const total = async (page) => (await page.locator(".big").innerText()).replace(/\s+/g, " ").trim();
const saved = (page) => page.waitForTimeout(250); // the page saves a moment after each change
const FRONT = "#t-level1_kick_front";
const BACK = "#t-level1_kick_back";
const restore = async (page, name, body) => {
  // The page draws a new message for every file, so wait for one that was not there before.
  await page.evaluate(() => document.getElementById("notice")?.setAttribute("data-old", ""));
  const chooser = page.waitForEvent("filechooser");
  await page.click("[data-import]");
  await (await chooser).setFiles({ name, mimeType: "application/json", buffer: Buffer.from(body) });
  await page.waitForSelector("#notice:not([data-old])");
};

async function open(context, problems) {
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("request", (r) => { if (!r.url().startsWith(origin) && !/^(data|blob):/.test(r.url())) problems.push("outside request: " + r.url()); });
  await page.goto(url);
  return page;
}

// ---------- The files a phone needs to install it ----------
const html = readFileSync(join(site, "index.html"), "utf8");
const manifest = JSON.parse(readFileSync(join(site, "manifest.webmanifest"), "utf8"));
assert.match(html, /"desc":\{\}/, "the web app never carries the book's text");
assert.equal(manifest.display, "standalone");
for (const icon of manifest.icons) {
  const png = readFileSync(join(site, icon.src));
  assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
}
console.log("install files  ok");

const problems = [];
const context = await browser.newContext({ ...phone, acceptDownloads: true });
const page = await open(context, problems);
await page.waitForFunction(() => document.getElementById("offline").textContent === "Ready to use offline.");
{
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  // Test contexts are incognito windows, where Chrome never installs; nothing else may be wrong.
  assert.deepEqual(installabilityErrors.map((e) => e.errorId).filter((id) => id !== "in-incognito"), []);
}
await shot(page, "1-home");

// ---------- Offline: the server is gone and the network is off ----------
serverUp = false;
server.closeAllConnections();
await context.setOffline(true);
await page.reload();
assert.equal(await total(page), "0 / 126");
await page.click(FRONT);
await page.click(".summary [data-add]");
await page.fill("#sheet [name=name]", "Šuolis su ąžuolu");
await page.selectOption("#sheet [name=set]", "__new");
await page.click("#sheet button[type=submit]");
await saved(page);
await page.reload();
assert.equal(await total(page), "1 / 127");
assert.equal(await page.getAttribute(FRONT, "aria-checked"), "true");
await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
await shot(page, "2-offline-ticked");
await page.click("[data-lang=lt]");
await saved(page);
await page.close();
// Opened again from the home screen, still offline.
const again = await open(context, problems);
assert.equal(await total(again), "1 / 127");
assert.equal(await again.getAttribute("html", "lang"), "lt");
assert.ok(await again.evaluate(() => document.fonts.load('600 17px Cinzel', "Ą").then((f) => f.length > 0)), "the brand font works offline");
await again.locator(".device").scrollIntoViewIfNeeded();
await shot(again, "3-backup-lt");
await again.click("[data-lang=en]");
console.log("offline        ok  opens, ticks, own trick, new level, EN / LT, all kept");

// ---------- Backup and restore ----------
const [file] = await Promise.all([again.waitForEvent("download"), again.click("[data-export]")]);
assert.match(file.suggestedFilename(), /^trickologue-progress-\d{4}-\d\d-\d\d\.json$/);
const backup = readFileSync(await file.path(), "utf8");
assert.deepEqual(JSON.parse(backup).landed, ["level1.kick.front"]);

const other = await browser.newContext(phone); // another phone, with a tick of its own
serverUp = true;
const p2 = await open(other, problems);
await p2.click(BACK);
await restore(p2, "backup.json", backup);
assert.equal(await p2.locator("#notice").innerText(), "Restored. Ticks added: 1. Own tricks added: 1.");
assert.equal(await total(p2), "2 / 127", "restoring adds to what is already there");
await p2.locator(".device").scrollIntoViewIfNeeded();
await shot(p2, "4-restored");
await restore(p2, "backup.json", backup);
assert.match(await p2.locator("#notice").innerText(), /^Nothing new/);
for (const bad of ["not json", "null", "[]", '{"landed":"abc"}', '{"other":1}']) {
  await restore(p2, "bad.json", bad);
  assert.match(await p2.locator("#notice").innerText(), /not a Trickologue backup/, bad);
}
// A crafted file cannot put markup or unknown ticks on the page.
await restore(p2, "crafted.json", JSON.stringify({ landed: ["nope", "__proto__"], custom: { tricks: [{ id: "custom-x1", name: "<img src=x onerror=alert(1)>", set: "level1", family: "kick" }] } }));
assert.equal(await p2.locator("#app img").count(), 0);
assert.equal(await total(p2), "2 / 128");
// The iPhone Scriptable app's progress.json works too.
await restore(p2, "progress.json", JSON.stringify({ landed: { "level1.kick.side": true }, custom: { levels: [], tricks: [] } }));
assert.equal(await total(p2), "3 / 128");
await saved(p2);
await p2.reload();
assert.equal(await total(p2), "3 / 128");
console.log("backup         ok  saved as a file, restored on another phone, bad files refused");

// ---------- Ticks from the first Lovable site ----------
{
  const old = await browser.newContext(phone);
  await old.addInitScript(() => {
    if (!localStorage.getItem("tricking-academy:v1")) localStorage.setItem("tricking-academy:v1", JSON.stringify({
      "level1.kick.front.l": true, "level1.setup.carrythough.r": true, "level4.kick.cheat1220-c12.r": true, "variations.x.spyder-man.r": true, "nope": true,
    }));
  });
  const p = await open(old, problems);
  assert.equal(await total(p), "4 / 126");
  assert.equal(await p.getAttribute("#t-level1_setup_carry-through", "aria-checked"), "true");
  await p.click(FRONT); // untick: must not come back from the old entry
  await saved(p);
  await p.reload();
  assert.equal(await total(p), "3 / 126");
  await old.close();
}
console.log("old site       ok  its ticks carried over once");

// ---------- Two pages open at once ----------
const p3 = await open(other, problems);
await p3.click(FRONT); // untick
await saved(p3);
await p2.waitForFunction(() => document.querySelector(".big").innerText.startsWith("2"));
await p2.close(); // must not write its older copy back
await p3.reload();
assert.equal(await total(p3), "2 / 128");
console.log("two pages      ok");

// ---------- A new version arrives; progress stays ----------
writeFileSync(join(site, "index.html"), html.replace(/<title>[^<]*<\/title>/, "<title>Trickologue new</title>"));
const sw = readFileSync(join(site, "sw.js"), "utf8");
writeFileSync(join(site, "sw.js"), sw.replace(/"[0-9a-f]{12}"/, '"000000000000"'));
await p3.evaluate(async () => {
  const changed = new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }));
  await (await navigator.serviceWorker.getRegistration()).update();
  await changed;
});
await p3.reload();
assert.equal(await p3.title(), "Trickologue new");
assert.equal(await total(p3), "2 / 128");
await p3.waitForFunction(() => caches.keys().then((k) => k.join() === "trickologue-000000000000"));
console.log("update         ok  new version shown, old one removed, progress kept");

assert.deepEqual(problems, [], "no errors and no requests to other sites");
await browser.close();
server.close();
console.log("All web app checks passed.");
