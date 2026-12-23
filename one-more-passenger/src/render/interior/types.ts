import type { Rng } from '../../engine/rng.ts';
import type { InkBatch, Pic } from '../ink.ts';
import type { Arms, Look, Mood, PersonDraw } from '../people.ts';
import type { AtlasPlan, Item, Rect, Stop } from '../street/types.ts';
import type { ClothFloor } from './floor.ts';
import type { Plane } from './plane.ts';
import type { Body } from './react.ts';

/** Far to near. `outside` is what one sees through the windows of the lining. */
export const LAYERS = ['outside', 'lining', 'far', 'town', 'row', 'lane', 'passing'] as const;
export type LayerName = (typeof LAYERS)[number];
export type Pics = Record<string, Pic>;

/** What is soft or loose reacts; what hangs, swings. */
export interface Thing extends Item {
  /** How often it turns over when it flies up. Not for buildings with people in them. */
  turns?: number;
  /** 0..1: breathes with the crowd, and is pressed flat when the bus is full. */
  soft?: number;
  /** Fixed at its origin and hangs down. */
  hang?: boolean;
}

/** Somebody who has moved in. In the units of the row. */
export interface Lodger {
  x: number;
  /** Where the feet stand, or the seat. */
  y: number;
  size: number;
  look: Look;
  /** 1 = stands, 0 = sits or stands behind something. */
  legs?: number;
  arms?: Arms;
  mood?: Mood;
  /** Looks at this place beside them rather than at you. */
  minds?: readonly [number, number];
}

export interface Halt extends Omit<Stop, 'row' | 'things' | 'folk' | 'keeper' | 'pigeons'> {
  row: readonly Thing[];
  things: readonly Thing[];
  lodgers?: readonly Lodger[];
  pigeons?: Stop['pigeons'];
}

/** What everything in there knows, in every frame. */
export interface Air {
  dt: number;
  time: number;
  /** 0..1: how full the lungs are of the crowd here, and of the one around it. */
  lungs: number;
  outerLungs: number;
  strain: number;
  body: Body;
  speed: number;
  /** Lane units driven, by our bus and by the one around it. */
  run: number;
  outerRun: number;
  outerSpeed: number;
  eye: { x: number; y: number };
  /** Parcels on the pile. */
  stack: number;
  clear: boolean;
}

/** The same for one layer. */
export interface Here extends Air {
  pics: Pics;
  /** What the window shows, in units of this layer. */
  seen: Rect;
  fromScreen(x: number, y: number): { x: number; y: number };
  /** `eye`, seen from this layer: what is there on the screen. */
  watch: { x: number; y: number };
  /** Stops that may be in sight. */
  near: readonly { stop: Halt; place: number; x: number }[];
}

/** Everything that only one of the worlds has. Each hook draws into a batch that is there anyway. */
export interface Life {
  burst(x: number): void;
  sigh(): void;
  pop(): void;
  honk(): void;
  pay(): void;
  settle(stop: Halt, place: number): void;
  update(a: Air): void;
  outside(b: InkBatch, h: Here): void;
  lining(h: Here): void;
  far(b: InkBatch, h: Here): void;
  town(b: InkBatch, h: Here): void;
  row(b: InkBatch, h: Here): void;
  folk(out: PersonDraw[], h: Here): void;
  over(b: InkBatch, h: Here): void;
  /** Before what stands on the walk. */
  ground(b: InkBatch, h: Here): void;
  front(b: InkBatch, h: Here, x: number): void;
  passing(b: InkBatch, h: Here): void;
}

export interface Realm {
  id: string;
  city: AtlasPlan;
  street: AtlasPlan;
  leg: number;
  rowDepth: number;
  rowStart: number;
  depths: Record<Exclude<LayerName, 'row' | 'lane'>, number>;
  coat: number;
  rope: number;
  /** Most lodgers in sight at once. */
  folk: number;
  /** On what height the pile stands, in units of the town, and the scale of a single parcel. It keeps to the tail of the bus. */
  pile: { y: number; size: number };
  stops: readonly Halt[];
  lining(): Plane<string>;
  floor(): ClothFloor | null;
  life(rng: Rng, lining: Plane<string>): Life;
}
