// Landing-gear behaviour: perfectly still at rest, brakes, stable high-speed rejected take-off,
// tail scrape on over-rotation (not a crash), weight-on-wheels interlock, nosewheel steering.
import { describe, it, expect } from 'vitest';
import { makeSim, run, RUNWAY_SPAWN, airSpawn } from './test-helpers.js';
import { KT } from '../core/geo.js';

const IDS = ['c172', 'b737', 'fa18'];

function restDrift(id, opts, setup) {
  const ctx = makeSim(id, opts);
  setup?.(ctx);
  run(ctx.sim, ctx.controls, 5); // initial settle onto the struts
  const p0 = ctx.sim.state.position.clone();
  const q0 = ctx.sim.state.quaternion.clone();
  let maxD = 0;
  run(ctx.sim, ctx.controls, 60, (st) => {
    maxD = Math.max(maxD, st.position.distanceTo(p0));
  });
  return { maxD, rot: ctx.sim.state.quaternion.angleTo(q0), state: ctx.sim.state };
}

describe('at rest', () => {
  for (const id of IDS) {
    it(`${id}: 0 mm creep over 60 s at idle, no brakes, calm`, () => {
      const r = restDrift(id);
      console.log(`[rest] ${id}: calm drift ${(r.maxD * 1000).toFixed(4)} mm`);
      expect(r.maxD).toBeLessThan(0.0005);
      expect(r.rot).toBeLessThan(1e-5);
      expect(r.state.onGround).toBe(true);
      expect(r.state.crashed).toBe(false);
    });

    it(`${id}: no creep in a gusty 8 kt crosswind with the parking brake set`, () => {
      const r = restDrift(id, { wind: { speedKt: 8, fromDeg: 90 } }, (ctx) => (ctx.controls.parkingBrake = true));
      console.log(`[rest] ${id}: gusty-crosswind drift ${(r.maxD * 1000).toFixed(3)} mm`);
      expect(r.maxD).toBeLessThan(0.005);
    });
  }

  it('the parking brake holds a Cessna and a 737 at full power', () => {
    for (const id of ['c172', 'b737']) {
      const ctx = makeSim(id);
      ctx.controls.parkingBrake = true;
      ctx.controls.throttle = 1;
      const z0 = ctx.sim.state.position.z;
      run(ctx.sim, ctx.controls, 20);
      expect(Math.abs(ctx.sim.state.position.z - z0)).toBeLessThan(0.15);
      expect(ctx.sim.state.parkingBrake).toBe(true);
    }
  });

  it('ground spawn rests on the gear at gearHeight, aligned with the spawn heading, take-off trim set', () => {
    for (const id of IDS) {
      const { sim, config } = makeSim(id, { spawn: { ...RUNWAY_SPAWN, heading: 297.8 } });
      const s = sim.state;
      expect(s.position.y).toBeCloseTo(3.0 + config.gearHeight, 3);
      expect(s.heading).toBeCloseTo(297.8, 3);
      expect(Math.abs(s.pitch)).toBeLessThan(0.01);
      expect(s.onGround).toBe(true);
      expect(s.gearDown).toBe(true);
      expect(s.gearPosition).toBe(1);
      expect(s.trim).toBeCloseTo(config.takeoffTrim, 6);
      expect(s.flapsDetent).toBe(config.spawnFlaps[1]);
      expect(s.gearCompression.length).toBe(config.gear.wheels.length);
      expect(s.groundType).toBe('runway');
    }
  });
});

describe('high-speed rejected take-off', () => {
  const cases = [['b737', 200], ['fa18', 200], ['c172', 60]];
  for (const [id, kt] of cases) {
    it(`${id}: full braking from ${kt} kt stops straight and stable in a gusty crosswind`, () => {
      const ctx = makeSim(id, { wind: { speedKt: 8, fromDeg: 270 }, spawn: { ...RUNWAY_SPAWN, z: 2450, flaps: 0 } });
      const { sim, controls } = ctx;
      controls.throttle = 1;
      controls.flapsDetent = 0;
      let phase = 0;
      let maxLat = 0;
      let pmin = 99;
      let pmax = -99;
      let dist0 = 0;
      let tBrake = 0;
      let airborne = false;
      run(sim, controls, 150, (st) => {
        maxLat = Math.max(maxLat, Math.abs(st.position.x));
        if (!st.onGround) airborne = true;
        if (phase === 0) {
          controls.pitch = -0.6; // hold the nose down while accelerating
          if (st.ias >= kt * KT) {
            phase = 1;
            dist0 = st.position.z;
            tBrake = st.time;
          }
        } else {
          controls.throttle = 0;
          controls.brake = 1;
          controls.pitch = 0;
          if (st.time > tBrake + 1.5) {
            // after the initial pitch transient: no porpoising / oscillation while braking
            pmin = Math.min(pmin, st.pitch);
            pmax = Math.max(pmax, st.pitch);
          }
          if (st.groundSpeed < 0.1) return true;
        }
        return false;
      });
      const s = sim.state;
      console.log(`[RTO] ${id} from ${kt} kt: stopped in ${(dist0 - s.position.z).toFixed(0)} m, max lateral ${maxLat.toFixed(2)} m, pitch ${pmin.toFixed(2)}..${pmax.toFixed(2)}°`);
      expect(phase).toBe(1);
      expect(airborne).toBe(false);
      expect(s.crashed).toBe(false);
      expect(s.groundSpeed).toBeLessThan(0.1);
      expect(maxLat).toBeLessThan(15);
      expect(pmax - pmin).toBeLessThan(2.5);
      expect(s.groundType).toBe('runway');
    });
  }
});

