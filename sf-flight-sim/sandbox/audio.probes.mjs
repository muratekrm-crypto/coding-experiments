// Full-app audio probes (owner: audio): run the REAL game (manual mode) in headless Chromium with a
// live AudioContext and check the behaviours that only show up with the real flight model and the
// real ambient traffic. The probes pause between simulation steps so the audio clock (real time:
// fades and voice sleeps run on it) keeps moving along with the simulation.
//
//   npx vite --port 5109 --strictPort &
//   node sandbox/audio.probes.mjs [crash] [bridge] [traffic] [perf] [--port 5109] [--seconds 150]
//
//   crash   — 737 nose-down dive from the golden-gate spawn: after the impact no wind / buffet /
//             rumble may keep playing at the frozen pre-crash airspeed (state.airspeed stays frozen)
//   bridge  — 737 flown into the Bay Bridge west span over the water: an impact boom, not a splash
//   traffic — C172 parked at the 28R threshold under the SFO arrivals: every AI fly-by voice fades
//             in (never pops in) and is inaudible when it stops (no hard cut / click)
//   perf    — audio update cost per frame: first frames after the unlocking click, steady state
//             (take-off roll) and the first switch to each aircraft
// Exit code 1 when a probe fails.
import { chromium } from 'playwright';

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : def;
};
const port = opt('port', '5109');
const valued = ['--port', '--seconds'];
const wanted = argv.filter((a, i) => !a.startsWith('--') && !valued.includes(argv[i - 1]));
const probes = wanted.length ? wanted : ['crash', 'bridge', 'traffic', 'perf'];

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
let failures = 0;
const check = (name, ok, v) => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
  if (!ok) failures++;
};

/**
 * Opens the full app, waits for it, clicks once (unlocks the AudioContext), runs `instrument` in the
 * page (the audio engine exists from here on), then lets the audio warm-up finish.
 */
async function openApp(query, instrument = null, arg = null) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(900000);
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    if (m.type() === 'error' || m.type() === 'warning') console.log(`    [console.${m.type()}]`, m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}/?autostart=1&manual=1&quality=low&lang=en&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 900000, polling: 500 });
  console.log(`    app ready in ${Date.now() - t0} ms (${query})`);
  await page.mouse.click(480, 270);
  await page.waitForFunction(() => window.__sim.audio?.unlocked, null, { timeout: 20000 });
  if (instrument) await page.evaluate(instrument, arg);
  // let the audio warm-up finish (frames at real-time pace; it waits for the buffer worker)
  const frames = await page.evaluate(async () => {
    let i = 0;
    for (; i < 40 || (!window.__sim.audio.debug.engine?.ready && i < 1200); i++) {
      await window.__sim.debug.advance(1 / 60);
      await new Promise((r) => setTimeout(r, 16));
    }
    return i;
  });
  if (frames >= 1200) console.log('    ! audio warm-up did not finish');
  return { page, errors };
}

