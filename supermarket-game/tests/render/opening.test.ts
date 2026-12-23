/** The light where it comes in: in front of a window or a door, in its depth, and in the room behind it. And around the shade of a lamp. */
import { describe, expect, it } from 'vitest';
import { fromHalf, type Colours } from '../../src/render/light/harmonics';
import { BOTTOM, CELL, createScene, UP, type Plan, type Triple } from '../../src/render/light/scene';
import { createSolver, type Lit } from '../../src/render/light/solver';
import { planFor, shopOf, skyAt } from '../light/lab';

const BRIGHT = [0.2126, 0.7152, 0.0722];
/** Metres between two neighbours, and the most by which one may be brighter than the other. */
const [STEP, MOST] = [0.05, 4 / 3];
const LEFT: Triple = [-1, 0, 0];
const RIGHT: Triple = [1, 0, 0];
const UPWARDS: Triple = [0, 1, 0];
const DOWN: Triple = [0, -1, 0];
const INTO: Triple = [0, 0, -1];
const OUT: Triple = [0, 0, 1];
const ALL = [LEFT, RIGHT, UPWARDS, DOWN, INTO, OUT];

/** What a white surface sends back at a place, as bright as it looks. The same sum as in material/shaders/light.ts. */
function lightAt(light: Colours, { x, z, nx, nz }: Plan, place: Triple, facing: Triple): number {
  const at = [(place[0] - x) / CELL + facing[0] / 2 - 0.5, (place[1] - BOTTOM) / UP + facing[1] / 2 - 0.5, (place[2] - z) / CELL + facing[2] / 2 - 0.5];
  const [i, j, k] = at.map(Math.floor) as [number, number, number];
  const four = BRIGHT.map(() => [0, 0, 0, 0]);
  for (let corner = 0; corner < 8; corner++) {
    const [a, b, c] = [corner & 1, (corner >> 1) & 1, corner >> 2];
    const share = [a, b, c].reduce((product, up, axis) => product * (up ? at[axis]! - Math.floor(at[axis]!) : 1 - at[axis]! + Math.floor(at[axis]!)), 1);
    const cell = (((j + b) * nz + k + c) * nx + i + a) * 4;
    for (const [colour, parts] of four.entries()) for (let n = 0; n < 4; n++) parts[n]! += share * fromHalf(light[colour]![cell + n]!);
  }
  return four.reduce((sum, [a, b, c, mean], colour) => sum + BRIGHT[colour]! * Math.max(a! * facing[0] + b! * facing[1] + c! * facing[2] + mean!, 0.12 * mean!), 0);
}

/** The lamps of the slice hang about here. */
const lamps: Lit[] = ([[3.25, 2.35, -1.75], [3.25, 2.35, -4.25], [6.25, 2.35, -2.25]] as const).map((at) => ({ from: at, to: at, colour: [3.4, 2.65, 1.7], reach: 4.5, above: 0.12 }));

/** Without furniture, whose shade has lines of its own. */
const plan = planFor({ ...shopOf('slice'), furniture: {}, cartons: {} });
const solver = createSolver();
solver.enter(plan);
const [noon, night, own] = [solver.day(skyAt(12), 'fine'), solver.day(skyAt(21), 'fine'), solver.lamps(lamps, 'fine')];
/** Lamps are in full by night only. */
const moments = {
  noon: (place: Triple, facing: Triple) => lightAt(noon, plan, place, facing),
  night: (place: Triple, facing: Triple) => lightAt(night, plan, place, facing) + lightAt(own, plan, place, facing),
  'a night without lamps': (place: Triple, facing: Triple) => lightAt(night, plan, place, facing),
};
/** Along the middle of the shop window and above the letter box of the door: [x, y]. */
const places = [[1.2, 0.8], [2, 1.5], [3, 1.2], [4.6, 2.2], [6.4, 1.2], [6.7, 2]] as const;

