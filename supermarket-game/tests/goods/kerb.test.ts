/** Cardboard that is left at the kerb lies beside what stands there. */
import { expect, it } from 'vitest';
import { town } from '../../src/data/index';
import { besideThings, FLAT } from '../../src/render/goods/cards';
import { LAMP_FOOT } from '../../src/sim/nav/grid';

const REACH = Math.hypot(FLAT.w, FLAT.h) / 2;
const standing = [...town.lamps.map(({ x, z }) => ({ shape: 'lamp', x, z, solid: LAMP_FOOT })), ...town.things].flatMap(({ shape, x, z, solid }) => (solid ? [{ shape, x, z, solid }] : []));

it.each(standing)('beside the $shape at $x, $z, from wherever one lets go of it', ({ x, z, solid: [w, d] }) => {
  for (let k = 0; k < 64; k++) {
    const [angle, far] = [k * 0.7, (k % 8) * 0.2];
    const from = { x: x + Math.sin(angle) * far, z: z + Math.cos(angle) * far };
    const lies = besideThings(from.x, from.z);
    const between = Math.hypot(Math.max(0, Math.abs(lies.x - x) - w), Math.max(0, Math.abs(lies.z - z) - d));
    expect(between).toBeGreaterThan(REACH - 1e-9);
    // Not further off than it has to be.
    expect(Math.hypot(lies.x - from.x, lies.z - from.z)).toBeLessThan(REACH + Math.min(w, d) + 1e-9);
  }
});

it('stays where it falls when nothing is there', () => {
  expect(besideThings(3.5, 2.6)).toEqual({ x: 3.5, z: 2.6 });
});