// --- crash: no airflow on the wreck ------------------------------------------------------------
async function probeCrash() {
  console.log('\nPROBE crash — 737 dive from golden-gate: wind/buffet after the impact');
  const { page, errors } = await openApp('spawn=golden-gate&aircraft=b737');
  const r = await page.evaluate(async () => {
    const s = window.__sim;
    const sys = s.audio.debug;
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    s.input.setAxisOverride('throttle', 1);
    s.input.setAxisOverride('pitch', -1); // nose down
    const pre = [];
    let t = 0;
    while (!s.aircraft.state.crashed && t < 90) {
      await s.debug.advance(0.25);
      t += 0.25;
      await wait(60); // ~4× real time on the way down (the audio clock still moves)
      if (Math.round(t * 4) % 8 === 0) pre.push({ t, kt: Math.round(s.aircraft.state.ias / 0.5144), agl: Math.round(s.aircraft.state.altitudeAGL), wind: +sys.engine.airframe.windGain?.gain.value.toFixed(3) });
    }
    const st = s.aircraft.state;
    const crash = { t, reason: st.crashReason, frozenKt: Math.round(st.airspeed / 0.5144), aoa: +(+st.aoa).toFixed(1) };
    const af = sys.engine.airframe;
    const post = [];
    for (let i = 0; i < 24; i++) {
      await s.debug.advance(0.25);
      await wait(250); // real time: voices sleep on the audio clock
      post.push({
        dt: (i + 1) * 0.25,
        stateKt: Math.round(st.airspeed / 0.5144),
        frameAirspeed: sys.frame.airspeed,
        airframeAwake: af.awake,
        wind: +af.windGain.gain.value.toFixed(4),
        hiss: +af.hissGain.gain.value.toFixed(4),
        buffet: +af.buffGain.gain.value.toFixed(4),
        rumble: +af.rumbleGain.gain.value.toFixed(4),
        awake: sys.engine.voices().filter((v) => v.awake).map((v) => v.name).join(',') || '—',
      });
    }
    return { pre, crash, post };
  });
  console.log('    descent:', JSON.stringify(r.pre.slice(-4)));
  console.log('    crash:', JSON.stringify(r.crash));
  for (const p of r.post.filter((_, i) => i % 4 === 0 || i === r.post.length - 1)) console.log('     ', JSON.stringify(p));
  const late = r.post.filter((p) => p.dt >= 1.5);
  check('crash happened', !!r.crash.reason, r.crash.reason);
  check('flight model leaves airspeed frozen (precondition of the defect)', r.crash.frozenKt > 30, `${r.crash.frozenKt} kt`);
  check('audio frame sees the wreck at rest (airspeed 0)', r.post.every((p) => p.frameAirspeed === 0), r.post.at(-1).frameAirspeed);
  check('wind/hiss/buffet/rumble silent ≥ 1.5 s after impact', late.every((p) => p.wind < 1e-3 && p.hiss < 1e-3 && p.buffet < 1e-3 && p.rumble < 1e-3), late.at(-1));
  check('airframe voice asleep ≥ 1.5 s after impact', late.every((p) => !p.airframeAwake), late.map((p) => p.airframeAwake).join(','));
  check('no console errors', errors.length === 0, errors.slice(0, 3));
  await page.close();
}

// --- bridge: boom, not splash ------------------------------------------------------------------
async function probeBridge() {
  console.log('\nPROBE bridge — 737 into the Bay Bridge west span (over the water)');
  const { page, errors } = await openApp('spawn=downtown&aircraft=b737');
  const r = await page.evaluate(async () => {
    const s = window.__sim;
    const sys = s.audio.debug;
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const { BAY_BRIDGE_DEFS } = await import('/src/world/landmarks/bayBridge.js');
    const fu = BAY_BRIDGE_DEFS.find((d) => d.id === 'bay-bridge-west').flyUnder;
    // 700 m before the mid-span passage, flying across the bridge at the height of the lower deck
    const h = (fu.heading * Math.PI) / 180;
    const d = 700;
    const y = fu.maxY + 6;
    const spawn = { id: 'probe-bay-bridge', x: fu.x - Math.sin(h) * d, z: fu.z + Math.cos(h) * d, alt: y, heading: fu.heading, onGround: false, speed: 85, gearDown: false, flaps: 0, throttle: 0.6 };
    s.aircraft.sim.reset(spawn);
    s.input.reset?.(s.aircraft.state);
    s.input.setAxisOverride('throttle', 0.6);
    const ground = s.world.groundAt(fu.x, fu.z, { height: 0, type: '', friction: 0 });
    const events = [];
    const orig = sys.engine.event.bind(sys.engine);
    const os = sys.engine.oneShots;
    sys.engine.event = (name, data) => {
      if (name !== 'crash') return orig(name, data);
      const before = os.active;
      const res = orig(name, data);
      events.push({ name, water: data.water, size: +data.size.toFixed(2), partsBefore: before, partsAfter: os.active, ctx: sys.ac.state, paused: sys.engine.paused });
      return res;
    };
    let t = 0;
    while (!s.aircraft.state.crashed && t < 20) {
      await s.debug.advance(0.1);
      t += 0.1;
      await wait(40);
    }
    // live one-shot parts of the crash sound right after the impact, then 1 s (audio clock) later
    const ac = sys.ac;
    const shots = [{ at: 0, active: sys.engine.oneShots.active }];
    const tc = ac.currentTime;
    while (ac.currentTime - tc < 1) await wait(50);
    shots.push({ at: +(ac.currentTime - tc).toFixed(2), active: sys.engine.oneShots.active });
    const st = s.aircraft.state;
    return { t: +t.toFixed(1), reason: st.crashReason, pos: { x: Math.round(st.position.x), y: Math.round(st.position.y), z: Math.round(st.position.z) }, under: ground.type, events, shots };
  });
  console.log('    result:', JSON.stringify(r));
  check('collided with the Bay Bridge', /^Collided with .*bay/i.test(r.reason ?? ''), r.reason);
  check('water under the impact point (precondition)', r.under === 'water', r.under);
  check('crash sound = boom (water: false), exactly once', r.events.length === 1 && r.events[0].water === false, r.events);
  check('the boom and its debris are playing (live one-shot parts)', r.shots[0].active >= 10 && r.shots[1].active > 0, r.shots);
  check('no console errors', errors.length === 0, errors.slice(0, 3));
  await page.close();
}

