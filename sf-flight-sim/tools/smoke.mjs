// End-to-end smoke test of the full app over a set of scenarios (integrator tool).
//
//   node tools/smoke.mjs [baseUrl] [--out shots/smoke] [--size 1280x720] [--only name,name]
//
// Each scenario loads the app fresh in manual mode, simulates a few seconds, renders a few frames,
// then prints boot timings, renderer stats, aircraft state and console errors, and saves a PNG.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const base = args[0] && !args[0].startsWith('--') ? args[0] : 'http://127.0.0.1:5173/';
const outDir = opt('out', 'shots/smoke');
const [w, h] = opt('size', '1280x720').split('x').map(Number);
const only = opt('only', null)?.split(',');

const SCENARIOS = [
  { name: 'sfo-28r-c172', q: 'spawn=sfo-28r&aircraft=c172&time=16.5' },
  { name: 'gg-inbound-c172', q: 'spawn=golden-gate&aircraft=c172&time=17.5&fog=0.35' },
  { name: 'downtown-c172', q: 'spawn=downtown&aircraft=c172&time=11' },
  { name: 'final-28r-b737-night', q: 'spawn=final-28r&aircraft=b737&time=20.6' },
  { name: 'gg-fa18-karl-sunset', q: 'spawn=golden-gate&aircraft=fa18&time=18.6&fog=0.85' },
  { name: 'bay-tour-b737', q: 'spawn=bay-tour&aircraft=b737&time=13' },
  { name: 'cockpit-c172', q: 'spawn=downtown&aircraft=c172&time=10', camera: 'cockpit' },
  { name: 'menu', q: 'spawn=sfo-28r&aircraft=c172&time=16.5', menu: true },
].filter((s) => !only || only.includes(s.name));

mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failures = 0;
for (const sc of SCENARIOS) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const url = `${base}?manual=1${sc.menu ? '' : '&autostart=1'}&${sc.q}`;
  const t0 = Date.now();
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 600000 });
    await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 600000, polling: 500 });
    const bootMs = Date.now() - t0;
    const info = await page.evaluate(async (sc) => {
      const s = window.__sim;
      if (sc.camera) s.bus.emit('camera:set', { mode: sc.camera });
      await s.debug.advance(sc.menu ? 0.5 : 4); // let progressive builders + physics settle
      await s.debug.frame(3);
      const st = s.aircraft?.state;
      const r = s.renderer.info;
      return {
        boot: s.bootTimings,
        calls: r.render.calls,
        triangles: r.render.triangles,
        geometries: r.memory.geometries,
        textures: r.memory.textures,
        programs: r.programs?.length,
        cameraMode: s.cameraMode,
        paused: s.paused,
        obstacles: s.world.obstacles.map((o) => o.name),
        surfaces: s.world.surfaces.map((o) => o.name),
        aircraft: s.aircraft?.id,
        pos: st && [st.position.x, st.position.y, st.position.z].map(Math.round),
        iasKt: st && Math.round(st.ias / 0.514444),
        agl: st && Math.round(st.altitudeAGL),
        onGround: st?.onGround,
        crashed: st?.crashed,
        reason: st?.crashReason,
      };
    }, sc);
    const file = `${outDir}/${sc.name}.png`;
    await page.screenshot({ path: file, timeout: 600000 });
    console.log(`\n=== ${sc.name}  (ready ${bootMs} ms, total ${Date.now() - t0} ms) -> ${file}`);
    console.log(JSON.stringify(info));
  } catch (err) {
    errors.push(`smoke: ${err.message}`);
  }
  if (errors.length) {
    failures++;
    console.log(`console errors (${errors.length}):`);
    for (const e of [...new Set(errors)].slice(0, 15)) console.log('  -', e);
  }
  await page.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
