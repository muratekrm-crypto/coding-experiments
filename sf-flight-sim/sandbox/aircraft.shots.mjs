// Aircraft agent: several sandbox captures in ONE headless browser (cheaper than one
// tools/shot.mjs run per view).
//   node sandbox/aircraft.shots.mjs <port> <prefix> "<query1>" "<query2>" ... [--frames n] [--size WxH]
// Each query is appended to /sandbox/aircraft.html?manual=1& and saved as shots/<prefix>-<n>_<query>.png
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const frames = Number(opt('frames', 3));
const [w, h] = opt('size', '960x540').split('x').map(Number);
const [port, prefix, ...queries] = args;
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
try {
  for (const q of queries) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.setDefaultTimeout(300000);
    const seen = new Set();
    page.on('console', (m) => {
      if (!['error', 'warning'].includes(m.type())) return;
      const t = m.text().slice(0, 300);
      if (seen.has(t)) return;
      seen.add(t);
      console.log(`[console.${m.type()}]`, t);
    });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) console.log('[http]', r.status(), r.url());
    });
    page.on('requestfailed', (r) => console.log('[requestfailed]', r.failure()?.errorText, r.url()));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${port}/sandbox/aircraft.html?manual=1&${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready && window.__frame, null, { polling: 200 });
    await page.evaluate((n) => window.__frame(n), frames);
    const name = q.replace(/[^a-z0-9.,-]+/gi, '_').slice(0, 80);
    const out = `shots/${prefix}-${name}.png`;
    await page.screenshot({ path: out });
    const info = await page.evaluate(() => {
      const r = window.__ctx.renderer.info.render;
      return { calls: r.calls, tris: r.triangles, hud: document.getElementById('hud')?.textContent };
    });
    console.log('saved', out, `${Date.now() - t0} ms`, JSON.stringify(info));
    await page.close();
  }
} finally {
  await browser.close();
}