// --- traffic: fly-by voices fade, never cut ----------------------------------------------------
async function probeTraffic() {
  const seconds = Number(opt('seconds', 150));
  console.log(`\nPROBE traffic — C172 parked at the 28R threshold, ${seconds} s (sim) of SFO traffic`);
  // instrument the fly-by voices before anything can wake them
  const instrument = () => {
    const s = window.__sim;
    const eng = s.audio.debug.engine;
    const log = (window.__trafficLog = []);
    // the gain actually reaching the bus = fade × distance (both AudioParams, read at audio time)
    const level = (v) => (v.fadeG ? v.fadeG.gain.value * v.dist.gain.value : 0);
    window.__trafficLevel = level;
    for (const v of eng.traffic) {
      const sleep = v.sleep.bind(v);
      v.sleep = () => {
        if (v.awake) log.push({ ev: 'sleep', voice: v.name, t: +s.time.elapsed.toFixed(1), level: +level(v).toExponential(2), fade: +v.fade.toExponential(2), active: v.target.active });
        return sleep();
      };
      const wake = v.wake.bind(v);
      v.wake = (f) => {
        wake(f);
        log.push({ ev: 'wake', voice: v.name, t: +s.time.elapsed.toFixed(1), fadeParam: v.fadeG.gain.value, alpha: +(+v.target.alpha).toFixed(2), d: Math.round(v.target.distance), kind: v.target.kind });
      };
    }
  };
  const { page, errors } = await openApp('spawn=sfo-28r&aircraft=c172', instrument);
  const r = await page.evaluate(async (seconds) => {
    const s = window.__sim;
    const eng = s.audio.debug.engine;
    const level = window.__trafficLevel;
    const wait = (ms) => new Promise((res) => setTimeout(res, ms));
    s.input.setAxisOverride('throttle', 0);
    const samples = [];
    let releases = 0;
    const wasActive = new Map();
    let iter = 0;
    const t0 = performance.now();
    // simulation time drives the traffic; the audio clock (fades, sleeps) runs in real time — the
    // conditions checked (silent at wake, inaudible at sleep) hold at any pacing
    while (s.time.elapsed < seconds && performance.now() - t0 < 1500000) {
      await s.debug.advance(0.25);
      await wait(40);
      iter++;
      for (const v of eng.traffic) {
        if (!v.awake) continue;
        if (wasActive.get(v.name) && !v.target.active) releases++;
        wasActive.set(v.name, v.target.active);
      }
      if (iter % 40 === 0) {
        const cam = s.camera.position;
        const near = (s.ambient?.aircraft ?? []).map((a) => ({ cs: a.callsign, d: Math.round(Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z)), ph: a.phase, al: +(a.alpha ?? 1).toFixed(2) })).sort((a, b) => a.d - b.d).slice(0, 3);
        samples.push({ t: Math.round(s.time.elapsed), near, voices: eng.traffic.map((v) => (v.awake ? `${v.name}:${level(v).toFixed(3)}${v.target.active ? '' : '(rel)'}` : `${v.name}:-`)).join(' ') });
      }
    }
    return { log: window.__trafficLog, samples, releases, sim: Math.round(s.time.elapsed), wallS: Math.round((performance.now() - t0) / 1000), traffic: (s.ambient?.aircraft ?? []).length };
  }, seconds);
  for (const l of r.samples) console.log('     ', JSON.stringify(l));
  for (const e of r.log) console.log('      ', JSON.stringify(e));
  const sleeps = r.log.filter((e) => e.ev === 'sleep');
  const wakes = r.log.filter((e) => e.ev === 'wake');
  console.log(`    ${r.sim} s simulated in ${r.wallS} s, ${r.traffic} AI aircraft, ${wakes.length} wakes, ${sleeps.length} sleeps, ${r.releases} releases`);
  check('fly-by voices started and stopped (precondition)', wakes.length > 0 && sleeps.length > 0, `${wakes.length} wakes, ${sleeps.length} sleeps`);
  check('a voice starts silent (fade gain 0 at wake)', wakes.every((e) => e.fadeParam < 1e-3), wakes.map((e) => +e.fadeParam.toFixed(4)));
  check('a voice stops only when inaudible (< −60 dB at sleep)', sleeps.every((e) => e.level < 1e-3), sleeps.map((e) => e.level));
  check('no console errors', errors.length === 0, errors.slice(0, 3));
  await page.close();
}

