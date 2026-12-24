/** Everything on the bench page, in a fixed order, as the page and the baker both need it. */
import { layOut } from './atlas.ts';
import type { Laid } from './atlas.ts';
import { car } from './car.ts';
import type { Car } from './car.ts';
import { RACK, furniture } from './furniture.ts';
import type { Furniture } from './furniture.ts';
import { samples } from './samples.ts';
import type { Sample } from './samples.ts';
import { all, dice } from '../../world/corner/shape.ts';
import type { P3, Shape } from '../../world/corner/shape.ts';

/** Side of the picture of baked light in pixels. */
export const LIGHT_SIDE = 1024;
export const CAR_AT = { x: 0.74, z: 2.62, turn: -3.5 };

export interface PlacedSample extends Sample { at: P3 }

export interface Parts extends Furniture {
  car: Car;
  samples: PlacedSample[];
  /** All samples where they stand. */
  rack: Shape;
  sheets: Laid[];
  /** The shapes whose corners were darkened by the baker, in the order of its file. */
  shaded: Shape[];
}

export function parts(): Parts {
  const room = furniture();
  const r = dice(99);
  const perStep = 8;
  const gap = RACK.length / (perStep * 2);
  const placed = samples().map((sample, i): PlacedSample => {
    const step = Math.floor(i / perStep);
    // Pairs, the ball to the left; the whole row a little out of line.
    const z = RACK.z + RACK.length / 2 - gap * ((i % perStep) * 2 + 0.5) + (r() - 0.5) * 0.008;
    const x = RACK.x - step * RACK.depth + (r() - 0.5) * 0.012;
    const y = 0.84 + 0.031 + step * RACK.rise;
    // Turned so that the seam of its skin is at the back.
    sample.ball.at(x, y, z, 0, 270);
    sample.thing.at(x + 0.004, y, z - gap, 0, 90 + (r() - 0.5) * 24);
    return { ...sample, at: [x, y + 0.054, z - gap / 2] };
  });
  const rack = all(...placed.flatMap((sample) => [sample.ball, sample.thing]));
  const vehicle = car();
  const sheets = layOut([...room.inside, ...room.marks], LIGHT_SIDE);
  return { ...room, car: vehicle, samples: placed, rack, sheets, shaded: [...room.inside.map(({ shape }) => shape), rack, room.outside, vehicle.body] };
}
