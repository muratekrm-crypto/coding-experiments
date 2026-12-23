/**
 * How the right hand holds one package: from the right, the thumb in front and the fingers behind it, or a low one from
 * above between thumb and finger tips. Worked out once for each kind of package, in the space of the package: the middle of its
 * underside is the origin, its front looks along +z to whoever holds it.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { packages, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { bodyInHand, closeOn, distanceTo, gapOf, thumbTo } from './grip';
import type { Goal } from './limb';
import { FINGERS } from './pack';
import type { Rig } from './rig';
import { but, mixShapes, shapeOf, SHAPES, type Shape } from './shape';

export interface Thing {
  w: number;
  h: number;
  d: number;
  round: boolean;
}

export interface Grab {
  thing: Thing;
  /** Where the middle of the hand is: metres to the right of the middle of the package, and over its foot. */
  side: number;
  high: number;
  /** From the package to the hand and back. */
  hand: Matrix4;
  inverse: Matrix4;
  shape: Shape;
  /** The same hand just before it closes, and right after. */
  open: Shape;
}

/** Lower than this, a package is taken from above, unless it is too deep for that. */
const LOW = 0.085;
const DEEP = 0.095;
/** Metres that a finger may be inside of something, or beside it, without anybody seeing it. */
const INSIDE = 0.002;
/** The middle of the palm: across the hand, and over it. */
const PALM = { x: -0.002, y: -0.0185 };
/** Hand ready to close: the thumb already stands across the palm. */
const READY = but(SHAPES.open, { thumb: [-14, -34, 20, 2, 4] });
const AROUND = shapeOf({ index: [-3, 74, 84, 46], middle: [0, 76, 84, 46], ring: [2, 78, 84, 46], little: [5, 80, 82, 46], thumb: [58, -34, 20, 44, 50], cup: 8 });
const ABOVE = shapeOf({ index: [-1, 66, 44, 26], middle: [0, 68, 44, 26], ring: [2, 68, 46, 28], little: [6, 66, 46, 28], thumb: [56, -34, 20, 30, 34], cup: 6 });

const basis = new Matrix4();
const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];

function turnOf(fingers: Vector3, palm: Vector3): Quaternion {
  z.copy(fingers).negate().normalize();
  y.copy(palm).negate().addScaledVector(z, palm.dot(z)).normalize();
  return new Quaternion().setFromRotationMatrix(basis.makeBasis(x.crossVectors(y, z), y, z));
}

/** Metres from the wrist to the middle of what lies in the hand, so that fingers go around its far side and the thumb around the near one. */
function depthInHand({ d, w, round }: Thing): number {
  if (round) return 0.045 + 0.45 * w;
  return d < 0.065 ? 0.1 - d / 2 : 0.035 + d / 2;
}

/** Where the thumb goes, in the space of the hand: across the near side, against the fingers. */
function opposite({ w, d, round }: Thing): Vector3 {
  const depth = depthInHand({ w, d, round, h: 0 });
  return round ? new Vector3(-0.006, PALM.y - w * 0.74, -depth + w * 0.41) : new Vector3(-0.012, PALM.y - 0.046, -depth + d / 2);
}

function grabThing(rig: Rig, thing: Thing, isLow: boolean): Grab {
  const { w, h, d, round } = thing;
  const hand = isLow ? turnOf(new Vector3(-0.1, -0.8, -0.6), new Vector3(-0.1, -0.6, 0.8)) : turnOf(new Vector3(round ? -0.5 : 0, 0.34, -0.86), new Vector3(-0.86, 0, round ? 0.5 : 0));
  const wrist = new Vector3();
  const body = { at: new Vector3(0, h / 2, 0), turn: new Quaternion(), half: new Vector3(w / 2, h / 2, round ? w / 2 : d / 2), isRound: round };
  const palm = new Vector3(0, -1, 0).applyQuaternion(hand);
  // High enough for the little finger to stay off the board, low enough for the thumb to find something.
  const high = isLow ? h : Math.min(0.15, Math.max(0.042, h * 0.36));
  const side = isLow ? 0 : w / 2;
  if (isLow) {
    // The thumb before it and the fingers behind it, with some air under the palm.
    const across = new Vector3(PALM.x, PALM.y - 0.035, -0.1).applyQuaternion(hand);
    wrist.set(0, h * 0.8, 0).sub(across);
  } else {
    const middle = round ? new Vector3(0, high, 0).addScaledVector(palm, -w / 2) : new Vector3(side, high, 0);
    wrist.copy(middle).sub(new Vector3(PALM.x, PALM.y, -depthInHand(thing)).applyQuaternion(hand));
    for (let i = 0; i < 8; i++) {
      const distance = distanceTo(bodyInHand(body, wrist, hand));
      wrist.addScaledVector(palm, Math.min(...rig.palm.map(distance)) + 0.001);
    }
  }
  let distance = distanceTo(bodyInHand(body, wrist, hand));
  let shape = closeOn(rig, READY, isLow ? ABOVE : AROUND, distance);
  // Off a low one until no finger is left inside.
  for (let i = isLow ? 6 : 0; i > 0 && FINGERS.some((finger) => gapOf(rig, finger, shape, distance) < -INSIDE); i--) {
    wrist.y += 0.003;
    distance = distanceTo(bodyInHand(body, wrist, hand));
    shape = closeOn(rig, READY, ABOVE, distance);
  }
  if (!isLow) thumbTo(rig, shape, opposite(thing), distance);
  else if (gapOf(rig, 'thumb', shape, distance) > INSIDE) {
    // So thin that the thumb goes past it: against the fingers, on the near side.
    thumbTo(rig, shape, new Vector3(-0.012, h - 0.018, d / 2).sub(wrist).applyQuaternion(hand.clone().invert()), distance);
  }
  const matrix = new Matrix4().compose(wrist, hand, new Vector3(1, 1, 1));
  return { thing, side, high, hand: matrix, inverse: matrix.clone().invert(), shape, open: mixShapes(shape, READY, 0.6, READY.slice()) };
}

export interface Grabs {
  of(product: ProductId): Grab;
  around(thing: Thing): Grab;
  /** The same from this side, however low or deep it is: in a carton only its top can be reached. */
  from(thing: Thing, side: 'above' | 'side'): Grab;
}

export function createGrabs(rig: Rig): Grabs {
  const known = new Map<string, Grab>();
  const from = (thing: Thing, side: 'above' | 'side') => {
    const key = `${thing.w} ${thing.h} ${thing.d} ${thing.round} ${side}`;
    let grab = known.get(key);
    if (!grab) known.set(key, (grab = grabThing(rig, thing, side === 'above')));
    return grab;
  };
  const around = (thing: Thing) => from(thing, thing.h < LOW && thing.d < DEEP ? 'above' : 'side');
  return {
    from, around,
    of: (product) => around(packages.get(products.get(product).package)),
  };
}

/** The hand where it has to be to hold the package that stands there. */
export function handOn(goal: Goal, { hand }: Grab, place: Matrix4): void {
  goal.socket = 'wrist';
  goal.at.setFromMatrixPosition(hand).applyMatrix4(place);
  goal.fingers.setFromMatrixColumn(hand, 2).negate().transformDirection(place);
  goal.palm.setFromMatrixColumn(hand, 1).negate().transformDirection(place);
}
