// Draws the web app's PNG icons from web/icons/icon.svg. Only needed when the mark changes.
// Usage: node tools/icons.mjs   (needs Playwright, like tools/test-page.mjs)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { launch } from "./browser.mjs";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../web/icons");
const svg = readFileSync(join(dir, "icon.svg"), "utf8");
const browser = await launch();
// The mark's share of the square: phones crop maskable icons to a circle, so it sits smaller there.
for (const [file, size, scale] of [
  ["icon-192.png", 192, 0.88],
  ["icon-512.png", 512, 0.88],
  ["icon-maskable-512.png", 512, 0.7],
  ["apple-touch-icon.png", 180, 0.84],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0;background:#0a0a0b;display:grid;place-items:center;height:100vh}svg{width:${size * scale}px}</style>${svg}`);
  await page.screenshot({ path: join(dir, file) });
  await page.close();
}
await browser.close();
