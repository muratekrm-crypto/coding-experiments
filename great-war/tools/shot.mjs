// Screenshot helper for visual QA (not part of the site).
// node tools/shot.mjs <url> <out.png> [width] [height] [waitExpr] [timeoutMs]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE || "/tmp/claude-0/-home-user-coding-experiments/b73eb43b-5444-5a46-96e2-c8f536c4a242/scratchpad/npm/node_modules/playwright-core";
const { chromium } = require(pwPath);
const [url, out, w = "1280", h = "720", waitExpr = "", timeout = "90000"] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const logs = [];
page.on("console", (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
try {
  await page.goto(url, { waitUntil: "load", timeout: +timeout });
  if (waitExpr) await page.waitForFunction(waitExpr, null, { timeout: +timeout, polling: 200 });
  else await page.waitForTimeout(800);
  await page.screenshot({ path: out });
  console.log("saved", out);
} catch (err) {
  console.log("FAILED:", err.message.split("\n")[0]);
  process.exitCode = 1;
} finally {
  if (logs.length) console.log(logs.filter((l) => !l.includes("404")).slice(-30).join("\n"));
  await browser.close();
}
