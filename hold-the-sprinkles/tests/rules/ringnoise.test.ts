// The noise that runs round the ring closes where the ring does (src/render/ringnoise.ts; job M7-19): the glaze's
// reflections, its drip line and the dough's grain showed a straight line through the middle of the Pass, where cell
// GU is cell 0 again. The picture itself is measured by tests/e2e/reflections.spec.ts.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RING_NOISE, ringNoise, ringNoiseD, ringSteps, type RingNoise } from '../../src/render/ringnoise.ts';
import { GU } from '../../src/sim/geom.ts';

const IDS = Object.keys(RING_NOISE) as RingNoise[];
const ROWS = Array.from({ length: 40 }, (_, i) => i * 7.37 + 0.21);

describe('noise round the ring', () => {
  it('takes a whole number of steps round it, within 0.3% of the scale the look asks for', () => {
    for (const id of IDS) {
      expect(Number.isInteger(ringSteps(id))).toBe(true);
      expect(Math.abs(ringSteps(id) / GU / RING_NOISE[id] - 1), id).toBeLessThan(0.003);
    }
  });

  it('has at cell GU the value and the slope it has at cell 0, and goes on past it as from 0', () => {
    for (const id of IDS)
      for (const y of ROWS)
        for (const at of [[0, 0], [31, 31]] as const) {
          const n = ringSteps(id);
          const a = ringNoiseD(0, n, y, at);
          const b = ringNoiseD(GU, n, y, at);
          for (let k = 0; k < 3; k++) expect(b[k], `${id} at row ${y}`).toBeCloseTo(a[k], 9);
          expect(ringNoise(GU, n, y)).toBeCloseTo(ringNoise(0, n, y), 9);
          // and coming to it from before is coming to it from after
          const e = 1e-4 / RING_NOISE[id];
          expect(Math.abs(ringNoiseD(GU - e, n, y, at)[0] - ringNoiseD(e, n, y, at)[0])).toBeLessThan(1e-3);
          expect(Math.abs(ringNoise(GU - e, n, y) - ringNoise(e, n, y))).toBeLessThan(1e-3);
        }
  });

  it('is no flatter there than anywhere else (the lattice wraps, it does not fade out)', () => {
    const spread = (from: number): number => {
      const v = ROWS.map((y) => ringNoise(from, ringSteps('swell'), y));
      const m = v.reduce((s, x) => s + x, 0) / v.length;
      return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length);
    };
    expect(spread(0)).toBeGreaterThan(0.6 * spread(1000));
  });

  it('is the only noise the frosting and the dough take from the cell number', () => {
    // Plain vnoise() is left for patterns laid out round a point (the coffee's edge), which cross the line as any other.
    const src = readFileSync(new URL('../../src/render/donut.ts', import.meta.url), 'utf8');
    const calls = [...src.matchAll(/\bvnoiseD?\(([^;]*)/g)].map((m) => m[1]);
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c).not.toMatch(/\b(cx|cc|vCell)\b/);
  });
});
