// Headless screenshot / smoke-test harness (Chromium + SwiftShader WebGL2).
//
//   node tools/shot.mjs --url "/?autostart=1&test=1&spawn=goldengate&camera=chase&time=17" --out shots/gg.png
//   node tools/shot.mjs --url "/?autostart=1&test=1" --steps my-steps.json
//     steps JSON: [{ "eval": "JS run in page (may use await, __sim)", "frames": 4, "wait": 500, "out": "shots/a.png" }, ...]
// Options: --w 1280 --h 720  --timeout 240000  --dist (test the production bundle)  --frames 4 (after ready)
//          --eval "code"  (run once after ready, before the screenshot)   --quiet (fewer console lines)
// Prints a JSON summary: ready/phase, load errors, engine errors, console errors, renderer.info.
// NOTE: SwiftShader is a CPU rasterizer: expect 0.2-5 fps. Visual correctness only — not performance.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes('--' + k);

const url = opt('url', '/?autostart=1&test=1');
const out = opt('out', 'shots/shot.png');
const W = Number(opt('w', 1280)), H = Number(opt('h', 720));
const timeout = Number(opt('timeout', 240000));
const framesAfter = Number(opt('frames', 4));
const stepsFile = opt('steps');
const evalCode = opt('eval');
const quiet = flag('quiet');
const waitPhase = opt('wait-phase'); // e.g. 'menu' to screenshot the main menu (no autostart)

const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';

// Machine-wide semaphore: at most SLOTS headless browsers at once (4 CPU cores are shared by
// several agents; SwiftShader is CPU heavy). Waits in a queue if all slots are busy.
const SLOTS = Number(process.env.SHOT_SLOTS || 2);
const LOCK_DIR = '/tmp/sfsim-shot-locks';
fs.mkdirSync(LOCK_DIR, { recursive: true });
function alive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }
async function acquireSlot() {
  const t0 = Date.now();
  for (;;) {
    for (let i = 0; i < SLOTS; i++) {
      const f = path.join(LOCK_DIR, `slot${i}.lock`);
      try {
        const fd = fs.openSync(f, 'wx');
        fs.writeSync(fd, String(process.pid));
        fs.closeSync(fd);
        return f;
      } catch {
        try { const pid = Number(fs.readFileSync(f, 'utf8')); if (!pid || !alive(pid)) fs.rmSync(f, { force: true }); } catch { /* raced */ }
      }
    }
    if (Date.now() - t0 > 20 * 60 * 1000) throw new Error('timed out waiting for a browser slot');
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));
  }
}
const slot = await acquireSlot();
const releaseSlot = () => { try { if (fs.readFileSync(slot, 'utf8') === String(process.pid)) fs.rmSync(slot, { force: true }); } catch { /* ignore */ } };
process.on('exit', releaseSlot);

const server = await startServer({ dist: flag('dist'), port: 0, quiet: true });
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl',
    '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=8192'],
});
const summary = { url, ok: false };
const consoleLines = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'error' || t === 'warning' || (!quiet && t === 'log')) consoleLines.push(`[${t}] ${m.text()}`.slice(0, 600));
  });
  page.on('pageerror', (e) => consoleLines.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${server.port}${url.startsWith('/') ? url : '/' + url}`, { waitUntil: 'load', timeout });
  await page.waitForFunction((ph) => window.__sim && (window.__sim.ready || window.__sim.phase === 'error' || (ph && window.__sim.phase === ph)), waitPhase || null, { timeout, polling: 500 });
  summary.loadSeconds = (Date.now() - t0) / 1000;

  const frames = (n) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const runEval = (code) => page.evaluate(`(async () => { const __s = window.__sim, sim = __s, engine = __s.engine, THREE = __s.THREE; ${code}\n })()`);

  await frames(framesAfter);
  const steps = stepsFile ? JSON.parse(fs.readFileSync(stepsFile, 'utf8')) : [{ eval: evalCode, out }];
  summary.shots = [];
  for (const s of steps) {
    if (s.eval) { const r = await runEval(s.eval); if (r !== undefined) summary.shots.push({ evalResult: r }); }
    await frames(s.frames ?? framesAfter);
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.out) {
      fs.mkdirSync(path.dirname(path.resolve(s.out)), { recursive: true });
      await page.screenshot({ path: s.out, timeout: 240000 });
      summary.shots.push({ out: s.out });
    }
  }
  Object.assign(summary, await page.evaluate(() => {
    const s = window.__sim, e = s.engine, i = e.renderer.info;
    return {
      ready: s.ready, phase: s.phase, loadErrors: s.loadErrors, engineErrors: e.errors.slice(0, 20),
      render: { calls: i.render.calls, triangles: i.render.triangles, points: i.render.points, lines: i.render.lines,
        geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length },
      systems: e.systems.map((x) => x.name), fps: Math.round(e.stats.fps * 10) / 10,
      camera: e.camera.position.toArray().map((v) => Math.round(v)),
    };
  }));
  summary.ok = summary.ready && !summary.loadErrors?.length && !summary.engineErrors?.length;
} catch (err) {
  summary.error = String(err?.message || err);
} finally {
  const uniq = [...new Set(consoleLines)];
  summary.console = uniq.slice(0, 60);
  console.log(JSON.stringify(summary, null, 2));
  await browser.close();
  await server.close();
  releaseSlot();
}
