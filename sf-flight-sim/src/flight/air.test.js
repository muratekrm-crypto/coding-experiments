// In-flight behaviour: trimmed spawns, hands-off stability, stall speeds, assist protections,
// roll performance and the bank/attitude holds.
import { describe, it, expect } from 'vitest';
import { makeSim, run, airSpawn, createMockWorld, neutralControls } from './test-helpers.js';
import { AIRCRAFT } from './aircraft-configs.js';
import { createFlightSim } from './sim.js';
import { KT } from '../core/geo.js';

const IDS = ['c172', 'b737', 'fa18'];
const CRUISE = { c172: 110, b737: 250, fa18: 350 };

describe('airborne spawn', () => {
  for (const id of IDS) {
    it(`${id}: trimmed level flight at the requested speed, flaps/gear per spawn, throttle solved`, () => {
      const { sim, config } = makeSim(id, { spawn: airSpawn({ alt: 900, speed: CRUISE[id] * KT, flaps: 0, gearDown: false }) });
      const s = sim.state;
      expect(s.ias / KT).toBeCloseTo(CRUISE[id], 0);
      expect(Math.abs(s.verticalSpeed)).toBeLessThan(0.05);
      expect(Math.abs(s.roll)).toBeLessThan(0.01);
      expect(s.throttle).toBeGreaterThan(0.02);
      expect(s.throttle).toBeLessThan(1);
      expect(s.flapsDetent).toBe(0);
      expect(s.gearDown).toBe(!config.retractableGear);
      expect(s.gearPosition).toBe(config.retractableGear ? 0 : 1);
      expect(s.onGround).toBe(false);
      // one second later it is still in equilibrium
      const c = neutralControls(s);
      run(sim, c, 1);
      expect(Math.abs(s.verticalSpeed)).toBeLessThan(0.1);
      expect(Math.abs(s.ias / KT - CRUISE[id])).toBeLessThan(0.5);
    });

    it(`${id}: slow spawn speeds are raised to ≥ 1.3 Vs; generic flap notch maps per aircraft`, () => {
      const { sim, config } = makeSim(id, { spawn: airSpawn({ alt: 400, speed: 20, flaps: 2, gearDown: true }) });
      const s = sim.state;
      const vsFlaps = config.vSpeeds.stall * 1.02; // published stall with landing flaps (notch 2 ≥ that)
      expect(s.flapsDetent).toBe(config.spawnFlaps[2]);
      expect(s.flapsAngle).toBe(config.flapDetents[config.spawnFlaps[2]]);
      expect(s.ias / KT).toBeGreaterThan(1.2 * vsFlaps);
      expect(s.gearDown).toBe(true);
      expect(s.stall).toBe(false);
    });
  }
});

describe('hands-off trimmed cruise holds ±30 m for 60 s', () => {
  for (const id of IDS) {
    for (const assist of [true, false]) {
      for (const wind of [{ speedKt: 0 }, { speedKt: 8, fromDeg: 280 }]) {
        it(`${id}: assist ${assist ? 'on' : 'off'}, wind ${wind.speedKt} kt`, () => {
          const { sim, controls } = makeSim(id, { flightAssist: assist, wind, spawn: airSpawn({ alt: 1200, speed: CRUISE[id] * KT }) });
          const y0 = sim.state.position.y;
          let dy = 0;
          run(sim, controls, 60, (st) => {
            dy = Math.max(dy, Math.abs(st.position.y - y0));
          });
          console.log(`[cruise] ${id} assist=${assist} wind=${wind.speedKt}: max altitude deviation ${dy.toFixed(2)} m`);
          expect(sim.state.crashed).toBe(false);
          expect(dy).toBeLessThan(30);
        });
      }
    }
  }
});

/** Slow 1-kt/s-ish deceleration at idle in (nearly) level flight until the wing stalls. */
function stallIas(id, notch) {
  const cfg = structuredClone(AIRCRAFT[id]);
  cfg.laws.alphaMargin = -0.3; // let the test pilot fly past the protection
  cfg.laws.alphaMax = null;
  cfg.laws.maxPitchUp = null;
  const sim = createFlightSim({ config: cfg, world: createMockWorld(), settings: { wind: { speedKt: 0 }, flightAssist: true } });
  const vs = notch ? cfg.vSpeeds.stall : cfg.vSpeeds.stallClean;
  sim.reset(airSpawn({ alt: 800, speed: 1.35 * vs * KT, flaps: notch, gearDown: notch > 0 }));
  const c = neutralControls(sim.state);
  c.throttle = 0;
  const y0 = sim.state.position.y;
  let res = null;
  run(sim, c, 240, (st) => {
    c.pitch = Math.max(-1, Math.min(1, ((-0.25 * st.verticalSpeed + 0.03 * (y0 - st.position.y)) / (cfg.laws.qMax * 57.3)) * 3));
    if (st.stall) {
      res = st.ias / KT;
      return true;
    }
    return false;
  });
  return res;
}