// --- perf: audio update cost -------------------------------------------------------------------
async function probePerf() {
  console.log('\nPROBE perf — audio update cost (real-time pacing)');
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(900000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/?autostart=1&manual=1&quality=low&lang=en&spawn=sfo-28r&aircraft=c172`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__sim?.ready, null, { timeout: 900000, polling: 500 });
  // instrument before the click: the first frames after the unlock are the interesting ones
  await page.evaluate(() => {
    const sys = window.__sim.audio.debug;
    const upd = sys.update.bind(sys);
    window.__audioTimes = [];
    sys.update = (dt) => {
      const t0 = performance.now();
      upd(dt);
      window.__audioTimes.push(performance.now() - t0);
    };
  });
  const run = (frames, label, before) =>
    page.evaluate(
      async ({ frames, label, before }) => {
        const s = window.__sim;
        if (before === 'b737' || before === 'fa18' || before === 'c172') s.settings.set('aircraftId', before);
        if (before === 'throttle') s.input.setAxisOverride('throttle', 1);
        window.__audioTimes.length = 0;
        for (let i = 0; i < frames; i++) {
          await s.debug.advance(1 / 60);
          await new Promise((r) => setTimeout(r, 14));
        }
        const t = window.__audioTimes.slice();
        const sorted = t.slice().sort((a, b) => a - b);
        const q = (p) => +sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))].toFixed(3);
        return { label, frames: t.length, first: t.slice(0, 6).map((x) => +x.toFixed(2)), p50: q(0.5), p90: q(0.9), p99: q(0.99), max: q(1), over4ms: t.filter((x) => x > 4).length };
      },
      { frames, label, before },
    );
  await page.mouse.click(480, 270);
  const res = [];
  res.push(await run(60, 'first 60 frames after the unlocking click', null));
  res.push(await run(600, 'C172 take-off roll (steady state)', 'throttle'));
  res.push(await run(120, 'first switch to the 737', 'b737'));
  res.push(await run(120, 'first switch to the Hornet', 'fa18'));
  res.push(await run(120, 'back to the C172', 'c172'));
  for (const x of res) console.log('     ', JSON.stringify(x));
  // single slow frames are mostly the main thread being preempted on a loaded host (the same
  // operations measured in isolation take ≤ ~2 ms); medians and p90 are robust
  const load = (await import('node:os')).loadavg()[0];
  console.log(`    host load average ${load.toFixed(1)} (frames > 4 ms on a loaded host are mostly preemption)`);
  check('steady state: p50 < 0.5 ms and p90 < 1 ms', res[1].p50 < 0.5 && res[1].p90 < 1, `${res[1].p50} / ${res[1].p90}`);
  if (load < 8) check('unlock warm-up and aircraft switches: p90 < 1 ms', res.every((x) => x.p90 < 1), res.map((x) => x.p90));
  else console.log(`  – unlock/switch p90 check skipped on a loaded host: ${JSON.stringify(res.map((x) => x.p90))}`);
  check('no console errors', errors.length === 0, errors.slice(0, 3));
  await page.close();
}

try {
  for (const p of probes) {
    if (p === 'crash') await probeCrash();
    else if (p === 'bridge') await probeBridge();
    else if (p === 'traffic') await probeTraffic();
    else if (p === 'perf') await probePerf();
    else console.log(`unknown probe ${p}`);
  }
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall probe checks pass');
process.exit(failures ? 1 : 0);
