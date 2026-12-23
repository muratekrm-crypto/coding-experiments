/**
 * Fingers close around things until they touch them: first all joints together, then the outer ones alone. So one shape
 * of the hand does for a tin, a box and the rim of a carton, and nothing hovers or sinks in.
 */
import { Quaternion, Vector3 } from 'three';
import { FINGERS, type Finger } from './pack';
import type { Rig } from './rig';
import { AT, type Shape } from './shape';

/** Metres from its surface to a point in the space of the hand, negative inside. */
export type Distance = (point: Vector3) => number;

export interface Body {
  /** Its middle and its turn in the space of the hand. */
  at: Vector3;
  turn: Quaternion;
  /** Half of its size. A round one stands along y. */
  half: Vector3;
  isRound?: boolean;
}

/** Skin gives way by so much, in metres. */
const SOFT = 0.0012;
const STEPS = 14;
const HALVES = 6;
/** A finger that stands in the way at first opens further, by this share of its way. */
const BACK = 0.6;

const [p, q] = [new Vector3(), new Vector3()];
const unturned = new Quaternion();

export function distanceTo({ at, turn, half, isRound }: Body): Distance {
  const inverse = turn.clone().invert();
  return (point) => {
    p.copy(point).sub(at).applyQuaternion(inverse);
    if (isRound) q.set(Math.hypot(p.x, p.z) - half.x, Math.abs(p.y) - half.y, -1);
    else q.set(Math.abs(p.x) - half.x, Math.abs(p.y) - half.y, Math.abs(p.z) - half.z);
    const outside = Math.hypot(Math.max(q.x, 0), Math.max(q.y, 0), Math.max(q.z, 0));
    return outside + Math.min(0, Math.max(q.x, q.y, q.z));
  };
}

/** Several things as one. */
export const either = (...all: Distance[]): Distance => (point) => Math.min(...all.map((one) => one(point)));

const at = new Vector3();

/** How far the inside of a finger is from the thing, from this bone on. */
export function gapOf(rig: Rig, finger: Finger, shape: Shape, distance: Distance, from: 0 | 1 | 2 = 0): number {
  rig.bend(finger, shape);
  let least = Infinity;
  for (let bone = from; bone < 3; bone++) {
    for (const pad of rig.pads[finger][bone] as Vector3[]) least = Math.min(least, distance(rig.placeOf(finger, bone as 0 | 1 | 2, pad, at)));
  }
  return least;
}

/** The angles of a finger that move in each round: all, the outer two joints, the last one. */
const ROUNDS: readonly { from: 0 | 1 | 2; angles: readonly number[]; thumb: readonly number[] }[] = [
  { from: 0, angles: [0, 1, 2, 3], thumb: [0, 1, 2, 3, 4] },
  { from: 1, angles: [2, 3], thumb: [3, 4] },
  { from: 2, angles: [3], thumb: [4] },
];

/**
 * From `open` towards `closed`, each finger until it touches. Fingers that find nothing end closed.
 * `only`: these fingers; the others are as in `closed`.
 */
export function closeOn(rig: Rig, open: Shape, closed: Shape, distance: Distance, only: readonly Finger[] = FINGERS): Shape {
  const shape = closed.slice();
  for (const finger of only) {
    const first = AT[finger];
    const size = finger === 'thumb' ? 5 : 4;
    const now = open.slice();
    const set = (angles: readonly number[], start: Shape, share: number) => {
      for (const k of angles) {
        const i = first + k;
        const [a, b] = [start[i] as number, closed[i] as number];
        now[i] = a + (b - a) * share;
      }
    };
    now[AT.cup] = closed[AT.cup] as number;
    for (const { from, angles, thumb } of ROUNDS) {
      const moved = finger === 'thumb' ? thumb : angles;
      const start = now.slice();
      const touches = (share: number) => {
        set(moved, start, share);
        return gapOf(rig, finger, now, distance, from) <= -SOFT;
      };
      let [low, high] = [from === 0 ? -BACK : 0, 1];
      let hit = touches(low);
      if (!hit) {
        const width = high - low;
        for (let k = 1; k <= STEPS && !hit; k++) {
          high = low + width / STEPS;
          hit = touches(high);
          if (!hit) low = high;
        }
        for (let k = hit ? HALVES : 0; k > 0; k--) {
          const middle = (low + high) / 2;
          if (touches(middle)) high = middle;
          else low = middle;
        }
      }
      touches(hit ? low : 1);
    }
    for (let k = 0; k < size; k++) shape[first + k] = now[first + k] as number;
  }
  return shape;
}

