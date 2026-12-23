/** Nobody appears in sight: whoever comes into the street comes round a corner. */
import { describe, expect, it } from 'vitest';
import { street } from '../../src/data/index';
import type { Point, Rect } from '../../src/shared/grid';
import { exitPoint } from '../../src/sim/nav/places';
import type { Exit } from '../../src/sim/state/walking';
import { buildGrid, isSolid } from '../../src/sim/nav/grid';
import { startPreset } from '../../src/test/presets';

const EXITS: Exit[] = ['left', 'right', 'far_left', 'far_right', 'side'];
const sim = startPreset('slice', { seed: 1 });
const { solids, near } = buildGrid(sim.state, sim.derived);

/** Whether a straight line on the floor runs through a house. */
function isHidden(from: Point, to: Point): boolean {
  return solids.some((solid) => crosses(solid, from, to));
}

function crosses({ x, z }: Rect, a: Point, b: Point): boolean {
  let [enter, leave] = [0, 1];
  for (const [low, high, start, way] of [[x[0], x[1], a.x, b.x - a.x], [z[0], z[1], a.z, b.z - a.z]] as const) {
    if (Math.abs(way) < 1e-9) {
      if (start <= low || start >= high) return false;
      continue;
    }
    const [one, two] = [(low - start) / way, (high - start) / way];
    enter = Math.max(enter, Math.min(one, two));
    leave = Math.min(leave, Math.max(one, two));
  }
  return enter < leave;
}

/** Every place in there, one step apart. */
function* placesIn({ x, z }: Rect, step: number): Generator<Point> {
  for (let px = x[0]; px <= x[1]; px += step) for (let pz = z[0]; pz <= z[1]; pz += step) yield { x: px, z: pz };
}

const seenFrom = (exit: Exit, places: Iterable<Point>) => [...places].filter((from) => !isHidden(from, exitPoint(exit)));

describe('the ends of the street', () => {
  const { lanes, sideStreet, pavement, farFronts, backLane } = street;
  const lantern: Rect = { x: [lanes.left.x[0], lanes.right.x[1]], z: [pavement[0] + 0.25, farFronts - 0.25] };

  it('can be stood on', () => {
    for (const exit of EXITS) expect(isSolid(near, exitPoint(exit).x, exitPoint(exit).z), exit).toBe(false);
  });

  it('cannot be seen from anywhere in Lantern Street', () => {
    for (const exit of EXITS) expect(seenFrom(exit, placesIn(lantern, 0.5)), exit).toEqual([]);
  });

  it('nor from the side street, down to the lane behind our block', () => {
    for (const exit of EXITS) expect(seenFrom(exit, placesIn({ x: [sideStreet[0] + 0.25, sideStreet[1] - 0.25], z: [backLane[0] + 0.25, pavement[0]] }, 0.5)), exit).toEqual([]);
  });

  it('hide people before they walk through the wall of a house', () => {
    // Behind the arch the picture has a dark wall where the way turns: nobody in the street may see it closed.
    for (const { x, way } of Object.values(lanes)) {
      const turn = { x: x[1], z: (way.z[0] + way.z[1]) / 2 };
      const seen = [...placesIn(lantern, 0.5)].filter((from) => !isHidden(from, turn));
      expect(seen).toEqual([]);
    }
  });
});
