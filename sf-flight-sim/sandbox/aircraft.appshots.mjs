// Aircraft agent: several full-app captures in ONE headless session (cheaper than tools/shot.mjs
// per view). Usage:
//   node sandbox/aircraft.appshots.mjs "<app url with manual=1>" <prefix> <script.json|inline steps>
// Steps: [{ eval?: "js", advance?: s, frames?: n, shot?: "name" }]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const [url, prefix, stepsArg] = process.argv.slice(2);
const steps = JSON.parse(stepsArg.trim().startsWith('[') ? stepsArg : readFileSync(stepsArg, 'utf8'));
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
const seen = new Set();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(900000);
  page.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type())) return;
    const t = m.text().slice(0, 300);
    if (seen.has(t)) return;
    seen.add(t);
    console.log(`[console.${m.type()}]`, t);
  });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  // name every failing request (a bare "Failed to load resource" console line hides which)
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('[http]', r.status(), r.url());
  });
  page.on('requestfailed', (r) => console.log('[requestfailed]', r.failure()?.errorText, r.url()));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction('window.__sim && window.__sim.ready', null, { polling: 250 });
  console.log(`[ready] ${Date.now() - t0} ms`);
  for (const s of steps) {
    if (s.eval) {
      const r = await page.evaluate(`(async () => (${s.eval}))()`);
      if (r !== undefined) console.log('[eval]', JSON.stringify(r)?.slice(0, 1500));
    }
    if (s.advance) await page.evaluate((a) => window.__sim.debug.advance(a), s.advance);
    if (s.frames) await page.evaluate((n) => window.__sim.debug.frame(n), s.frames);
    if (s.shot) {
      const out = `shots/${prefix}-${s.shot}.png`;
      await page.screenshot({ path: out });
      const info = await page.evaluate(() => ({ calls: __sim.renderer.info.render.calls, tris: __sim.renderer.info.render.triangles, mode: __sim.cameraMode }));
      console.log('saved', out, JSON.stringify(info));
    }
  }
} finally {
  await browser.close();
}
