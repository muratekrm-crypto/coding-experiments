// The line where the glaze ends (src/render/crust.ts; job M7-30): what a look over the rim of the frosting shows of it.

import { describe, expect, it } from 'vitest';
import { DRIP, DRIP_STEPS, dripLine } from '../../src/render/crust.ts';
import { DV, GU, R_MAJOR, R_TUBE, V_MAX } from '../../src/sim/geom.ts';

const line = dripLine();
const SIDES = ([1, -1] as const).map((way, k) => ({
  name: way > 0 ? 'the rim' : 'the hole',
  /** Metres of glaze past the last row of sprinkles at each step, and metres a step. */
  down: Array.from({ length: DRIP_STEPS }, (_, i) => line[i * 4 + k] * R_TUBE * DV),
  cell: ((R_MAJOR + way * R_TUBE * Math.sin(V_MAX)) * Math.PI * 2) / GU,
}));

describe('the line where the glaze ends', () => {
  it('has fingers of all lengths, none past the longest, and glaze under every last sprinkle', () => {
    for (const { name, down } of SIDES) {
      expect(Math.min(...down), name).toBeGreaterThan(0.4);
      expect(Math.max(...down), name).toBeLessThan(DRIP.longest + 0.5);
      expect(Math.max(...down), name).toBeGreaterThan(5);
    }
  });

  it('leaves no sharp corner of dough beside a finger: a ball a metre in radius touches the edge everywhere', () => {
    const r = 1;
    for (const { name, down, cell } of SIDES) {
      const n = down.length;
      const reach = Math.floor(r / cell);
      const near = (i: number): number[] => Array.from({ length: 2 * reach + 1 }, (_, k) => k - reach).map((k) => (i + k + n) % n);
      const arc = (i: number, j: number): number => Math.sqrt(r * r - (Math.min((i - j + n) % n, (j - i + n) % n) * cell) ** 2);
      // how far down the ball's middle comes over each step, and how far down it then leaves the dough uncovered
      const middle = down.map((_, i) => Math.max(...near(i).map((j) => down[j] + arc(i, j))));
      const gap = down.map((y, i) => Math.min(...near(i).map((j) => middle[j] - arc(i, j))) - y);
      expect(Math.max(...gap), `${name}: the deepest corner it cannot reach into, metres`).toBeLessThan(0.15);
    }
  });
});
