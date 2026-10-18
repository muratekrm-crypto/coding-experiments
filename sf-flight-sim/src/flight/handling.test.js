// Handling regressions found by QA: taxi turns (tip-over), the ground heading hold while steering
// off the runway, attitude/bank hold capture after keyboard taps, keyboard flares, the AoA limiter
// in steep turns and the classification of terrain impacts. Inputs go through the real keyboard
// input (createInput → keyDown/keyUp) where the defect was about keyboard flying.
// Run: npx vitest run src/flight
import { describe, it, expect, vi, afterEach } from 'vitest';
import { AIRCRAFT } from './index.js';
import { createInput } from './input.js';
import { createMockWorld } from './testing/mock-world.js';
import { makeSim, neutralControls, run, crossTrack, alongTrack, KT, FPM, DEG, clamp } from './testing/harness.js';

vi.setConfig({ testTimeout: 90000 });
// these scenarios are long synchronous loops: hand the event loop back to Vitest between tests
// (on a loaded CPU its worker RPC times out when a whole file runs without a macrotask break)
afterEach(() => new Promise((resolve) => setTimeout(resolve, 0)));

const IDS = ['c172', 'b737', 'fa18'];
const DT = 1 / 60;
const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

/** Sim + real keyboard input on the mock world. */
function withInput(id, opts = {}) {
  const h = makeSim(id, opts);
  const ctx = { settings: h.settings, aircraft: { config: h.cfg, state: h.state, sim: h.sim }, paused: false };
  const input = createInput(ctx, { target: null });
  return { ...h, input, c: input.controls };
}

/** One 60 Hz frame: input ramps, then physics. */
function frame(h) {
  h.input.update(DT);
  h.sim.update(DT, h.c);
}

/** Rolling on a (wide) runway at the start, heading down it, inputs synced. */
function groundStart(h, inset = 100) {
  const r = h.world.runway;
  h.sim.reset({ id: 't', x: r.dir.x * inset, z: r.dir.z * inset, alt: r.elevation, heading: r.heading, onGround: true, speed: 0, flaps: 0, gearDown: true, throttle: 0 });
  h.input.reset(h.state);
}

describe('taxi turns (nosewheel steering within a lateral-acceleration budget)', () => {
  for (const id of IDS) {
    it(`${id}: a 90° turn with the pedal key held at 4–10 m/s never tips the aircraft`, () => {
      for (const v of [4, 6, 8, 10]) {
        const h = withInput(id, { world: createMockWorld({ tower: null, runwayWidth: 2000 }) });
        groundStart(h);
        const st = h.state;
        let t0 = null;
        let prev = 0;
        let turned = 0;
        let maxRoll = 0;
        let minTip = Infinity;
        for (let i = 0; i < 60 * 60; i++) {
          if (t0 === null && st.groundSpeed >= v) {
            t0 = i;
            prev = st.heading;
          }
          if (t0 !== null && Math.abs(turned) < 90) h.input.keyDown('KeyQ');
          else h.input.keyUp('KeyQ');
          h.c.throttle = st.groundSpeed < v ? 0.4 : 0;
          frame(h);
          if (st.crashed) break;
          if (t0 !== null) {
            turned += wrap180(st.heading - prev);
            prev = st.heading;
            maxRoll = Math.max(maxRoll, Math.abs(st.roll));
            for (const p of h.sim.debug.gear.points) if (p.wingtip) minTip = Math.min(minTip, p.agl);
            if (i - t0 > 60 * 15) break;
          }
        }
        expect(st.crashed, `${id} at ${v} m/s: ${st.crashReason}`).toBe(false);
        expect(Math.abs(turned), `${id} at ${v} m/s`).toBeGreaterThan(85);
        expect(maxRoll, `${id} at ${v} m/s`).toBeLessThan(8);
        expect(minTip, `${id} at ${v} m/s`).toBeGreaterThan(1);
      }
    });
  }

  it('the Hornet tolerates a pedal input on the take-off roll (25 m/s)', () => {
    const h = withInput('fa18', { world: createMockWorld({ tower: null, runwayWidth: 600 }) });
    groundStart(h);
    const st = h.state;
    let t0 = null;
    let maxRoll = 0;
    for (let i = 0; i < 60 * 40; i++) {
      if (t0 === null && st.groundSpeed >= 25) t0 = i;
      if (t0 !== null && i - t0 < 90) h.input.keyDown('KeyQ');
      else h.input.keyUp('KeyQ');
      h.c.throttle = t0 === null ? 1 : st.groundSpeed < 25 ? 0.5 : 0;
      frame(h);
      if (st.crashed) break;
      if (t0 !== null) maxRoll = Math.max(maxRoll, Math.abs(st.roll));
      if (t0 !== null && i - t0 > 60 * 8) break;
    }
    expect(st.crashed, st.crashReason).toBe(false);
    expect(maxRoll).toBeLessThan(6);
  });

  it('the 737 answers the tiller within a second and stops turning when it is centred', () => {
    for (const assist of [true, false]) {
      const h = withInput('b737', { assist, world: createMockWorld({ tower: null, runwayWidth: 2000 }) });
      groundStart(h);
      const st = h.state;
      let t0 = null;
      let prev = 0;
      let turned = 0;
      let rate1s = 0;
      let released = null;
      for (let i = 0; i < 60 * 60; i++) {
        if (t0 === null && st.groundSpeed >= 5) {
          t0 = i;
          prev = st.heading;
        }
        if (t0 !== null && released === null && Math.abs(turned) < 90) h.input.keyDown('KeyQ');
        else {
          h.input.keyUp('KeyQ');
          if (t0 !== null && released === null) released = turned;
        }
        h.c.throttle = st.groundSpeed < 5 ? 0.35 : 0;
        frame(h);
        if (t0 !== null) {
          turned += wrap180(st.heading - prev);
          prev = st.heading;
          if (i - t0 === 60) rate1s = Math.abs(st.angularVelocity.y) / DEG;
          if (i - t0 > 60 * 25) break;
        }
      }
      expect(rate1s, `assist ${assist}`).toBeGreaterThan(8);
      // after the pedal is released at 90°, the turn stops within 20°
      expect(Math.abs(turned) - 90, `assist ${assist}`).toBeLessThan(20);
    }
  });
});

describe('pedal release while taxiing (assist): the turn stops within a few degrees', () => {
  for (const id of IDS) {
    it(`${id}: Q released mid-turn at 3 / 5 / 8 m/s — overshoot ≤ ${id === 'fa18' ? 10 : 7}°`, () => {
      for (const v of [3, 5, 8]) {
        const h = withInput(id, { world: createMockWorld({ tower: null, runwayWidth: 3000 }) });
        groundStart(h);
        const st = h.state;
        let t0 = null;
        let prev = 0;
        let turned = 0;
        let rel = null;
        let tRel = 0;
        for (let i = 0; i < 60 * 60; i++) {
          if (t0 === null && st.groundSpeed >= v) {
            t0 = i;
            prev = st.heading;
          }
          if (t0 !== null && rel === null && Math.abs(turned) < 45) h.input.keyDown('KeyQ');
          else {
            h.input.keyUp('KeyQ');
            if (t0 !== null && rel === null) {
              rel = turned;
              tRel = i;
            }
          }
          h.c.throttle = st.groundSpeed < v ? 0.5 : 0;
          h.c.brake = st.groundSpeed > v + 0.5 ? 0.3 : 0;
          frame(h);
          if (t0 !== null) {
            turned += wrap180(st.heading - prev);
            prev = st.heading;
          }
          if (rel !== null && i - tRel > 60 * 5) break;
        }
        expect(st.crashed).toBe(false);
        expect(Math.abs(turned) - Math.abs(rel), `${id} at ${v} m/s`).toBeLessThan(id === 'fa18' ? 10 : 7);
      }
    });
  }

  it('a line-up 10° off the runway heading, then full power with no pedals: stays on a 61 m runway', () => {
    for (const id of IDS) {
      const h = withInput(id, { world: createMockWorld({ tower: null, runwayWidth: 61 }) });
      const st = h.state;
      const r = h.world.runway;
      const cfg = h.cfg;
      // 4 m right of the centreline, pointing 10° left of the runway heading, at rest
      const x = r.dir.x * 300 + -r.dir.z * 4;
      const z = r.dir.z * 300 + r.dir.x * 4;
      h.sim.reset({ id: 'x', x, z, alt: r.elevation, heading: (r.heading - 10 + 360) % 360, onGround: true, speed: 0, flaps: 1, gearDown: true, throttle: 0 });
      h.input.reset(st);
      let maxOff = 0;
      let left = false;
      for (let i = 0; i < 60 * 90; i++) {
        h.input.update(DT);
        h.c.throttle = 1;
        h.c.pitch = st.ias > cfg.vSpeeds.vr * KT ? clamp(((id === 'c172' ? 8 : 12) - st.pitch) * 0.1 - st.angularVelocity.x * 0.4, -1, 1) : 0;
        h.sim.update(DT, h.c);
        if (st.onGround || st.altitudeAGL < 5) maxOff = Math.max(maxOff, Math.abs(crossTrack(h.world, st.position.x, st.position.z)));
        if (st.onGround && st.groundType !== 'runway') left = true;
        if (st.crashed || st.altitudeAGL > 50) break;
      }
      expect(st.crashed, `${id}: ${st.crashReason}`).toBe(false);
      expect(left, id).toBe(false);
      expect(maxOff, id).toBeLessThan(15);
    }
  });
});

