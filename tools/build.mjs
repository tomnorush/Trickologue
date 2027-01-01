// Builds every Trickologue app from the shared sources in app/ and data/.
//
//   node tools/build.mjs          public build: no book text
//   node tools/build.mjs --full   also embeds the book's descriptions and coach's
//                                 cues, if data/descriptions.private.json exists
//                                 (see tools/extract-descriptions.py)
//
// Outputs
//   scriptable/Trickologue.js                   the Scriptable script (public build)
//   android/app/src/main/assets/index.html      the page the Android app shows
//   dist/web/                                   the installable web app, ready to host;
//                                               never carries book text, even with --full
//   dist/Trickologue.full.js                    Scriptable script with book text (--full)
//
// The public repository only ever holds the public build: dist/ and the Android
// assets are git-ignored, and CI builds the APK from a public build.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const write = (p, s) => {
  mkdirSync(dirname(join(root, p)), { recursive: true });
  writeFileSync(join(root, p), s);
  console.log(`${p} written (${s.length} bytes)`);
};
const full = process.argv.includes("--full");

const curriculum = JSON.parse(read("data/curriculum.json"));
const i18n = JSON.parse(read("data/i18n.json"));
delete i18n._note;

// The apps only need ids, names and alternative names.
const slimFamily = (f) => ({ id: f.id, tricks: f.tricks.map(({ id, name, aka }) => (aka ? { id, name, aka } : { id, name })) });
const slim = {
  levels: curriculum.levels.map((l) => ({ id: l.id, numeral: l.numeral, theme: l.theme, families: l.families.map(slimFamily) })),
  variations: { id: curriculum.variations.id, families: curriculum.variations.families.map(slimFamily) },
};

const privatePath = "data/descriptions.private.json";
const descriptions = full && existsSync(join(root, privatePath)) ? JSON.parse(read(privatePath)) : {};
if (full && !Object.keys(descriptions).length) console.warn(`--full: ${privatePath} not found, building without book text`);

// The first Lovable site saved ticks under other names. In the order of tqCore's `order`.
const legacyKeys = [...curriculum.levels, curriculum.variations].flatMap((s) => s.families.flatMap((f) => f.tricks.map((t) => t.legacyKey)));

const build = new Date().toISOString().slice(0, 10);
const coreFn = read("app/core.js").trim();
const pageFn = read("app/page.js").trim();
const css = read("app/page.css").trim();
const links = {
  training: "https://calendly.com/tomas-norusevicius/akro",
  book: "https://pixelsdontcry.gumroad.com/l/jlpas",
  instagram: "https://www.instagram.com/trickologue/",
};

function scriptable(desc) {
  return read("scriptable/src/main.js")
    .replace("__CURRICULUM__", () => JSON.stringify(slim))
    .replace("__I18N__", () => JSON.stringify(i18n))
    .replace("__DESCRIPTIONS__", () => JSON.stringify(desc))
    .replace("__BUILD__", build)
    .replace("__CORE_FN__", () => coreFn)
    .replace("__PAGE_FN__", () => pageFn)
    .replace("__PAGE_CSS__", () => "`\n" + css.replace(/[`\\]|\$\{/g, (m) => "\\" + m) + "\n`");
}

// One self-contained page for Android and the browser. `web` adds what the installable
// web app needs: the manifest, icons, backup buttons and offline support.
// Android gets `old`: the same page written for the browser engine of 2014 (see oldScript).
function standalone(desc, fontCss, { web = false, old = false } = {}) {
  const payload = { curriculum: slim, i18n, desc, links, scheme: null, store: "local", state: null, build, ...(web && { web, legacyKeys }) };
  const json = JSON.stringify(payload).replace(/</g, "\\u003c");
  const code = coreFn + "\n" + pageFn;
  const script = (old ? oldScript(code) : code) + "\npageMain(" + json + ", tqCore(" + JSON.stringify(slim).replace(/</g, "\\u003c") + "));";
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' + (web ? webHead(script) : "") +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    '<meta name="color-scheme" content="dark"><meta name="theme-color" content="#0a0a0b">' +
    `<title>${web ? WEB_TITLE : "Trickologue"}</title>` +
    "<style>" + fontCss + (old ? plainCss(css) : css) + "</style></head><body>" +
    '<div id="app"></div>' +
    "<script>" + script + "</script>" +
    "</body></html>\n"
  );
}

// Android 5.0 shipped with Chrome 37 as its WebView, and phones without Play Store updates still
// run it. For them the script is rewritten as ES5, with app/old-android.js filling in what is missing.
function oldScript(source) {
  let ts;
  try {
    ts = createRequire(import.meta.url)("typescript");
  } catch (e) {
    throw new Error("The Android page needs the TypeScript compiler. Run `npm ci` in the repository root first.");
  }
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES5, module: ts.ModuleKind.None, removeComments: true },
  });
  return read("app/old-android.js").trim() + "\n" + outputText.trim();
}

