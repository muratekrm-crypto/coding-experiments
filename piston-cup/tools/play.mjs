// Headless QA driver: boots the real game, runs scripted steps, captures screenshots/stats.
// usage: node tools/play.mjs script.json | node tools/play.mjs --inline '[{"do":"..."}]'
// steps: {"eval":"js", "wait":ms, "shot":"file.png", "log":true}   (page code can use window.__game)
import { chromium } from 'playwright-core';
import { startServer } from '../serve.mjs';
import fs from 'node:fs';

const args = process.argv.slice(2);
const inline = args.indexOf('--inline') >= 0 ? args[args.indexOf('--inline') + 1] : null;
const steps = inline ? JSON.parse(inline) : JSON.parse(fs.readFileSync(args[0], 'utf8'));
const W = Number((args[args.indexOf('--w') + 1]) || 1280), H = Number((args[args.indexOf('--h') + 1]) || 720);
const url = (args[args.indexOf('--url') + 1] && args.indexOf('--url') >= 0) ? args[args.indexOf('--url') + 1] : 'index.html?manual=1';
const port = 8900 + Math.floor(Math.random() * 90);
const server = await startServer(port);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-dev-shm-usage', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
const page = await ctx.newPage();
page.on('console', (m) => { const t = m.text(); if (!/Failed to load resource/.test(t)) console.log('[page]', t.slice(0, 600)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 800)));
try {
  await page.goto(`http://localhost:${port}/${url}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction('window.__ready===true', null, { timeout: 240000 });
  for (const st of steps) {
    if (st.eval) { const r = await page.evaluate(st.eval); if (r !== undefined && (st.log !== false)) console.log('[eval]', typeof r === 'string' ? r : JSON.stringify(r)); }
    if (st.wait) await page.waitForTimeout(st.wait);
    if (st.shot) { await page.screenshot({ path: st.shot, timeout: 240000, animations: 'allow', caret: 'initial' }); console.log('saved', st.shot); }
  }
} finally { await browser.close(); server.close(); }
