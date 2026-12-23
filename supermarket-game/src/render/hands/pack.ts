/** What the pack `hands` holds: art/hands/build.py makes it, docs/architecture.md 7.13 describes it. */
import type { Pack } from '../pack';

export type Side = 'right' | 'left';
export const SIDES: readonly Side[] = ['right', 'left'];

type Numbers = readonly number[];

/** The skeleton of the right arm, stretched out along −z, the back of the hand up. The left one is its mirror image. */
export interface RigMeta {
  joints: string[];
  /** Before their children; −1 for the first. */
  parents: number[];
  at: Numbers[];
  /** Quaternions: every bone lies along its own −z and has its back at +y. */
  turns: Numbers[];
  /** Metres. */
  lengths: number[];
  /** Joints that stand halfway between two others and keep the volume of a bent limb. */
  helpers: { name: string; between: [number, number]; push: number }[];
}

export interface HandsMeta {
  /** First point and number of points, first index and number of indices. */
  arms: Record<Side, { v: [number, number]; i: [number, number] }>;
  rig: RigMeta;
  /** Points of the right hand that meet things: for each finger those on the inside of its three bones, and some of the palm. */
  touch: Record<Finger, [number[], number[], number[]]> & { palm: number[] };
  /** Metres from the wrist to the edge of the sleeve. */
  cuff: number;
  watch: number;
}

export type HandsPack = Pack<HandsMeta>;

export type Finger = 'index' | 'middle' | 'ring' | 'little' | 'thumb';
export const FINGERS = ['index', 'middle', 'ring', 'little', 'thumb'] as const;
