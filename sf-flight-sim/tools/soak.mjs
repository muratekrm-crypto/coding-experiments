// Soak / leak test (integrator tool): repeatedly swaps aircraft and teleports across the map in manual
// mode and tracks GPU resource counts (renderer.info.memory) and the JS heap. A healthy build returns
// to roughly the same counts after each cycle instead of growing without bound.
//
//   node tools/soak.mjs [baseUrl] [--cycles 3]
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const base = args[0] && !args[0].startsWith('--') ? args[0] : 'http://127.0.0.1:5173/';
const cycles = Number(opt('cycles', 3));

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(900000);
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(`${base}?autostart=1&manual=1&quality=low`, { timeout: 900000 });
await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 900000, polling: 500 });

const sample = (label) =>
  page.evaluate(async (label) => {
    const s = window.__sim;
    await s.debug.frame(1);
    window.gc?.();
    const m = s.renderer.info.memory;
    return { label, geometries: m.geometries, textures: m.textures, programs: s.renderer.info.programs?.length, heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) };
  }, label);

const rows = [];
await page.evaluate(() => window.__sim.debug.advance(5));
rows.push(await sample('baseline'));
const spawns = ['downtown', 'golden-gate', 'bay-tour', 'oak-30', 'final-28l', 'sfo-gate', 'sfo-28r'];
const aircraft = ['b737', 'fa18', 'c172'];
for (let c = 1; c <= cycles; c++) {
  for (const id of aircraft) {
    await page.evaluate(async (id) => {
      window.__sim.settings.set('aircraftId', id);
      await window.__sim.debug.advance(1);
    }, id);
  }
  for (const sp of spawns) {
    await page.evaluate(async (sp) => {
      window.__sim.settings.set('spawnId', sp);
      await window.__sim.debug.advance(3);
      await window.__sim.debug.frame(1);
    }, sp);
  }
  rows.push(await sample(`cycle ${c}`));
}
for (const r of rows) console.log(JSON.stringify(r));
const first = rows[1], last = rows[rows.length - 1];
console.log(`growth cycle1→${cycles}: geometries ${last.geometries - first.geometries}, textures ${last.textures - first.textures}, heap ${last.heapMB - first.heapMB} MB`);
console.log('console errors:', errors.length ? [...new Set(errors)].slice(0, 10) : 'none');
await browser.close();
