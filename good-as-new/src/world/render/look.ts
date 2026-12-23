/**
 * Everything that makes one look differ from another. The renderer has no opinion of its own: it is
 * given a look and can be given another one while it runs (`stage.setLook`).
 *
 * The GLSL pieces replace whole functions. What they may call is listed in docs/rendering.md.
 */
import type { Craft, CraftName } from './craft.ts';
import type { Grade, ToneCurve } from './grade.ts';
import type { Palette } from './palette.ts';

export interface Lens {
  /** Glow around real highlights: how much of it, from how many times display white on, how wide 0..1. */
  bloom: number;
  bloomFrom: number;
  bloomWidth: number;
  /** Darker corners, 0..1. */
  vignette: number;
  /** Off by default. */
  grain: number;
  fringe: number;
  /** Size of an out-of-focus point at far distance, as a share of the picture's height, at full `lean`. */
  blur: number;
}

export interface Look {
  name: string;
  /** Folder with `craft.json` and its pictures, below the public folder. */
  pictures: string;
  palette?: Partial<Palette>;
  crafts?: Partial<Record<CraftName, Partial<Craft>>>;
  /** `void lookSurface(inout Surface s)`: last word on colour, roughness, normal before any light. */
  surface?: string;
  /** `vec3 lookShade(Surface s)`: all of the light. Default: `return photographed(s);` */
  shade?: string;
  /** `vec3 lookFinish(vec3 colour, vec2 uv)`: the picture after the grade, 0..1 as displayed. */
  finish?: string;
  /** Also draws normals and palette numbers to a second picture, for outlines in `finish`. */
  outlines?: boolean;
  lens: Lens;
  tone: ToneCurve;
  /** Bends the grade of the hour and week to the look. */
  grade?: (grade: Grade) => Grade;
}

export const PLAIN_LOOK: Look = {
  name: 'plain',
  pictures: 'assets/tex/craft/',
  lens: { bloom: 0.55, bloomFrom: 1.15, bloomWidth: 0.6, vignette: 0.28, grain: 0, fringe: 0, blur: 0.016 },
  tone: { contrast: 1.05, middle: 0.2, straight: 0.35, toe: 1.25, keepHue: 0.55, bleachFrom: 3 },
};
