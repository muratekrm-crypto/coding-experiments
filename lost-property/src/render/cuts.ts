/**
 * How the graver works each material: the numbers behind the CUTS of kit.ts.
 * The packer uses pitch and follow, the shader uses all of them. Lengths are stage px.
 */
import type { Cut } from './kit.ts';

/** Distance between two engraved lines on the stage. Everything keeps close to it, at any size and turned any way. */
export const PITCH = 4.5;
/** The phase of the lines is stored modulo this many lines. A power of two, so that coarser octaves fit. */
export const WRAP = 16;

export interface CutLook {
  /** Line distance as a factor of PITCH. */
  pitch: number;
  /** Length of a stroke before it swells, thins or breaks off. */
  stroke: number;
  /** 0 = even lines, 1 = broken into separate strokes. */
  rough: number;
  /** How ragged the edge of a cut is. */
  jag: number;
  /** How far a line is pushed aside per px of relief: how much it follows the form. */
  follow: number;
  /** Slow waver of the hand, px. */
  waver: number;
  /** Tone: how early it is cut clean by light. */
  gain: number;
  /** How dark seams, folds and hollows get, 0..1. */
  cavity: number;
  /** How much of the room it mirrors: light from above, dark from below. */
  mirror: number;
}

export const LOOK: Record<Cut, CutLook> = {
  plain: { pitch: 1, stroke: 60, rough: .3, jag: .8, follow: 1.2, waver: 6, gain: 1, cavity: .6, mirror: 0 },
  skin: { pitch: .86, stroke: 70, rough: .2, jag: .6, follow: 1.4, waver: 5, gain: 1.05, cavity: .55, mirror: 0 },
  cloth: { pitch: .95, stroke: 24, rough: .5, jag: 1, follow: 1, waver: 4, gain: .95, cavity: .65, mirror: 0 },
  metal: { pitch: 1.2, stroke: 170, rough: .12, jag: .3, follow: .8, waver: 1, gain: 1, cavity: .55, mirror: 1 },
  leather: { pitch: 1.12, stroke: 34, rough: .6, jag: 1, follow: 1.2, waver: 5, gain: .95, cavity: .6, mirror: .25 },
  wood: { pitch: 1, stroke: 95, rough: .7, jag: .8, follow: .9, waver: 10, gain: 1, cavity: .6, mirror: .05 },
  hair: { pitch: .9, stroke: 80, rough: .5, jag: .5, follow: 1, waver: 4, gain: 1, cavity: .6, mirror: .2 },
  fur: { pitch: 1, stroke: 20, rough: 1, jag: .9, follow: .8, waver: 6, gain: 1, cavity: .5, mirror: 0 },
  enamel: { pitch: 1.1, stroke: 200, rough: .06, jag: .25, follow: .9, waver: 1, gain: 1.05, cavity: .5, mirror: .8 },
  glass: { pitch: 1.4, stroke: 120, rough: .1, jag: .3, follow: .5, waver: 0, gain: 1, cavity: 0, mirror: 1 },
  stone: { pitch: 1, stroke: 6, rough: 1, jag: 1.4, follow: .6, waver: 5, gain: .95, cavity: .6, mirror: 0 },
  paper: { pitch: 1.5, stroke: 46, rough: .5, jag: .5, follow: .25, waver: 5, gain: 1, cavity: .25, mirror: 0 },
  air: { pitch: 1.05, stroke: 220, rough: .12, jag: .6, follow: .5, waver: 8, gain: 1, cavity: .12, mirror: 0 },
  rubber: { pitch: .95, stroke: 8, rough: .8, jag: .8, follow: .8, waver: 2, gain: .9, cavity: .6, mirror: .05 },
  feather: { pitch: .8, stroke: 26, rough: .6, jag: .5, follow: 1, waver: 2, gain: 1, cavity: .5, mirror: .1 },
  water: { pitch: 1.25, stroke: 44, rough: .8, jag: .4, follow: 1, waver: 9, gain: 1, cavity: .3, mirror: .7 },
};
