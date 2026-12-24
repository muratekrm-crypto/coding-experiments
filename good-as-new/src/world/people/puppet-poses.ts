/**
 * What people do with their hands and backs while they stand, sit and walk. A pose says where a hand
 * lies on the body, not how the arm is bent: so it fits the belly of one and the long arms of another.
 *
 * Trunk, neck and head are told in degrees and come on top of what walking does to them: x looks up,
 * y turns to his left, z leans to his left. Whatever is said for one arm in `both` counts for both.
 */
import type { Turn } from './puppet-rig.ts';

/** Curl of thumb, index, middle and the last two fingers in degrees, first joint and second, and how far they spread. */
export type Grip = readonly [thumb: Two, index: Two, middle: Two, ring: Two, spread?: number];
type Two = readonly [number, number];

export const GRIPS = {
  rest: [[0, 0], [0, 0], [0, 0], [0, 0]],
  flat: [[-8, -6], [-14, -14], [-19, -18], [-20, -20]],
  open: [[-22, -10], [-18, -16], [-22, -20], [-20, -20], 7],
  soft: [[4, 6], [10, 10], [12, 14], [14, 16]],
  hold: [[14, 22], [34, 34], [36, 38], [36, 40]],
  fist: [[24, 40], [66, 74], [68, 78], [66, 80]],
  point: [[22, 40], [-12, -12], [64, 74], [66, 78]],
  pinch: [[16, 26], [34, 24], [30, 26], [18, 18]],
  brim: [[6, 14], [30, 26], [34, 30], [38, 34], 3],
  thumb: [[-34, -18], [66, 74], [68, 78], [66, 80]],
} as const satisfies Record<string, Grip>;
export type GripName = keyof typeof GRIPS;

/**
 * Centimetres and directions as [out, up, front]: out is away from the middle of the body on the
 * side of that arm, front is in front of whatever he wears there.
 */
type Out = readonly [out: number, up: number, front: number];

export interface ArmGoal {
  /** What the place is measured from. `side` measures `out` from the outside of the body, `back` counts backwards. */
  from: 'hips' | 'waist' | 'chest' | 'neck' | 'head' | 'knee' | 'side' | 'back';
  /** Where the middle of the palm is. */
  at: Out;
  /** Which way fingers, palm and elbow point. */
  fingers: Out;
  palm: Out;
  elbow: Out;
  grip?: GripName;
  /** It goes on: to here and back again, and how many poses that takes. */
  to?: Out;
  every?: number;
}

export interface Pose {
  waist?: Turn;
  chest?: Turn;
  neck?: Turn;
  head?: Turn;
  /** Centimetres that both shoulders are pulled up, and forward. */
  shoulders?: readonly [up: number, front: number];
  both?: ArmGoal;
  r?: ArmGoal;
  l?: ArmGoal;
  /** Trunk and head go along with an arm that moves, by this much. */
  along?: number;
}

