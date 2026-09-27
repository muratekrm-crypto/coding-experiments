// Evaluate JS in the fully loaded app (manual mode, nothing rendered) and print the JSON result.
//   node tools/probe.mjs "<async js expression using s = window.__sim>" [baseUrl] [query]
import { chromium } from 'playwright';

const expr = process.argv[2];
const base = process.argv[3] || 'http://127.0.0.1:5173/';
const query = process.argv[4] || 'autostart=1&manual=1&quality=low&traffic=0';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(600000);
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${base}?${query}`, { timeout: 600000 });
await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 600000, polling: 500 });
const r = await page.evaluate(`(async () => { const s = window.__sim; return (${expr}); })()`);
console.log(JSON.stringify(r, null, 1));
await browser.close();
