// Headless screenshot / smoke-test harness (Chromium + SwiftShader WebGL2: CPU-rendered, slow, exact).
//   node tools/shot.mjs --url "/?autostart=1&test=1&spawn=goldengate&camera=chase" --out shots/x.png [--w 1280 --h 720]
//   --steps steps.json  [{ "eval": "JS (engine, sim, THREE in scope; await ok)", "frames": 4, "wait": 500, "out": "shots/a.png" }]
//   --eval "code"  --frames 4  --timeout 240000  --dist  --wait-phase menu  --quiet
// Prints JSON summary (ready, loadErrors, engineErrors, console errors, renderer.info). Max 2 browsers
// machine-wide (queue). Give the Bash tool timeout: 600000.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startServer } from './serve.mjs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes('--' + k);
const url = opt('url', '/?autostart=1&test=1'), out = opt('out', 'shots/shot.png');
const W = Number(opt('w', 1280)), H = Number(opt('h', 720)), timeout = Number(opt('timeout', 240000));
const shotTimeout = Number(opt('shot-timeout', 240000));
const framesAfter = Number(opt('frames', 4)), stepsFile = opt('steps'), evalCode = opt('eval'), quiet = flag('quiet'), waitPhase = opt('wait-phase');
const CHROME = process.env.CHROME_PATH || '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const SLOTS = Number(process.env.SHOT_SLOTS || 2), LOCK_DIR = '/tmp/sfsim-shot-locks';
fs.mkdirSync(LOCK_DIR, { recursive: true });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function acquire() {
  const t0 = Date.now();
  for (;;) {
    for (let i = 0; i < SLOTS; i++) {
      const f = path.join(LOCK_DIR, `slot${i}.lock`);
      try { const fd = fs.openSync(f, 'wx'); fs.writeSync(fd, String(process.pid)); fs.closeSync(fd); return f; }
      catch { try { const pid = Number(fs.readFileSync(f, 'utf8')); if (!pid || !alive(pid)) fs.rmSync(f, { force: true }); } catch { /**/ } }
    }
    if (Date.now() - t0 > 30 * 60 * 1000) throw new Error('timed out waiting for a browser slot');
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));
  }
}
const slot = await acquire();
const release = () => { try { if (fs.readFileSync(slot, 'utf8') === String(process.pid)) fs.rmSync(slot, { force: true }); } catch { /**/ } };
process.on('exit', release);
const server = await startServer({ dist: flag('dist'), port: 0, quiet: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=8192'] });
const summary = { url, ok: false }, lines = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning' || (!quiet && t === 'log')) lines.push(`[${t}] ${m.text()}`.slice(0, 600)); });
  page.on('pageerror', (e) => lines.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  const inflight = new Map();
  page.on('request', (r) => inflight.set(r, Date.now()));
  page.on('requestfinished', (r) => inflight.delete(r));
  page.on('requestfailed', (r) => { lines.push(`[requestfailed] ${r.url().slice(-80)} ${r.failure()?.errorText}`); inflight.delete(r); });
  summary._diag = async () => {
    const now = Date.now();
    const pending = [...inflight].map(([r, t]) => `${Math.round((now - t) / 1000)}s ${r.url().replace(/^https?:\/\/[^/]+/, '')}`).slice(0, 20);
    const state = await Promise.race([page.evaluate(() => { const s = window.__sim, e = s?.engine; return { phase: s?.phase, bootStage: s?.bootStage, bootSub: s?.bootSub, flightSub: s?.flightSub, frame: e?.time.frame, aircraftReady: e?.aircraft?.ready, terrainPending: e?.terrain?.pending, errors: e?.errors?.slice(0, 5) }; }), new Promise((r) => setTimeout(() => r('main thread unresponsive (8 s)'), 8000))]).catch((err) => String(err));
    return { pendingRequests: pending, state };
  };
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${server.port}${url.startsWith('/') ? url : '/' + url}`, { waitUntil: 'load', timeout });
  await page.waitForFunction((ph) => window.__sim && (window.__sim.ready || window.__sim.phase === 'error' || (ph && window.__sim.phase === ph)), waitPhase || null, { timeout, polling: 500 });
  summary.loadSeconds = (Date.now() - t0) / 1000;
  // n animation frames, but never hang forever if the page stops producing frames (GPU stall): 45 s per frame max.
  const frames = (n) => page.evaluate((n) => new Promise((r) => { let i = 0; const to = setTimeout(() => { window.__sim && (window.__sim.frameStall = true); r(); }, 45000 * Math.max(1, n)); const f = () => (++i >= n ? (clearTimeout(to), r()) : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
  const runEval = (code) => page.evaluate(`(async () => { const sim = window.__sim, engine = sim.engine, THREE = sim.THREE; ${code}\n })()`);
  await frames(framesAfter);
  const steps = stepsFile ? JSON.parse(fs.readFileSync(stepsFile, 'utf8')) : [{ eval: evalCode, out }];
  summary.shots = [];
  for (const s of steps) {
    if (s.eval) { const r = await runEval(s.eval); if (r !== undefined) summary.shots.push({ evalResult: r }); }
    await frames(s.frames ?? framesAfter);
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.out) { fs.mkdirSync(path.dirname(path.resolve(s.out)), { recursive: true }); await page.screenshot({ path: s.out, timeout: shotTimeout }); summary.shots.push({ out: s.out }); }
  }
  Object.assign(summary, await page.evaluate(() => {
    const s = window.__sim, e = s.engine, i = e.renderer.info;
    return { ready: s.ready, phase: s.phase, loadErrors: s.loadErrors, engineErrors: e.errors.slice(0, 20),
      render: { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length },
      systems: e.systems.map((x) => x.name), camera: e.camera.position.toArray().map((v) => Math.round(v)) };
  }));
  summary.ok = summary.ready && !summary.loadErrors?.length && !summary.engineErrors?.length;
} catch (err) { summary.error = String(err?.message || err); try { summary.stall = await summary._diag(); } catch { /**/ } }
finally { delete summary._diag; summary.console = [...new Set(lines)].slice(0, 60); console.log(JSON.stringify(summary, null, 2)); await browser.close(); await server.close(); release(); }
