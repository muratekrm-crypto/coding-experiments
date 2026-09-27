// Unit checks of the building blocks: ISA, airspeed conversions, lift curve, ground effect, configs.
import { describe, it, expect } from 'vitest';
import { isa, casFromTas, tasFromCas, windAt } from './atmosphere.js';
import { liftCurve, alphaPeak, groundEffectFactor, aeroCoefficients } from './aero.js';
import { AIRCRAFT } from './aircraft-configs.js';

const env = { T: 0, p: 0, rho: 0, a: 0 };

describe('atmosphere', () => {
  it('ISA sea level and tropopause', () => {
    isa(0, env);
    expect(env.rho).toBeCloseTo(1.225, 3);
    expect(env.a).toBeCloseTo(340.3, 1);
    isa(11000, env);
    expect(env.T).toBeCloseTo(216.65, 1);
    expect(env.rho).toBeCloseTo(0.3639, 3);
  });

  it('CAS = TAS at sea level; TAS > CAS aloft; conversions invert', () => {
    isa(0, env);
    expect(casFromTas(60, env.p, env.a)).toBeCloseTo(60, 6);
    isa(3000, env);
    const cas = casFromTas(120, env.p, env.a);
    expect(cas).toBeLessThan(120);
    expect(tasFromCas(cas, env.p, env.a, env.rho)).toBeCloseTo(120, 4);
  });

  it('wind: direction "from", boundary layer, calm = zero', () => {
    const out = { x: 0, y: 0, z: 0 };
    windAt({ speedKt: 0, fromDeg: 270 }, 0, 100, 0, 100, 0, out);
    expect(out).toEqual({ x: 0, y: 0, z: 0 });
    let sx = 0;
    for (let t = 0; t < 300; t += 0.5) sx += windAt({ speedKt: 10, fromDeg: 270 }, 37 * t, 300, 11 * t, 300, t, out).x;
    expect(sx / 600).toBeGreaterThan(4); // westerly blows toward +X (east)
    const low = windAt({ speedKt: 10, fromDeg: 0 }, 0, 1, 0, 1, 0, { x: 0, y: 0, z: 0 });
    const high = windAt({ speedKt: 10, fromDeg: 0 }, 0, 100, 0, 100, 0, { x: 0, y: 0, z: 0 });
    expect(Math.abs(low.z)).toBeLessThan(Math.abs(high.z)); // northerly → +Z, weaker near the surface
  });
});

describe('lift curve', () => {
  for (const id of Object.keys(AIRCRAFT)) {
    it(`${id}: continuous, peaks at CLmax, breaks after the stall, flat-plate at high AoA`, () => {
      const A = AIRCRAFT[id].aero;
      for (let i = 0; i < A.flaps.clMax.length; i++) {
        const cl0 = A.CL0 + A.flaps.dCL0[i];
        const clMax = A.flaps.clMax[i];
        const aPk = alphaPeak(A, cl0, clMax);
        expect(liftCurve(A, aPk, cl0, clMax)).toBeCloseTo(clMax, 9);
        let prev = liftCurve(A, -Math.PI, cl0, clMax);
        let max = -9;
        for (let a = -Math.PI; a <= Math.PI; a += 0.001) {
          const cl = liftCurve(A, a, cl0, clMax);
          expect(Math.abs(cl - prev)).toBeLessThan(0.02); // no jumps
          prev = cl;
          max = Math.max(max, cl);
        }
        expect(max).toBeCloseTo(clMax, 3);
        expect(liftCurve(A, aPk + 0.15, cl0, clMax)).toBeLessThan(clMax * 0.95);
        expect(liftCurve(A, Math.PI / 2, cl0, clMax)).toBeCloseTo(0, 6);
      }
    });
  }

  it('the hot-path coefficient build-up uses exactly the reference lift curve', () => {
    for (const id of Object.keys(AIRCRAFT)) {
      const A = AIRCRAFT[id].aero;
      const s = { beta: 0, phat: 0, qhat: 0, rhat: 0, de: 0, da: 0, dr: 0, tailq: 1, dCD: 0, dCm: 0, gear: 0, sb: 0, ge: 1, mach: 0 };
      const o = {};
      for (let i = 0; i < A.flaps.clMax.length; i++) {
        s.dCL0 = A.flaps.dCL0[i];
        s.clMax = A.flaps.clMax[i];
        for (let a = -3.1; a < 3.1; a += 0.0137) {
          s.alpha = a;
          aeroCoefficients(A, s, o);
          expect(o.CL).toBeCloseTo(liftCurve(A, a, A.CL0 + s.dCL0, s.clMax), 10);
        }
      }
    }
  });

  it('ground effect reduces induced drag close to the ground only', () => {
    expect(groundEffectFactor(2, 35.8)).toBeLessThan(0.6); // 737 wing on the runway
    expect(groundEffectFactor(2, 11)).toBeLessThan(0.95);
    expect(groundEffectFactor(8, 11)).toBeGreaterThan(0.95);
    expect(groundEffectFactor(30, 11)).toBe(1);
  });
});

describe('configs', () => {
  it('carry the contract fields', () => {
    for (const [id, c] of Object.entries(AIRCRAFT)) {
      expect(c.id).toBe(id);
      expect(typeof c.name).toBe('string');
      expect(typeof c.description.tr).toBe('string');
      expect(typeof c.description.en).toBe('string');
      expect(['piston', 'jet']).toContain(c.engine);
      for (const k of ['engineCount', 'gearHeight', 'wingspan', 'length']) expect(c[k]).toBeGreaterThan(0);
      expect(c.cockpitEye).toHaveLength(3);
      for (const k of ['vr', 'vref', 'vne', 'stall', 'stallClean']) expect(c.vSpeeds[k]).toBeGreaterThan(0);
      expect(c.flapDetents[0]).toBe(0);
      expect(typeof c.retractableGear).toBe('boolean');
      expect(c.gear.wheels.length).toBeGreaterThanOrEqual(3);
      for (const w of c.gear.wheels) expect(w.y).toBeCloseTo(-c.gearHeight, 6);
    }
    expect(AIRCRAFT.c172.retractableGear).toBe(false);
    expect(AIRCRAFT.b737.retractableGear).toBe(true);
    expect(AIRCRAFT.fa18.retractableGear).toBe(true);
    expect(AIRCRAFT.b737.flapDetents).toEqual([0, 1, 5, 15, 30, 40]);
    expect(AIRCRAFT.c172.flapDetents).toEqual([0, 10, 20, 30]);
  });

  it('tail-strike attitudes are realistic (737 ≈ 11°)', () => {
    expect(AIRCRAFT.b737.tailStrikeDeg).toBeGreaterThan(10);
    expect(AIRCRAFT.b737.tailStrikeDeg).toBeLessThan(12);
    expect(AIRCRAFT.c172.tailStrikeDeg).toBeGreaterThan(12);
    expect(AIRCRAFT.fa18.tailStrikeDeg).toBeGreaterThan(10);
  });
});
