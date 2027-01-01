// Builds the custom Gumroad pages: each landing.src.html with its subset fonts and images inlined,
// so the page loads nothing from outside Gumroad.
// Usage: node tools/build-landing.mjs [trickologue|color-dino]   (no name builds both)
// Run python3 tools/subset-fonts.py first if it warns about characters.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Where the Trickologue page's booking buttons go. Change an address here, then rebuild.
const BOOKING = {
  group: "https://calendly.com/tomas-norusevicius/trickologue-group",
  private: "https://calendly.com/tomas-norusevicius/akro",
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p, enc = "utf8") => readFileSync(join(root, p), enc);
const MIME = { jpg: "image/jpeg", webp: "image/webp" };
const MAX_CHARS = 500000; // Gumroad refuses a custom page longer than this
const MAX_IMAGE_CHARS = 200000; // and refuses one that holds a longer inlined image

const PAGES = {
  trickologue: {
    dir: "gumroad",
    images: { COVER: "cover.jpg", PHONE: "phone.jpg", REMINDERS: "reminders.jpg" },
  },
  "color-dino": {
    dir: "gumroad/color-dino",
    images: { SCENERY: "scenery.webp", TREX: "t-rex.webp", TREX_MASK: "t-rex-mask.webp", SPECIES_1: "species-1.webp", SPECIES_2: "species-2.webp", BONUS: "bonus.webp" },
    // Large pictures on Gumroad's own file host, uploaded with `gumroad media upload`. The originals are in hosted/.
    urls: { TIMELINE_1200: "https://public-files.gumroad.com/0braqgt54ecz6vavdc8mvbr0wrbp", TIMELINE_2400: "https://public-files.gumroad.com/40hck4778be3jreu26wfj8j6l202" },
  },
};

function build(name) {
  const { dir, images, urls = {} } = PAGES[name];
  const src = read(`${dir}/landing.src.html`);
  const fonts = read(`${dir}/assets/fonts.css`);

  // Warn when the copy uses a character the font subset does not hold (it would render in a fallback font).
  const covered = new Set((fonts.match(/Characters: (.*?) \*\//s) || ["", ""])[1]);
  const text = src.replace(/<style>[\s\S]*?<\/style>/, "");
  const missing = [...new Set([...text].filter((c) => c.codePointAt(0) > 0x7e && !/\s/.test(c) && !covered.has(c)))];
  if (missing.length) console.warn(`${name}: not in the font subset: ${missing.join(" ")}. Run: python3 tools/subset-fonts.py ${name}`);

  let out = src.replace("{{FONTS}}", () => fonts.replace(/^\/\*.*?\*\/\n/s, ""))
    .replaceAll("{{BOOK_GROUP}}", BOOKING.group)
    .replaceAll("{{BOOK_PRIVATE}}", BOOKING.private);
  for (const [key, file] of Object.entries(images)) {
    const uri = `data:${MIME[file.split(".").pop()]};base64,` + read(`${dir}/assets/${file}`, null).toString("base64");
    if (uri.length >= MAX_IMAGE_CHARS) throw new Error(`${name}: ${file} is ${uri.length} characters inlined, over Gumroad's limit of ${MAX_IMAGE_CHARS} for one image`);
    out = out.replace(`{{IMG_${key}}}`, () => uri);
  }
  for (const [key, url] of Object.entries(urls)) out = out.replaceAll(`{{URL_${key}}}`, url);

  const left = out.match(/\{\{[A-Z0-9_]+\}\}/g);
  if (left) throw new Error(`${name}: unfilled placeholders: ${left.join(", ")}`);
  if (out.length > MAX_CHARS) throw new Error(`${name}: ${out.length} characters, over Gumroad's limit of ${MAX_CHARS}`);
  writeFileSync(join(root, dir, "landing.html"), out);
  console.log(`${dir}/landing.html written (${Buffer.byteLength(out)} bytes)`);
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter((n) => !PAGES[n]);
if (unknown.length) throw new Error(`Unknown page: ${unknown.join(", ")}. Pages: ${Object.keys(PAGES).join(", ")}`);
(wanted.length ? wanted : Object.keys(PAGES)).forEach(build);
