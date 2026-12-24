import type { Rng } from '../../engine/rng.ts';
import type { Container, TextureSource } from 'pixi.js';
import type { InkBatch, Pic, PicAtlas } from '../ink.ts';
import type { Look, PersonDraw } from '../people.ts';
import type { CityLight } from './dusk/light.ts';

/**
 * A setting = data + painters, and `extra` for what only lives there. Act I is `noon/`, Act II `seaside/`; `World` runs them all.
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
  /** Lane units from one stop to the next. A long bus needs a long way, or two stops are in the picture at once. Default LEG. */
  leg?: number;
  /** Where each stretch of the row begins, in the row's units at its own stop. Default -1200. */
  rowStart?: number;
  /** Most people of the place at once. Default 3. */
  folk?: number;
  /** The last house of the row, when the road leaves this setting for the next: picture and half its width. */
  corner?: { pic: string; half: number };
  /** Everything alive that only this setting has. */
  extra?: (rng: Rng) => Extra;
}

/** What an `Extra` may know, in each frame. */
export interface Surroundings {
  time: number;
  /** -1 .. 2: gusts from the street, less the wind of the ride. */
  wind: number;
  /** 0 .. 1 of top speed. */
  speed: number;
  /** Lane units driven. */
  run: number;
  strain: number;
  /** What everybody looks at, in lane units. */
  eye: { x: number; y: number };
  pics: Record<string, Pic>;
  /** What the window shows, in units of the layer that is being drawn. */
  seen: Rect;
  /** Screen x to the x of this layer. */
  fromScreen: (x: number) => number;
  /** All stops that may be in sight of this layer: where each begins, and which it is. */
  near: readonly { stop: Stop; place: number; x: number }[];
  /** Only while acts change: nothing may be drawn on the other side of this x. */
  edge?: { x: number; side: 'leaves' | 'comes' };
}

/** What a setting that plans ahead gets to know first of all, before anybody asks it for a stop. */
export interface Outlook {
  place: number;
  way: number;
  speed: number;
  /** Lane units per stop, and those driven since the last one without coming nearer to the next. */
  leg: number;
  roam: number;
  tail: number;
  camera: { x: number; y: number; zoom: number };
  /** Only while acts change. */
  side?: 'leaves' | 'comes';
  city?: CityLight | null;
}

/** Hooks of a setting's own life. Each draws into a batch that is there anyway: no draw calls of its own. */
export interface Extra {
  burst(x: number): void;
  pop(): void;
  honk(): void;
  pay(): void;
  /** The bus is at this stop now, or nearly. `tail`: how far things that wait there stand further left. */
  settle(stop: Stop, tail: number): void;
  update(dt: number, s: Surroundings): void;
  /** On top of the hills. */
  far(b: InkBatch, s: Surroundings): void;
  /** On top of the row, behind its people. */
  row(b: InkBatch, s: Surroundings): void;
  /** More people of the place. */
  folk(out: PersonDraw[], s: Surroundings): void;
  /** Over the row and its people, but behind the items that are `over` them: a breath of air. */
  veil?(b: InkBatch, s: Surroundings): void;
  /** Before the people of the place. */
  over(b: InkBatch, s: Surroundings): void;
  /** On the lane, before everything. `x` = where the stop is that the bus is at. */
  front(b: InkBatch, s: Surroundings, x: number): void;
  /** Arriving from another act, 0 .. 1. */
  welcome?(t: number): void;

  // -- for a setting whose stops are not the same few again and again (`dusk`)
  /** Runs before everything else in a frame. */
  plan?(dt: number, o: Outlook): void;
  /** The dress of stop number `place`. */
  stop?(place: number): Stop;
  /** On top of the town. */
  town?(b: InkBatch, s: Surroundings): void;
  /** Things of its own on the lane. */
  lane?(s: Surroundings): void;
  /** 0 .. 1: how late it is, for sky and street with `hours`. 2 .. 3: from midnight to six. */
  readonly hour?: number;
  /** Where the houses of stop number `place` stand in the row since they came in sight, and of which place they are. */
  houses?(place: number): { id: string; x: number } | null;
  /** Views of its own, with pictures of its own: over the row, on the pavement, before the actors. */
  readonly views?: { row: Container; lane: Container; front: Container };
  /** Pictures that it has ordered since it was last asked. */
  fresh?(): TextureSource[];
  destroy?(): void;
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
  /** Floats: goes up and down by so many units. */
  bob?: number;
  /** Drawn over the people of the place. Row only. */
  over?: boolean;
  /** Stands where people wait, and so moves back when the bus grows. Lane only. */
  waits?: boolean;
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
  /** A paper sun of this radius in the middle of the rays. */
  sun?: number;
  /** `heat` covers the field; otherwise it is printed over it. */
  covers?: boolean;
  /** The sky changes in the course of an act: from hour to hour, `at` 0 .. 1. `sunk` = how far the sun is below its place, `glare` = its colour. Then `field` and `ray` are not used. */
  hours?: readonly SkyHour[];
}

export interface SkyHour {
  at: number;
  field: number;
  ray: number;
  sunk: number;
  glare: number;
}

export interface GroundStyle {
  walk: number;
  road: number;
  /** The strip under the houses, behind the pavement. */
  back: number;
  mark: number;
  /** What all this is at the end of the last hour. */
  late?: { walk: number; road: number; back: number; mark: number };
  /** And at midnight: sky and street have hours of the night, from 2 to 3. Only with `late`. */
  night?: { walk: number; road: number; back: number; mark: number };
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
  /** People of the place that `extra` moves. In the row of houses. */
  folk?: readonly Folk[];
  /** Pictures of `extra` that have their place at the stop, by name. In lane units. */
  spots?: Readonly<Record<string, { x: number; y: number }>>;
}

export interface Folk {
  x: number;
  /** Where the feet stand, or the seat. */
  y: number;
  size: number;
  look: Look;
  does: 'fish' | 'sit' | 'mind';
  /** Goes up and down with the floating item that stands at this x. */
  floats?: number;
}