describe('ground heading hold (assist) vs steering off the runway', () => {
  for (const id of IDS) {
    it(`${id}: a 2 s pedal turn off the runway at 12 m/s is kept, not undone`, () => {
      const h = withInput(id, { world: createMockWorld({ tower: null }) });
      groundStart(h, 800);
      const st = h.state;
      const r = h.world.runway;
      let hdgRelease = null;
      for (let i = 0; i < 60 * 45; i++) {
        const t = i / 60;
        if (t > 20 && t < 22) h.input.keyDown('KeyQ');
        else h.input.keyUp('KeyQ');
        h.c.throttle = st.groundSpeed < 12 ? 0.4 : 0;
        h.c.brake = st.groundSpeed > 13 ? 0.3 : 0;
        frame(h);
        if (hdgRelease === null && t >= 22.5) hdgRelease = st.heading;
      }
      expect(st.crashed).toBe(false);
      expect(st.headingHold).toBe(true);
      // the new heading is held (within 5° of where the turn stopped) …
      expect(Math.abs(wrap180(st.heading - hdgRelease))).toBeLessThan(5);
      // … well away from the runway heading, and the aircraft has left the centreline behind
      expect(Math.abs(wrap180(st.heading - r.heading))).toBeGreaterThan(10);
      expect(Math.abs(crossTrack(h.world, st.position.x, st.position.z))).toBeGreaterThan(20);
    });
  }
});

describe('attitude hold after keyboard pitch taps (rate command, attitude hold)', () => {
  /** S/W tapped for holdS at t = 1 s; returns the pitch at the release, its peak and 6 s later. */
  function tap(id, holdS, { key = 'KeyS', config = 'landing' } = {}) {
    const cfg = AIRCRAFT[id];
    const h = withInput(id, { world: createMockWorld({ tower: null }) });
    const landing = config === 'landing';
    h.sim.reset({ x: -3000, z: -6000, alt: 1000, heading: 90, onGround: false, speed: (landing ? cfg.vSpeeds.vref + 5 : cfg.spawnSpeeds.cruise) * KT, flaps: landing ? 3 : 0, gearDown: landing });
    h.input.reset(h.state);
    const st = h.state;
    const sign = key === 'KeyS' ? 1 : -1;
    let atRelease = null;
    let peak = -90;
    let warned = false;
    let later = null;
    for (let i = 0; i < 60 * 9; i++) {
      const t = i / 60;
      if (t > 1 && t < 1 + holdS) h.input.keyDown(key);
      else h.input.keyUp(key);
      frame(h);
      if (t >= 1 + holdS && atRelease === null) atRelease = sign * st.pitch;
      if (atRelease !== null) peak = Math.max(peak, sign * st.pitch);
      if (t >= 1 + holdS + 6 && later === null) later = sign * st.pitch;
      if (st.stallWarning) warned = true;
    }
    return { atRelease, peak, later, warned, label: `${id} ${config} ${key} ${holdS} s: release ${atRelease.toFixed(1)}°, peak ${peak.toFixed(1)}°, 6 s later ${later.toFixed(1)}°` };
  }

  for (const id of IDS) {
    it(`${id}: S/W tapped 0.5 s / 1 s in the landing configuration — stops within 2°, held there, no stall warning`, () => {
      for (const key of ['KeyS', 'KeyW']) {
        for (const holdS of [0.5, 1]) {
          const r = tap(id, holdS, { key });
          // the rotation stops soon after the release (actuator + pitch inertia) …
          expect(r.peak - r.atRelease, r.label).toBeLessThan(2);
          // … and the hold keeps the attitude it stopped at (the Cessna's low-speed protection
          // may lower the nose after a big pull at approach speed)
          expect(r.peak - r.later, r.label).toBeLessThan(id === 'c172' ? 2.5 : 1);
          expect(r.warned, r.label).toBe(false);
        }
      }
    });
  }

  it('b737 clean at 220 kt: a 0.5 s / 1 s tap stops within 2° and is not dragged back', () => {
    for (const holdS of [0.5, 1]) {
      const r = tap('b737', holdS, { config: 'cruise' });
      expect(r.peak - r.atRelease, r.label).toBeLessThan(2);
      expect(r.peak - r.later, r.label).toBeLessThan(1);
    }
  });
});

describe('stall warning vs the assist AoA protection', () => {
  it('full aft stick (assist) at 0–65° of bank holds the AoA limit without a stall warning or a stall', () => {
    for (const id of IDS) {
      for (const bank of [0, 45, 65]) {
        for (const thr of [0, 1]) {
          const h = makeSim(id, { world: createMockWorld({ tower: null }) });
          h.sim.reset({ x: -4000, z: -6000, alt: 2500, heading: 90, onGround: false, speed: h.cfg.vSpeeds.stallClean * 1.35 * KT, flaps: 0, gearDown: false });
          const st = h.state;
          const c = neutralControls({ throttle: thr, gearDown: false });
          let warn = 0;
          let stalled = false;
          run(h, 25, c, (t) => {
            c.roll = t < 4 ? clamp((bank - st.roll) * 0.05, -1, 1) : 0;
            c.pitch = t > 4 ? 1 : 0;
            if (st.stallWarning) warn++;
            if (st.stall) stalled = true;
          });
          expect(stalled, `${id} bank ${bank} thr ${thr}`).toBe(false);
          expect(warn, `${id} bank ${bank} thr ${thr}`).toBe(0);
        }
      }
    }
  });

  it('near the ground a mush warns: below the 1 g stall speed, or sinking faster than 3 m/s at the AoA limit', () => {
    // full aft stick at idle from 45 m over open fields (no runway: the flare law stays out of it)
    // in the landing configuration: the protection holds the AoA, the speed bleeds below the 1 g
    // stall speed — a warning, not silence
    for (const id of IDS) {
      const h = makeSim(id, { world: createMockWorld({ tower: null }) });
      const r = h.world.runway;
      h.sim.reset({ x: 3000, z: 3000, alt: r.elevation + 45 + h.cfg.gearHeight, heading: 180, onGround: false, speed: 1.3 * h.cfg.vSpeeds.stall * KT, flaps: 3, gearDown: true });
      const st = h.state;
      const c = neutralControls({ throttle: 0, flapsDetent: st.flapsDetent, gearDown: true });
      let warnedSlow = false;
      let slow = false;
      run(h, 20, c, () => {
        c.pitch = 1;
        if (!st.onGround && st.altitudeAGL > 3 && st.ias < 0.97 * st.stallSpeed) {
          slow = true;
          if (st.stallWarning) warnedSlow = true;
        }
      });
      expect(slow, `${id}: the speed bled below the 1 g stall speed`).toBe(true);
      expect(warnedSlow, `${id}: warned while below the 1 g stall speed`).toBe(true);
    }
  });

  it('assist off, the warning still comes 3° before the stall', () => {
    const h = makeSim('b737', { assist: false });
    h.sim.reset({ x: 0, z: -5000, alt: 1500, heading: 0, onGround: false, speed: 180 * KT, flaps: 0, gearDown: false });
    const st = h.state;
    const c = neutralControls({ throttle: 0, gearDown: false });
    let warnFirst = null;
    run(h, 40, c, () => {
      c.pitch = 0.5;
      if (st.stallWarning && warnFirst === null) warnFirst = !st.stall;
    });
    expect(warnFirst).toBe(true);
  });
});

