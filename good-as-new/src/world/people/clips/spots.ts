/**
 * Where hands go. A spot is told from the body ("in front of the chest, palm up") or from the world
 * ("on the wing"), never by how an arm is bent: so it fits short arms, long ones and bellies.
 *
 * Centimetres and directions are [out, up, front] as in `puppet-poses.ts`: `out` is away from the
 * middle of the body on the side of that hand, so every spot works for both hands.
 */
import type { Vector3 } from 'three';
import { GRIPS } from '../puppet-poses.ts';
import type { ArmGoal, Grip } from '../puppet-poses.ts';
import type { Side } from '../puppet-rig.ts';

export type Out = readonly [out: number, up: number, front: number];

/** What hands do that signs need and nobody else: more of the same as in `puppet-poses.ts`. */
const MORE = {
  /** With the thumb across the fingers: if it stands off, somebody seems to point at something. */
  fist: [[42, 80], [66, 74], [68, 78], [66, 80]],
  /** Behind an ear, or for shells. */
  cup: [[6, 10], [22, 22], [24, 24], [26, 26]],
  /** A key between the thumb and the side of the first finger. */
  key: [[20, 24], [58, 62], [66, 74], [66, 78]],
  /** Fingertips together, for "listen, it is like this". */
  bunch: [[20, 30], [38, 22], [36, 20], [32, 22]],
  /** A thin hot glass, held by its rim. */
  glass: [[16, 18], [30, 30], [28, 30], [6, 12]],
  /** Something bursts. */
  burst: [[-34, -16], [-26, -22], [-28, -26], [-26, -26], 13],
  /** Two fingers up, the others under the thumb. */
  two: [[30, 44], [-12, -12], [-14, -12], [66, 78], 9],
  /** Fingers that lie on something, a little apart: one can count them. */
  laid: [[-14, -4], [2, 6], [4, 8], [6, 10], 5],
  claw: [[-10, 34], [-6, 52], [-6, 54], [-4, 52], 9],
} as const satisfies Readonly<Record<string, Grip>>;
export const HANDS = { ...GRIPS, ...MORE } as const satisfies Readonly<Record<string, Grip>>;
export type HandShape = keyof typeof HANDS;

/** Somewhere on or in front of him. */
export interface Spot extends Pick<ArmGoal, 'from' | 'at' | 'fingers' | 'palm' | 'elbow'> {
  readonly grip?: HandShape;
}
/** Somewhere in the world. The body goes along if the arm is too short. */
export interface Touch {
  readonly on: Vector3 | (() => Vector3);
  /** As seen from him. Left out: fingers forward, palm down. */
  readonly fingers?: Out;
  readonly palm?: Out;
  readonly elbow?: Out;
  readonly grip?: HandShape;
}
export type Where = Spot | Touch;

const spot = (from: Spot['from'], at: Out, fingers: Out, palm: Out, elbow: Out = [0.6, -1, -0.3], grip: HandShape = 'soft'): Spot => ({ from, at, fingers, palm, elbow, grip });