describe('contacts on the ground', () => {
  it('737 over-rotation at 130 kt scrapes the tail but is not a crash (assist off)', () => {
    const ctx = makeSim('b737', { flightAssist: false });
    const { sim, controls } = ctx;
    controls.throttle = 1;
    let scraped = false;
    let tScrape = 0;
    run(sim, controls, 60, (st, t) => {
      controls.pitch = st.ias > 128 * KT ? 1 : 0;
      if (st.scraping && !scraped) {
        scraped = true;
        tScrape = t;
      }
      return scraped && t > tScrape + 2;
    });
    expect(scraped).toBe(true);
    expect(sim.state.crashed).toBe(false);
  });

  it('with assist on, a held rotation never strikes the tail', () => {
    const ctx = makeSim('b737');
    const { sim, controls } = ctx;
    controls.throttle = 1;
    let scraped = false;
    run(sim, controls, 45, (st) => {
      controls.pitch = st.ias > 150 * KT ? 1 : 0;
      scraped ||= st.scraping;
      return st.altitudeAGL > 30;
    });
    expect(scraped).toBe(false);
    expect(sim.state.crashed).toBe(false);
  });

  it('weight-on-wheels interlock: gear cannot be raised on the ground, retracts in the air', () => {
    const ctx = makeSim('b737');
    const { sim, controls, events } = ctx;
    controls.gearDown = false;
    run(sim, controls, 1);
    expect(sim.state.gearDown).toBe(true);
    expect(sim.state.gearPosition).toBe(1);
    const air = makeSim('b737', { spawn: airSpawn({ speed: 200 * KT, gearDown: true, flaps: 1 }) });
    air.controls.gearDown = false;
    run(air.sim, air.controls, 2);
    expect(air.sim.state.gearDown).toBe(false);
    expect(air.sim.state.gearPosition).toBeGreaterThan(0.6);
    expect(air.sim.state.gearPosition).toBeLessThan(0.9);
    run(air.sim, air.controls, 8);
    expect(air.sim.state.gearPosition).toBe(0);
    expect(air.events.some((e) => e.t === 'aircraft:gear' && e.down === false)).toBe(true);
    expect(events.some((e) => e.t === 'aircraft:gear')).toBe(false);
  });

  it('nosewheel steering turns the aircraft while taxiing; released pedals hold the new heading', () => {
    const ctx = makeSim('c172', { spawn: { ...RUNWAY_SPAWN, flaps: 0 } });
    const { sim, controls } = ctx;
    controls.throttle = 0.35;
    run(sim, controls, 8);
    controls.yaw = 1;
    run(sim, controls, 3);
    const h1 = sim.state.heading;
    expect(h1).toBeGreaterThan(20); // turned right
    expect(sim.state.steering).toBeGreaterThan(0.1);
    controls.yaw = 0;
    run(sim, controls, 1);
    const h2 = sim.state.heading;
    run(sim, controls, 6);
    expect(Math.abs(sim.state.heading - h2)).toBeLessThan(3);
    expect(sim.state.crashed).toBe(false);
  });

  it('grass rolls slower than pavement and is reported as ground type', () => {
    const paved = makeSim('c172', { spawn: { ...RUNWAY_SPAWN, flaps: 0 } });
    const grass = makeSim('c172', { spawn: { ...RUNWAY_SPAWN, x: 200, flaps: 0 } });
    for (const c of [paved, grass]) {
      c.controls.throttle = 0.6;
      run(c.sim, c.controls, 10);
    }
    expect(grass.sim.state.groundType).toBe('ground');
    expect(paved.sim.state.groundType).toBe('runway');
    expect(grass.sim.state.groundSpeed).toBeLessThan(paved.sim.state.groundSpeed * 0.95);
  });
});
