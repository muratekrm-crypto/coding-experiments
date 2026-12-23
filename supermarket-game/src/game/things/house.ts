/** The house itself: walls and glass, which hide what is behind them, the sign in the shop door, and the door to the stairs. */
import { walls } from '../../data/index';
import type { AimBox, Thing } from '../interact/things';
import { partly } from '../player';
import { outlineOf } from './outline';

/** The sign hangs behind the glass of the door, as in src/render/building/doors.ts. */
const SIGN: Omit<AimBox, 'target'> = { x: 6.5, y: 1.74, z: 0.2, heading: 0, halfW: 0.15, halfH: 0.12, halfD: 0.05, margin: 0.035, isThin: true };

const box = ([x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], [z0, z1]: readonly [number, number]): AimBox => ({
  target: null, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, heading: 0, halfW: (x1 - x0) / 2, halfH: (y1 - y0) / 2, halfD: (z1 - z0) / 2,
});

export const house: Thing<'door'> = {
  kind: 'door',
  asked: 'layout',
  *boxes({ sim: { derived, state } }) {
    for (const { x, y, z } of derived.walls) yield box(x, y, z);
    for (const wall of walls.all) {
      const isLong = wall.x[1] - wall.x[0] > wall.z[1] - wall.z[0];
      for (const { id, kind, from, to, sill, top, joins } of wall.openings) {
        const leadsAway = !joins.every((side) => side === 'street' || side in state.shop.rooms);
        if (!joins.some((side) => side in state.shop.rooms) || (kind !== 'window' && !leadsAway)) continue;
        const gap = isLong ? box([from, to], [sill, top], wall.z) : box(wall.x, [sill, top], [from, to]);
        yield id === STAIRS ? { ...gap, target: { kind: 'door', door: id, part: 'leaf' } } : gap;
      }
    }
    yield { ...SIGN, target: { kind: 'door', door: 'shop_door', part: 'sign' } };
  },
  describe: (_, { door }) => ({ title: door === STAIRS ? 'Stairs' : 'The sign in the door' }),
  mark: outlineOf<'door'>((ctx, { door }) => partly(ctx).view?.doors.get(door)),
};

/** Dot lives up there. */
export const STAIRS = 'stairs_door';
