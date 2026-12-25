/**
 * Every way a hand here holds something, or nothing.
 *
 * A grip is where a thing lies in the hand and two poses: open, as the hand arrives, and shut. Where
 * a thing is solid, `shut` is closed far too much on purpose, and `closeRound` (closing.ts) stops each
 * joint where skin meets metal, so one grip fits an 8 mm spanner and a 19.
 *
 * The thing brings a node `grip:…`: its origin is the spot that lies against the palm or the finger
 * tips, +y points out of the palm, −z to the knuckles. `at`, `out` and `aim` say where that node goes,
 * in centimetres in front of a right wrist, fingers towards −z, the back of the hand up, the thumb at
 * −x. For a left hand everything is mirrored.
 */
import { FINGERS } from './pose.ts';
import type { Bend, Finger, Pose, Thumb } from './pose.ts';

type Triple = readonly [number, number, number];

export interface Grip {
  readonly at: Triple;
  /** Where the +y of the thing's `grip:` looks. */
  readonly out: Triple;
  /** Where its −z looks. */
  readonly aim: Triple;
  readonly open: Pose;
  readonly shut: Pose;
  /** Fingers that wrap round the thing until they touch. Those in neither list go all the way to `shut`. */
  readonly round: readonly Finger[];
  /** Fingers that touch it with the pad of the tip, near where `shut` has them. */
  readonly tips: readonly Finger[];
  /** Fingers that must touch, or the thing would fall. */
  readonly holds: readonly Finger[];
  /** It has a working end, which stays on the side of the thumb whichever hand has it. */
  readonly ended?: boolean;
}

// --- thumbs ----------------------------------------------------------------------------------------------

const thumb = (to: Triple, back: Triple, middle: number, tip: number): Thumb => ({ to, back, middle, tip });
/** Out at the side, ready for anything. */
const WIDE = thumb([-0.80, -0.28, -0.53], [-0.50, 0.84, 0.18], 4, 4);
/** Beside the hand, asleep. */
const LOOSE = thumb([-0.60, -0.30, -0.74], [-0.52, 0.72, 0.42], 10, 14);
/** Opposite the fingers, as far as it goes: for things as thick as a wrist down to nothing. */
const OPPOSITE = thumb([-0.40, -0.72, -0.57], [-0.86, 0.10, 0.50], 34, 48);
/** Its pad against the pad of the first finger. */
const PINCHING = thumb([-0.36, -0.66, -0.66], [-0.72, -0.25, 0.64], 20, 10);
const FACING = thumb([-0.62, -0.62, -0.48], [-0.74, 0.55, 0.38], 0, 2);
/** Along a handle, pressing on it. */
const ALONG = thumb([-0.34, -0.42, -0.84], [-0.62, 0.55, 0.56], 40, 40);
const ABOVE = thumb([-0.66, -0.16, -0.73], [-0.50, 0.80, 0.34], 2, 4);

// --- fingers ---------------------------------------------------------------------------------------------

type Four = Pick<Pose, 'index' | 'middle' | 'ring' | 'little'>;

/** Four fingers bent alike, the little one a bit more, spread by `apart` degrees from the middle one. */
function four(knuckle: number, middle: number, tip: number, apart: number, more = 3): Four {
  const bend = (k: number, aside: number): Bend => [knuckle + more * k, middle + more * k, tip + more * 0.4 * k, aside];
  return { index: bend(0, -apart), middle: bend(0.6, -0.15 * apart), ring: bend(1.3, 0.75 * apart), little: bend(2, 1.7 * apart) };
}

/** Closed through anything. */
const THROUGH = four(96, 108, 72, 1.5);
const ARRIVING = four(20, 30, 14, 5);

const ALL: readonly Finger[] = FINGERS;
const FOUR: readonly Finger[] = ['index', 'middle', 'ring', 'little'];
const THUMB: readonly Finger[] = ['thumb'];
const PINCH: readonly Finger[] = ['thumb', 'index'];
const TRIPOD: readonly Finger[] = ['thumb', 'index', 'middle'];

