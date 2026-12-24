/**
 * What stands and hangs in the yard as long as it is only a yard: Dot's garden in pots, the washing, the bicycle that brought
 * the orders round. The building of the yard is in yard.ts. The day it is bought, all of this goes with it.
 */
import { rooms, walls } from '../../data/index';
import type { Fitting } from './fittings';
import type { House } from './house';

/** As in art/building/yard: wide and deep, their origin is in the middle of that. */
export const YARD_SIZES = {
  yard_washing: { wide: 4.6, deep: 0.082 },
  yard_bench: { wide: 1.723, deep: 0.389 },
  yard_butt: { wide: 0.637, deep: 0.796 },
  yard_crates: { wide: 0.969, deep: 0.377 },
  yard_bike: { wide: 1.772, deep: 0.561 },
  yard_ball: { wide: 0.212, deep: 0.212 },
} as const;
type YardThing = keyof typeof YARD_SIZES;

/** The flags are a little lower than the floor of the house. */
export const FLAGS = -0.03;

/** Where the washing hangs, and how high its rope is at both ends of the piece. */
export const LINE = { x: [2.78, 7.38], fromRear: 1.95, y: [1.999, 1.918] } as const;

export function furnishYard(house: House): Fitting[] {
  if (house.owned('yard')) return [];
  const { x: [left, right], z: [rear] } = rooms.get('yard');
  const gate = walls.get('yard_rear').openings.find(({ id }) => id === 'yard_bay');
  if (!gate) return [];
  const atRear = (shape: YardThing, x: number, inks: Fitting['inks'] = []): Fitting => ({ shape, x, y: FLAGS, z: rear + YARD_SIZES[shape].deep / 2 + 0.004, heading: 0, inks });
  const atLeft = (shape: YardThing, z: number, inks: Fitting['inks'] = []): Fitting => ({ shape, x: left + YARD_SIZES[shape].deep / 2 + 0.004, y: FLAGS, z, heading: Math.PI / 2, inks });
  // The line goes from wall to wall, and what hangs on it hangs before the window: rain is seen in time from there.
  return [
    atRear('yard_butt', gate.from - 0.72, ['bottle']),
    atRear('yard_bench', (gate.to + right) / 2 + 0.12, ['mint']),
    atLeft('yard_crates', rear + 0.95),
    atLeft('yard_bike', rear + 2.75, ['bottle', 'brass']),
    { shape: 'yard_washing', x: (LINE.x[0] + LINE.x[1]) / 2, y: FLAGS, z: rear + LINE.fromRear, heading: 0, inks: ['tomato', 'bottle', 'mustard'] },
    { shape: 'yard_ball', x: 4.33, y: FLAGS + 0.012, z: rear + 2.72, heading: 1.2, inks: [] },
  ];
}
