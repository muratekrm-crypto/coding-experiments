// Boot probe: loads a URL headless and logs boot progress + browser memory every N seconds until ready,
// error, crash or timeout. node tools/bootprobe.mjs --url "/?autostart=1&test=1" [--dist] [--every 30] [--max 1800]
import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import { startServer } from './serve.mjs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const url = opt('url', '/?autostart=1&test=1'), every = Number(opt('every', 30)) * 1000, max = Number(opt('max', 1800)) * 1000;
const W = Number(opt('w', 960)), H = Number(opt('h', 540));
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const server = await startServer({ dist: args.includes('--dist'), port: 0, quiet: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=8192'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const t0 = Date.now(), log = (...a) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a);
page.on('console', (m) => { const t = m.type(); if (t === 'error' || /\[boot\]|failed|error/i.test(m.text())) log(`console.${t}:`, m.text().slice(0, 200)); });
page.on('pageerror', (e) => log('pageerror:', e.message.slice(0, 200)));
page.on('crash', () => log('PAGE CRASHED'));
browser.on('disconnected', () => log('BROWSER DISCONNECTED'));
const mem = () => { try { return execSync("ps -eo rss,args | grep chrome-linux/chrome | grep -v grep | awk '{s+=$1} END {print int(s/1024)}'").toString().trim() + ' MB chrome'; } catch { return '?'; } };
await page.goto(`http://127.0.0.1:${server.port}${url}`, { waitUntil: 'load', timeout: 600000 });
let done = false;
while (!done && Date.now() - t0 < max) {
  await new Promise((r) => setTimeout(r, every));
  const st = await Promise.race([
    page.evaluate(() => { const s = window.__sim, e = s?.engine; return { phase: s?.phase, ready: s?.ready, stage: s?.bootStage, sub: s?.bootSub, flight: s?.flightSub, frame: e?.time.frame, fps: e?.stats?.fps?.toFixed?.(2), errs: e?.errors?.length, loadErrors: s?.loadErrors?.length, heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576) }; }),
    new Promise((r) => setTimeout(() => r('UNRESPONSIVE (10 s)'), 10000)),
  ]).catch((e) => 'eval failed: ' + String(e.message || e).slice(0, 100));
  log(JSON.stringify(st), mem());
  if (st && typeof st === 'object' && (st.ready || st.phase === 'error')) done = true;
  if (typeof st === 'string' && st.startsWith('eval failed')) done = true;
}
await browser.close().catch(() => {}); await server.close(); process.exit(0);