/** Degrees a thumb can do: bend, side and roll of its root, and its two joints. */
const THUMB = [[-20, 70], [-46, 12], [-24, 84], [0, 62], [-4, 66]] as const;
/** So much worse is a millimetre inside the thing than one beside the place, and a degree away from an easy pose. */
const INSIDE = 9;
const EFFORT = 0.000004;

/**
 * Thumbs do not close along one line like fingers: they go across the hand to where they are needed. Turns the thumb of
 * `shape` until its pad is as near to `place` as it can be without sinking in, step by step from the pose it has.
 */
export function thumbTo(rig: Rig, shape: Shape, place: Vector3, distance: Distance): void {
  const easy = shape.slice(AT.thumb, AT.thumb + THUMB.length);
  const cost = () => {
    const off = padOf(rig, 'thumb', shape, at, BALL).distanceTo(place);
    let sum = off;
    for (let i = 0; i < THUMB.length; i++) sum += EFFORT * ((shape[AT.thumb + i] as number) - (easy[i] as number)) ** 2;
    for (let bone = 0; bone < 3; bone++) {
      for (const pad of rig.pads.thumb[bone] as Vector3[]) sum += INSIDE * Math.max(0, -SOFT - distance(rig.placeOf('thumb', bone as 0 | 1 | 2, pad, at)));
    }
    return sum;
  };
  let best = cost();
  for (let step = 24; step > 1; step /= 2) {
    for (let k = 0, since = 0; since < THUMB.length && k < 40; k++) {
      const i = k % THUMB.length;
      const [least, most] = THUMB[i] as readonly [number, number];
      const before = shape[AT.thumb + i] as number;
      since++;
      for (const way of [step, -step]) {
        shape[AT.thumb + i] = Math.min(most, Math.max(least, before + way));
        const now = cost();
        if (now < best - 1e-7) {
          best = now;
          since = 0;
          break;
        }
        shape[AT.thumb + i] = before;
      }
    }
  }
}

/* ---------------------------------------------------------------- places of a hand that go to places of the world */

/** `palm`: its middle. `pads`: the tips of the three long fingers. `pinch`: between thumb and forefinger. */
export type Socket = 'wrist' | 'palm' | 'heel' | 'index' | 'thumb' | 'pads' | 'pinch';

const PALM = new Vector3(-0.002, -0.0185, -0.066);
const HEEL = new Vector3(0.004, -0.0235, -0.024);
/** Among the points of a last bone: behind the pad, the middle of the pad, and just before the nail. */
const [BALL, PAD, TIP] = [1, 7, 10] as const;
const TIPS = ['index', 'middle', 'ring'] as const;
const tip = new Vector3();

function padOf(rig: Rig, finger: Finger, shape: Shape, into: Vector3, point: number = PAD): Vector3 {
  rig.bend(finger, shape);
  return rig.placeOf(finger, 2, rig.pads[finger][2][point] as Vector3, into);
}

export function socketOf(rig: Rig, socket: Socket, shape: Shape, into: Vector3): Vector3 {
  switch (socket) {
    case 'wrist': return into.set(0, 0, 0);
    case 'palm': return into.copy(PALM);
    case 'heel': return into.copy(HEEL);
    case 'pads': {
      into.set(0, 0, 0);
      for (const finger of TIPS) into.addScaledVector(padOf(rig, finger, shape, tip), 1 / TIPS.length);
      return into;
    }
    case 'pinch': return padOf(rig, 'index', shape, into).add(padOf(rig, 'thumb', shape, tip)).multiplyScalar(0.5);
    case 'index': return padOf(rig, 'index', shape, into, TIP);
    default: return padOf(rig, socket, shape, into);
  }
}

/** A thing of the world as the hand has it, for a hand that is there. */
export function bodyInHand(body: { at: Vector3; turn: Quaternion; half: Vector3; isRound?: boolean }, wrist: Vector3, hand: Quaternion): Body {
  unturned.copy(hand).invert();
  return { ...body, at: body.at.clone().sub(wrist).applyQuaternion(unturned), turn: unturned.clone().multiply(body.turn) };
}