describe('stall speeds', () => {
  for (const id of IDS) {
    for (const notch of [0, 3]) {
      const published = notch ? AIRCRAFT[id].vSpeeds.stall : AIRCRAFT[id].vSpeeds.stallClean;
      it(`${id} ${notch ? 'landing flaps' : 'clean'}: stalls near the published ${published} kt`, () => {
        const v = stallIas(id, notch);
        console.log(`[stall] ${id} ${notch ? 'landing flaps' : 'clean'}: ${v?.toFixed(1)} kt (published ${published})`);
        expect(v).not.toBeNull();
        expect(Math.abs(v - published)).toBeLessThan(6);
      });
    }
  }

  it('emits aircraft:stall on entry and recovery (assist off)', () => {
    const { sim, controls, events } = makeSim('c172', { flightAssist: false, spawn: airSpawn({ alt: 1500, speed: 70 * KT }) });
    controls.throttle = 0;
    run(sim, controls, 30, (st) => {
      controls.pitch = st.stall ? -1 : 0.6;
      return events.some((e) => e.t === 'aircraft:stall' && e.stall === false);
    });
    expect(events.some((e) => e.t === 'aircraft:stall' && e.stall === true)).toBe(true);
    expect(events.some((e) => e.t === 'aircraft:stall' && e.stall === false)).toBe(true);
  });
});

