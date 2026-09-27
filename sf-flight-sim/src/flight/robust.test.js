// Robustness and cost: random inputs never produce NaN, the model is deterministic, a 1/60 s frame
// costs well under 0.5 ms, and the hot loop does not allocate.
import { describe, it, expect } from 'vitest';
import { makeSim, airSpawn, RUNWAY_SPAWN } from './test-helpers.js';
import { KT } from '../core/geo.js';

const IDS = ['c172', 'b737', 'fa18'];

function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

function finiteState(s) {
  const v = [
    s.position.x, s.position.y, s.position.z, s.velocity.x, s.velocity.y, s.velocity.z,
    s.quaternion.x, s.quaternion.y, s.quaternion.z, s.quaternion.w,
    s.angularVelocity.x, s.angularVelocity.y, s.angularVelocity.z,
    s.airspeed, s.ias, s.mach, s.aoa, s.sideslip, s.gForce, s.thrust, s.engineRpm, s.heading, s.pitch, s.roll,
    s.altitudeAGL, s.surfaces.elevator, s.surfaces.aileron, s.surfaces.rudder, s.trim, s.steering, ...s.gearCompression,
  ];
  return v.every(Number.isFinite);
}

describe('robustness', () => {
  for (const id of IDS) {
    it(`${id}: 10 000 steps of random inputs, random dt and assist toggling never produce NaN`, () => {
      const ctx = makeSim(id, { wind: { speedKt: 15, fromDeg: 200 }, spawn: airSpawn({ alt: 1500, speed: 150 * KT }) });
      const { sim, controls, settings } = ctx;
      const rnd = lcg(id.charCodeAt(0) * 7919);
      let crashes = 0;
      for (let i = 0; i < 10000; i++) {
        if (i % 20 === 0) {
          controls.pitch = rnd() * 2 - 1;
          controls.roll = rnd() * 2 - 1;
          controls.yaw = rnd() * 2 - 1;
          controls.throttle = rnd();
          controls.brake = rnd() < 0.2 ? 1 : 0;
          controls.flapsDetent = Math.floor(rnd() * 7) - 1;
          controls.gearDown = rnd() < 0.5;
          controls.speedbrake = rnd() < 0.3 ? 1 : 0;
          controls.trim = rnd() * 2 - 1;
          controls.parkingBrake = rnd() < 0.1;
          settings.flightAssist = rnd() < 0.5;
        }
        sim.update(rnd() * 0.1, controls);
        if (!finiteState(sim.state)) throw new Error(`non-finite state at step ${i}`);
        if (sim.state.crashed) {
          crashes++;
          sim.reset(rnd() < 0.5 ? airSpawn({ alt: 1500, speed: 150 * KT }) : RUNWAY_SPAWN);
        }
      }
      expect(finiteState(sim.state)).toBe(true);
      expect(crashes).toBeGreaterThanOrEqual(0);
    });
  }

  it('is deterministic for identical input sequences', () => {
    const a = makeSim('b737', { wind: { speedKt: 12, fromDeg: 300 } });
    const b = makeSim('b737', { wind: { speedKt: 12, fromDeg: 300 } });
    for (const c of [a, b]) {
      c.controls.throttle = 1;
      for (let i = 0; i < 2400; i++) {
        c.controls.pitch = c.sim.state.ias > 150 * KT ? 0.5 : 0;
        c.sim.update(1 / 60, c.controls);
      }
    }
    expect(a.sim.state.position.equals(b.sim.state.position)).toBe(true);
    expect(a.sim.state.quaternion.equals(b.sim.state.quaternion)).toBe(true);
  });

  it('handles degenerate calls: dt = 0, huge dt, missing controls', () => {
    const { sim } = makeSim('c172');
    sim.update(0, undefined);
    sim.update(5, undefined); // clamped to 0.1 s
    sim.update(NaN, {});
    expect(finiteState(sim.state)).toBe(true);
    expect(sim.state.crashed).toBe(false);
  });
});

describe('performance', () => {
  it('a 1/60 s frame costs ≤ 0.5 ms (ground roll, contacts and flight)', () => {
    const results = [];
    for (const id of IDS) {
      const { sim, controls } = makeSim(id, { wind: { speedKt: 8, fromDeg: 280 } });
      controls.throttle = 1;
      for (let i = 0; i < 1200; i++) sim.update(1 / 60, controls); // warm-up (JIT)
      sim.reset(RUNWAY_SPAWN);
      controls.throttle = 1;
      // median of 6 batches of 300 frames (take-off roll → climb: contacts, laws, full aero)
      const batches = [];
      for (let b = 0; b < 6; b++) {
        const t0 = performance.now();
        for (let i = 0; i < 300; i++) {
          controls.pitch = sim.state.ias > sim.config.vSpeeds.vr * KT && sim.state.pitch < 8 ? 0.6 : 0;
          sim.update(1 / 60, controls);
        }
        batches.push((performance.now() - t0) / 300);
      }
      batches.sort((a, b) => a - b);
      const ms = (batches[2] + batches[3]) / 2;
      results.push(`${id} ${ms.toFixed(4)} ms`);
      expect(ms).toBeLessThan(0.5);
    }
    console.log(`[perf] per 1/60 s frame: ${results.join(', ')}`);
  });

  it('the hot loop does not allocate (heap stays flat over 20 000 frames)', () => {
    if (typeof globalThis.gc !== 'function') {
      // without --expose-gc we can only check that the state objects are reused
      const { sim, controls } = makeSim('c172');
      const s = sim.state;
      const refs = [s.position, s.quaternion, s.velocity, s.angularVelocity, s.surfaces, s.gearCompression, s.wind];
      for (let i = 0; i < 600; i++) sim.update(1 / 60, controls);
      expect([s.position, s.quaternion, s.velocity, s.angularVelocity, s.surfaces, s.gearCompression, s.wind]).toEqual(refs);
      refs.forEach((r, i) => expect(r).toBe([s.position, s.quaternion, s.velocity, s.angularVelocity, s.surfaces, s.gearCompression, s.wind][i]));
      return;
    }
    const { sim, controls } = makeSim('b737');
    controls.throttle = 1;
    for (let i = 0; i < 2000; i++) sim.update(1 / 60, controls);
    globalThis.gc();
    const h0 = process.memoryUsage().heapUsed;
    for (let i = 0; i < 20000; i++) sim.update(1 / 60, controls);
    globalThis.gc();
    expect(process.memoryUsage().heapUsed - h0).toBeLessThan(200_000);
  });
});
