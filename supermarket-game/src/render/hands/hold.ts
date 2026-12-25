/**
 * How a carton is held: from above over its two short sides. An open one by the flaps, which the palms press down, a closed
 * one by its upper edges; the thumbs lie on the rim, the fingers outside. A light one hangs from the fingers, high up; a
 * heavy one sinks into the hands: they reach further down, press harder and bend at the wrists. Worked out once for each
 * size of carton, for the right hand, in the space of the carton: x outwards to that side, y up, z towards whoever
 * carries it.
 */
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FLAPS_IN_HANDS, FLAT, MODEL } from '../goods/cards';
import { bodyInHand, closeOn, distanceTo, either, thumbTo, type Distance } from './grip';
import type { Rig } from './rig';
import { but, mixShapes, shapeOf, SHAPES, type Shape } from './shape';

export interface Hold {
  wrist: Vector3;
  fingers: Vector3;
  palm: Vector3;
  shape: Shape;
}

export interface Size {
  w: number;
  h: number;
  d: number;
}

/** Card, as thick as the model has it. */
const CARD = 0.006;

interface Style {
  /** How much the fingers point down the side instead of ahead, as a share of the two. */
  droops: number;
  /** Radians by which the back of the hand is turned up from the side it lies on. */
  rolls: number;
  /** Metres from the edge down to the middle of the palm, and from the middle of the side towards the carrier. */
  below: number;
  near: number;
  closed: Shape;
}

/** An open one, on the flaps. */
const OPEN: readonly [light: Style, heavy: Style] = [
  { droops: 0.24, rolls: 0.16, below: 0.044, near: 0.050, closed: shapeOf({ index: [-5, 40, 40, 24], middle: [-1, 44, 44, 26], ring: [3, 50, 46, 28], little: [9, 58, 46, 28], thumb: [10, -26, 10, 14, 24], cup: 6 }) },
  { droops: 0.42, rolls: 0.04, below: 0.056, near: 0.040, closed: shapeOf({ index: [-7, 46, 56, 34], middle: [-2, 50, 60, 36], ring: [4, 56, 62, 36], little: [11, 62, 58, 36], thumb: [16, -22, 14, 26, 40], cup: 9 }) },
];
/** A closed one, over the edges. */
const CLOSED: readonly [light: Style, heavy: Style] = [
  { droops: 0.40, rolls: 0.62, below: 0.040, near: 0.045, closed: shapeOf({ index: [-5, 78, 46, 26], middle: [-1, 80, 46, 26], ring: [3, 80, 46, 26], little: [8, 80, 44, 26], thumb: [26, 4, 20, 22, 26], cup: 6 }) },
  { droops: 0.60, rolls: 0.42, below: 0.058, near: 0.035, closed: shapeOf({ index: [-7, 70, 60, 34], middle: [-2, 72, 60, 34], ring: [3, 72, 60, 34], little: [9, 74, 56, 34], thumb: [32, 6, 24, 30, 34], cup: 9 }) },
];

const basis = new Matrix4();
/** The middle of the palm, in the space of the hand. */
const PALM = new Vector3(-0.002, -0.0185, -0.066);

/** The side a hand lies on: from its upper edge down to its lower one. */
export interface Face {
  edge: Vector3;
  /** Down along it, and away from it. */
  way: Vector3;
  out: Vector3;
  long: number;
  thick: number;
}

/** The flap at the side of an open carton, stretched with it like the model. */
function flapOf({ w, h }: Size): Face {
  const angle = FLAPS_IN_HANDS.flap_right as number;
  const [across, up] = [w / MODEL.w, h / MODEL.h];
  const way = new Vector3(-Math.cos(angle) * across, Math.sin(angle) * up, 0).multiplyScalar(MODEL.d / 2);
  const long = way.length();
  way.divideScalar(long);
  const out = new Vector3(-way.y, way.x, 0);
  const edge = new Vector3((MODEL.w / 2 - CARD / 2) * across, (MODEL.h - CARD) * up, 0).addScaledVector(out, CARD);
  return { edge, way, out, long, thick: CARD };
}