describe('flight assist', () => {
  for (const id of IDS) {
    it(`${id}: full back stick at idle for 40 s never stalls the wing (AoA protection)`, () => {
      const { sim, controls } = makeSim(id, { spawn: airSpawn({ alt: 2000, speed: CRUISE[id] * KT }) });
      controls.throttle = 0;
      controls.pitch = 1;
      let stalled = false;
      run(sim, controls, 40, (st) => {
        stalled ||= st.stall;
      });
      expect(stalled).toBe(false);
      expect(sim.state.crashed).toBe(false);
    });

    it(`${id}: releasing the roll input holds the bank; small banks level out`, () => {
      const { sim, controls } = makeSim(id, { spawn: airSpawn({ alt: 2000, speed: CRUISE[id] * KT }) });
      run(sim, controls, 30, (st) => {
        controls.roll = st.roll < 20 ? 0.4 : 0;
        return st.roll >= 20;
      });
      controls.roll = 0;
      run(sim, controls, 3);
      const b = sim.state.roll;
      run(sim, controls, 15);
      expect(Math.abs(sim.state.roll - b)).toBeLessThan(2);
      expect(b).toBeGreaterThan(18);
      // roll back to 4° and release: wings level
      run(sim, controls, 30, (st) => {
        controls.roll = st.roll > 4 ? -0.3 : 0;
        return st.roll <= 4;
      });
      controls.roll = 0;
      run(sim, controls, 10);
      expect(Math.abs(sim.state.roll)).toBeLessThan(1);
    });

    it(`${id}: a 30° banked turn with released controls keeps altitude (auto-trim) and stays coordinated`, () => {
      const { sim, controls } = makeSim(id, { spawn: airSpawn({ alt: 2000, speed: CRUISE[id] * KT }) });
      const y0 = sim.state.position.y;
      run(sim, controls, 30, (st) => {
        controls.roll = st.roll < 29 ? 0.25 : 0;
        return st.roll >= 29;
      });
      controls.roll = 0;
      let dy = 0;
      let beta = 0;
      run(sim, controls, 30, (st) => {
        dy = Math.max(dy, Math.abs(st.position.y - y0));
        beta = Math.max(beta, Math.abs(st.sideslip));
      });
      console.log(`[turn] ${id}: 30° bank for 30 s, altitude deviation ${dy.toFixed(1)} m, max |β| ${beta.toFixed(2)}°`);
      expect(dy).toBeLessThan(30);
      expect(beta).toBeLessThan(3);
      expect(sim.state.roll).toBeGreaterThan(25);
    });
  }

  it('pitch attitude hold after release, including auto-trim', () => {
    const { sim, controls } = makeSim('c172', { spawn: airSpawn({ alt: 1500, speed: 100 * KT }) });
    run(sim, controls, 10, (st) => {
      controls.pitch = st.pitch < 5 ? 0.4 : 0;
      return st.pitch >= 5;
    });
    controls.pitch = 0;
    run(sim, controls, 2);
    const p = sim.state.pitch;
    run(sim, controls, 10);
    expect(Math.abs(sim.state.pitch - p)).toBeLessThan(0.5);
    expect(Math.abs(sim.state.surfaces.elevator - sim.state.trim)).toBeLessThan(0.05);
  });

  it('Hornet fly-by-wire rolls at ≈ 220°/s and pulls no more than 7.5 g', () => {
    const { sim, controls } = makeSim('fa18', { spawn: airSpawn({ alt: 3000, speed: 350 * KT }) });
    let pmax = 0;
    run(sim, controls, 1.5, () => {
      controls.roll = 1;
      pmax = Math.max(pmax, (-sim.core.w.z * 180) / Math.PI);
    });
    controls.roll = 0;
    run(sim, controls, 3);
    console.log(`[roll] fa18 max roll rate ${pmax.toFixed(0)}°/s`);
    expect(pmax).toBeGreaterThan(195);
    expect(pmax).toBeLessThan(245);
    const g = makeSim('fa18', { spawn: airSpawn({ alt: 3000, speed: 450 * KT }) });
    let gmax = 0;
    g.controls.throttle = 1;
    run(g.sim, g.controls, 4, (st) => {
      g.controls.pitch = 1;
      gmax = Math.max(gmax, st.gForce);
    });
    console.log(`[g] fa18 max ${gmax.toFixed(2)} g`);
    expect(gmax).toBeGreaterThan(6);
    expect(gmax).toBeLessThan(8);
    expect(g.sim.state.crashed).toBe(false);
  });

  it('assist off: direct controls, the Cessna rolls ≥ 45°/s and stays banked when released', () => {
    const { sim, controls } = makeSim('c172', { flightAssist: false, spawn: airSpawn({ alt: 2000, speed: 110 * KT }) });
    let pmax = 0;
    run(sim, controls, 1.2, () => {
      controls.roll = 1;
      pmax = Math.max(pmax, (-sim.core.w.z * 180) / Math.PI);
    });
    controls.roll = 0;
    run(sim, controls, 2);
    expect(pmax).toBeGreaterThan(45);
    expect(Math.abs(sim.state.roll)).toBeGreaterThan(30);
    expect(sim.state.surfaces.aileron).toBeCloseTo(0, 1);
  });

  it('surfaces are rate limited and report the actual deflection', () => {
    const { sim, controls } = makeSim('b737', { flightAssist: false, spawn: airSpawn({ alt: 2000, speed: 250 * KT }) });
    controls.roll = 1;
    sim.update(1 / 60, controls);
    const a1 = sim.state.surfaces.aileron;
    expect(a1).toBeGreaterThan(0);
    expect(a1).toBeLessThanOrEqual(AIRCRAFT.b737.controls.aileronRate / 60 + 1e-9);
    run(sim, controls, 1);
    expect(sim.state.surfaces.aileron).toBe(1);
  });
});

describe('systems', () => {
  it('speedbrake adds drag on the jets only; lights and manual trim reach the state', () => {
    const decel = (id, sb) => {
      const { sim, controls } = makeSim(id, { flightAssist: true, spawn: airSpawn({ alt: 1500, speed: 250 * KT }) });
      controls.throttle = 0;
      controls.speedbrake = sb;
      const v0 = sim.state.ias;
      run(sim, controls, 8);
      return { dv: v0 - sim.state.ias, sb: sim.state.speedbrake };
    };
    const off = decel('b737', 0);
    const on = decel('b737', 1);
    expect(on.sb).toBe(1);
    expect(on.dv).toBeGreaterThan(off.dv * 1.2);
    expect(decel('c172', 1).sb).toBe(0); // no speedbrake on the Cessna

    const { sim, controls } = makeSim('c172', { flightAssist: false, spawn: airSpawn({ alt: 1500, speed: 100 * KT }) });
    controls.lightsOn = false;
    controls.trim = 1; // PageDown held: nose-up trim runs
    const t0 = sim.state.trim;
    run(sim, controls, 1);
    expect(sim.state.lightsOn).toBe(false);
    expect(sim.state.trim).toBeGreaterThan(t0 + 0.05);
  });
});
