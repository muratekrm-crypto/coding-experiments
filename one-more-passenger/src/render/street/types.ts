import type { PicAtlas } from '../ink.ts';
import type { Look } from '../people.ts';

/**
 * A setting = data + painters. Act I is `noon/`; the seaside or the dusk city are more of these, and SceneView runs them all.
 *
 * Coordinates are design units at rest with the camera at home: x = 960 is the middle of the window, y grows down. Every layer
 * writes the places it has on the screen at rest; its `depth` only says how fast it goes by.
 */
export interface Setting {
  id: string;
  sky: SkyStyle;
  ground: GroundStyle;
  /** Pictures per layer group. `city` for the two layers far away, `street` for houses, things and animals. */
  city: AtlasPlan;
  street: AtlasPlan;
  /** Colours of what is drawn live: the cat's coat, the washing line. */
  life: { coat: number; rope: number };
  /** Far away: goes round and round. */
  far: Belt;
  town: Belt;
  /** Depth of the row of houses. */
  rowDepth: number;
  /** Fast things between the camera and the bus, seen only on the way. Place x = 0 is half way between two stops. */
  passing: { depth: number; items: readonly Item[] };
  /** At every stop, at the same place: the parts are always near. */
  garage: GarageSpec;
  stops: readonly Stop[];
}

export interface AtlasPlan {
  paint: (at: PicAtlas<string>) => void;
  width: number;
  /** Pixels per design unit. */
  scale: number;
}

export interface Item {
  pic: string;
  x: number;
  y: number;
  s?: number;
  /** Mirror. Not for pictures with letters. */
  flip?: boolean;
  /** Drawn before everything else in its layer: what runs on behind the rest. */
  back?: boolean;
  /** Half the width of its shadow on the pavement. Lane only. */
  shade?: number;
  /** Rocks about its origin, as signs and trees do; the number is how much. */
  sway?: number;
}

export interface Belt {
  depth: number;
  period: number;
  items: readonly Item[];
  /** Extra drift in units per second, for clouds. */
  drift?: readonly { pic: string; x: number; y: number; s?: number; speed: number }[];
}

export interface SkyStyle {
  field: number;
  ray: number;
  /** Halftone that creeps in from the edges when the bus is under strain. */
  heat: number;
  rays: number;
  center: readonly [number, number];
}

export interface GroundStyle {
  walk: number;
  road: number;
  /** The strip under the houses, behind the pavement. */
  back: number;
  mark: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GarageSpec {
  pic: string;
  x: number;
  y: number;
  /** The free wall where parts hang. */
  wall: Rect;
  /** Nails in the wall: a part hangs down from here. */
  hooks: readonly { x: number; y: number }[];
  /** The whole house, for the camera. */
  rect: Rect;
}

/** Someone who has a shop below and a balcony above it, and sees every queue from there. */
export interface Keeper {
  x: number;
  /** Where the feet stand. The door is drawn behind them, the railing in front. */
  y: number;
  size: number;
  look: Look;
}

/** One stop: which houses stand there, what is on the pavement, who lives there. */
export interface Stop {
  name: string;
  /** In the row of houses. Runs on from the row before and into the next: cover x from -1200 to -1200 + LEG * rowDepth. */
  row: readonly Item[];
  /** On the pavement, behind the people. */
  things: readonly Item[];
  laundry?: readonly { from: readonly [number, number]; to: readonly [number, number]; wash: readonly string[]; sag?: number }[];
  /** Where steam or smoke comes from. In the row of houses. */
  steam?: readonly { x: number; y: number; s?: number }[];
  /** Where the cat sits, and which way it goes down from there. */
  cat: { x: number; y: number };
  pigeons: { x: number; y: number; w: number };
  keeper?: Keeper;
}
