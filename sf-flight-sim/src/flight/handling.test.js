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
 * acceleration damping) to the aim point 300 m past the runway start, at Vref + 5 in the landing
 * configuration. step() returns { stick, thr } for the current frame.
 */
function makeApproach(h) {
  const st = h.state;
  const r = h.world.runway;
  const cfg = h.cfg;
  const vt = (cfg.vSpeeds.vref + 5) * KT;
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
 * air. Returns the touchdown (with `noseFirst`: the nosewheel touched in the first frame) and the
 * flare stats.
 */
function flareRun(id, { flareH, holdS = 0, idle = true, release = null, after = null, post = 0, seconds = 150 }) {
  const h = withInput(id, { world: createMockWorld({ tower: null, runwayLength: 4000 }) });
  const st = h.state;
  const r = h.world.runway;
  const cfg = h.cfg;
  const d = 2500;
  h.sim.reset({ x: -r.dir.x * d, z: -r.dir.z * d, alt: r.elevation + (d + 300) * Math.tan(3 * DEG) + cfg.gearHeight, heading: r.heading, onGround: false, speed: (cfg.vSpeeds.vref + 5) * KT, flaps: 3, gearDown: true });
  h.input.reset(st);
  h.c.flapsDetent = cfg.flapDetents.length - 1;
  const ap = makeApproach(h);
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
  const handOff = release ?? flareH;
  let o = null;
  for (let i = 0; i < 60 * seconds; i++) {
    const t = i / 60;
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
        if (st.stallWarning) warned = true;
      }
    }
    h.input.update(DT);
    h.c.throttle = o?.thr ?? (td || (phase === 'flare' && idle && st.altitudeAGL < flareH) ? 0 : thr);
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
  return { st, td, maxAgl, reLift, warned, h };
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
            // touchdown within 600 m past the aim point (300 m past the runway start)
            expect(td.along, label).toBeLessThan(300 + 600);
            expect(warned, label).toBe(false);
            // stays on the runway (no skip back into the air)
            expect(reLift, label).toBeLessThan(0.3);
            if (idle) {
              // main wheels first, nose up — and short of the tail strike
              expect(td.noseFirst, label).toBe(false);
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

  it('hands-off from 40 m / 20 m (approach power held, or idle at 8 m): an automatic flare, no long float', () => {
    for (const id of IDS) {
      for (const release of [40, 20]) {
        for (const idle of [false, true]) {
          const { st, td } = flareRun(id, { flareH: idle ? 8 : 0, release, idle });
          const label = `${id} released at ${release} m, ${idle ? 'idle at 8 m' : 'power held'}`;
          expect(st.crashed, `${label}: ${st.crashReason}`).toBe(false);
          expect(td.verticalSpeed, label).toBeGreaterThan(-3);
          expect(td.along, label).toBeGreaterThan(0);
          expect(td.along, label).toBeLessThan(300 + 600);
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
    // C172 (fixed gear), 9 m over the water east of the mock airfield, slight descent at partial
    // power, stick released: the attitude hold keeps the gentle descent; over the runway the same
    // situation is a landing and the flare law settles it
    const sinkAfter = (overWater) => {
      const h = withInput('c172', { world: createMockWorld({ tower: null }) });
      const st = h.state;
      const r = h.world.runway;
      // 9 m above the water (sea level) east of the field, or above the runway (4 m) along it
      const spawn = overWater
        ? { x: 7000, z: 40, alt: 9 + h.cfg.gearHeight, heading: 90 }
        : { x: r.dir.x * 800, z: r.dir.z * 800, alt: r.elevation + 9 + h.cfg.gearHeight, heading: r.heading };
      h.sim.reset({ ...spawn, onGround: false, speed: 75 * KT, flaps: 1, gearDown: true });
      h.input.reset(st);
      const thr = st.throttle;
      let vs = 0;
      for (let i = 0; i < 60 * 4.5; i++) {
        const t = i / 60;
        // establish ≈ −0.7 m/s with the stick for 2 s, then hands off
        h.input.setAxisOverride('pitch', t < 2 ? clamp((-0.7 - st.verticalSpeed) * 0.15 - st.angularVelocity.x * 0.4, -1, 1) : null);
        h.input.update(DT);
        h.c.throttle = thr;
        h.sim.update(DT, h.c);
        if (st.crashed) break;
        vs = st.verticalSpeed;
      }
      return { vs, crashed: st.crashed, reason: st.crashReason, thr };
    };
    const water = sinkAfter(true);
    expect(water.crashed, water.reason).toBe(false);
    expect(water.vs, `over the water (throttle ${water.thr.toFixed(2)})`).toBeGreaterThan(-1.0);
    // control: the same descent over the runway is a landing — the settle profile takes over
    const runway = sinkAfter(false);
    expect(runway.vs, 'over the runway').toBeLessThan(-1.1);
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
