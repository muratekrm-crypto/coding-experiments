import type { Pts } from '../ink.ts';
import type { Theme } from './folk.ts';
import type { Kit } from './kit.ts';
import type { Doorway, SoftBody } from './soft.ts';

/** The ten districts of Act IV send these. */
export const GIANTS = ['ferry', 'market', 'stadium', 'campus', 'wedding', 'hamam', 'factory', 'ministry', 'airliner', 'tower'] as const;
export type GiantKind = (typeof GIANTS)[number];

export const GIANT_MOODS = ['calm', 'worried', 'squeezed', 'stuck', 'popped', 'asleep', 'jetlag'] as const;
export type GiantMood = (typeof GIANT_MOODS)[number];

/** A rubber stamp on the skin, in parts of the giant: u 0 = the end with the face … 1 = the end that goes in, v 0 = roof … 1 = street. */
export interface Stamp {
  u: number;
  v: number;
  /** Radians. */
  rot?: number;
  /** 0 = just now … 1 = dry. Default 1. It comes down large and lands with a thud that the caller makes: see `GiantView.thump`. */
  age?: number;
  ok?: boolean;
  /** It has been used: 0 = no … 1 = faded away. */
  used?: number;
}

/** Everything a giant reads, once a frame. World units; angles in radians. */
export interface GiantPose {
  /** Where the middle of its foot stands on the street. Once it is in the door, the door decides. `GiantView.standAt(door)` helps. */
  x: number;
  y: number;
  /** 0 = in front of the door, 0.5 = stuck with a waist, 1 = gone inside. It follows with a little weight; back to 0 is a failed shove. */
  door?: number;
  way?: Doorway | null;
  /** How hard the hand pushes, 0..1. The hand belongs at `GiantView.palm`. */
  press?: number;
  /** -1 = breathed out … 1 = in. */
  breath?: number;
  /** -1 … 1: leans to the left or to the right. */
  lean?: number;
  /** Default: what fits to door and press. */
  mood?: GiantMood;
  lookAt?: { x: number; y: number } | null;
  /** What is painted on the sign. A number is written with commas. */
  people?: number | string;
  /** Size of the part inside, as a part of the outside. Default 0.72. */
  inside?: number;

  /** Ferry: -1 = everybody has run to the left … 1 = to the right. */
  slosh?: number;
  /** Market: the carpet comes out of the gate like a tongue, 0..1. */
  carpet?: number;
  /** Stadium: the crest of the wave, 0 = left … 1 = right, and how high they jump. */
  wave?: { at: number; high: number } | null;
  /** Campus: 0 = asleep … 1 = wide awake. Whoever else has this is asleep, too: see `Along`. */
  awake?: number;
  /** Wedding: how wildly the band plays, 0..1, and where the bar is, 0..1. */
  band?: number;
  beat?: number;
  /** Hamam: 0..1, foam and bubbles, and it slides. */
  soap?: number;
  /** Factory: the whistle blows, 0..1. */
  whistle?: number;
  /** Ministry. */
  stamps?: readonly Stamp[];
  /** Tower: so many floors are folded, from the top; `FOLDS` is all of them. */
  folds?: number;
}

export type Shape = 'round' | 'rect' | 'arch';
export type Draw = (k: Kit) => void;

export interface EyeArt {
  x: number;
  y: number;
  rx: number;
  ry: number;
  shape: Shape;
}

/** People in a row: from (x0, y0) to (x1, y1), bent down in the middle by `sag`. */
export interface Row {
  at: readonly [number, number, number, number];
  n: number;
  sag?: number;
  /** Radius of one of them. */
  r: number;
  /** Behind the front picture (looking out of its holes; default), or on top of all. */
  over?: boolean;
  /** How far they can run left and right when the floor sloshes. */
  run?: number;
  /** Do not draw these. */
  skip?: readonly number[];
}

/** Something that hangs on a nail and swings. */
export interface Hang {
  pic: string;
  x: number;
  y: number;
  /** Length of the pendulum: how slowly it swings. */
  long: number;
  behind?: boolean;
}

export interface GiantArt {
  kind: GiantKind;
  box: readonly [number, number, number, number];
  outline: Pts;
  upright?: boolean;
  floors?: number;
  floor?: number;
  theme: Theme;
  /** Behind the people, and in front of them. Each step takes a few milliseconds. */
  back: readonly Draw[];
  front: readonly Draw[];
  rows: readonly Row[];
  eyes: readonly [EyeArt, EyeArt];
  /** The glass, what comes down over it, and the frame; origin in the middle of the eye. */
  eye: { glass: Draw; lid: Draw; rim: Draw; low?: Draw };
  pupil: Draw;
  /** Above the left eye, origin where it sits; the right one is its mirror image. */
  brow: Draw;
  browAt: number;
  /** What it looks like when nothing happens to it: lids 0..1, brows up (< 0) and slanted, one more than the other. */
  manner?: { mouth?: MouthShape; top?: number; brow?: number; tilt?: number; cocked?: number };
  mouth: { x: number; y: number; w: number; h: number; draw: (k: Kit, m: MouthShape) => void };
  hangs?: readonly Hang[];
  /** The sign with the number: where its nail is, how large it is; how far the number stands from its middle, and how much room is not for it. */
  sign: { x: number; y: number; w: number; h: number; draw: Draw; color: number; long?: number; tilt?: number; dx?: number; less?: number };
  /** Further pictures: box and drawing. */
  more?: Record<string, { box: readonly [number, number, number, number]; draw: Draw }>;
  /** Everything only this one does. `under` = before the people, `mid` = after the front, `over` = on top of the face. */
  under?: (s: Stage) => void;
  mid?: (s: Stage) => void;
  over?: (s: Stage) => void;
}

export const MOUTHS = ['smile', 'smirk', 'roar', 'flat', 'wavy', 'grit', 'scream', 'sleep'] as const;
export type MouthShape = (typeof MOUTHS)[number];

/** What a giant's own drawing may use in every frame. */
export interface Stage {
  readonly time: number;
  readonly dt: number;
  readonly pose: GiantPose;
  readonly mood: GiantMood;
  readonly body: SoftBody;
  /** A picture that lies on the body and is squashed with it: its origin at (x, y) of the drawing. */
  lay(name: string, x: number, y: number, o?: { sx?: number; sy?: number; rot?: number; nx?: number; ny?: number; alpha?: number }): void;
  /** A picture that only sits there, stiff. */
  pin(name: string, x: number, y: number, o?: { sx?: number; sy?: number; rot?: number; turn?: number; alpha?: number }): void;
  /** A picture bent by `map`, which gives world places. */
  bend(name: string, nx: number, ny: number, map: (x: number, y: number, out: { x: number; y: number }) => void, alpha?: number): void;
  /** A stiff picture at a place of the world. */
  put(name: string, x: number, y: number, rot?: number, size?: number): void;
  /** Let something fly from (x, y) of the drawing. Speeds in units/s, `up` < 0 rises. */
  fly(name: string, x: number, y: number, o: { vx?: number; vy?: number; size?: number; grow?: number; life?: number; spin?: number; g?: number; rot?: number }): void;
  /** True every `gap` seconds; several streams by `id`. */
  every(id: string, gap: number): boolean;
  /** An ink ribbon through places of the drawing. */
  rope(pts: readonly number[], w: number, color?: number, line?: number): void;
  /** Smooth numbers of the giant's own: glides to `to` with a half-life. */
  glide(id: string, to: number, half: number): number;
}
