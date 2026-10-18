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
//   cut     — C172 at the 28R threshold under the real SFO traffic, camera cut tower ↔ chase ↔ fly-by
//             with AI fly-by voices active: each voice's doppler (target and the actual whine
//             frequency) must match the exact value from the aircraft's and the camera's velocity
//             within 0.1 s of the cut (it used to be pegged at its limit for ~2 s)
//   resume  — 737 chase (≈ 58 m): a long pause (voices asleep) and a short one; the real output is
//             recorded (AudioWorklet tap): no step onset after the resume, no hole after a short pause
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
const probes = wanted.length ? wanted : ['crash', 'bridge', 'traffic', 'perf', 'cut', 'resume'];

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

/** Real-time-paced simulation helpers in the page (the audio clock runs in real time). */
async function installPacing(page) {
  await page.evaluate(() => {
    const s = window.__sim;
    window.__wait = (ms) => new Promise((r) => setTimeout(r, ms));
    window.__run = async (seconds, each = null) => {
      const t0 = performance.now();
      let n = 0;
      while (performance.now() - t0 < seconds * 1000) {
        await s.debug.advance(1 / 60);
        each?.(n);
        n++;
        const ahead = n * (1000 / 60) - (performance.now() - t0);
        if (ahead > 1) await window.__wait(ahead);
      }
      return n;
    };
  });
}

