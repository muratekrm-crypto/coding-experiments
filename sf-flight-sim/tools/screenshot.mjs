// Headless screenshot helper (WebGL via SwiftShader — slow but works in the container).
//
//   node tools/screenshot.mjs <url> <out.png> [--wait 8000] [--size 1280x720] [--eval "js expr"] [--until "js expr"]
//
// Prints browser console errors/warnings. --until polls a JS expression (in the page) until
// truthy (max --wait ms) before capturing. --eval runs a JS expression after load (e.g. to
// move the camera) and prints its JSON result.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const url = args[0];
const out = args[1] || 'shots/shot.png';
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const wait = Number(opt('wait', 8000));
const [w, h] = opt('size', '1280x720').split('x').map(Number);
const evalExpr = opt('eval', null);
const untilExpr = opt('until', null);

if (!url) {
  console.error('usage: node tools/screenshot.mjs <url> <out.png> [--wait ms] [--size WxH] [--eval js] [--until js]');
  process.exit(1);
}

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) console.log(`[console.${m.type()}]`, m.text().slice(0, 500));
});
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
if (untilExpr) {
  const t0 = Date.now();
  while (Date.now() - t0 < wait) {
    if (await page.evaluate(untilExpr).catch(() => false)) break;
    await page.waitForTimeout(250);
  }
} else {
  await page.waitForTimeout(wait);
}
if (evalExpr) {
  const r = await page.evaluate(evalExpr);
  console.log('[eval]', JSON.stringify(r)?.slice(0, 2000));
  await page.waitForTimeout(1500);
}
mkdirSync(dirname(out), { recursive: true });
await page.screenshot({ path: out, timeout: 240000 });
console.log('saved', out);
await browser.close();
