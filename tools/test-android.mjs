// Installs the APK on a running emulator or a phone connected by USB, and uses it the way a
// tricker would: tick, add a trick, press Back, close the app, open it again. It talks to the
// WebView the device really has, so it shows whether an old Android can run the app.
//
// It replaces the test build's progress on that device.
// Needs adb, Node 22 and a built debug APK. Usage: node tools/test-android.mjs [path/to.apk]
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "tools/out");
mkdirSync(outDir, { recursive: true });
const apk = process.argv[2] || join(root, "android/app/build/outputs/apk/debug/app-debug.apk");
const APP = "com.trickologue.app.debug";
const PORT = 9333;

const adb = (...args) => execFileSync("adb", args, { encoding: "utf8", timeout: 120000 }).trim();
const say = (s) => console.log((process.env.GITHUB_ACTIONS ? "::notice::" : "") + s);

async function until(what, fn, seconds = 60) {
  let last;
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) { last = e; }
  }
  throw new Error(`Timed out waiting for ${what}${last ? ": " + last.message : ""}`);
}

// Opens the app and returns a function that runs JavaScript in its page.
async function openApp() {
  adb("shell", "am", "start", "-W", "-n", `${APP}/com.trickologue.app.MainActivity`);
  const url = await until("the app's page", async () => {
    const socket = adb("shell", "cat", "/proc/net/unix").match(/webview_devtools_remote_\d+/g);
    if (!socket) return null;
    adb("forward", `tcp:${PORT}`, `localabstract:${socket.at(-1)}`);
    const pages = await (await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(5000) })).json();
    return pages.find((p) => p.url.endsWith("/index.html"))?.webSocketDebuggerUrl;
  });
  const ws = new WebSocket(url);
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = () => bad(new Error("could not connect to the page")); });
  const waiting = new Map();
  let n = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    waiting.get(d.id)?.(d);
    waiting.delete(d.id);
  };
  const run = async (code) => {
    const id = ++n;
    const answer = new Promise((ok) => waiting.set(id, ok));
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `JSON.stringify((function(){${code}})())`, returnByValue: true } }));
    const d = await Promise.race([answer, sleep(15000, null, { ref: false })]);
    if (!d) throw new Error("the page did not answer: " + code);
    if (d.error || d.result.wasThrown || d.result.exceptionDetails) throw new Error(`${code}\n${JSON.stringify(d.error || d.result)}`);
    return d.result.result.value === undefined ? undefined : JSON.parse(d.result.result.value);
  };
  run.close = () => ws.close();
  await until("the page to be drawn", () => run("return !!document.querySelector('.big')"));
  return run;
}

const total = (run) => run("return document.querySelector('.big').textContent.replace(/\\s+/g,' ')");
const click = (run, sel) => run(`document.querySelector(${JSON.stringify(sel)}).click()`);
const shot = (name) => {
  adb("shell", "screencap", "-p", "/data/local/tmp/tq.png");
  adb("pull", "/data/local/tmp/tq.png", join(outDir, name));
};

const sdk = adb("shell", "getprop", "ro.build.version.sdk");
const release = adb("shell", "getprop", "ro.build.version.release");
try { adb("uninstall", APP); } catch (e) {} // not installed yet
adb("logcat", "-c");
adb("install", apk);