// Chrome knows var() only from version 49, so the fixed values from :root are written in.
function plainCss(text) {
  const vars = Object.fromEntries([...text.match(/:root\{([^}]*)\}/)[1].matchAll(/--([\w-]+):([^;]+)/g)].map((m) => [m[1], m[2].trim()]));
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/:root\{[^}]*\}\s*/, "").replace(/var\(--([\w-]+)\)/g, (m, name) => {
    if (!(name in vars)) throw new Error(`app/page.css: ${m} is not set in :root`);
    return vars[name];
  });
}

const SITE = "https://trickologue.lovable.app/";
const WEB_TITLE = "Trickologue: free tricking progression tracker";
const WEB_TEXT = "Every trick, in order. Tick off your tricking progress for free, offline and without an account.";

// The policy lets the page run its own script and nothing else: it cannot send data anywhere.
function webHead(script) {
  const hash = createHash("sha256").update(script).digest("base64");
  const policy = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; font-src data:; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'`;
  return (
    `<meta http-equiv="Content-Security-Policy" content="${policy}">` +
    `<meta name="description" content="${WEB_TEXT}"><link rel="canonical" href="${SITE}">` +
    `<meta property="og:type" content="website"><meta property="og:url" content="${SITE}"><meta property="og:title" content="${WEB_TITLE}">` +
    `<meta property="og:description" content="${WEB_TEXT}"><meta property="og:image" content="${SITE}icons/icon-512.png"><meta name="twitter:card" content="summary">` +
    '<link rel="manifest" href="manifest.webmanifest">' +
    '<link rel="icon" href="icons/icon.svg" type="image/svg+xml">' +
    '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">' +
    '<meta name="apple-mobile-web-app-capable" content="yes">' +
    '<meta name="apple-mobile-web-app-title" content="Trickologue">' +
    '<meta name="apple-mobile-web-app-status-bar-style" content="black">'
  );
}

// dist/web: the page, the manifest, the icons and a service worker that stores them all.
function buildWeb() {
  const out = "dist/web";
  rmSync(join(root, out), { recursive: true, force: true });
  mkdirSync(join(root, out, "icons"), { recursive: true });
  write(`${out}/index.html`, standalone({}, fontFaces(), { web: true }));
  copyFileSync(join(root, "web/manifest.webmanifest"), join(root, out, "manifest.webmanifest"));
  const icons = readdirSync(join(root, "web/icons")).filter((f) => /\.(png|svg)$/.test(f)).sort();
  for (const f of icons) copyFileSync(join(root, "web/icons", f), join(root, out, "icons", f));
  const files = ["index.html", "manifest.webmanifest", ...icons.map((f) => `icons/${f}`)];
  // Any changed file gives a new version, which makes phones fetch the new app.
  const version = createHash("sha256");
  for (const f of files) version.update(f).update(readFileSync(join(root, out, f)));
  write(`${out}/sw.js`, read("web/sw.js")
    .replace("__VERSION__", version.digest("hex").slice(0, 12))
    .replace("__FILES__", () => JSON.stringify(["./", ...files.slice(1)])));
}

// The brand fonts as data URIs, so the stand-alone page is one file and needs no network.
const RANGES = {
  latin: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
};
function fontFaces() {
  const dir = join(root, "app/fonts");
  if (!existsSync(dir)) return "";
  let cssText = "";
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".woff2")).sort()) {
    // <family>-<subset>-<weight>-<style>.woff2, e.g. barlow-condensed-latin-ext-700-normal.woff2
    const m = file.match(/^(.+?)-(latin-ext|latin)-(\d{3})-(normal|italic)\.woff2$/);
    if (!m) throw new Error(`app/fonts/${file}: unexpected file name`);
    const family = m[1].split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
    const data = readFileSync(join(dir, file)).toString("base64");
    cssText += `@font-face{font-family:"${family}";font-style:${m[4]};font-weight:${m[3]};font-display:swap;` +
      `src:url(data:font/woff2;base64,${data}) format("woff2");unicode-range:${RANGES[m[2]]}}`;
  }
  return cssText;
}

write("scriptable/Trickologue.js", scriptable({}));
write("android/app/src/main/assets/index.html", standalone(descriptions, fontFaces(), { old: true }));
buildWeb();
if (full && Object.keys(descriptions).length) write("dist/Trickologue.full.js", scriptable(descriptions));
