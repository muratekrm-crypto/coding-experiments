// Headless screenshot helper (WebGL via SwiftShader — software rendering: slow but works here).
//
//   node tools/shot.mjs <url> <out.png> [options]
//
//   --size WxH        viewport (default 960x540 — keep it small, the CPU is shared)
//   --wait ms         max time to wait for the page to be ready (default 300000)
//   --ready "js"      readiness expression (default: full app `__sim.ready`, sandbox `__frame`)
//   --eval "js"       expression evaluated (awaited) once ready; its JSON result is printed
//   --advance s       manual mode: simulate s seconds without rendering (full app only)
//   --frames n        manual mode: update+render n frames before the capture (default 3)
//   --settle ms       non-manual pages: wait this long after ready (default 3000)
//   --dpr n           device pixel ratio (default 1; 2 = check HiDPI crispness)
//
// Prefer MANUAL mode (add manual=1 to the URL): nothing renders until the tool asks for frames,
// so captures are deterministic and don't burn CPU. Console errors/warnings are printed.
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
if (!url || url.startsWith('--')) {
  console.error('usage: node tools/shot.mjs <url> <out.png> [--size WxH] [--wait ms] [--ready js] [--eval js] [--advance s] [--frames n] [--settle ms]');
  process.exit(1);
}
const [w, h] = opt('size', '960x540').split('x').map(Number);
const wait = Number(opt('wait', 300000));
const manual = /[?&]manual=1/.test(url);
const readyExpr = opt('ready', '(window.__sim && window.__sim.ready) || (!window.__sim && typeof window.__frame === "function")');
const evalExpr = opt('eval', null);
const advance = Number(opt('advance', 0));
const frames = Number(opt('frames', 3));
const settle = Number(opt('settle', 3000));
const dpr = Number(opt('dpr', 1));

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const seen = new Set();
try {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  page.setDefaultTimeout(wait);
  page.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type())) return;
    const text = m.text().slice(0, 400);
    if (seen.has(text) || seen.size > 40) return;
    seen.add(text);
    console.log(`[console.${m.type()}]`, text);
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: wait });
  await page.waitForFunction(readyExpr, null, { timeout: wait, polling: 250 });
  console.log(`[ready] ${Date.now() - t0} ms`);
  if (evalExpr) {
    const r = await page.evaluate(`(async () => (${evalExpr}))()`);
    console.log('[eval]', JSON.stringify(r)?.slice(0, 3000));
  }
  if (manual) {
    await page.evaluate(
      async ([adv, n]) => {
        const d = window.__sim?.debug;
        if (d) {
          if (adv > 0) await d.advance(adv);
          await d.frame(n);
        } else if (window.__frame) {
          await window.__frame(n);
        }
      },
      [advance, frames],
    );
  } else {
    await page.waitForTimeout(settle);
  }
  mkdirSync(dirname(out), { recursive: true });
  await page.screenshot({ path: out, timeout: wait });
  const stats = await page.evaluate(() => {
    const r = window.__sim?.renderer?.info ?? window.__ctx?.renderer?.info;
    return r ? { calls: r.render.calls, triangles: r.render.triangles } : null;
  });
  console.log(`saved ${out} (${Date.now() - t0} ms)`, stats ? JSON.stringify(stats) : '');
} finally {
  await browser.close();
}