try {
  let run = await openApp();
  const engine = (await run("return navigator.userAgent")).match(/Chrome\/[\d.]+/)[0];
  say(`Android ${release} (API ${sdk}), WebView ${engine}: app opened`);
  await click(run, "[data-lang=en]");
  assert.equal(await total(run), "0 / 126");
  assert.equal(await run("return document.querySelectorAll('.trick').length"), 126);
  await sleep(1500);
  shot(`android-${sdk}-1-start.png`);

  // The layout holds: nothing sticks out sideways, rings in one row, a trick is one line.
  const layout = await run(`
    var box = function (s) { var r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    var rings = [].map.call(document.querySelectorAll('.ringbtn'), function (b) { var r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; });
    return { view: window.innerWidth, page: document.documentElement.scrollWidth, rings: rings, trick: box('.rowline .trick'), more: box('.rowline .more'),
      name: box('.rowline .tname'), check: box('.rowline .check'), ring: box('.ringbtn .level') };`);
  say("layout " + JSON.stringify(layout));
  assert.ok(layout.page <= layout.view, "the page is not wider than the screen");
  assert.equal(layout.rings.length, 4);
  assert.equal(new Set(layout.rings.map((r) => r[1])).size, 1, "the level rings are in one row");
  assert.equal(new Set(layout.rings.map((r) => r[0])).size, 4);
  assert.ok(Math.abs(layout.ring.w - 52) < 1 && Math.abs(layout.ring.h - 52) < 1);
  assert.ok(layout.name.x > layout.check.x + layout.check.w, "the name is beside its box");
  assert.ok(layout.more.x >= layout.trick.x + layout.trick.w - 1 && Math.abs(layout.more.y - layout.trick.y) < 2, "the arrow is beside the trick");

  // Tick a trick, open its details, add one in a new level.
  await click(run, "#t-level1_kick_front");
  assert.equal(await total(run), "1 / 126");
  await click(run, "#level1 .more");
  assert.match(await run("return document.querySelector('.detail').textContent"), /Front kick/);
  await click(run, ".summary [data-add]");
  await run(`
    var fill = function (name, value, type) {
      var el = document.querySelector('#sheet [name=' + name + ']');
      el.value = value;
      var e = document.createEvent('Event'); e.initEvent(type, true, false); el.dispatchEvent(e);
    };
    fill('name', 'Šuolis su ąžuolu', 'input');
    fill('set', '__new', 'change');
    fill('levelName', 'Legends', 'input');`);
  const sheet = await run("var r = document.querySelector('#sheet').getBoundingClientRect(); return [r.left, r.top, Math.round(r.width - window.innerWidth), Math.round(r.height - window.innerHeight)]");
  assert.deepEqual(sheet, [0, 0, 0, 0], "the form covers the screen");
  await sleep(1000);
  shot(`android-${sdk}-2-form.png`);
  await click(run, "#sheet button[type=submit]");
  assert.equal(await run("return document.querySelector('#sheet').hidden"), true);
  assert.equal(await total(run), "1 / 127");
  assert.equal(await run("return document.querySelectorAll('.ringbtn').length"), 5);

  // Back closes an open form first, and only then the app.
  await click(run, ".summary [data-add]");
  const focused = () => /mCurrentFocus=.*com\.trickologue/.test(adb("shell", "dumpsys", "window", "windows"));
  for (let i = 0; i < 3 && !(await run("return document.querySelector('#sheet').hidden")); i++) {
    adb("shell", "input", "keyevent", "4"); // the first press may only close the keyboard
    await sleep(1500);
  }
  assert.equal(await run("return document.querySelector('#sheet').hidden"), true, "Back closes the form");
  assert.ok(focused(), "the app is still open");
  run.close();

  // Close the app completely: everything is still there.
  adb("shell", "am", "force-stop", APP);
  run = await openApp();
  assert.equal(await total(run), "1 / 127");
  assert.equal(await run("return document.querySelector('#t-level1_kick_front').getAttribute('aria-checked')"), "true");
  assert.ok((await run("return document.querySelector('#app').textContent")).includes("Šuolis su ąžuolu"));
  await sleep(1500);
  shot(`android-${sdk}-3-reopened.png`);
  run.close();
  assert.doesNotMatch(adb("logcat", "-d", "-s", "AndroidRuntime:E"), /com\.trickologue/, "no crash");
  say(`Android ${release} (API ${sdk}), ${engine}: ticking, adding, Back and saving all work`);
} catch (e) {
  if (process.env.GITHUB_ACTIONS) console.log("::error::" + String(e.message).replace(/%/g, "%25").replace(/\n/g, "%0A"));
  try { shot(`android-${sdk}-failed.png`); } catch (_) {}
  console.log(adb("logcat", "-d", "-t", "200"));
  throw e;
}
process.exit(0);