/**
 * Stabilised 3° approach "autopilot" (stick through the touch override, throttle PI with
 * acceleration damping) to the aim point 300 m past the runway start, at Vref + speedAdd (5) in the
 * landing configuration. step() returns { stick, thr } for the current frame.
 */
function makeApproach(h, speedAdd = 5) {
  const st = h.state;
  const r = h.world.runway;
  const cfg = h.cfg;
  const vt = (cfg.vSpeeds.vref + speedAdd) * KT;
  let thrI = st.throttle;
  let prevIas = st.ias;
  return function step() {
    const along = alongTrack(h.world, st.position.x, st.position.z);
    const gsAlt = r.elevation + Math.max(300 - along, 0) * Math.tan(3 * DEG) + cfg.gearHeight;
    const vsCmd = clamp((gsAlt - st.position.y) * 0.08 - Math.tan(3 * DEG) * st.groundSpeed, -6, 2);
    const stick = clamp((vsCmd - st.verticalSpeed) * 0.08 - st.angularVelocity.x * 0.4, -1, 1);
    const acc = (st.ias - prevIas) / DT;
    prevIas = st.ias;
    const e = vt - st.ias;
    thrI = clamp(thrI + e * 0.0015 * 0.1, 0, 1);
    return { stick, thr: clamp(thrI + e * 0.03 - acc * 0.15, 0, 1) };
  };
}

/**
 * Stabilised approach from 2.5 km out down to `flareH` (wheels above the runway), then the
 * keyboard: S held `holdS` seconds and released, power to idle (or kept at approach power).
 * `after(h, tSinceFlare)` may script more keys and return { thr } to set the throttle; `post`
 * keeps rolling that long after the touchdown (idle, brakes) to watch for a skip back into the
 * air; `wind` {speedKt, fromDeg}; `speedAdd` kt over Vref on the approach (5). Returns the
 * touchdown (with `noseFirst`: the nosewheel touched in the first frame) and the flare stats.
 * `idleLatch`: idle from the flare on, also if it balloons back above flareH (the in-app check);
 * `world`: another mock world (e.g. with the Bay before the threshold).
 */
function flareRun(id, { flareH, holdS = 0, idle = true, idleLatch = false, release = null, after = null, post = 0, seconds = 150, wind, speedAdd = 5, world }) {
  const h = withInput(id, { world: world ?? createMockWorld({ tower: null, runwayLength: 4000 }), wind });
  const st = h.state;
  const r = h.world.runway;
  const cfg = h.cfg;
  const d = 2500;
  h.sim.reset({ x: -r.dir.x * d, z: -r.dir.z * d, alt: r.elevation + (d + 300) * Math.tan(3 * DEG) + cfg.gearHeight, heading: r.heading, onGround: false, speed: (cfg.vSpeeds.vref + speedAdd) * KT, flaps: 3, gearDown: true });
  h.input.reset(st);
  h.c.flapsDetent = cfg.flapDetents.length - 1;
  const ap = makeApproach(h, speedAdd);
  const wheels = h.sim.debug.gear.wheels;
  let td = null;
  h.bus.on('aircraft:touchdown', (e) => (td ??= { ...e, along: alongTrack(h.world, st.position.x, st.position.z), noseFirst: wheels.some((w) => w.steer && w.contact) }));
  let phase = 'approach';
  let tFlare = 0;
  let tTd = null;
  let thr = st.throttle;
  let maxAgl = 0;
  let reLift = 0;
  let warned = false;
  let scraped = false;
  let minIas = Infinity;
  let minG = Infinity;
  let minPitch = Infinity;
  const handOff = release ?? flareH;
  let o = null;
  for (let i = 0; i < 60 * seconds; i++) {
    const t = i / 60;
    // lateral: the pilot tracks the centreline with the roll (a bank toward the track that closes
    // it; the wind would otherwise drift a hands-off approach off the pavement)
    if (!st.onGround) {
      const xr = crossTrack(h.world, st.position.x, st.position.z);
      const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
      const bankCmd = clamp(wrap180(r.heading - clamp(xr * 0.35, -15, 15) - trk) * 2.5, -15, 15);
      h.input.setAxisOverride('roll', clamp((bankCmd - st.roll) * 0.06, -1, 1));
    } else h.input.setAxisOverride('roll', null);
    if (phase === 'approach') {
      const a = ap();
      h.input.setAxisOverride('pitch', a.stick);
      thr = a.thr;
      if (st.altitudeAGL < handOff) {
        phase = 'flare';
        h.input.setAxisOverride('pitch', null);
        tFlare = t;
      }
    } else {
      if (t < tFlare + holdS) h.input.keyDown('KeyS');
      else h.input.keyUp('KeyS');
      o = after?.(h, t - tFlare) ?? null;
      if (!td) {
        maxAgl = Math.max(maxAgl, st.altitudeAGL);
        minIas = Math.min(minIas, st.ias);
        if (!st.onGround) minG = Math.min(minG, st.gForce);
        minPitch = Math.min(minPitch, st.pitch);
        if (st.stallWarning) warned = true;
      }
    }
    if (st.scraping) scraped = true;
    h.input.update(DT);
    h.c.throttle = o?.thr ?? (td || (phase === 'flare' && idle && (idleLatch || st.altitudeAGL < flareH)) ? 0 : thr);
    if (td && !after) {
      h.c.brake = 0.5;
      h.c.speedbrake = 1;
    }
    h.sim.update(DT, h.c);
    if (td) {
      tTd ??= t;
      reLift = Math.max(reLift, st.altitudeAGL);
    }
    if (st.crashed || (td && !after && t - tTd >= post)) break;
    if (td && after && st.onGround && st.groundSpeed < 15) break;
  }
  return { st, td, maxAgl, reLift, warned, scraped, minIas, minG, minPitch, h };
}