describe.each(Object.entries(moments))('an opening at %s', (name, light) => {
  it('has the light of the pavement in front of its glass', () => {
    // Bars that look into the house have some of its light. What its lamps throw out comes from one side, so by night only the mean counts.
    const kinds = name === 'night' ? [ALL] : ALL.filter((facing) => facing !== INTO).map((facing) => [facing]);
    for (const [x, y] of places) {
      for (const kind of kinds) {
        const sum = (z: number) => kind.reduce((all, facing) => all + light([x, y, z], facing), 0);
        // Bars in front of the pane, and the panels under the window; the pavement right ahead of them.
        for (const z of [0.38, 0.43, 0.5]) {
          expect(sum(z) / sum(0.56), `${kind.join(' ')} at ${x}, ${y}, ${z}`).toBeGreaterThan(0.85);
          expect(sum(z) / sum(0.56), `${kind.join(' ')} at ${x}, ${y}, ${z}`).toBeLessThan(1.15);
        }
      }
    }
  });

  it('has no line at which one light ends and the other begins', () => {
    // What looks out of the house lies in front of the glass; the room behind it looks at the bright window.
    for (const [x, y] of places) {
      for (const facing of [LEFT, RIGHT, UPWARDS, DOWN, INTO]) {
        for (let z = -0.15; z < 0.6; z += 0.0125) {
          const [one, other] = [light([x, y, z], facing), light([x, y, z + STEP], facing)];
          expect(Math.max(one, other) / Math.min(one, other), `${facing} at ${x}, ${y}, ${z.toFixed(3)}`).toBeLessThan(MOST);
        }
      }
    }
  });
});

describe('the shade of a lamp', () => {
  it('does not get the light of the bulb inside it, but that of the ceiling, which has its glow', () => {
    const [x, y, z] = lamps[0]!.from;
    const [ceiling, above] = [lightAt(own, plan, [x, 3.18, z], DOWN), lightAt(own, plan, [x + 0.17, y + 0.12, z], UPWARDS)];
    for (const facing of [LEFT, RIGHT, INTO, OUT, DOWN]) expect(lightAt(own, plan, [x + 0.17, y + 0.15, z], facing), `${facing}`).toBeLessThan(ceiling / 4);
    expect(above).toBeGreaterThan(lightAt(own, plan, [x + 0.17, y + 0.12, z], DOWN));
    // One without a shade shines on what is around it.
    const open = solver.lamps([{ ...lamps[0]!, above: 1 }], 'fine');
    expect(lightAt(open, plan, [x, y + 0.2, z], DOWN)).toBeGreaterThan(ceiling);
  });
});

describe('the depth of a window', () => {
  it('gets brighter from the glass to the room by day, and its bars are lit more on their sides than on their backs', () => {
    for (const [x, y] of places.slice(0, 4)) {
      const reveal = [0.3, 0.2, 0.1, 0].map((z) => moments.noon([x, y, z], RIGHT));
      expect(reveal).toEqual(reveal.toSorted((a, b) => a - b));
      expect(moments.noon([x, y, 0.34], RIGHT)).toBeGreaterThan(1.1 * moments.noon([x, y, 0.31], INTO));
    }
  });

  it('is known in every wall that has glass, and under glass there is only the last layer', () => {
    const shop = planFor(shopOf('full_shop'));
    const { mouths, size: [nx, ny], min } = createScene(shop);
    const placeOf = (cell: number) => [min[0] + ((cell % nx) + 0.5) * CELL, min[1] + ((Math.floor(cell / nx) % ny) + 0.5) * UP, min[2] + (Math.floor(cell / (nx * ny)) + 0.5) * CELL] as const;
    const seen = { front: 0, side: 0, roof: 0 };
    for (let m = 0; m < mouths.length; m += 3) {
      const [first, second] = [mouths[m]!, mouths[m + 1]!];
      const [x, y, z] = placeOf(second);
      if (first < 0) {
        seen.roof++;
        expect(y).toBeGreaterThan(2.95);
        expect(x > 0 && x < 8 && z > -15 && z < -10).toBe(true);
      } else if (z > 0) {
        seen.front++;
        expect([z, placeOf(first)[2]]).toEqual([0.125, 0.375]);
      } else {
        seen.side++;
        expect([x, placeOf(first)[0]]).toEqual([21.125, 21.375]);
      }
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(50);
  });
});