/** A handle that runs across the roots of the fingers, a little slanting as it does in any fist. */
const ACROSS = { at: [-0.7, -2.15, -8.5], out: [0.05, -0.93, -0.36], aim: [0.33, 0.33, -0.88], round: FOUR, tips: THUMB, ended: true } as const;

export const GRIPS = {
  /** Nothing to do. */
  rest: {
    at: [0, -2.4, -6], out: [0, -1, 0], aim: [0, 0, -1], round: [], tips: [], holds: [],
    open: { ...four(17, 24, 12, 4, 5), thumb: LOOSE },
    shut: { ...four(34, 46, 24, 2, 5), thumb: thumb([-0.55, -0.40, -0.73], [-0.60, 0.62, 0.50], 14, 20) },
  },
  /** Ring spanner: a fist with the thumb along the handle, that pulls. */
  spanner: { ...ACROSS, holds: ALL, open: { ...ARRIVING, thumb: ABOVE }, shut: { ...THROUGH, thumb: ALONG } },
  /** The same with the thumb on the back of the head, to feel the teeth. */
  ratchet: {
    ...ACROSS, holds: ALL, open: { ...four(24, 34, 16, 4), thumb: WIDE },
    shut: { ...THROUGH, thumb: thumb([-0.50, -0.42, -0.75], [-0.62, 0.55, 0.56], 32, 36) },
  },
  /** The end of the handle in the hollow of the palm, two fingers and the thumb do the turning. */
  screwdriver: {
    at: [0.5, -2.7, -5.4], out: [0.12, -0.96, 0.24], aim: [-0.46, -0.28, -0.84], round: FOUR, tips: THUMB, holds: TRIPOD,
    open: { ...four(34, 28, 14, 5), thumb: FACING }, shut: { ...four(84, 70, 52, -1), thumb: OPPOSITE },
  },
  pliers: {
    ended: true, at: [-0.4, -2.2, -7.2], out: [0.05, -0.97, -0.24], aim: [0.36, 0.22, -0.91], round: FOUR, tips: THUMB, holds: ['index', 'middle', 'ring', 'thumb'],
    open: { ...four(26, 32, 16, 4), thumb: WIDE }, shut: { ...THROUGH, thumb: OPPOSITE },
  },
  /** The rod that listens to engines: its shaft between thumb and two fingers, the others only near it. */
  rod: {
    ended: true, at: [-2.3, -4.2, -9.9], out: [-0.10, -0.78, 0.62], aim: [0.10, -0.60, -0.79], round: FOUR, tips: THUMB, holds: TRIPOD,
    open: { ...four(42, 30, 16, 5), thumb: FACING }, shut: { ...four(74, 74, 50, 0, 6), thumb: thumb([-0.46, -0.70, -0.55], [-0.84, 0.20, 0.50], 26, 34) },
  },
  /** Hand lamp, bottle neck, hammer: a round handle in a full fist, the thumb across the fingers. */
  lamp: { ...ACROSS, holds: ALL, open: { ...four(24, 34, 18, 5), thumb: FACING }, shut: { ...THROUGH, thumb: OPPOSITE } },
  /** A ball of cloth under four finger tips. */
  rag: {
    ended: true, at: [-0.6, -2.7, -8.6], out: [0, -0.98, -0.2], aim: [0, 0.2, -0.98], round: FOUR, tips: THUMB, holds: ['middle', 'ring'],
    open: { ...four(18, 24, 12, 7), thumb: WIDE }, shut: { ...four(66, 62, 34, 3), thumb: thumb([-0.52, -0.58, -0.62], [-0.76, 0.42, 0.50], 24, 30) },
  },
  /** As thick as an arm. */
  bottle: {
    ended: true, at: [-0.9, -2.35, -7.6], out: [-0.10, -0.98, -0.18], aim: [0.18, 0.16, -0.97], round: FOUR, tips: THUMB, holds: ['thumb', 'index', 'middle', 'ring'],
    open: { ...four(16, 22, 14, 6), thumb: FACING }, shut: { ...four(88, 84, 58, 2), thumb: OPPOSITE },
  },
  /** Tea is hot: by the rim, with three finger tips, the little finger well away from it. */
  tea: {
    at: [-2.6, -6.6, -11.6], out: [0.10, -0.42, -0.90], aim: [-0.05, -0.91, 0.42], round: [], tips: TRIPOD, holds: TRIPOD,
    open: { index: [40, 32, 16, -7], middle: [44, 34, 18, -2], ring: [46, 44, 24, 5], little: [30, 34, 18, 12], thumb: FACING },
    shut: { index: [46, 40, 20, -4], middle: [50, 42, 22, 0], ring: [56, 60, 32, 5], little: [36, 44, 24, 13], thumb: PINCHING },
  },
  /** One nut, one screw, a pinch of anything. */
  nut: {
    at: [-3.0, -6.9, -11.0], out: [-0.30, 0.25, -0.87], aim: [0.60, 0.80, 0.02], round: [], tips: PINCH, holds: PINCH,
    open: { index: [46, 34, 14, -5], middle: [48, 50, 26, 0], ring: [50, 60, 32, 5], little: [48, 62, 34, 11], thumb: FACING },
    shut: { index: [52, 44, 18, -5], middle: [60, 66, 36, 0], ring: [60, 76, 42, 5], little: [56, 76, 42, 11], thumb: PINCHING },
  },
  /** One of two hands under something heavy. */
  heavy: {
    at: [-0.2, -2.75, -6.6], out: [0, -1, 0], aim: [0, 0, -1], round: FOUR, tips: THUMB, holds: ['middle', 'ring'],
    open: { ...four(4, 10, 6, 9), thumb: WIDE }, shut: { ...four(74, 70, 44, 6), thumb: thumb([-0.60, -0.62, -0.50], [-0.72, 0.50, 0.42], 26, 30) },
  },
  /** Round a hose, the thumb pushing it off its pipe. */
  hose: {
    ...ACROSS, holds: ALL, open: { ...four(22, 32, 16, 4), thumb: ABOVE },
    shut: { ...THROUGH, thumb: thumb([-0.44, -0.46, -0.77], [-0.66, 0.50, 0.56], 34, 40) },
  },
  /** How tight is a belt: the thumb pushes, the fist behind it is loose. `at` is under its tip. */
  belt: {
    at: [-7.5, -6.6, -9.7], out: [0.22, -0.95, 0.22], aim: [-0.50, -0.46, -0.73], round: [], tips: THUMB, holds: THUMB,
    open: { ...four(48, 58, 30, 1, 4), thumb: thumb([-0.60, -0.34, -0.72], [-0.34, 0.86, -0.12], -4, -8) },
    shut: { ...four(62, 74, 40, 0, 4), thumb: thumb([-0.50, -0.46, -0.73], [-0.30, 0.86, -0.34], 4, -14) },
  },
  /** Is it still warm? Fingers together, not quite straight, the palm ahead of them. */
  warmth: {
    at: [0, -2.6, -8.2], out: [0, -1, 0], aim: [0, 0, -1], round: [], tips: [], holds: [],
    open: { ...four(-4, 6, 2, 5), thumb: thumb([-0.76, -0.12, -0.64], [-0.36, 0.92, 0.14], 2, -4) },
    shut: { ...four(4, 9, 5, 1.5), thumb: thumb([-0.66, -0.16, -0.73], [-0.40, 0.89, 0.20], 4, -2) },
  },
  point: {
    at: [-3.3, -0.4, -19.8], out: [0, 0, -1], aim: [0, 1, 0], round: [], tips: [], holds: ['index'],
    open: { index: [10, 14, 6, -2], middle: [46, 60, 32, 0], ring: [54, 68, 36, 3], little: [56, 70, 36, 7], thumb: LOOSE },
    shut: { index: [3, 5, 3, 1], middle: [72, 88, 50, -1], ring: [78, 92, 54, 2], little: [78, 90, 54, 5], thumb: thumb([-0.36, -0.60, -0.71], [-0.80, 0.24, 0.55], 26, 34) },
  },
  /** A switch, a button. The last joint gives way a little. */
  press: {
    at: [-3.5, -2.6, -19.2], out: [0, -0.5, -0.86], aim: [0, 0.86, -0.5], round: [], tips: [], holds: ['index'],
    open: { index: [14, 20, 6, -2], middle: [44, 58, 32, 0], ring: [52, 66, 36, 3], little: [54, 68, 36, 7], thumb: LOOSE },
    shut: { index: [17, 13, -11, 0], middle: [60, 76, 42, 0], ring: [66, 82, 46, 3], little: [68, 82, 46, 6], thumb: thumb([-0.42, -0.52, -0.74], [-0.74, 0.40, 0.54], 20, 24) },
  },
  /** Offered to somebody. */
  shake: {
    at: [-0.6, -2.4, -6.8], out: [0, -1, 0], aim: [0, 0, -1], round: [], tips: [], holds: [],
    open: { ...four(9, 14, 7, 3), thumb: thumb([-0.76, 0.04, -0.65], [-0.18, 0.96, 0.18], 4, -2) },
    shut: { ...four(46, 34, 18, 0), thumb: thumb([-0.58, -0.40, -0.71], [-0.58, 0.68, 0.45], 14, 16) },
  },
  /** As one writes. */
  chalk: {
    at: [-2.9, -7.15, -11.2], out: [-0.24, -0.52, -0.82], aim: [0.30, 0.76, -0.57], round: [], tips: TRIPOD, holds: TRIPOD,
    open: { index: [46, 34, 14, -4], middle: [50, 42, 22, 0], ring: [56, 58, 30, 4], little: [58, 62, 32, 8], thumb: FACING },
    shut: { index: [54, 36, 18, -4], middle: [60, 52, 28, -3], ring: [68, 78, 44, 2], little: [68, 84, 46, 6], thumb: PINCHING },
  },
  /** A key: flat between the thumb and the side of the first finger. */
  key: {
    at: [-4.7, -2.6, -11.6], out: [-0.74, -0.62, -0.25], aim: [0.10, 0.27, -0.96], round: [], tips: THUMB, holds: ['thumb'],
    open: { index: [44, 62, 30, 0], middle: [54, 72, 38, 0], ring: [60, 78, 42, 2], little: [62, 78, 42, 5], thumb: ABOVE },
    shut: { index: [54, 78, 38, 2], middle: [64, 86, 46, 0], ring: [68, 88, 48, 2], little: [68, 86, 48, 5], thumb: thumb([-0.36, -0.44, -0.82], [-0.66, 0.52, 0.54], 26, 30) },
  },
} as const satisfies Record<string, Grip>;

export type GripName = keyof typeof GRIPS;
export const GRIP_NAMES = Object.keys(GRIPS) as readonly GripName[];

/** The lid of a jar: the palm over it, all five finger tips round its rim. Not among the others, because no thing of the packs is held like that. */
export const CAPPING: Grip = {
  at: [-1.2, -5.8, -9.8], out: [0, -1, 0], aim: [0, 0, -1], round: [], tips: ALL, holds: TRIPOD,
  open: { ...four(16, 34, 20, 10, 2), thumb: FACING }, shut: { ...four(38, 50, 30, 8, 2), thumb: thumb([-0.46, -0.70, -0.55], [-0.80, 0.30, 0.52], 16, 22) },
};
