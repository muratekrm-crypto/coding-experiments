// Headless-Chromium screenshot / page-eval tool (software GL via SwiftShader).
// usage: node tools/shot.mjs <page.html> <out.png> [--w 1280] [--h 720] [--wait 3000] [--eval "js"] [--waitfor "window.__ready"] [--dpr 1]
//   the page can set window.__ready = true when it has rendered what we want; console output is echoed.
import { chromium } from 'playwright-core';
import { startServer } from '../serve.mjs';

const args = process.argv.slice(2);
const page_ = args[0] || 'index.html';
const out = args[1] || 'shot.png';
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const W = Number(opt('w', 1280)), H = Number(opt('h', 720));
const wait = Number(opt('wait', 3000));
const waitFor = opt('waitfor', null);
const evalJs = opt('eval', null);
const timeout = Number(opt('timeout', 180000));
const port = 8700 + Math.floor(Math.random() * 200);

const server = await startServer(port);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
         '--enable-webgl', '--disable-dev-shm-usage', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(opt('dpr', 1)) });
const page = await ctx.newPage();
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
try {
  await page.goto(`http://localhost:${port}/${page_}`, { waitUntil: 'load', timeout: 60000 });
  if (waitFor) await page.waitForFunction(waitFor, null, { timeout });
  else await page.waitForTimeout(wait);
  if (evalJs) {
    const r = await page.evaluate(evalJs);
    if (r !== undefined) console.log('[eval]', typeof r === 'string' ? r : JSON.stringify(r));
    await page.waitForTimeout(Number(opt('after', 500)));
  }
  await page.screenshot({ path: out });
  console.log('saved', out);
} finally {
  await browser.close();
  server.close();
}