describe('landing flare law (assist): stabilised 3° approach, keyboard flare matrix', () => {
  const HEIGHTS = { c172: [2, 4, 7, 10], b737: [5, 8, 12, 18], fa18: [5, 8, 12, 18] };
  // touchdown attitude at idle: main wheels first, nose up (the Cessna holds off to ≈ 1.2–1.3 Vs)
  const TD_PITCH = { c172: 3, b737: 3.5, fa18: 4 };
  for (const id of IDS) {
    it(`${id}: S held 0–3 s from every flare height, idle and approach power — no crash, no balloon, mains first, touchdown near the aim point`, () => {
      const cfg = AIRCRAFT[id];
      const limit = cfg.gear.maxSinkRate;
      for (const idle of [true, false]) {
        for (const flareH of HEIGHTS[id]) {
          for (const holdS of [0, 0.5, 1, 1.5, 2, 3]) {
            const { st, td, maxAgl, reLift, warned } = flareRun(id, { flareH, holdS, idle, post: 2 });
            const label = `${id} ${idle ? 'idle' : 'approach power'}, S ${holdS} s from ${flareH} m`;
            expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
            expect(td, label).not.toBeNull();
            // a soft-to-firm landing, well inside the gear's limit
            expect(td.verticalSpeed, `${label}: ${(td.verticalSpeed / FPM).toFixed(0)} fpm`).toBeGreaterThan(-0.65 * limit);
            // no balloon: never back above the height the flare started at
            expect(maxAgl, label).toBeLessThan(flareH + 0.5);
            // touchdown within 600 m past the aim point (300 m past the runway start); a Cessna
            // that keeps its approach power floats until the nose is up (with full flaps it flies
            // level nose-down above ≈ 62 kt and the power keeps the speed): within 1100 m
            expect(td.along, label).toBeLessThan(300 + (id === 'c172' && !idle ? 1100 : 600));
            expect(warned, label).toBe(false);
            // stays on the runway (no skip back into the air)
            expect(reLift, label).toBeLessThan(0.3);
            // main wheels first, also with power kept
            expect(td.noseFirst, label).toBe(false);
            if (idle) {
              // nose up — and short of the tail strike
              expect(td.pitch, label).toBeGreaterThan(TD_PITCH[id]);
              expect(td.pitch, label).toBeLessThan(cfg.tailStrikeDeg - 2);
            }
          }
        }
      }
    });
  }

  it('the Cessna holds off: a hands-off flare at idle touches down at ≈ 1.15–1.35 Vs, nose up, softly', () => {
    const cfg = AIRCRAFT.c172;
    const vso = cfg.stallSpeeds[cfg.flapDetents.length - 1] * KT;
    for (const flareH of [4, 7, 10]) {
      const { td } = flareRun('c172', { flareH });
      const label = `c172 hands-off, idle at ${flareH} m: ${(td.ias / vso).toFixed(2)} Vs, ${td.pitch.toFixed(1)}°, ${(td.verticalSpeed / FPM).toFixed(0)} fpm`;
      expect(td.ias / vso, label).toBeLessThan(1.35);
      expect(td.ias / vso, label).toBeGreaterThan(1.1);
      expect(td.pitch, label).toBeGreaterThan(4);
      expect(td.verticalSpeed, label).toBeGreaterThan(-0.6);
    }
  });

  it('S held 5–10 s from the top of the zone (idle and approach power): no balloon, no hard landing', () => {
    for (const id of IDS) {
      const flareH = AIRCRAFT[id].assist.flareHeight;
      for (const holdS of [5, 10]) {
        for (const idle of [true, false]) {
          const { st, td, maxAgl, reLift } = flareRun(id, { flareH, holdS, idle, post: 3 });
          const label = `${id} S ${holdS} s from ${flareH} m, ${idle ? 'idle' : 'approach power'}`;
          expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
          expect(maxAgl, label).toBeLessThan(flareH + 0.5);
          expect(td.verticalSpeed, `${label}: ${(td.verticalSpeed / FPM).toFixed(0)} fpm`).toBeGreaterThan(-0.6 * AIRCRAFT[id].gear.maxSinkRate);
          expect(reLift, label).toBeLessThan(0.3);
        }
      }
    }
  });

  it('hands-off from 40 m / 20 m (approach power held, or idle at 8 m): an automatic flare, main wheels first, no long float', () => {
    for (const id of IDS) {
      for (const release of [40, 20]) {
        for (const idle of [false, true]) {
          const { st, td } = flareRun(id, { flareH: idle ? 8 : 0, release, idle });
          const label = `${id} released at ${release} m, ${idle ? 'idle at 8 m' : 'power held'}`;
          expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
          expect(td.verticalSpeed, label).toBeGreaterThan(-3);
          expect(td.noseFirst, label).toBe(false);
          expect(td.along, label).toBeGreaterThan(0);
          // (the Cessna holding approach power floats until its nose is up, see above)
          expect(td.along, label).toBeLessThan(300 + (id === 'c172' && !idle ? 1100 : 600));
        }
      }
    }
  });

  it('Cessna 15–20 kt fast with approach power kept: a float, then main wheels first (never settled onto the nosewheel)', () => {
    for (const speedAdd of [15, 20]) {
      for (const holdS of [0, 2, 5]) {
        const { st, td, maxAgl } = flareRun('c172', { flareH: 6, holdS, idle: false, speedAdd, seconds: 200 });
        const label = `c172 Vref+${speedAdd} power kept, S ${holdS} s: ${td?.pitch?.toFixed(1)}°, ${td?.along?.toFixed(0)} m`;
        expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
        expect(td, label).not.toBeNull();
        expect(td.noseFirst, label).toBe(false);
        expect(td.pitch, label).toBeGreaterThan(0.7);
        expect(maxAgl, label).toBeLessThan(6.5);
        expect(td.verticalSpeed, label).toBeGreaterThan(-1);
      }
    }
  });

  it('flares started above the zone (flareHeight + 3 / + 6 m): S held 1–3 s at idle, calm to a 20 kt westerly — no crash, no balloon, a soft-to-firm touchdown', () => {
    // the approach band arms the law above the zone: a held stick may stop the descent there but
    // never climb, and the speed protection keeps the energy (no hanging nose-high at idle)
    for (const id of IDS) {
      const cfg = AIRCRAFT[id];
      const zone = cfg.assist.flareHeight;
      for (const wind of [{ speedKt: 0, fromDeg: 0 }, { speedKt: 8, fromDeg: 280 }, { speedKt: 15, fromDeg: 300 }, { speedKt: 20, fromDeg: 280 }]) {
        for (const off of [3, 6]) {
          for (const holdS of [1, 2, 3]) {
            const flareH = zone + off;
            const { st, td, maxAgl, warned } = flareRun(id, { flareH, holdS, wind });
            const label = `${id} S ${holdS} s from ${flareH} m, wind ${wind.speedKt} kt from ${wind.fromDeg}°`;
            expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
            expect(td, label).not.toBeNull();
            expect(td.verticalSpeed, `${label}: ${(td.verticalSpeed / FPM).toFixed(0)} fpm`).toBeGreaterThan(-0.65 * cfg.gear.maxSinkRate);
            expect(maxAgl, label).toBeLessThan(flareH + 0.5);
            expect(warned, label).toBe(false);
          }
        }
      }
    }
  });

  it('flares started high (flareHeight + 10 / + 14 m), idle from the flare on (also through a balloon), calm to 20 kt, S held 1–5 s: no crash, no tail scrape, about 600 fpm or softer, never pushed below 0.55 g or 9° nose-down', () => {
    // at idle an early flare bleeds the speed the real flare needs: the released stick trades
    // height for speed through the band, a held stick may level off only while the speed the flare
    // needs lasts (then its ceiling eases into the same descent — gently, see the next test), the
    // flare profile keeps the touchdown soft, and the envelope's push is firm, never a bunt.
    // About 600 fpm or softer — except the Hornet in a 15–20 kt sheared headwind: it sheds
    // ≈ 2.2 m/s² at idle with the gear and flaps out, and from twice its flare height even a
    // hands-off approach cut to idle arrives at ≈ −650 fpm there; a held stick that levels it
    // costs more (firm for its carrier gear: within 0.8 × the gear limit)
    for (const id of IDS) {
      const cfg = AIRCRAFT[id];
      const zone = cfg.assist.flareHeight;
      for (const wind of [{ speedKt: 0, fromDeg: 0 }, { speedKt: 8, fromDeg: 280 }, { speedKt: 15, fromDeg: 300 }, { speedKt: 20, fromDeg: 280 }]) {
        const limit = id === 'fa18' && wind.speedKt >= 15 ? 0.8 * cfg.gear.maxSinkRate : 650 * FPM;
        for (const off of [10, 14]) {
          for (const holdS of [1, 2, 3, 5]) {
            const flareH = zone + off;
            const { st, td, scraped, minG, minPitch } = flareRun(id, { flareH, holdS, wind, idleLatch: true, post: 2, seconds: 200 });
            const label = `${id} S ${holdS} s from ${flareH} m, idle, wind ${wind.speedKt} kt from ${wind.fromDeg}°`;
            expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
            expect(td, label).not.toBeNull();
            expect(scraped, `${label}: tail scrape`).toBe(false);
            expect(td.verticalSpeed, `${label}: ${(td.verticalSpeed / FPM).toFixed(0)} fpm`).toBeGreaterThan(-limit);
            expect(minG, `${label}: ${minG.toFixed(2)} g`).toBeGreaterThan(0.55);
            expect(minPitch, `${label}: pitch ${minPitch.toFixed(1)}°`).toBeGreaterThan(-9);
          }
        }
      }
    }
  });

  it('pilot authority: S held in the approach band is never overpowered — no push below 0.7 g, the nose never more than 7° below where S put it', () => {
    // a held stick may level off (no climb); at idle, once the speed the flare needs is used up,
    // its ceiling eases into a descent — over ≈ 1 s, never below 0.85 g as a target: the nose
    // comes down a few degrees, the stick is not fought (the previous law pushed to 0.6 g and
    // 11° nose-down against a full held stick)
    for (const id of IDS) {
      const zone = AIRCRAFT[id].assist.flareHeight;
      for (const wind of [{ speedKt: 0, fromDeg: 0 }, { speedKt: 20, fromDeg: 280 }]) {
        for (const off of [6, 14]) {
          for (const holdS of [3, 5]) {
            let maxPitch = -90;
            let drop = 0;
            let minG = 9;
            flareRun(id, {
              flareH: zone + off,
              holdS,
              wind,
              idleLatch: true,
              seconds: 60,
              after: (h, t) => {
                const st = h.state;
                if (t > 0.3 && t < holdS && !st.onGround) {
                  maxPitch = Math.max(maxPitch, st.pitch);
                  drop = Math.max(drop, maxPitch - st.pitch);
                  minG = Math.min(minG, st.gForce);
                }
                return { thr: 0 };
              },
            });
            const label = `${id} S ${holdS} s from ${zone + off} m, wind ${wind.speedKt} kt: ${minG.toFixed(2)} g, nose ${drop.toFixed(1)}° down`;
            expect(minG, label).toBeGreaterThan(0.7);
            expect(drop, label).toBeLessThan(7);
          }
        }
      }
    }
  });

  it('S held through the touchdown at idle: no lift-off into a stall (stays on the runway)', () => {
    for (const id of IDS) {
      const { st, td, reLift } = flareRun(id, { flareH: id === 'c172' ? 6 : 12, holdS: 30, after: () => ({ thr: 0 }) });
      expect(st.crashed, `${id}: ${st.crashReason}`).toBe(false);
      expect(td, id).not.toBeNull();
      expect(st.onGround, id).toBe(true);
      // not even a skip: the touchdown attitude is not exceeded on the wheels
      expect(reLift, id).toBeLessThan(0.3);
    }
  });

  it('arms only over a runway: a slow, low descent over the Bay is left alone (no forced settle into the water)', () => {
    // C172 (fixed gear), 9 m over the water east of the mock airfield or over the runway, a gentle
    // descent established with the stick for 2 s, then hands off: over the water the law never arms
    // (the attitude hold keeps the gentle descent at level-flight power); over the runway at idle it
    // is a landing and the settle profile takes over — at level-flight power it is a low pass and
    // the descent is left alone there too
    const sinkAfter = (overWater, idle) => {
      const h = withInput('c172', { world: createMockWorld({ tower: null }) });
      const st = h.state;
      const r = h.world.runway;
      // 9 m above the water (sea level) east of the field, or above the runway (4 m) along it
      const spawn = overWater
        ? { x: 7000, z: 40, alt: 9 + h.cfg.gearHeight, heading: 90 }
        : { x: r.dir.x * 800, z: r.dir.z * 800, alt: r.elevation + 9 + h.cfg.gearHeight, heading: r.heading };
      h.sim.reset({ ...spawn, onGround: false, speed: 75 * KT, flaps: 1, gearDown: true });
      h.input.reset(st);
      const thr = idle ? 0 : st.throttle;
      let vs = 0;
      let armed = false;
      for (let i = 0; i < 60 * 4.5; i++) {
        const t = i / 60;
        // establish ≈ −0.7 m/s with the stick for 2 s, then hands off
        h.input.setAxisOverride('pitch', t < 2 ? clamp((-0.7 - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1) : null);
        h.input.update(DT);
        h.c.throttle = thr;
        h.sim.update(DT, h.c);
        if (st.crashed) break;
        if (h.sim.debug.io.flare > 0) armed = true;
        vs = st.verticalSpeed;
      }
      return { vs, armed, crashed: st.crashed, reason: st.crashReason, thr };
    };
    for (const idle of [false, true]) {
      const water = sinkAfter(true, idle);
      expect(water.crashed, water.reason).toBe(false);
      expect(water.armed, `over the water${idle ? ' at idle' : ''}`).toBe(false);
      if (!idle) expect(water.vs, `over the water (throttle ${water.thr.toFixed(2)})`).toBeGreaterThan(-1.0);
    }
    // control: over the runway at idle the same descent is a landing — the settle profile takes over
    const landing = sinkAfter(false, true);
    expect(landing.armed, 'over the runway at idle').toBe(true);
    expect(landing.vs, 'over the runway at idle').toBeLessThan(-1.1);
    // … at level-flight power it is a low pass: no forced settle
    const pass = sinkAfter(false, false);
    expect(pass.vs, 'over the runway at level-flight power').toBeGreaterThan(-1.0);
  });

  it('gear-down low passes at 1.2 / 1.5 Vref (a −2 m/s descent, levelled at 5–18 m, stick held or released): never forced onto the runway', () => {
    // the QA scenario: level-flight power, a descent from 40 m into the flare zone over the runway,
    // then the pilot holds the target height with the stick — or levels, lets go (and taps S)
    const HEIGHTS = { c172: [5, 10], b737: [8, 18], fa18: [8, 18] };
    for (const id of IDS) {
      const cfg = AIRCRAFT[id];
      for (const [kRef, flaps] of [
        [1.2, 1],
        [1.5, 0],
      ]) {
        for (const target of HEIGHTS[id]) {
          for (const [release, tap] of [
            [false, 0],
            [true, 0],
            [true, 1],
          ]) {
            const h = withInput(id, { world: createMockWorld({ tower: null, runwayLength: 3500 }), wind: { speedKt: 8, fromDeg: 280 } });
            const st = h.state;
            const r = h.world.runway;
            h.sim.reset({ x: -r.dir.x * 1200, z: -r.dir.z * 1200, alt: r.elevation + 40 + cfg.gearHeight, heading: r.heading, onGround: false, speed: kRef * cfg.vSpeeds.vref * KT, flaps, gearDown: true });
            h.input.reset(st);
            const thr = st.throttle;
            let td = null;
            let lawAtTd = 0;
            h.bus.on('aircraft:touchdown', (e) => (td ??= e));
            let released = null;
            let minAgl = Infinity;
            let law = 0;
            for (let i = 0; i < 60 * 60; i++) {
              const t = i / 60;
              const y = st.position.y - r.elevation - cfg.gearHeight;
              if (released === null) {
                const vsCmd = clamp((target - y) * 0.5, -2, 2);
                h.input.setAxisOverride('pitch', clamp((vsCmd - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1));
                if (release && t > 10 && Math.abs(target - y) < 0.5 && Math.abs(st.verticalSpeed) < 0.3) {
                  released = t;
                  h.input.setAxisOverride('pitch', null);
                }
              } else if (t - released < tap) h.input.keyDown('KeyS');
              else h.input.keyUp('KeyS');
              h.input.update(DT);
              h.c.throttle = thr;
              law = h.sim.debug.io.flare;
              h.sim.update(DT, h.c);
              if (td && !lawAtTd) lawAtTd = law > 0 ? 1 : -1;
              const along = alongTrack(h.world, st.position.x, st.position.z);
              if (along > 0) minAgl = Math.min(minAgl, st.altitudeAGL);
              if (st.crashed || td || along > r.length) break;
            }
            const label = `${id} ${kRef} Vref flaps ${flaps}, pass at ${target} m, ${release ? `released${tap ? ', S tapped' : ''}` : 'stick held'}`;
            expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
            if (release && !tap) {
              // hands off at slightly less than level-flight power for the speed the descent left
              // it with, the plain attitude hold may settle it onto the runway after many seconds —
              // the flare law must not be the one doing it (it is not engaged: a level pass is not
              // a landing)
              expect(lawAtTd, `${label}: the flare law landed it`).not.toBe(1);
            } else {
              expect(td, label).toBeNull();
              expect(minAgl, label).toBeGreaterThan(0.5 * target);
            }
          }
        }
      }
    }
  });

  it('a held stick with the power on is a level-off, not a landing: descending over the threshold to 5–18 m, then holding it with the stick and Vref + 5 with the throttle — never put on the runway', () => {
    // QA's dragged-in final continued over the runway: the descent engages the law (gear down, full
    // flaps, over the pavement) and the throttle, holding the speed in it, sits below level-flight
    // power — yet a pilot holding the stick back with the power on must be able to level off
    const HEIGHTS = { c172: [5, 10], b737: [8, 18], fa18: [7, 18] };
    for (const id of IDS) {
      const cfg = AIRCRAFT[id];
      for (const target of HEIGHTS[id]) {
        for (const wind of [
          { speedKt: 0, fromDeg: 0 },
          { speedKt: 15, fromDeg: 280 },
        ]) {
          const h = withInput(id, { world: createMockWorld({ tower: null, runwayLength: 3500 }), wind });
          const st = h.state;
          const r = h.world.runway;
          h.sim.reset({ x: -r.dir.x * 200, z: -r.dir.z * 200, alt: r.elevation + 2 * target + cfg.gearHeight, heading: r.heading, onGround: false, speed: (cfg.vSpeeds.vref + 5) * KT, flaps: 3, gearDown: true });
          h.input.reset(st);
          h.c.flapsDetent = cfg.flapDetents.length - 1;
          const vt = (cfg.vSpeeds.vref + 5) * KT;
          let thrI = st.throttle;
          let prevIas = st.ias;
          let td = null;
          h.bus.on('aircraft:touchdown', (e) => (td ??= e));
          let armed = false;
          let minAgl = Infinity;
          for (let i = 0; i < 60 * 25; i++) {
            const y = st.position.y - r.elevation - cfg.gearHeight;
            const vsCmd = clamp((target - y) * 0.5, -2, 2);
            h.input.setAxisOverride('pitch', clamp((vsCmd - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1));
            const xr = crossTrack(h.world, st.position.x, st.position.z);
            const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
            const bankCmd = clamp(wrap180(r.heading - clamp(xr * 0.35, -15, 15) - trk) * 2.5, -15, 15);
            h.input.setAxisOverride('roll', clamp((bankCmd - st.roll) * 0.06, -1, 1));
            h.input.update(DT);
            const acc = (st.ias - prevIas) / DT;
            prevIas = st.ias;
            const e = vt - st.ias;
            thrI = clamp(thrI + e * 0.0015 * 0.1, 0, 1);
            h.c.throttle = clamp(thrI + e * 0.03 - acc * 0.15, 0, 1);
            h.sim.update(DT, h.c);
            if (h.sim.debug.io.flare > 0) armed = true;
            if (alongTrack(h.world, st.position.x, st.position.z) > 0) minAgl = Math.min(minAgl, st.altitudeAGL);
            if (st.crashed || td) break;
          }
          const label = `${id} holding ${target} m at Vref + 5, wind ${wind.speedKt} kt`;
          expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
          // (the law did engage: this is its call, not a missed arming)
          expect(armed, label).toBe(true);
          expect(td, label).toBeNull();
          expect(minAgl, label).toBeGreaterThan(0.3 * target);
        }
      }
    }
  });

  it('a go-around (full power + S) climbs away; a pushed stick cannot slam it onto the runway', () => {
    for (const id of IDS) {
      const ga = flareRun(id, {
        flareH: id === 'c172' ? 6 : 12,
        idle: false,
        after: (h, t) => {
          if (t > 0.5 && t < 3.5) h.input.keyDown('KeyS');
          else h.input.keyUp('KeyS');
          return { thr: 1 };
        },
      });
      expect(ga.st.crashed, `${id} go-around: ${ga.st.crashReason}`).toBe(false);
      expect(ga.st.altitudeAGL, `${id} go-around`).toBeGreaterThan(50);
      const push = flareRun(id, { flareH: id === 'c172' ? 6 : 12, after: (h) => h.input.keyDown('KeyW') });
      expect(push.st.crashed, `${id} W held: ${push.st.crashReason}`).toBe(false);
      expect(push.td.verticalSpeed, `${id} W held`).toBeGreaterThan(-0.9 * AIRCRAFT[id].gear.maxSinkRate);
    }
  });
});

describe('approach band over the Bay: a low final is never settled into the water', () => {
  // SFO 28R-like mock: the Bay from 500 m before the runway start (the runway 4 m above it) and the
  // approach-light pier along the extended centreline (5.2 m MSL). The flare law arms in a funnel
  // 3 km out, but forces a sink only where that lands on the runway
  const bayWorld = () => createMockWorld({ tower: null, bayBefore: 500, runwayLength: 3500 });

  /** Final `startD` m before the runway start, `startH` m above the water, Vref + 5, landing configuration. */
  function bayFinal(id, { startD = 3000, startH = 40, world } = {}) {
    const h = withInput(id, { world: world ?? bayWorld() });
    const r = h.world.runway;
    h.sim.reset({ x: -r.dir.x * startD, z: -r.dir.z * startD, alt: startH + h.cfg.gearHeight, heading: r.heading, onGround: false, speed: (h.cfg.vSpeeds.vref + 5) * KT, flaps: 3, gearDown: true });
    h.input.reset(h.state);
    h.c.flapsDetent = h.cfg.flapDetents.length - 1;
    return h;
  }

  /** The pilot tracks the centreline with the roll (bank toward the track that closes the offset). */
  function trackCentreline(h) {
    const st = h.state;
    const r = h.world.runway;
    const xr = crossTrack(h.world, st.position.x, st.position.z);
    const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
    const bankCmd = clamp(wrap180(r.heading - clamp(xr * 0.35, -15, 15) - trk) * 2.5, -15, 15);
    h.input.setAxisOverride('roll', clamp((bankCmd - st.roll) * 0.06, -1, 1));
  }

  /** Throttle PI on Vref + 5 (with acceleration damping). */
  function speedHold(h, maxThr = 1) {
    const st = h.state;
    const vt = (h.cfg.vSpeeds.vref + 5) * KT;
    let thrI = st.throttle;
    let prev = st.ias;
    return () => {
      const acc = (st.ias - prev) / DT;
      prev = st.ias;
      const e = vt - st.ias;
      thrI = clamp(thrI + e * 0.00015, 0, maxThr);
      return clamp(thrI + e * 0.03 - acc * 0.15, 0, maxThr);
    };
  }

  it('dragged-in finals at 8–20 m over the water (stick or S held, approach power): never pushed into the water or the pier', () => {
    const TARGETS = { c172: [8, 12], b737: [10, 15, 20], fa18: [10, 15, 20] };
    for (const id of IDS) {
      for (const target of TARGETS[id]) {
        for (const keys of [false, true]) {
          const h = bayFinal(id);
          const st = h.state;
          const thr = speedHold(h, id === 'c172' ? 0.8 : 1);
          let levelled = false;
          let minH = Infinity;
          let along = alongTrack(h.world, st.position.x, st.position.z);
          for (let i = 0; i < 60 * 200 && along < 300; i++) {
            along = alongTrack(h.world, st.position.x, st.position.z);
            const y = st.position.y - h.cfg.gearHeight; // wheels above the water
            trackCentreline(h);
            if (!keys || !levelled) {
              // the stick holds the target height (a vertical-speed loop)
              const vsCmd = clamp((target - y) * 0.5, -2, 2);
              h.input.setAxisOverride('pitch', clamp((vsCmd - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1));
              if (keys && y < target + 1) {
                levelled = true;
                h.input.setAxisOverride('pitch', null);
              }
            } else if (y < target && st.verticalSpeed < 0.3) h.input.keyDown('KeyS');
            else h.input.keyUp('KeyS');
            h.input.update(DT);
            h.c.throttle = thr();
            h.sim.update(DT, h.c);
            // (over the water: over the pavement before the runway a settle is a landing)
            if (along > -2500 && along < -500) minH = Math.min(minH, y);
            if (st.crashed) break;
          }
          const label = `${id} dragged in at ${target} m (${keys ? 'S held when low' : 'stick'}): min ${minH.toFixed(1)} m over the water`;
          expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
          expect(minH, label).toBeGreaterThan(0.5 * target);
        }
      }
    }
  });

  it('a hands-off low final over the water is left alone (the same as with the approach band switched off)', () => {
    for (const id of IDS) {
      for (const hgt of id === 'c172' ? [8, 12] : [10, 15]) {
        const res = [true, false].map((band) => {
          const world = bayWorld();
          if (!band) world.runways = [];
          const h = bayFinal(id, { startD: 2800, startH: hgt + 6, world });
          const st = h.state;
          const thr = speedHold(h);
          const jet = id !== 'c172';
          let released = null;
          let thrHeld = 0;
          let minH = Infinity;
          for (let i = 0; i < 60 * 60; i++) {
            const t = i / 60;
            const y = st.position.y - h.cfg.gearHeight;
            trackCentreline(h);
            if (released === null) {
              const vsCmd = clamp((hgt - y) * (jet ? 0.25 : 0.5), -2, 2);
              h.input.setAxisOverride('pitch', clamp((vsCmd - st.verticalSpeed) * (jet ? 0.1 : 0.15) - st.angularVelocity.x * (jet ? 0.8 : 0.4), -1, 1));
              h.c.throttle = thr();
              if (t > 15 && Math.abs(y - hgt) < 1 && Math.abs(st.verticalSpeed) < 0.4) {
                released = t;
                thrHeld = h.c.throttle;
                h.input.setAxisOverride('pitch', null);
              }
            } else {
              h.c.throttle = thrHeld;
              minH = Math.min(minH, y);
              if (t - released > 12) break;
            }
            h.input.update(DT);
            h.sim.update(DT, h.c);
            if (st.crashed) break;
          }
          return { minH, released, crashed: st.crashed, reason: st.crashReason };
        });
        const label = `${id} hands off at ${hgt} m over the water: min ${res[0].minH.toFixed(1)} m (band off ${res[1].minH.toFixed(1)} m)`;
        expect(res[0].released, label).not.toBeNull();
        expect(res[0].crashed, `${label}: ${res[0].reason}`).toBe(false);
        expect(Math.abs(res[0].minH - res[1].minH), label).toBeLessThan(0.5);
        expect(res[0].minH, label).toBeGreaterThan(0.5 * hgt);
      }
    }
  });

  it('turning away from the final disarms the law, and the turn loses no more height than with the approach band off', () => {
    for (const id of IDS) {
      const cfg = AIRCRAFT[id];
      // on the 3° path to the touchdown zone (120 m past the threshold), just above the band
      const startH = 2.25 * cfg.assist.flareHeight + 4;
      const res = [true, false].map((band) => {
        const world = bayWorld();
        if (!band) world.runways = [];
        const h = bayFinal(id, { startD: startH / Math.tan(3 * DEG) - 120, startH, world });
        const st = h.state;
        const io = h.sim.debug.io;
        let armed = false;
        let minH = Infinity;
        for (let i = 0; i < 60 * 25; i++) {
          const t = i / 60;
          if (t < 4) {
            // descending into the band on the glide path: armed
            trackCentreline(h);
            h.input.setAxisOverride('pitch', clamp((-st.groundSpeed * Math.tan(3 * DEG) - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1));
            h.c.throttle = 0.3;
            if (io.flare > 0) armed = true;
          } else {
            // then a level turn away (30° of bank) at approach power, the stick holding a level path
            h.input.setAxisOverride('roll', clamp((30 - st.roll) * 0.05, -1, 1));
            h.input.setAxisOverride('pitch', clamp((0 - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1));
            h.c.throttle = 0.65;
            minH = Math.min(minH, st.position.y - cfg.gearHeight);
          }
          h.input.update(DT);
          h.sim.update(DT, h.c);
          if (st.crashed) break;
        }
        const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
        return { armed, minH, crashed: st.crashed, reason: st.crashReason, away: Math.abs(wrap180(trk - h.world.runway.heading)), flare: io.flare };
      });
      const [on, off] = res;
      const label = `${id}: turned ${on.away.toFixed(0)}° away, lowest ${on.minH.toFixed(1)} m (band off ${off.minH.toFixed(1)} m)`;
      expect(on.armed, `${id}: armed on final`).toBe(true);
      expect(on.crashed, `${label}: ${on.reason}`).toBe(false);
      expect(on.away, label).toBeGreaterThan(40);
      expect(on.flare, label).toBe(0);
      // the turn is the pilot's: the law never holds it down
      expect(on.minH, label).toBeGreaterThan(off.minH - 1.5);
    }
  });

  it('a stick held aft in a bank on final (15–35°) is never held down: at most ≈ 2 m more height lost than with the approach band off, never a crash', () => {
    // QA: the flare loops used the lift-plane path rate, so a level turn read as a climb to be
    // stopped and the ceiling capped the pitch rate below what the turn needs — a stick held aft
    // in a bank sank toward the Bay (a Hornet into it). The loops now act on the vertical path
    // (on top of the turn's own pitch rate), the law arms only within 15° of wings level and
    // fades out between 15° and 30° of bank
    const AT = { c172: 25, b737: 45, fa18: 40 };
    const STICK = { c172: 0.25, b737: 0.3, fa18: 0.3 };
    const ROLL = { c172: 0.5, b737: 0.5, fa18: 0.15 };
    for (const id of IDS) {
      const cfg = AIRCRAFT[id];
      for (const bank of [15, 25, 35]) {
        const res = [true, false].map((band) => {
          const world = bayWorld();
          if (!band) world.runways = [];
          // on the 3° path to the aim point 300 m past the threshold (the runway 4 m above the Bay)
          const d0 = 2500;
          const h = bayFinal(id, { startD: d0, startH: 4 + (d0 + 300) * Math.tan(3 * DEG), world });
          const st = h.state;
          const r = h.world.runway;
          const io = h.sim.debug.io;
          const thr = speedHold(h);
          let t0 = null;
          let y0 = 0;
          let minY = Infinity;
          let armedAtBank = false;
          for (let i = 0; i < 60 * 120; i++) {
            const t = i / 60;
            h.c.throttle = thr();
            if (t0 === null) {
              trackCentreline(h);
              const along = alongTrack(h.world, st.position.x, st.position.z);
              const gsAlt = r.elevation + Math.max(300 - along, 0) * Math.tan(3 * DEG) + cfg.gearHeight;
              const vsCmd = clamp((gsAlt - st.position.y) * 0.08 - Math.tan(3 * DEG) * st.groundSpeed, -8, 2);
              h.input.setAxisOverride('pitch', clamp((vsCmd - st.verticalSpeed) * 0.08 - st.angularVelocity.x * 0.4, -1, 1));
              if (st.altitudeAGL < AT[id]) {
                t0 = t;
                y0 = st.position.y;
                armedAtBank = io.flare > 0;
              }
            } else {
              // roll into the bank (the bank hold keeps it) with the stick held aft for 6 s
              h.input.setAxisOverride('roll', Math.abs(st.roll) < bank ? -ROLL[id] : null);
              h.input.setAxisOverride('pitch', STICK[id]);
              minY = Math.min(minY, st.position.y);
              if (t - t0 >= 6) break;
            }
            h.input.update(DT);
            h.sim.update(DT, h.c);
            if (st.crashed) break;
          }
          return { lost: y0 - minY, crashed: st.crashed, reason: st.crashReason, armedAtBank, roll: st.roll };
        });
        const [on, off] = res;
        const label = `${id} ${bank}° bank (${Math.abs(on.roll).toFixed(0)}° reached), stick ${STICK[id]} aft: lost ${on.lost.toFixed(1)} m (band off ${off.lost.toFixed(1)} m)`;
        // (on the glide path in the band: the law was engaged when the pilot banked)
        expect(on.armedAtBank, `${label}: armed`).toBe(true);
        expect(on.crashed, `${label}: ${on.reason}`).toBe(false);
        expect(on.lost, label).toBeLessThan(off.lost + 2);
      }
    }
  });

  it('on the glide path the band still works over the water: an early flare at idle lands on the runway', () => {
    for (const id of IDS) {
      const flareH = AIRCRAFT[id].assist.flareHeight + 10;
      for (const holdS of [1, 3]) {
        const { st, td } = flareRun(id, { flareH, holdS, idleLatch: true, world: createMockWorld({ tower: null, bayBefore: 500, runwayLength: 4000 }) });
        const label = `${id} S ${holdS} s from ${flareH} m over the Bay`;
        expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
        expect(td, label).not.toBeNull();
        expect(td.groundType, label).toBe('runway');
        expect(td.verticalSpeed, `${label}: ${(td.verticalSpeed / FPM).toFixed(0)} fpm`).toBeGreaterThan(-0.65 * AIRCRAFT[id].gear.maxSinkRate);
      }
    }
  });
});

describe('bank hold after keyboard roll taps', () => {
  it('Hornet: a 0.4 s tap gives a moderate bank; a 1 s roll never ends inverted', () => {
    const cfg = AIRCRAFT.fa18;
    for (const [holdS, maxPeak] of [
      [0.4, 50],
      [1, 100],
    ]) {
      const h = withInput('fa18', { world: createMockWorld({ tower: null }) });
      h.sim.reset({ x: -3000, z: -6000, alt: 1500, heading: 90, onGround: false, speed: cfg.spawnSpeeds.cruise * KT, flaps: 0, gearDown: false });
      h.input.reset(h.state);
      const st = h.state;
      const y0 = st.position.y;
      let peak = 0;
      for (let i = 0; i < 60 * 20; i++) {
        const t = i / 60;
        if (t > 1 && t < 1 + holdS) h.input.keyDown('KeyD');
        else h.input.keyUp('KeyD');
        frame(h);
        peak = Math.max(peak, Math.abs(st.roll));
      }
      expect(peak, `D ${holdS} s`).toBeLessThan(maxPeak);
      expect(Math.abs(st.roll), `D ${holdS} s`).toBeLessThan(cfg.assist.maxBank + 1.5);
      expect(st.position.y - y0, `D ${holdS} s`).toBeGreaterThan(-200);
    }
  });

  it('a released bank is held where the roll stops (C172, 737)', () => {
    for (const id of ['c172', 'b737']) {
      const h = withInput(id, { world: createMockWorld({ tower: null }) });
      h.sim.reset({ x: -3000, z: -6000, alt: 1000, heading: 90, onGround: false, speed: AIRCRAFT[id].spawnSpeeds.cruise * KT, flaps: 0, gearDown: false });
      h.input.reset(h.state);
      const st = h.state;
      let peak = 0;
      for (let i = 0; i < 60 * 15; i++) {
        const t = i / 60;
        if (t > 1 && t < 2) h.input.keyDown('KeyD');
        else h.input.keyUp('KeyD');
        frame(h);
        peak = Math.max(peak, Math.abs(st.roll));
      }
      expect(peak - Math.abs(st.roll), id).toBeLessThan(3);
    }
  });
});

describe('AoA protection in a steep turn (lift-plane path rate)', () => {
  it('Hornet: full aft stick at 65° of bank reaches the AoA limit but never stalls', () => {
    const h = makeSim('fa18', { world: createMockWorld({ tower: null }) });
    const cfg = h.cfg;
    h.sim.reset({ x: -4000, z: -6000, alt: 2500, heading: 90, onGround: false, speed: cfg.vSpeeds.stallClean * 1.35 * KT, flaps: 0, gearDown: false });
    const st = h.state;
    const c = neutralControls({ throttle: 0, gearDown: false });
    let maxAoa = 0;
    let stalled = false;
    run(h, 15, c, (t) => {
      c.roll = t < 3 ? clamp((65 - st.roll) * 0.05, -1, 1) : 0;
      c.pitch = t > 3 ? 1 : 0;
      if (t > 4) maxAoa = Math.max(maxAoa, st.aoa);
      if (st.stall) stalled = true;
    });
    const alphaProt = h.sim.debug.aero.out.alphaPeak / DEG - cfg.assist.alphaMargin;
    expect(stalled).toBe(false);
    expect(maxAoa).toBeGreaterThan(alphaProt - 3);
    expect(maxAoa).toBeLessThan(alphaProt + 1.5);
  });
});

describe('impacts: terrain crashes are not reported as landings', () => {
  /** Mock world with a hillside rising east of x = 3000 (slope deg) or a cliff (height m). */
  function hillWorld({ slope = 0, cliff = 0 } = {}) {
    const w = createMockWorld({ tower: null });
    const base = w.groundAt.bind(w);
    w.groundAt = (x, z, o = { height: 0, type: 'ground', friction: 0.8 }) => {
      base(x, z, o);
      if (x > 3000 && x < 6000) {
        o.height = cliff ? cliff : 4 + (x - 3000) * Math.tan(slope * DEG);
        o.type = 'ground';
      }
      return o;
    };
    return w;
  }

  function flyInto(id, { slope = 0, cliff = 0, dive = 0, gearDown = true, speedKt, alt = 40 }) {
    const h = makeSim(id, { world: hillWorld({ slope, cliff }) });
    const st = h.state;
    h.sim.reset({ x: slope || cliff ? 1500 : 0, z: -2000, alt: dive ? 300 : alt, heading: 90, onGround: false, speed: speedKt * KT, flaps: 0, gearDown });
    if (dive) {
      // pitch the trimmed state into a dive (heading 90: the right wing points south, +z)
      const q = new st.quaternion.constructor().setFromAxisAngle({ x: 0, y: 0, z: 1, isVector3: true }, -dive * DEG);
      st.quaternion.premultiply(q);
      st.velocity.applyQuaternion(q);
    }
    run(h, 60, neutralControls({ throttle: st.throttle, gearDown: st.gearDown }));
    return h;
  }

  it('level flight into a hillside or a dive into the ground: "Crashed into terrain"', () => {
    for (const [id, opts] of [
      ['c172', { slope: 10, speedKt: 100 }],
      ['c172', { slope: 30, speedKt: 100 }],
      ['b737', { slope: 10, speedKt: 200 }],
      ['b737', { slope: 20, speedKt: 200, gearDown: false }],
      ['b737', { dive: 15, speedKt: 200 }],
      ['fa18', { slope: 10, speedKt: 200, gearDown: false }],
      ['fa18', { dive: 30, speedKt: 200 }],
    ]) {
      const h = flyInto(id, opts);
      expect(h.state.crashed, `${id} ${JSON.stringify(opts)}`).toBe(true);
      expect(h.state.crashReason, `${id} ${JSON.stringify(opts)}`).toBe('Crashed into terrain');
    }
  });

  it('a cliff face is hit by the nose, not by the CG metres inside the rock', () => {
    for (const id of IDS) {
      const h = flyInto(id, { cliff: 80, speedKt: id === 'c172' ? 100 : 200, gearDown: false, alt: 54 });
      expect(h.state.crashed, id).toBe(true);
      expect(h.state.crashReason, id).toBe('Crashed into terrain');
      // the nose (≈ half the length ahead of the CG) is at most a few metres into the face
      const noseX = h.state.position.x + h.cfg.length / 2;
      expect(noseX - 3000, id).toBeLessThan(4);
    }
  });
});