const wallOf = ({ w, h }: Size): Face => ({ edge: new Vector3(w / 2, h, 0), way: new Vector3(0, -1, 0), out: new Vector3(1, 0, 0), long: h, thick: CARD });

/** Where hands touch the right side of a carton. */
export const facesOf = (size: Size, isOpen: boolean): readonly Face[] =>
  isOpen ? [flapOf(size)] : [wallOf(size), { edge: new Vector3(size.w / 2, size.h, 0), way: new Vector3(-1, 0, 0), out: new Vector3(0, 1, 0), long: size.w / 2, thick: CARD }];

const turnTo = (x: Vector3, y: Vector3): Quaternion => new Quaternion().setFromRotationMatrix(basis.makeBasis(x, y, x.clone().cross(y)));

/** What the hand has in it: the carton, and the flap that hangs down before it. */
function cartonOf({ w, h, d }: Size, { edge, way, out, long, thick }: Face, isOpen: boolean, wrist: Vector3, hand: Quaternion): Distance {
  const box = (at: Vector3, turn: Quaternion, half: Vector3) => distanceTo(bodyInHand({ at, turn, half }, wrist, hand));
  const whole = box(new Vector3(0, h / 2, 0), new Quaternion(), new Vector3(w / 2, h / 2, d / 2));
  if (!isOpen) return whole;
  const middle = edge.clone().addScaledVector(way, long / 2).addScaledVector(out, -thick / 2);
  return either(whole, box(middle, turnTo(way, out), new Vector3(long / 2, thick / 2, d / 2)));
}

function holdWith(rig: Rig, { droops, rolls, below, near, closed }: Style, size: Size, isOpen: boolean): Hold {
  const face = isOpen ? flapOf(size) : wallOf(size);
  const { edge, way, out } = face;
  const fingers = new Vector3(0, 0, -1).multiplyScalar(1 - droops).addScaledVector(way, droops).normalize();
  const palm = out.clone().multiplyScalar(-Math.cos(rolls)).addScaledVector(way, Math.sin(rolls));
  palm.addScaledVector(fingers, -palm.dot(fingers)).normalize();
  const back = palm.clone().negate();
  const hand = turnTo(back.clone().cross(fingers.clone().negate()), back);
  const wrist = edge.clone().addScaledVector(way, below).setZ(Math.min(near, size.d * 0.2)).sub(PALM.clone().applyQuaternion(hand));
  // The palm lies on the card and not in it.
  for (let i = 0; i < 6; i++) {
    const gap = Math.min(...rig.palm.map(cartonOf(size, face, isOpen, wrist, hand)));
    wrist.addScaledVector(palm, gap + 0.0015);
  }
  const shape = closeOn(rig, SHAPES.open, closed, cartonOf(size, face, isOpen, wrist, hand));
  return { wrist, fingers, palm, shape };
}

export interface CartonHold {
  /** For a carton of this weight: 0 for an empty one, 1 for a full one of tins. */
  at(weight: number, into: Hold): Hold;
}

export const createHold = (): Hold => ({ wrist: new Vector3(), fingers: new Vector3(), palm: new Vector3(), shape: SHAPES.loose.slice() });

export function holdCarton(rig: Rig, size: Size, isOpen: boolean): CartonHold {
  const [light, heavy] = (isOpen ? OPEN : CLOSED).map((style) => holdWith(rig, style, size, isOpen)) as [Hold, Hold];
  return {
    at(weight, into) {
      into.wrist.lerpVectors(light.wrist, heavy.wrist, weight);
      into.fingers.lerpVectors(light.fingers, heavy.fingers, weight).normalize();
      into.palm.lerpVectors(light.palm, heavy.palm, weight).normalize();
      mixShapes(light.shape, heavy.shape, weight, into.shape);
      return into;
    },
  };
}

