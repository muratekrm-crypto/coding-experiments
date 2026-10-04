// Batch screenshots of the terrain sandbox (one browser, several presets):
//   node sandbox/terrain.tools.mjs [port=5102] preset[,preset…] [--q "&debug=1"] [--out shots/terrain-]
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const port = Number(args[0]) || 5102;
const presets = (args[1] || 'gg').split(',');
const extra = opt('q', '');
const prefix = opt('out', 'shots/terrain-');
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
try {
  for (const p of presets) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.setDefaultTimeout(600000);
    const seen = new Set();
    page.on('console', (m) => {
      if (!['error', 'warning'].includes(m.type())) return;
      const t = `${m.text().slice(0, 300)} ${m.location()?.url ?? ''}`;
      if (!seen.has(t)) (seen.add(t), console.log(`  [${m.type()}]`, t));
    });
    page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
    const url = `http://127.0.0.1:${port}/sandbox/terrain.html?preset=${p}&manual=1${extra}`;
    const t0 = Date.now();
    await page.goto(url, { waitUntil: 'load', timeout: 300000 });
    await page.waitForFunction('typeof window.__frame === "function"', null, { timeout: 300000, polling: 250 });
    await page.evaluate(() => window.__frame(2));
    const info = await page.evaluate(() => window.__terrainInfo?.());
    const name = `${prefix}${p}${opt('suffix', '')}.png`;
    await page.screenshot({ path: name, timeout: 600000 });
    console.log(`${name} ${Date.now() - t0} ms`, JSON.stringify(info));
    await page.close();
  }
} finally {
  await browser.close();
}