/** Records the engine's final output (after the safety clipper) with an AudioWorklet tap. */
async function installRecorder(page) {
  await page.evaluate(async () => {
    const sys = window.__sim.audio.debug;
    const ac = sys.ac;
    const code = `registerProcessor('probe-rec', class extends AudioWorkletProcessor {
      constructor() { super(); this.on = false; this.buf = new Float32Array(16384); this.n = 0; this.t0 = 0;
        this.port.onmessage = (e) => { this.on = !!e.data; if (!this.on) this.flush(); }; }
      flush() { if (this.n) this.port.postMessage({ t: this.t0, d: this.buf.slice(0, this.n) }); this.n = 0; }
      process(inputs) {
        if (!this.on) return true;
        const L = inputs[0]?.[0]; const R = inputs[0]?.[1] ?? L;
        if (this.n === 0) this.t0 = currentTime;
        for (let i = 0; i < 128; i++) this.buf[this.n++] = L ? 0.5 * (L[i] + R[i]) : 0;
        if (this.n + 128 > this.buf.length) this.flush();
        return true;
      }
    });`;
    await ac.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
    const node = new AudioWorkletNode(ac, 'probe-rec', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
    const sink = ac.createGain();
    sink.gain.value = 0;
    sys.engine.clipper.connect(node);
    node.connect(sink).connect(ac.destination);
    const chunks = [];
    node.port.onmessage = (e) => chunks.push(e.data);
    window.__rec = {
      start: () => node.port.postMessage(true),
      stop: () => node.port.postMessage(false),
      /** the recording as one Float32Array starting at audio time t0 (gaps stay zero) */
      async take() {
        await window.__wait(400);
        const sr = ac.sampleRate;
        if (!chunks.length) return null;
        const t0 = chunks[0].t;
        const end = chunks.at(-1).t + chunks.at(-1).d.length / sr;
        const x = new Float32Array(Math.round((end - t0) * sr));
        for (const c of chunks) x.set(c.d.subarray(0, Math.max(0, x.length - Math.round((c.t - t0) * sr))), Math.round((c.t - t0) * sr));
        chunks.length = 0;
        return { x, t0, sr };
      },
    };
  });
}

// --- cut: AI fly-by doppler across camera cuts -------------------------------------------------
async function probeCut() {
  console.log('\nPROBE cut — real SFO traffic, camera cuts with AI fly-by voices active');
  const { page, errors } = await openApp('spawn=sfo-28r&aircraft=c172');
  await installPacing(page);
  const r = await page.evaluate(async () => {
    const s = window.__sim;
    const sys = s.audio.debug;
    const C = 343;
    s.input.setAxisOverride('throttle', 0);
    // exact doppler of the AI aircraft a voice follows: its published velocity and the camera's
    // (finite difference of the camera position, skipped right at a cut)
    const prevCam = s.camera.position.clone();
    let camV = { x: 0, y: 0, z: 0 };
    let frames = [];
    let cutAt = -1;
    const sample = (n) => {
      const c = s.camera.position;
      const dt = s.time.dt || 1 / 60;
      const jump = c.distanceTo(prevCam) > 900 * dt;
      if (!jump) camV = { x: (c.x - prevCam.x) / dt, y: (c.y - prevCam.y) / dt, z: (c.z - prevCam.z) / dt };
      prevCam.copy(c);
      const list = s.ambient?.aircraft ?? [];
      for (let i = 0; i < sys.trafficSlots.length; i++) {
        const key = sys.trafficSlots[i];
        const t = sys.trafficTargets[i];
        if (key === null || !t.active) continue;
        const a = list.find((e) => (e.callsign || e.id) === key);
        if (!a || !Number.isFinite(a.speed)) continue;
        const dx = a.x - c.x;
        const dy = a.y - c.y;
        const dz = a.z - c.z;
        const d = Math.hypot(dx, dy, dz);
        const vs = Number.isFinite(a.vs) ? a.vs : 0;
        const h = Math.sqrt(Math.max(0, a.speed * a.speed - vs * vs));
        const hr = (a.heading * Math.PI) / 180;
        const away = (Math.sin(hr) * h * dx + vs * dy - Math.cos(hr) * h * dz) / d;
        const toward = (camV.x * dx + camV.y * dy + camV.z * dz) / d;
        const truth = (C + toward) / (C + away);
        const v = sys.engine.traffic[i];
        // the whine's actual frequency (an AudioParam) against what this doppler should give, at
        // the voice's spooled engine power (phase flips spool, they don't step the whine)
        const p = Number.isFinite(sys.engine.traffic[i].spool) ? sys.engine.traffic[i].spool : Math.min(1, Math.max(0.2, t.power));
        const whine = v.awake && t.kind === 'jet' ? v.whine.frequency.value / ((900 + 1100 * p) * truth) : null;
        frames.push({ f: n, since: cutAt < 0 ? null : (n - cutAt) / 60, i, cs: key, d: Math.round(d), dop: t.doppler, truth, whine });
      }
    };
    // wait (real-time paced) for a jet fly-by voice within reach
    let waited = 0;
    while (waited < 240) {
      await window.__run(1, sample);
      waited++;
      if (sys.trafficTargets.some((t) => t.active && t.kind === 'jet' && t.distance < 3000)) break;
    }
    const results = [];
    for (const mode of ['tower', 'chase', 'flyby', 'chase', 'tower', 'chase']) {
      frames = [];
      let n0 = 0;
      cutAt = 0;
      s.bus.emit('camera:set', { mode });
      await window.__run(2.2, (n) => {
        n0 = n;
        sample(n);
      });
      const after = frames.filter((e) => e.since !== null && e.since >= 0.1);
      const err = after.length ? Math.max(...after.map((e) => Math.abs(e.dop / e.truth - 1))) : null;
      const late = frames.filter((e) => e.since !== null && e.since >= 0.25 && e.whine !== null);
      const wErr = late.length ? Math.max(...late.map((e) => Math.abs(e.whine - 1))) : null;
      results.push({ mode, frames: n0 + 1, voices: [...new Set(frames.map((e) => e.cs))].join(','), samples: after.length, worstDopErr: err === null ? null : +err.toFixed(4), worstWhineErr: wErr === null ? null : +wErr.toFixed(4), dop: after.length ? +after.at(-1).dop.toFixed(3) : null, d: after.at(-1)?.d });
    }
    return { waited, results };
  });
  console.log(`    waited ${r.waited} s for a jet within 3 km`);
  for (const x of r.results) console.log('     ', JSON.stringify(x));
  const measured = r.results.filter((x) => x.samples > 0);
  check('fly-by voices active across the cuts (precondition)', measured.length >= 4, `${measured.length}/${r.results.length} cuts with an active voice`);
  check('doppler within 3 % of the exact value from 0.1 s after every cut', measured.every((x) => x.worstDopErr <= 0.03), measured.map((x) => x.worstDopErr));
  const w = measured.filter((x) => x.worstWhineErr !== null);
  check('the whine frequency (AudioParam) follows within 3 % from 0.25 s after the cut', w.length > 0 && w.every((x) => x.worstWhineErr <= 0.03), w.map((x) => x.worstWhineErr));
  check('no console errors', errors.length === 0, errors.slice(0, 3));
  await page.close();
}

// --- resume: no step onset, no hole --------------------------------------------------------------
async function probeResume() {
  console.log('\nPROBE resume — 737 chase: long pause (voices asleep) and short pause, recorded output');
  const { page, errors } = await openApp('spawn=sfo-28r&aircraft=b737');
  await installPacing(page);
  await installRecorder(page);
  const r = await page.evaluate(async () => {
    const s = window.__sim;
    const sys = s.audio.debug;
    const eng = sys.engine;
    const ac = sys.ac;
    const A = await import('/src/audio/analysis.js');
    const { PAUSE_SLEEP } = await import('/src/audio/mixer.js');
    // only the player aircraft in the measured windows: no AI fly-bys, no ATC squelch
    s.settings.set('traffic', false);
    s.settings.set('callouts', false);
    s.input.setAxisOverride('throttle', 0.55);
    s.input.setAxisOverride('brake', 1);
    await window.__run(4);
    const view = { distance: sys.view.distance, delay: eng.delayTarget };
    const out = [];
    // pause lengths on the AUDIO clock (the voices fade and sleep on it; on a loaded host it can run
    // slower than the wall clock): long = every voice asleep, short = shorter than the delay lines
    for (const [label, pauseS] of [['long pause', PAUSE_SLEEP + 1], ['short pause', 1.5]]) {
      window.__rec.start();
      await window.__run(3);
      s.bus.emit('sim:pause');
      await window.__run(1 / 60);
      const tPause = eng.pausedAt; // the audio time the engine actually muted (next frame)
      let frames = 0;
      while (ac.currentTime - tPause < pauseS) frames += await window.__run(0.1);
      const awakePaused = eng.voices().filter((v) => v.awake).map((v) => v.name).join(',');
      s.bus.emit('sim:resume');
      await window.__run(1 / 60);
      const tResume = eng.pausedAt; // … and un-muted
      const t1 = ac.currentTime;
      while (ac.currentTime - tResume < 3.2) await window.__run(0.1);
      window.__rec.stop();
      const rec = await window.__rec.take();
      if (!rec) {
        out.push({ label, error: 'no recording' });
        continue;
      }
      const { x, t0, sr } = rec;
      const at = (t) => t - t0; // audio time → recording time
      const lvl = (a, b) => A.toDb(A.rms(x, Math.max(0, Math.round(a * sr)), Math.min(x.length, Math.round(b * sr))));
      const steady = [[at(tResume) + 1.8, at(tResume) + 2.9]];
      const rise = A.maxRiseDb(x, sr, at(tResume) - 0.05, at(tResume) + 1.6, steady);
      const drop = A.maxDropDb(x, sr, at(tResume) - 0.05, at(tResume) + 1.6, steady);
      const hf = A.hfSpikeDb(x, sr, at(tResume) - 0.05, at(tResume) + 1.6, steady);
      // a hole = a 0.1 s window far quieter than the sound itself ever gets: the 737's two fan tones
      // beat ~0.6 Hz apart, so the same measure over the 2.6 s before the pause is the reference
      const ref = lvl(at(tPause) - 2.7, at(tPause) - 0.1);
      const quietestIn = (a, b) => {
        let q = 0;
        for (let t = a; t + 0.1 <= b; t += 0.1) q = Math.min(q, lvl(t, t + 0.1) - ref);
        return q;
      };
      const quietestBefore = quietestIn(at(tPause) - 2.7, at(tPause) - 0.1);
      // from the moment the sim bus has re-opened (75 ms + 2 τ after the resume)
      const quietest = quietestIn(at(tResume) + 0.25, at(tResume) + 2.85);
      out.push({ label, pauseAudioS: +(tResume - tPause).toFixed(2), frames, resumeLagMs: Math.round((t1 - tResume) * 1000), awakeWhilePaused: awakePaused || '—', ref: +ref.toFixed(1), steady: +lvl(...steady[0]).toFixed(1), riseDb: +rise.toFixed(1), dropDb: +drop.toFixed(1), hfDb: +hf.toFixed(1), quietestBefore: +quietestBefore.toFixed(1), quietestAfter: +quietest.toFixed(1), seconds: +(x.length / sr).toFixed(1) });
    }
    return { view, out };
  });
  console.log('    view:', JSON.stringify(r.view));
  for (const x of r.out) console.log('     ', JSON.stringify(x));
  const [long, short] = r.out;
  check('voices asleep at the end of the long pause (precondition)', long && long.awakeWhilePaused === '—', long?.awakeWhilePaused);
  check('long pause: no step onset after the resume (steepest rise ≤ 18 dB / 4 ms)', long && long.riseDb <= 18, long?.riseDb);
  check('long pause: no click (HF burst ≤ 3 dB over steady, drop ≤ 15 dB / 4 ms)', long && long.hfDb <= 3 && long.dropDb <= 15, `${long?.hfDb} / ${long?.dropDb}`);
  check('short pause: no step onset (≤ 18 dB / 4 ms)', short && short.riseDb <= 18, short?.riseDb);
  check('short pause: no click (HF burst ≤ 3 dB over steady, drop ≤ 15 dB / 4 ms)', short && short.hfDb <= 3 && short.dropDb <= 15, `${short?.hfDb} / ${short?.dropDb}`);
  check('short pause: the sound plays straight on (no 0.1 s window > 3 dB quieter than before the pause)', short && short.quietestAfter > short.quietestBefore - 3, `${short?.quietestAfter} vs ${short?.quietestBefore} before`);
  check('no console errors', errors.length === 0, errors.slice(0, 3));
  await page.close();
}

try {
  for (const p of probes) {
    if (p === 'crash') await probeCrash();
    else if (p === 'bridge') await probeBridge();
    else if (p === 'traffic') await probeTraffic();
    else if (p === 'perf') await probePerf();
    else if (p === 'cut') await probeCut();
    else if (p === 'resume') await probeResume();
    else console.log(`unknown probe ${p}`);
  }
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall probe checks pass');
process.exit(failures ? 1 : 0);