/** A fist around each of the two grips of a tray, which stand up from its sides: src/render/goods/tray.ts. */
export function holdTray(rig: Rig, { w }: Size): CartonHold {
  const GRIP = { x: w / 2 - 0.0045, y: 0.096, thick: 0.0075, tall: 0.009 };
  const fingers = new Vector3(0.30, -0.42, -0.86).normalize();
  const palm = new Vector3(-0.62, -0.78, 0);
  palm.addScaledVector(fingers, -palm.dot(fingers)).normalize();
  const back = palm.clone().negate();
  const hand = turnTo(back.clone().cross(fingers.clone().negate()), back);
  // The bar lies across the roots of the fingers.
  const wrist = new Vector3(GRIP.x, GRIP.y, 0.01).sub(new Vector3(0.0, -0.0225, -0.084).applyQuaternion(hand));
  const bar = distanceTo(bodyInHand({ at: new Vector3(GRIP.x, GRIP.y, 0), turn: new Quaternion(), half: new Vector3(GRIP.thick, GRIP.tall, 0.082) }, wrist, hand));
  const closed = shapeOf({ index: [-3, 68, 84, 44], middle: [0, 70, 86, 44], ring: [2, 72, 86, 44], little: [6, 74, 84, 44], thumb: [30, 10, 30, 30, 34], cup: 7 });
  const held: Hold = { wrist, fingers, palm, shape: closeOn(rig, SHAPES.open, closed, bar) };
  return {
    at(_, into) {
      into.wrist.copy(held.wrist);
      into.fingers.copy(held.fingers);
      into.palm.copy(held.palm);
      into.shape.set(held.shape);
      return into;
    },
  };
}

/**
 * Flat cartons under the left arm: the hand lies on the outermost near the upper edge, and the thumb goes over that edge,
 * down behind a few of them and onto the edges of many. x is to the back, y away from the hip, z down.
 */
const OVER = { x: -0.1, z: -0.255, fingers: new Vector3(-0.72, 0, 0.69).normalize(), closed: but(SHAPES.flat, { index: [-3, 16, 22, 12], middle: [0, 18, 22, 12], ring: [2, 20, 24, 14], little: [6, 24, 24, 14], thumb: [20, -30, 30, 14, 18] }) };
/** So thick a thumb reaches round, in metres; and how far it lies on what is thicker. */
const [ROUND, ONTO] = [0.03, 0.036];

/** For so many of them: the middle of the palm above the outermost, and the hand. */
export function createOverCards(rig: Rig): (count: number) => { at: Vector3; fingers: Vector3; palm: Vector3; shape: Shape } {
  const found = new Map<number, ReturnType<ReturnType<typeof createOverCards>>>();
  return (count) => {
    const known = found.get(count);
    if (known) return known;
    const { x, z, fingers, closed } = OVER;
    const thick = count * FLAT.d;
    const palm = new Vector3(0, -1, 0);
    // The hands are worked out as right ones: back and front change places.
    const ahead = fingers.clone().setX(-fingers.x);
    const hand = turnTo(new Vector3(0, 1, 0).cross(ahead.clone().negate()), new Vector3(0, 1, 0));
    const wrist = new Vector3(-x, thick + 0.001, z).sub(PALM.clone().applyQuaternion(hand));
    const inHand = (place: Vector3) => place.sub(wrist).applyQuaternion(hand.clone().invert());
    const stack = distanceTo(bodyInHand({ at: new Vector3(0, thick / 2, 0), turn: new Quaternion(), half: new Vector3(FLAT.w / 2, thick / 2, FLAT.h / 2) }, wrist, hand));
    const shape = closeOn(rig, SHAPES.open, closed, stack);
    const top = -FLAT.h / 2;
    thumbTo(rig, shape, inHand(thick <= ROUND ? new Vector3(-x + 0.03, 0, top + 0.012) : new Vector3(-x + 0.03, thick - ONTO, top)), stack);
    const next = { at: new Vector3(x, 0.001, z), fingers, palm, shape };
    found.set(count, next);
    return next;
  };
}