export const POSES = {
  /** The hat, a bag, a cap: whatever one would rather hold than have nothing to do with one's hands. */
  before_me: {
    r: { from: 'hips', at: [3.5, 9, 6], fingers: [-0.75, -0.35, 0.55], palm: [-0.45, 0.2, -0.85], elbow: [1, -0.5, -0.5], grip: 'pinch' },
    l: { from: 'hips', at: [3.0, 7.5, 6.5], fingers: [-0.75, -0.3, 0.55], palm: [-0.45, 0.2, -0.85], elbow: [1, -0.5, -0.5], grip: 'pinch' },
  },
  /** The brim of a hat in both hands, crown outwards. The hat hangs on the right one. */
  hat: {
    r: { from: 'hips', at: [12.5, 7, 8], fingers: [-0.06, -1, 0.12], palm: [0, -0.1, -1], elbow: [0.7, -0.9, -0.6], grip: 'flat' },
    l: { from: 'hips', at: [12.5, 7, 8], fingers: [-0.06, -1, 0.12], palm: [0, -0.1, -1], elbow: [0.7, -0.9, -0.6], grip: 'flat' },
  },
  /** The same hat, and somebody who means it: thumbs before the brim, fingers behind it. */
  brim: {
    r: { from: 'hips', at: [15.2, 9.5, 6.0], fingers: [-0.30, -0.80, 0.40], palm: [-0.92, 0.1, -0.25], elbow: [0.2, -0.9, -1], grip: 'brim' },
    l: { from: 'hips', at: [15.2, 9.5, 6.0], fingers: [-0.30, -0.80, 0.40], palm: [-0.92, 0.1, -0.25], elbow: [0.2, -0.9, -1], grip: 'brim' },
  },
  /** A cap by its two ends, turned round and round. */
  cap: {
    r: { from: 'hips', at: [8.6, 7, 7], fingers: [-0.06, -1, 0.12], palm: [0, -0.1, -1], elbow: [0.8, -0.8, -0.6], grip: 'flat' },
    l: { from: 'hips', at: [8.6, 7, 7], fingers: [-0.06, -1, 0.12], palm: [0, -0.1, -1], elbow: [0.8, -0.8, -0.6], grip: 'flat' }, head: [-4, 0, 0],
  },
  akimbo: {
    both: { from: 'side', at: [1.6, 13, 1], fingers: [-0.35, -0.45, 0.9], palm: [-1, 0.0, -0.3], elbow: [1, 0.05, -0.55], grip: 'soft' }, chest: [4, 0, 0],
  },
  one_hip: {
    r: { from: 'side', at: [1.6, 13, 1], fingers: [-0.35, -0.45, 0.9], palm: [-1, 0.0, -0.3], elbow: [1, 0.05, -0.55], grip: 'soft' }, waist: [0, 0, 2],
  },
  crossed: {
    r: { from: 'chest', at: [-8.5, -13, 4.5], fingers: [-1, 0.32, 0.05], palm: [0, -0.2, -1], elbow: [0.75, -1, 0.35], grip: 'soft' },
    l: { from: 'chest', at: [-6.0, -9.5, 2.5], fingers: [-1, 0.15, -0.25], palm: [0, 0, -1], elbow: [0.75, -1, 0.35], grip: 'soft' },
    shoulders: [0.6, 1.2],
  },
  behind: {
    r: { from: 'back', at: [-1, 0, 2.2], fingers: [-0.8, -0.6, -0.1], palm: [0, 0, 1], elbow: [1, 0.1, -0.5], grip: 'soft' },
    l: { from: 'back', at: [1, 0, 5.2], fingers: [-0.9, -0.3, -0.1], palm: [0, 0.2, 1], elbow: [1, 0.1, -0.5], grip: 'hold' }, chest: [4, 0, 0],
  },
  pockets: {
    both: { from: 'side', at: [-2.0, -3, 3.5], fingers: [-0.15, -1, 0.25], palm: [-1, 0, -0.15], elbow: [0.9, 0, -0.9], grip: 'soft' }, shoulders: [1.0, 0.8],
  },
  /** One of them only: the other hangs. */
  pocket: {
    r: { from: 'side', at: [-3.4, -4, 3.5], fingers: [-0.2, -1, 0.2], palm: [-1, 0, -0.15], elbow: [0.9, 0, -0.9], grip: 'soft' }, shoulders: [0.4, 0.4],
  },
  /** Holding the other elbow. */
  elbow: {
    r: { from: 'waist', at: [-13, 5, 4], fingers: [-1, 0.12, -0.2], palm: [0, 0, -1], elbow: [0.8, -1, 0.1], grip: 'soft' },
    l: { from: 'side', at: [3, -9, 5], fingers: [0.05, -1, 0.15], palm: [-1, 0, -0.1], elbow: [0.6, 0, -1], grip: 'soft' }, chest: [-2, 0, 0],
  },
  /** Thumbs behind the straps of the overalls. */
  straps: {
    both: { from: 'chest', at: [9.5, -5, 3.2], fingers: [-0.75, 0.55, 0.1], palm: [0, 0, -1], elbow: [0.9, -1, 0.1], grip: 'hold' }, chest: [3, 0, 0], shoulders: [0.5, 0],
  },
  heart: {
    r: { from: 'chest', at: [-3.5, -4, 1.4], fingers: [-0.9, 0.45, 0.05], palm: [0, 0, -1], elbow: [0.9, -0.9, 0.3], grip: 'flat' }, chest: [-5, 0, 0], head: [-6, 0, -3],
  },
  chin: {
    r: { from: 'head', at: [1.5, -11, 8], fingers: [-0.5, 0.85, -0.1], palm: [-0.3, 0.1, -0.95], elbow: [0.5, -1, 0.35], grip: 'pinch' },
    l: { from: 'chest', at: [-7, -14, 3.5], fingers: [-1, 0.1, 0.1], palm: [0, 0.6, -0.8], elbow: [0.8, -1, 0.1], grip: 'soft' }, head: [-3, 4, -4], neck: [-3, 0, 0],
  },
  shrug: {
    both: { from: 'waist', at: [27, 14, 14], fingers: [0.75, 0.15, 0.75], palm: [-0.1, 1, 0.25], elbow: [0.45, -1, -0.5], grip: 'open' },
    shoulders: [4.5, 0.5], head: [2, 0, 9], neck: [2, 0, 3],
  },
  offer: {
    r: { from: 'waist', at: [9, 14, 30], fingers: [-0.1, 0.1, 1], palm: [-0.35, 1, 0], elbow: [0.35, -1, -0.4], grip: 'soft' }, waist: [-5, 5, 0], head: [4, 0, 0],
  },
  point: {
    r: { from: 'chest', at: [14, -3, 38], fingers: [0.05, 0.05, 1], palm: [-0.6, -0.8, 0], elbow: [0.7, -1, -0.2], grip: 'point' }, chest: [0, 9, 0],
  },
  wave: {
    r: { from: 'head', at: [22, 0, 12], fingers: [0.28, 1, 0], palm: [0, 0, 1], elbow: [0.8, -1, -0.1], grip: 'open', to: [30, -2, 12], every: 7 }, chest: [2, 0, -3], along: 0.3,
  },
  brow: {
    r: { from: 'head', at: [1, 6.5, 2.2], fingers: [-0.95, 0.25, 0], palm: [0, -0.1, -1], elbow: [0.9, -0.5, 0.6], grip: 'soft', to: [-4, 6.5, 2.0], every: 14 }, head: [-9, 0, 0],
  },
  neck_rub: {
    l: { from: 'neck', at: [3.5, 1, -19], fingers: [-0.8, 0.1, -0.5], palm: [-0.2, 0.1, 1], elbow: [0.9, 0.55, 0.5], grip: 'soft', to: [1.5, 1.5, -19], every: 10 }, head: [-8, -8, 5],
  },
  pleading: {
    r: { from: 'chest', at: [2.0, -11, 15], fingers: [-0.45, 0.85, 0.35], palm: [-1, -0.3, 0], elbow: [0.7, -1, -0.2], grip: 'soft', to: [2.0, -14, 17], every: 9 },
    l: { from: 'chest', at: [1.5, -12, 14], fingers: [-0.45, 0.85, 0.35], palm: [-1, -0.3, 0], elbow: [0.7, -1, -0.2], grip: 'soft', to: [1.5, -15, 16], every: 9 }, waist: [-6, 0, 0], head: [6, 0, 5],
  },
  threaten: {
    r: { from: 'head', at: [13, -6, 24], fingers: [0.05, 1, 0.1], palm: [-0.5, 0, 1], elbow: [0.8, -1, -0.1], grip: 'point', to: [12, -10, 29], every: 6 }, waist: [-9, 0, 0], head: [7, 0, 0], along: 0.8,
  },
  belly: {
    both: { from: 'waist', at: [4.5, -1, 1.2], fingers: [-0.95, -0.15, 0.1], palm: [0, 0.1, -1], elbow: [1, -0.6, -0.3], grip: 'soft' }, chest: [5, 0, 0],
  },
  /** For somebody who sits: `hands` of the movement mixes it in by itself. */
  on_knees: {
    both: { from: 'knee', at: [0.5, 1.5, -6], fingers: [-0.18, -0.35, 1], palm: [0, -1, -0.25], elbow: [1, 0.1, -0.5], grip: 'soft' },
  },
  /** Leaning over an open bonnet. */
  engine: {
    r: { from: 'waist', at: [11, 8, 42], fingers: [-0.1, -0.45, 1], palm: [-0.35, -1, -0.2], elbow: [0.8, -0.8, -0.2], grip: 'soft', to: [7, 5, 40], every: 17 },
    l: { from: 'waist', at: [15, 10, 32], fingers: [-0.2, -0.35, 1], palm: [0, -1, -0.2], elbow: [0.9, -0.6, -0.3], grip: 'soft' }, waist: [-24, 0, 0], chest: [-14, 0, 0], neck: [-6, 0, 0],
  },
  tray: {
    l: { from: 'chest', at: [9, -8, 25], fingers: [0.1, 0.1, 1], palm: [0, 1, 0], elbow: [0.3, -1, -0.3], grip: 'flat' }, chest: [2, 0, 0],
  },
  carry: {
    both: { from: 'waist', at: [11, 8, 20], fingers: [-0.4, 0.1, 0.9], palm: [-0.55, 0.85, -0.2], elbow: [0.9, -0.9, -0.5], grip: 'hold' }, waist: [4, 0, 0],
  },
  /** A glass by its waist, upright, where one can watch what is in it. */
  tea: {
    r: { from: 'chest', at: [7, -14, 17], fingers: [-0.62, 0.05, 0.78], palm: [-0.78, 0, -0.62], elbow: [0.8, -1, -0.3], grip: 'hold' }, head: [-3, -3, 0],
  },
  /** Date, time, weather: the book lies in the left hand, the pencil is in the right one. */
  notes: {
    l: { from: 'chest', at: [3, -17, 17], fingers: [-0.55, 0.12, 0.8], palm: [-0.1, 1, -0.2], elbow: [0.6, -1, -0.4], grip: 'soft' },
    r: { from: 'chest', at: [3, -8, 18], fingers: [-0.5, -0.55, 0.65], palm: [-0.55, -0.6, -0.55], elbow: [0.9, -0.8, -0.2], grip: 'pinch', to: [1, -8, 18], every: 9 }, neck: [-6, 3, 0], head: [-12, 4, 0],
  },
  /** On whatever is there: the elbow finds a roof, a door, a counter, and the hip goes the other way. */
  lean: {
    l: { from: 'side', at: [17, 18, 3], fingers: [-0.2, 0.1, 1], palm: [0, -1, 0], elbow: [1, 0.2, -0.3], grip: 'soft' }, waist: [0, 0, 9], chest: [0, 0, 4], head: [2, 0, -9],
  },
  slump: { waist: [-6, 0, 0], chest: [-12, 0, 0], neck: [-9, 0, 0], head: [-5, 0, 0], shoulders: [-1.6, 2.5] },
  proud: { waist: [2, 0, 0], chest: [6, 0, 0], neck: [2, 0, 0], shoulders: [0.4, -1.5] },
  nod: { head: [-9, 0, 0] },
  shake: { head: [0, 14, 0] },
} as const satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;
