// Handling regressions found by QA: taxi turns (tip-over), the ground heading hold while steering
// off the runway, attitude/bank hold capture after keyboard taps, keyboard flares, the AoA limiter
// in steep turns and the classification of terrain impacts. Inputs go through the real keyboard
// input (createInput → keyDown/keyUp) where the defect was about keyboard flying.
// Run: npx vitest run src/flight
import { describe, it, expect, vi, afterEach } from 'vitest';
import { AIRCRAFT } from './index.js';
import { createInput } from './input.js';
import { createMockWorld } from './testing/mock-world.js';
import { makeSim, neutralControls, run, crossTrack, KT, FPM, DEG, clamp } from './testing/harness.js';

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

describe('attitude hold after keyboard pitch taps (landing configuration)', () => {
  for (const id of IDS) {
    it(`${id}: S tapped 0.5 s / 1 s — no balloon-and-drag-back, no approach to the stall`, () => {
      const cfg = AIRCRAFT[id];
      for (const holdS of [0.5, 1]) {
        const h = withInput(id, { world: createMockWorld({ tower: null }) });
        h.sim.reset({ x: -3000, z: -6000, alt: 1000, heading: 90, onGround: false, speed: (cfg.vSpeeds.vref + 5) * KT, flaps: 3, gearDown: true });
        h.input.reset(h.state);
        const st = h.state;
        let atRelease = null;
        let peak = -90;
        let warned = false;
        for (let i = 0; i < 60 * 8; i++) {
          const t = i / 60;
          if (t > 1 && t < 1 + holdS) h.input.keyDown('KeyS');
          else h.input.keyUp('KeyS');
          frame(h);
          if (t >= 1 + holdS && atRelease === null) atRelease = st.pitch;
          if (atRelease !== null) peak = Math.max(peak, st.pitch);
          if (st.stallWarning) warned = true;
        }
        const label = `${id} S ${holdS} s: release ${atRelease.toFixed(1)}°, peak ${peak.toFixed(1)}°, 7 s later ${st.pitch.toFixed(1)}°`;
        // the airframe coasts a little after the release (actuator + pitch inertia) …
        expect(peak - atRelease, label).toBeLessThan(4.5);
        // … and the hold keeps the attitude it stopped at instead of dragging it back
        expect(peak - st.pitch, label).toBeLessThan(2.5);
        expect(warned, label).toBe(false);
      }
    });
  }
});

describe('keyboard flare (assist on, idle at the flare height, S held, then released)', () => {
  /** Scripted approach to the flare height, then a pure keyboard flare. Returns the touchdown. */
  function keyboardFlare(id, flareS) {
    const h = withInput(id, { world: createMockWorld({ tower: null }) });
    const st = h.state;
    const r = h.world.runway;
    const cfg = h.cfg;
    const d = 2500;
    const alt = r.elevation + (d + 300) * Math.tan(3 * DEG) + cfg.gearHeight;
    h.sim.reset({ x: -r.dir.x * d, z: -r.dir.z * d, alt, heading: r.heading, onGround: false, speed: (cfg.vSpeeds.vref + 5) * KT, flaps: 3, gearDown: true });
    h.input.reset(st);
    h.c.flapsDetent = cfg.flapDetents.length - 1;
    let td = null;
    h.bus.on('aircraft:touchdown', (e) => (td ??= e));
    let phase = 'approach';
    let tFlare = 0;
    let thr = st.throttle;
    for (let i = 0; i < 60 * 120; i++) {
      const t = i / 60;
      if (phase === 'approach') {
        const along = st.position.x * r.dir.x + st.position.z * r.dir.z;
        const gsAlt = r.elevation + Math.max(300 - along, 0) * Math.tan(3 * DEG) + cfg.gearHeight;
        const vs = clamp((gsAlt - st.position.y) * 0.2 - Math.tan(3 * DEG) * st.groundSpeed, -8, 3);
        h.input.setAxisOverride('pitch', clamp((vs - st.verticalSpeed) * 0.1 - st.angularVelocity.x * 0.3, -1, 1));
        thr = clamp(thr + ((cfg.vSpeeds.vref + 5) * KT - st.ias) * 0.003, 0.02, 1);
        h.c.throttle = thr;
        if (st.altitudeAGL < (id === 'c172' ? 4 : 8)) {
          phase = 'flare';
          h.input.setAxisOverride('pitch', null);
          tFlare = t;
        }
      } else if (t < tFlare + flareS) h.input.keyDown('KeyS');
      else h.input.keyUp('KeyS');
      h.input.update(DT);
      if (phase !== 'approach') h.c.throttle = 0;
      h.sim.update(DT, h.c);
      if (st.crashed || td) break;
    }
    return { st, td };
  }

  for (const id of IDS) {
    it(`${id}: S held 0.5 / 1 / 1.5 s lands without a hard landing`, () => {
      for (const flareS of [0.5, 1, 1.5]) {
        const { st, td } = keyboardFlare(id, flareS);
        expect(st.crashed, `${id} flare ${flareS} s: ${st.crashReason}`).toBe(false);
        expect(td, `${id} flare ${flareS} s`).not.toBeNull();
        expect(td.verticalSpeed, `${id} flare ${flareS} s: ${(td.verticalSpeed / FPM).toFixed(0)} fpm`).toBeGreaterThan(-4);
      }
    });
  }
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
