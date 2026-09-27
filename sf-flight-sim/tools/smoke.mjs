// End-to-end smoke test of the full sim (integrator tool).
//
//   node tools/smoke.mjs [baseUrl] [--spawns sfo-28r,golden-gate] [--aircraft c172] [--out shots/smoke] [--fly 6000]
//
// For each spawn: loads the app with ?autostart=1, waits for sim:ready + frames, optionally flies
// with scripted controls, prints renderer stats + aircraft state + console errors, and screenshots.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const base = args[0] && !args[0].startsWith('--') ? args[0] : 'http://127.0.0.1:5173/';
const spawns = opt('spawns', 'sfo-28r,golden-gate,downtown').split(',');
const aircraft = opt('aircraft', 'c172');
const outDir = opt('out', 'shots/smoke');
const flyMs = Number(opt('fly', 0));
const extra = opt('params', '');
const [w, h] = opt('size', '1280x720').split('x').map(Number);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failures = 0;
for (const spawn of spawns) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const url = `${base}?autostart=1&spawn=${spawn}&aircraft=${aircraft}${extra ? '&' + extra : ''}`;
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__sim?.time?.frame > 30, null, { timeout: 180000 }).catch(() => {});
  const bootMs = Date.now() - t0;
  if (flyMs > 0) {
    await page.evaluate(() => {
      const s = window.__sim;
      s.input.setAxisOverride?.('throttle', 1);
    });
    await page.waitForTimeout(flyMs);
  } else {
    await page.waitForTimeout(3000);
  }
  const info = await page.evaluate(() => {
    const s = window.__sim;
    const st = s.aircraft?.state;
    const r = s.renderer.info;
    return {
      frame: s.time.frame,
      fps: Math.round(s.fps * 10) / 10,
      calls: r.render.calls,
      triangles: r.render.triangles,
      geometries: r.memory.geometries,
      textures: r.memory.textures,
      cameraMode: s.cameraMode,
      terrain: !!s.world.terrain,
      surfaces: s.world.surfaces.map((x) => x.name),
      obstacles: s.world.obstacles.map((x) => x.name),
      aircraft: s.aircraft?.id,
      pos: st && [st.position.x, st.position.y, st.position.z].map((v) => Math.round(v)),
      airspeedKt: st && Math.round(st.airspeed / 0.514444),
      agl: st && Math.round(st.altitudeAGL),
      onGround: st?.onGround,
      crashed: st?.crashed,
      crashReason: st?.crashReason,
    };
  });
  const file = `${outDir}/${aircraft}-${spawn}.png`;
  await page.screenshot({ path: file, timeout: 240000 });
  console.log(`\n=== ${spawn} (${aircraft}) boot ${bootMs} ms -> ${file}`);
  console.log(JSON.stringify(info));
  if (errors.length) {
    failures++;
    console.log(`console errors (${errors.length}):`);
    for (const e of [...new Set(errors)].slice(0, 15)) console.log('  -', e);
  }
  await page.close();
}
await browser.close();
process.exit(failures ? 1 : 0);
