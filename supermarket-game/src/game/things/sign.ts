/** The sign in the shop door. It hangs behind the glass and goes along with the leaf, wherever somebody has pushed that. */
import { carriedBy } from '../../sim/systems/cartons';
import type { AimBox, Thing } from '../interact/things';
import { partly } from '../player';
import { outlineOf } from './outline';

declare module '../interact/things' {
  interface Targets {
    sign: { door: string };
  }
}

const DOOR = 'shop_door';
/** Where it hangs while the door is shut, and the hinge, as in art/building/shop_door.py. The leaf swings into the shop. */
export const HANGS = { x: 6.5, y: 1.74, z: 0.2 };
const HINGE = { x: 5.973, z: 0.2 };
const SIZE = { halfW: 0.15, halfH: 0.12, halfD: 0.05, margin: 0.035, isThin: true } as const;
/** All of the leaf: while the whole door glows because it is time to open, one may press it anywhere. */
const LEAF = { y: 1.05, halfW: 0.44, halfH: 1, halfD: 0.04, margin: 0, isThin: true } as const;

/** Radians. Once the leaf stands open so far one sees the sign from its edge, and may press where it usually hangs. */
const AWAY = 0.35;
const MARGIN_AWAY = 0.1;

/** `angle`: how far the leaf is open, in radians. */
/** The first box is the board itself. */
export const createSign = (angle: () => number): Thing<'sign'> => ({
  kind: 'sign',
  asked: 'frame',
  *boxes(ctx): Generator<AimBox> {
    const turned = angle();
    const far = HANGS.x - HINGE.x;
    const board = { target: { kind: 'sign', door: DOOR }, x: HINGE.x + Math.cos(turned) * far, y: HANGS.y, z: HINGE.z - Math.sin(turned) * far, heading: turned, ...SIZE } as const;
    yield board;
    const { thing } = partly(ctx).day?.next ?? {};
    const isNext = thing !== null && thing !== undefined && 'door' in thing && thing.door === DOOR;
    if (isNext) yield { ...board, ...LEAF };
    if (turned <= AWAY) return;
    // Whoever carries something through the door wants to put it down out there: for them it is no larger than the sign itself.
    const isLeaf = isNext && carriedBy(ctx.sim.state, 0) === null;
    yield { ...board, ...HANGS, heading: 0, ...(isLeaf ? LEAF : { margin: MARGIN_AWAY }) };
  },
  describe({ sim }) {
    const { phase } = sim.state.clock;
    // With full hands one looks past it on the way through the open door.
    return { title: phase === 'open' ? 'The shop is open' : 'The shop is closed', isShy: angle() > AWAY };
  },
  mark: outlineOf<'sign'>((ctx, { door }) => partly(ctx).view?.doors.get(door)),
});
