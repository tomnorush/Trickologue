// Finds Playwright (local or global install) and starts headless Chrome for the page tests.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

export async function launch() {
  const { chromium } = require(require.resolve("playwright", { paths: [root, ...(process.env.NODE_PATH || "").split(":").filter(Boolean)] }));
  try {
    return await chromium.launch();
  } catch (e) {
    const exe = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
    return chromium.launch({ executablePath: exe });
  }
}
