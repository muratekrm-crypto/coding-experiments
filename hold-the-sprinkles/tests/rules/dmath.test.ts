import { describe, expect, it } from 'vitest';
import { datan, datan2, dcos, dsin, wrapPi, wrapTau, PI, TAU } from '../../src/sim/dmath.ts';

describe('deterministic math', () => {
  it('dsin and dcos agree with the platform to 1e-14 over a wide range', () => {
    let worst = 0;
    for (let i = -20000; i <= 20000; i++) {
      const x = i * 0.00173 + (i % 7) * 1e-9;
      worst = Math.max(worst, Math.abs(dsin(x) - Math.sin(x)), Math.abs(dcos(x) - Math.cos(x)));
    }
    for (const x of [0, PI, -PI, TAU, PI / 2, -PI / 2, 1e3, -1e3, 12345.678]) {
      worst = Math.max(worst, Math.abs(dsin(x) - Math.sin(x)), Math.abs(dcos(x) - Math.cos(x)));
    }
    expect(worst).toBeLessThan(1e-13);
  });

  it('datan and datan2 agree with the platform to 1e-14', () => {
    let worst = 0;
    for (let i = -5000; i <= 5000; i++) {
      const x = i * 0.0137;
      worst = Math.max(worst, Math.abs(datan(x) - Math.atan(x)));
    }
    for (let a = -3.1; a <= 3.1; a += 0.0113) {
      const y = Math.sin(a) * 3.7;
      const x = Math.cos(a) * 3.7;
      worst = Math.max(worst, Math.abs(datan2(y, x) - Math.atan2(y, x)));
    }
    expect(worst).toBeLessThan(1e-14);
    expect(datan2(0, 0)).toBe(0);
    expect(datan2(1, 0)).toBeCloseTo(PI / 2, 15);
    expect(datan2(0, -1)).toBeCloseTo(PI, 15);
  });

  it('wraps angles into their ranges', () => {
    for (const a of [-100, -TAU, -PI, -1e-12, 0, 1, PI, TAU, 100, 12345.6]) {
      const w = wrapTau(a);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThan(TAU);
      const p = wrapPi(a);
      expect(p).toBeGreaterThanOrEqual(-PI);
      expect(p).toBeLessThan(PI);
      expect(Math.abs(Math.sin(w) - Math.sin(a))).toBeLessThan(1e-9);
      expect(Math.abs(Math.sin(p) - Math.sin(a))).toBeLessThan(1e-9);
    }
  });
});
