#!/usr/bin/env node
// Per-frame garbage of the ambient system in REAL Chrome (the QA method): CDP sampling heap profiler
// with the objects that scavenges already collected kept in the profile, attributed to src/ambient
// call sites. Node's V8 (allocProbe.mjs / ambient.test.js) is a different, older V8 — Chrome's mid
// tier, Maglev, boxes floats in patterns Node's tiers never show (see the notes below), so check
// changes to the per-frame code here too.
//
//   npx vite --port 5110 --strictPort          (dev server, then:)
//   node src/ambient/tools/chromeAllocProbe.mjs [baseUrl=http://127.0.0.1:5110] [--case=dawn|dusk|day|night|all]
//        [--tier=default|maglev] [--app] [--warm=N] [--frames=N]
//
// Default target: the ambient sandbox with &probe=1 (ambient updates only, no rendering, a scripted
// C172 flying the bay-tour line with the camera on it, so the road allocator re-runs every ~6 s).
// --app: the full app (`?autostart=1&manual=1&spawn=bay-tour&aircraft=c172&time=…`), warmed up with
// __sim.debug.advance — slow under SwiftShader. --tier=maglev runs Chrome with --no-turbofan, so
// every hot function stays in the mid tier: the strictest check (functions called a few times a
// second can sit in Maglev for minutes in a normal session).
//
// Maglev (Chrome 141 / V8 14.1) boxes a float into a fresh heap number for: Math.min / Math.max,
// Number.isFinite, Math.hypot (builtin calls); a variable seeded with a non-literal constant
// (`Infinity`, a module const) or fed a mix of `k * s` and `1.0 * s`; Math.sqrt applied directly to
// a loop-carried minimum (store it in a field first); some `a > b ? a - b : b - a` ternaries (use
// Math.abs); floats passed to / returned from functions it does not inline. Math.abs/sqrt/sin/
// floor/round, `%`, `| 0`, ternaries of constants and literal-seeded variables are fine.
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name, def) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? def;
const base = (args.find((a) => !a.startsWith('--')) ?? 'http://127.0.0.1:5110').replace(/\/$/, '');
const app = args.includes('--app');
const tier = opt('tier', 'default');
const CASES = { dawn: 6.9, dusk: 19.3, day: 14, night: 21.5 };
const which = opt('case', 'all');
const cases = which === 'all' ? Object.keys(CASES) : which.split(',');
const warm = Number(opt('warm', app ? 5400 : 5400)); // frames (60 fps)
const frames = Number(opt('frames', 2400));

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', ...(tier === 'maglev' ? ['--js-flags=--no-turbofan'] : [])],
});
try {
  for (const name of cases) {
    const time = CASES[name];
    const url = app
      ? `${base}/?autostart=1&manual=1&spawn=bay-tour&aircraft=c172&time=${time}`
      : `${base}/sandbox/ambient.html?preset=overview&manual=1&probe=1&time=${time}`;
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.setDefaultTimeout(1800000);
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await page.goto(url, { waitUntil: 'load' });
    // run n frames of updates without rendering (the sandbox probe: ambient only; the app: everything)
    const step = app ? (n) => page.evaluate((k) => __sim.debug.advance(k / 60), n) : (n) => page.evaluate((k) => __ambientStep(k), n);
    await page.waitForFunction(app ? 'window.__sim && window.__sim.ready' : 'typeof window.__ambientStep === "function"', null, { polling: 250 });
    for (let f = 0; f < warm; f += 600) await step(Math.min(600, warm - f));
    const info = await page.evaluate(() => {
      const c = window.__sim ?? window.__ctx;
      return { night: c.env?.nightFactor, aircraft: c.ambient?.aircraft.length, boats: c.ambient?.boats.length, cars: c.ambient?.roads?.count };
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 32, includeObjectsCollectedByMinorGC: true, includeObjectsCollectedByMajorGC: true });
    for (let f = 0; f < frames; f += 240) await step(Math.min(240, frames - f));
    const { profile } = await cdp.send('HeapProfiler.stopSampling');
    const sites = new Map();
    let ambient = 0;
    let all = 0;
    const walk = (node, stack) => {
      const cf = node.callFrame;
      const here = `${cf.functionName || '(anon)'} ${cf.url.split('?')[0].split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`;
      const st = [here, ...stack];
      if (node.selfSize > 0) {
        all += node.selfSize;
        if (cf.url.includes('/src/ambient/')) {
          ambient += node.selfSize;
          const k = st.slice(0, 3).join(' <- ');
          sites.set(k, (sites.get(k) ?? 0) + node.selfSize);
        }
      }
      for (const c of node.children) walk(c, st);
    };
    walk(profile.head, []);
    console.log(`--- ${name} (time ${time}, ${app ? 'app' : 'sandbox'}, tier ${tier}) ${JSON.stringify(info)}: ambient ${(ambient / frames).toFixed(1)} B/frame (all JS ${(all / frames).toFixed(0)} B/frame)`);
    for (const [k, v] of [...sites].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`${(v / frames).toFixed(1).padStart(9)} B/f  ${k}`);
    await page.close();
  }
} finally {
  await browser.close();
}
