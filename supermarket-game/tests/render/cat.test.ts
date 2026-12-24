/** The cat on our sill: it says that nobody else will come today, and nobody sees it come out of nothing. */
import { Matrix4, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import type { Feet } from '../../src/render/feet';
import type { Place, Solid, Solids } from '../../src/render/solids/solids';
import { createThings } from '../../src/render/street/things';

/** The street without a picture, seen by somebody who stands there and looks there. */
function street() {
  let at: Place = { x: 0, z: 0 };
  const none = () => undefined;
  const solid = (shape: string) => ({ matrix: new Matrix4(), moveTo: (place: Place) => void (shape === 'cat' && (at = place)), glow: none, move: none, show: none, remove: none, socket: () => true });
  const solids = { has: () => true, add: (shape: string) => solid(shape) as unknown as Solid } as unknown as Solids;
  const feet = { add: () => ({ set: none, remove: none }), dispose: none } as unknown as Feet;
  const things = createThings(solids, feet);
  let time = 10;
  return {
    pass(seconds: number, isQuiet: boolean, [x, z]: readonly [number, number], [toX, toZ]: readonly [number, number]): Place {
      const eye = new PerspectiveCamera();
      eye.position.set(x, 1.6, z);
      eye.lookAt(toX, 1.2, toZ);
      eye.updateMatrixWorld();
      time += seconds;
      things.follow(time, 15, 0, () => false, eye, isQuiet);
      return at;
    },
  };
}

const COUNTER = [6.2, -4.9] as const;
const WINDOW = [3, 0] as const;
const isOnSill = ({ y = 0, z }: Place) => y === 0.52 && z < 0.55;

describe('the cat', () => {
  it('jumps up from the pavement when nobody else will come, before the eyes of whoever stands at the counter', () => {
    const { pass } = street();
    expect(isOnSill(pass(1, false, COUNTER, WINDOW))).toBe(false);
    const start = pass(0.02, true, COUNTER, WINDOW);
    expect(start.y).toBeLessThan(0.1);
    const heights = [1, 2, 3, 4, 5].map(() => pass(0.08, true, COUNTER, WINDOW).y ?? 0);
    expect(Math.max(...heights)).toBeGreaterThan(0.5);
    expect(isOnSill(pass(0.1, true, COUNTER, WINDOW))).toBe(true);
    // Somebody comes after all: it stays as long as one looks, and is gone when one looks again.
    expect(isOnSill(pass(1, false, COUNTER, WINDOW))).toBe(true);
    pass(1, false, COUNTER, [6, -9]);
    expect(isOnSill(pass(1, false, COUNTER, WINDOW))).toBe(false);
  });

  it('does not appear while one looks at the sill from the pavement, and is there when one has looked away', () => {
    const { pass } = street();
    pass(1, false, [3, 3], [3, 0]);
    expect(isOnSill(pass(1, true, [3, 3], [3, 0]))).toBe(false);
    pass(1, true, [3, 3], [30, 3]);
    expect(isOnSill(pass(1, true, [3, 3], [3, 0]))).toBe(true);
  });
});
