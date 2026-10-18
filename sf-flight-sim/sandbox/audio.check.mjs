// Headless audio checks (owner: audio): renders every scripted flight through the real audio system
// in an OfflineAudioContext inside headless Chromium, prints the measurements and saves spectrograms.
//
//   npx vite --port 5109 --strictPort &      (dev server)
//   node sandbox/audio.check.mjs [script ids…] [--port 5109] [--out shots/audio] [--wav]
//   node sandbox/audio.check.mjs --app [--spawn sfo-28r] [--aircraft c172] [--port 5109]
//
// Exit code 1 when any check fails. --wav also saves 16-bit WAVs of the renders for listening.
// --app runs the FULL game (manual mode): clicks to unlock audio, flies a throttle-up take-off
// through the input overrides, and checks the live AudioContext, voices, speech and console.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : def;
};
const port = opt('port', '5109');
const outDir = opt('out', 'shots/audio');
const wav = argv.includes('--wav');
const valued = ['--port', '--out', '--spawn', '--aircraft', '--pitch', '--throttle', '--seconds'];
const ids = argv.filter((a, i) => !a.startsWith('--') && !valued.includes(argv[i - 1]));
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
let failed = 0;
if (argv.includes('--app')) {
  failed = await appCheck();
  await browser.close();
  process.exit(failed ? 1 : 0);
}
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(600000);
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[console.${m.type()}]`, m.text().slice(0, 300)));
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/sandbox/audio.html?manual=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__audio, null, { timeout: 120000 });
  const t0 = Date.now();
  const results = await page.evaluate((list) => window.__audio.checks(list.length ? list : undefined, { images: true }), ids);
  for (const r of results) {
    const ok = r.pass ? 'PASS' : 'FAIL';
    if (!r.pass) failed++;
    console.log(`\n${ok}  ${r.id} — ${r.label}  [${r.perf.realtimeX}× realtime, update ${r.perf.tickMsPerFrame} ms/frame, awake at end: ${r.awake.join(',') || '—'}]`);
    for (const c of r.checks) console.log(`  ${c.pass ? '✓' : '✗'} ${c.name}: ${c.value}  (${c.expect})`);
    if (r.speech.length) console.log(`  spoken: ${r.speech.map((s) => `[${s.t}s] ${s.text}`).join(' | ')}`);
    if (r.spectrogram) writeFileSync(`${outDir}/${r.id}.png`, Buffer.from(r.spectrogram.split(',')[1], 'base64'));
  }
  if (wav) {
    for (const r of results) {
      const b64 = await page.evaluate(async (id) => {
        const { renderScript } = await import('/sandbox/audio.checks.js');
        const { toWav } = await import('/src/audio/offline.js');
        const s = window.__audio.scripts.find((x) => x.id === id);
        const res = await renderScript(s);
        const bytes = toWav(res.buffer);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(bin);
      }, r.id);
      writeFileSync(`${outDir}/${r.id}.wav`, Buffer.from(b64, 'base64'));
    }
  }
  writeFileSync(`${outDir}/results.json`, JSON.stringify(results.map((r) => ({ ...r, spectrogram: undefined })), null, 1));
  console.log(`\n${results.length - failed}/${results.length} scripts pass (${Math.round((Date.now() - t0) / 1000)} s). Spectrograms in ${outDir}/`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);

/** Full-app check: real AudioContext in the real game loop. Returns the number of failures. */
async function appCheck() {
  const spawn = opt('spawn', 'sfo-28r');
  const aircraft = opt('aircraft', 'c172');
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(600000);
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    if (['error', 'warning'].includes(m.type())) console.log(`[console.${m.type()}]`, m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push(e.message) && console.log('[pageerror]', e.message));
  page.on('crash', () => console.log('[page crashed]'));
  page.on('close', () => console.log('[page closed]'));
  page.on('framenavigated', (f) => f === page.mainFrame() && console.log('[navigated]', f.url()));
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?autostart=1&manual=1&quality=low&spawn=${spawn}&aircraft=${aircraft}&lang=en`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 600000, polling: 500 });
  console.log(`[ready] ${Date.now() - t0} ms; boot timings`, JSON.stringify(await page.evaluate(() => window.__sim.bootTimings)));
  const before = await page.evaluate(() => ({ hasAudio: !!window.__sim.audio, stats: window.__sim.audio?.stats() }));
  await page.mouse.click(480, 270); // the first user gesture unlocks the AudioContext
  await page.waitForTimeout(500);
  // the audio warm-up (worker-synthesized source material, voice graphs) runs a little per frame and
  // waits for the buffer worker: give it real-time-paced frames (the worker's messages and timers
  // need the event loop) before flying — a tight simulation loop would starve it
  const warm = await page.evaluate(async () => {
    const s = window.__sim;
    let i = 0;
    for (; i < 1200 && !s.audio?.debug?.engine?.ready; i++) {
      await s.debug.advance(1 / 60);
      await new Promise((r) => setTimeout(r, 16));
    }
    return { frames: i, ready: !!s.audio?.debug?.engine?.ready };
  });
  const controls = { pitch: opt('pitch', null), throttle: opt('throttle', null), seconds: Number(opt('seconds', 40)) };
  const res = await page.evaluate(async (controls) => {
    const s = window.__sim;
    const out = { samples: [], said: [] };
    s.bus.on('audio:say', (x) => out.said.push(`[${(s.aircraft.state.time ?? 0).toFixed(1)}s ${x.role}] ${x.text}`));
    out.afterClick = s.audio.stats();
    // per-frame cost of the audio update (all frames of the flight, not the stats' moving average:
    // on a loaded host one preempted or GC-hit frame would skew that for ~40 frames)
    const sys = s.audio.debug;
    const upd = sys.update.bind(sys);
    const times = [];
    sys.update = (dt) => {
      const t0 = performance.now();
      upd(dt);
      times.push(performance.now() - t0);
    };
    if (controls.throttle != null) s.input?.setAxisOverride?.('throttle', Number(controls.throttle));
    else if (s.aircraft.state.onGround) s.input?.setAxisOverride?.('throttle', 1);
    if (controls.pitch != null) s.input?.setAxisOverride?.('pitch', Number(controls.pitch));
    // flight in 2 s steps (simulation only, no rendering: SwiftShader is slow)
    for (let i = 0; i < controls.seconds / 2; i++) {
      await s.debug.advance(2);
      await new Promise((r) => setTimeout(r, 30)); // yield: worker messages, timers, the audio clock
      const st = s.aircraft.state;
      const a = s.audio.stats();
      out.samples.push({ t: +(st.time ?? 0).toFixed(1), rpm: +st.engineRpm.toFixed(2), kt: Math.round(st.ias / 0.514444), aglFt: Math.round(st.altitudeAGL / 0.3048), crashed: st.crashed || undefined, awake: a.engine?.awake?.join(','), ms: a.updateMs, maxMs: a.updateMaxMs });
    }
    const sorted = times.slice().sort((a, b) => a - b);
    const q = (p) => +sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))].toFixed(3);
    out.cost = { frames: times.length, mean: +(times.reduce((a, b) => a + b, 0) / Math.max(1, times.length)).toFixed(3), p50: q(0.5), p90: q(0.9), p99: q(0.99), max: q(1) };
    sys.update = upd;
    s.audio.play('ring');
    s.audio.play('missionComplete');
    s.bus.emit('sim:pause');
    await s.debug.advance(1);
    // voices sleep on the AUDIO clock (real time) once the delay lines are full: 4.5 s into a pause
    await new Promise((r) => setTimeout(r, 5200));
    await s.debug.advance(1 / 60);
    out.paused = s.audio.stats();
    s.bus.emit('sim:resume');
    await s.debug.advance(1);
    out.final = s.audio.stats();
    return out;
  }, controls);
  const fails = [];
  const check = (name, ok, v) => {
    console.log(`  ${ok ? '✓' : '✗'} ${name}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
    if (!ok) fails.push(name);
  };
  console.log(`\nAPP  spawn=${spawn} aircraft=${aircraft}`);
  check('ctx.audio exists before any gesture, locked', before.hasAudio && before.stats?.unlocked === false, before.stats?.unlocked);
  check('AudioContext running after the first click', res.afterClick.unlocked && res.afterClick.context?.state === 'running', res.afterClick.context);
  check('audio warm-up finished (real-time frames after the click)', warm.ready, warm.ready ? `${warm.frames} frames` : `warm-up did not finish in ${warm.frames} frames`);
  for (const smp of res.samples.filter((_, i) => i % 4 === 0 || i === res.samples.length - 1)) console.log('   ', JSON.stringify({ ...smp, say: undefined }));
  console.log('   spoken:\n     ' + res.said.join('\n     '));
  check('no "retard" callout', !res.said.some((x) => /retard/i.test(x)), res.said.filter((x) => /retard/i.test(x)).length);
  const engineName = aircraft === 'c172' ? 'piston' : aircraft === 'fa18' ? 'fighter' : 'turbofan';
  const flying = res.samples.filter((x) => !x.crashed);
  check(`engine voice "${engineName}" awake while flying`, flying.every((x) => (x.awake ?? '').includes(engineName)), flying.at(-1)?.awake);
  const load = (await import('node:os')).loadavg()[0].toFixed(1);
  // p50/p90 (like audio.probes.mjs perf): robust to the single preempted or GC-hit frames of a loaded host
  check('audio update cost per frame: p50 < 0.5 ms, p90 < 1 ms', res.cost.p50 < 0.5 && res.cost.p90 < 1, `${JSON.stringify(res.cost)} (host load ${load})`);
  check('speech engine wired (ATC/GPWS queue)', !!res.final.speech, res.final.speech);
  check('simulation sounds sleep while paused', (res.paused.engine?.awake ?? []).length === 0 || res.paused.engine?.awake.every((n) => n === 'radio'), res.paused.engine?.awake);
  if (!res.samples.at(-1).crashed) check('voices wake again after resume', (res.final.engine?.awake ?? []).includes(engineName), res.final.engine?.awake);
  check('no console errors', errors.length === 0, errors.slice(0, 5));
  await page.close();
  return fails.length;
}