export const SPOTS = {
  // ---- On himself
  side: spot('side', [3.5, -9, 2], [0, -1, 0.12], [-1, 0, -0.1], [0.5, 0, -1], 'rest'),
  belly: spot('waist', [4, -1, 1.4], [-0.95, -0.15, 0.1], [0, 0.1, -1], [1, -0.6, -0.3]),
  heart: spot('chest', [-3.5, -4, 1.6], [-0.9, 0.45, 0.05], [0, 0, -1], [0.9, -0.9, 0.3], 'flat'),
  hip: spot('side', [1.6, 13, 1], [-0.35, -0.45, 0.9], [-1, 0, -0.3], [1, 0.05, -0.55]),
  pocket: spot('side', [-2.6, -4, 3.6], [-0.15, -1, 0.25], [-1, 0, -0.15], [0.9, 0, -0.9]),
  /** The pocket of a shirt or a waistcoat, where pencils live. */
  breast_pocket: spot('chest', [-1, -4, 2.2], [-0.75, 0.55, 0], [0, 0, -1], [0.9, -0.9, 0.2], 'pinch'),
  collar: spot('neck', [1.5, -4.5, 9.5], [-0.7, 0.7, -0.05], [0, -0.1, -1], [0.8, -1, 0.3], 'pinch'),
  throat: spot('neck', [2, 0, 8], [-0.75, 0.5, -0.35], [-0.2, 0, -1], [0.8, -1, 0.3]),
  /** A flat hand over the ear, and a hand behind it that makes the ear bigger. */
  ear: spot('head', [11.2, 1.5, -11.5], [-0.1, 1, -0.32], [-1, 0, 0.05], [1, 0, 0.35], 'flat'),
  /** One finger that says: this one here has heard it. */
  at_ear: spot('head', [23, 2, -5], [-0.95, 0.12, -0.28], [0, -1, 0.1], [1, -0.5, 0.2], 'point'),
  behind_ear: spot('head', [12.6, 1.5, -13.5], [0.16, 0.96, 0.1], [-0.42, 0, 1], [1, -0.25, 0.05], 'cup'),
  brow: spot('head', [4, 7, 3.4], [-0.95, 0.25, 0.1], [0, -0.35, -1], [0.95, -0.3, 0.5]),
  nose: spot('head', [1, 0, 7.5], [-0.45, 0.85, -0.2], [-0.35, 0, -0.9], [0.6, -1, 0.3], 'pinch'),
  mouth: spot('head', [1.5, -8, 6.5], [-0.65, 0.65, -0.25], [-0.2, 0.05, -1], [0.7, -1, 0.35], 'pinch'),
  chin: spot('head', [1.5, -11, 7.6], [-0.5, 0.85, -0.1], [-0.3, 0.1, -0.95], [0.5, -1, 0.35], 'pinch'),
  crown: spot('head', [5.5, 15.5, -8], [-0.7, 0.35, -0.6], [-0.35, -1, 0.1], [1, 0.4, 0.2]),
  nape: spot('neck', [4, 1.5, -18.5], [-0.8, 0.1, -0.5], [-0.2, 0.1, 1], [0.9, 0.55, 0.5]),
  knee: spot('knee', [0.5, 2.5, -4], [-0.18, -0.35, 1], [0, -1, -0.25], [1, 0.1, -0.5]),
  /** The wrist that is looked at. */
  watch: spot('chest', [-2, -13, 19], [-0.92, 0.02, 0.4], [0.1, -0.75, -0.65], [0.9, -0.6, 0.1]),

  // ---- In front of him
  before_belly: spot('waist', [5, 4, 13], [-0.45, 0.1, 0.9], [-0.7, 0.6, -0.2], [0.8, -1, -0.4]),
  /** A palm that shows something: a car, a street, how things are. */
  show: spot('waist', [23, 15, 23], [0.45, 0.18, 0.85], [-0.2, 1, 0.12], [0.45, -1, -0.5], 'open'),
  wide_open: spot('chest', [38, -4, 16], [0.8, 0.2, 0.5], [0.05, 0.9, 0.55], [0.3, -1, -0.5], 'open'),
  offer: spot('waist', [8, 15, 31], [-0.1, 0.1, 1], [-0.35, 1, 0], [0.35, -1, -0.4]),
  /** Whoever takes something out of the air: palm to the side. */
  receive: spot('waist', [6, 17, 34], [-0.05, 0.05, 1], [-0.75, 0.65, 0], [0.4, -1, -0.4], 'open'),
  flat: spot('chest', [13, -10, 27], [-0.12, 0.05, 1], [0, -1, 0.05], [0.7, -1, -0.2], 'flat'),
  finger_up: spot('chest', [11, 7, 21], [-0.05, 0.98, 0.18], [-0.35, -0.1, 0.92], [0.6, -1, -0.1], 'point'),
  point: spot('chest', [13, -3, 40], [0.02, 0.03, 1], [-0.75, -0.65, 0], [0.7, -1, -0.2], 'point'),
  thumb_back: spot('chest', [15, 1, 12], [-0.45, 0.35, 0.85], [-0.9, 0.1, -0.4], [0.8, -1, -0.1], 'thumb'),
  /** Fingertips together, upwards: *look how it was*. */
  bunch: spot('chest', [6, -6, 24], [-0.2, 0.55, 0.85], [-0.25, 0.85, -0.5], [0.6, -1, -0.3], 'bunch'),
  /** A key between thumb and finger, in the air, where everybody can see it. */
  key: spot('chest', [12, -3, 26], [-0.1, 0.05, 1], [-1, 0, 0], [0.8, -0.8, -0.2], 'key'),
  fist: spot('chest', [12, -8, 22], [-0.1, 0.35, 0.95], [-0.95, 0, -0.1], [0.7, -1, -0.2], 'fist'),
  knock: spot('chest', [9, 2, 24], [-0.1, 0.72, 0.7], [-0.3, -0.62, 0.72], [0.7, -1, -0.1], 'fist'),
  held: spot('chest', [5, -15, 19], [-0.55, 0.1, 0.85], [-0.75, 0.25, -0.6], [0.7, -1, -0.3], 'hold'),
  lifted: spot('chest', [4, -4, 21], [-0.6, 0.15, 0.8], [-0.7, 0.1, -0.7], [0.8, -0.9, -0.1], 'hold'),
  /** What is read, or written into, lies in the left hand. */
  book: spot('chest', [3, -15, 18], [-0.55, 0.12, 0.8], [-0.1, 1, -0.2], [0.6, -1, -0.4]),
  pencil: spot('chest', [2.5, -7, 18.5], [-0.5, -0.5, 0.7], [-0.55, -0.6, -0.55], [0.9, -0.8, -0.2], 'pinch'),
  sip: spot('head', [2.5, -16, 9], [-0.75, 0.35, 0.3], [-0.6, 0.05, -0.8], [0.9, -0.75, 0.3], 'glass'),
  /** Bent to the ground. */
  floor: spot('hips', [9, -52, 26], [0, -0.9, 0.4], [-0.3, -0.3, -0.9], [0.9, 0, 0.1]),
} as const satisfies Readonly<Record<string, Spot>>;

/** In his lap, one hand across the other at the wrist: so all ten fingers lie on his trousers, and from two steps away it isn't one lump. */
export const FOLDED: Readonly<Record<Side, Spot>> = {
  l: spot('hips', [1, 4.5, 13], [-0.6, -0.15, 0.8], [0, -1, 0], [1, -0.3, -0.5], 'laid'),
  r: spot('hips', [0.5, 7, 14.5], [-0.93, -0.18, 0.35], [0, -1, 0], [1, -0.3, -0.4], 'laid'),
};
export type SpotName = keyof typeof SPOTS;
