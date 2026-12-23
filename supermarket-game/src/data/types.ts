/**
 * What the tables of the game contain. The files in specs/ are the single source for Blender, simulation
 * and renderer: sizes in metres at rotation 0, front towards +z, y up.
 * Ids are lower snake case and never change once a game was saved with them.
 */
import type { Point, Rect, Span, Turn } from '../shared/grid';
import type { Packable } from '../shared/packing';
import type { FurnitureGroups } from './furniture';
import type materialsJson from './specs/materials.json';
import type packagesJson from './specs/packages.json';
import type paletteJson from './specs/palette.json';
import type roomsJson from './specs/rooms.json';

// Ids that come from the specs are checked by the compiler.
export type Ink = keyof typeof paletteJson;
export type MaterialName = keyof (typeof materialsJson)['materials'];
export type PackageId = keyof typeof packagesJson;
export type RoomId = keyof (typeof roomsJson)['rooms'];
export type WallId = keyof (typeof roomsJson)['walls'];
export type FurnitureKind = { [G in keyof FurnitureGroups]: keyof FurnitureGroups[G] }[keyof FurnitureGroups];

// Ids that come from tables, or are made by the player later on, are checked by the look-ups in index.ts.
export type ProductId = string;
export type BrandId = string;
export type GroupId = string;
export type DepartmentId = string;
export type LineId = string;
export type FloorId = string;
export type FinishId = string;
export type FrontId = string;

/* ------------------------------------------------------------------ look */

export interface MaterialSpec {
  id: MaterialName;
  /** 1 to 255, stored in every vertex. 0 is never used, so that a forgotten material is noticed. */
  number: number;
  ink: Ink;
  /** 0 mirror to 1 chalk. */
  roughness: number;
  /** 1 for metal, 0 for everything else. Shares between are for tin with paint on it and for print that mirrors a little. */
  metal: number;
  /** 0 to 1: strength of a clear coat on top. */
  coat: number;
  /** Layer of the detail texture array. */
  grain: string;
  /** Metres one tile of the grain covers. */
  grainSize: number;
  /** 0 to 1. */
  grainStrength: number;
  /** Metres from the eye at which the grain is gone, 5 unless given. More for what is built: bricks, boards, slabs. */
  grainReach?: number;
  /**
   * Makes the grain a pattern: its mask mixes `ink` with this one. Where the colour is chosen per piece, the next colour
   * slot takes its place. With the grain "skin" the mask is the detail coordinate u: how warm the skin is there.
   */
  second?: Ink;
  /** Light of its own, as a multiple of its ink. */
  glow?: number;
  /** Glass only: how much it hides what is behind it, 0 to 1. */
  opacity?: number;
  /** Print only: the share of its gloss that a label keeps, 0.3 unless given, so that no veil lies over its colours. */
  sheen?: number;
}

/** One of the 26 package shapes: size, stacking and printed area. Origin at the bottom centre. */
export interface PackageSpec extends Packable {
  id: PackageId;
  name: string;
  /** Round in plan, seen from above. */
  round: boolean;
  /** Metres up to which it fills its measure; above that it grows narrower and lets light past to what stands behind it. */
  shoulder?: number;
  label: LabelArea;
}

/**
 * The printed area of a package. Its picture is always 2 : 1 and is stretched over `around` × (`to` - `from`)
 * metres; a label drawn for an area of that shape is not distorted. `from` and `to` are heights.
 */
export interface LabelArea {
  /**
   * wrap    laid around the package with the middle of the picture in front
   * panels  for things with corners: the left part of the picture, w / (w + d) of it, is the front, the rest is the
   *         side to the right of it (+x). The back repeats the front and the left side the right one.
   * face    the front; the back repeats it
   */
  map: 'wrap' | 'panels' | 'face';
  /** Width of the area laid flat. For panels exactly w + d. */
  around: number;
  from: number;
  to: number;
}

/* ------------------------------------------------------------------ building */

export interface RoomSpec extends Rect {
  id: RoomId;
  name: string;
  /** What the room is for. 'either': the player decides. */
  use: 'sales' | 'storage' | 'either' | 'outside';
  roof: 'ceiling' | 'glass' | 'beams' | 'vault' | 'sky';
  /** The order in which an average player adds it; 0 belongs to the shop from the start. */
  step: number;
}

/** What a room can open to besides another room. */
export type Outside = 'street' | 'side_street' | 'lane' | 'flat';

/** A straight wall, half a metre thick, filling whole cells. All walls together close every gap between the rooms. */
export interface WallSpec extends Rect {
  id: WallId;
  openings: Opening[];
}

export interface Opening {
  id: string;
  /** Windows and doors are part of the house. A passage exists as soon as both rooms belong to the player. */
  kind: 'window' | 'door' | 'passage';
  /** Along the wall, in world coordinates: x or z, whichever way the wall runs. */
  from: number;
  to: number;
  /** Heights above the floor: lower edge (0 for everything one walks through) and upper edge. */
  sill: number;
  top: number;
  joins: [RoomId, RoomId | Outside];
}

/** Lantern Street in front of the shop: z ranges, except the side street, which is a range of x. */
export interface StreetSpec {
  pavement: Span;
  cobbles: Span;
  farPavement: Span;
  farFronts: number;
  sideStreet: Span;
}

/** A floor, a wall finish or a shopfront one can choose. */
export interface SurfaceSpec {
  id: string;
  name: string;
  material: MaterialName;
  ink: Ink;
  /** What shows where a floor is worn. */
  second?: Ink;
  /** A second ink stirred into the paint of a wall, and how much of it: 0 none, 1 nothing else. */
  tint?: { ink: Ink; share: number };
  /** The boards on the lower part of a wall. */
  low?: Ink;
  lowTint?: { ink: Ink; share: number };
}

/* ------------------------------------------------------------------ furniture */

/** What goods need and a piece of furniture offers. A slot takes every product with the same storage. */
export const STORAGE = ['shelf', 'cold', 'frozen', 'crate', 'bread', 'counter', 'paper', 'bucket', 'carton'] as const;
export type Storage = (typeof STORAGE)[number];

export interface FurnitureSpec {
  id: FurnitureKind;
  /** Page of the catalogue, and name of the file in specs/furniture. */
  group: keyof FurnitureGroups;
  name: string;
  /** Cents, or null if it cannot be bought. */
  price: number | null;
  /** Footprint, multiples of 0.5, and height. The origin is the middle of the footprint on the floor. */
  w: number;
  d: number;
  h: number;
  /**
   * 'wall': on the floor, back to a wall. 'ceiling': hangs from there, `h` is all of it down to its lowest edge.
   * 'hung': on a wall at the height `bottom`. The floor below both stays free.
   */
  stands: 'floor' | 'wall' | 'ceiling' | 'hung';
  /** Lower edge above the floor, for what is hung on a wall. */
  bottom?: number;
  /** Up to this height it hides what is behind it. */
  sight: number;
  /** Sides from which people use it, as directions at rotation 0: 0 front, 1 its +x side, 2 back, 3 its −x side. */
  access: Turn[];
  /** What the levels hold. */
  storage?: Storage;
  levels?: Level[];
  /** Named places people stand at. */
  points?: Record<string, StandingPoint>;
  /** One can pay here. Such a piece has the points `operator`, `customer` and `queue`. */
  till?: TillSpec;
  /** Up to three parts whose colour can be chosen; the first ink is the usual one. */
  colours?: { part: string; inks: Ink[] }[];
  lamp?: Lamp;
  /** Music comes out of it: the middle of the loudspeaker, relative to the piece. */
  radio?: { x: number; y: number; z: number };
  /** Power it takes while it is on. */
  watts?: number;
  /** How many flat cartons it takes, for a cardboard cage. */
  cards?: number;
}

/**
 * One board, seen by a person in front of its side: x to the right, y up, z towards that person,
 * origin on the floor below the middle of the piece.
 */
export interface Level {
  /** The side it faces, like `access`. */
  side: Turn;
  /** Height of the board's upper face. */
  y: number;
  /** Free height above it. */
  h: number;
  /** Usable width, centred, and depth, measured back from the front edge. */
  w: number;
  d: number;
  /** z of the front edge. */
  front: number;
  /** Equal stretches side by side, counted from the left: for goods, or for one carton each. */
  slots?: number;
  cartons?: number;
}

/** Where a person stands, relative to the piece, and which way they look. */
export interface StandingPoint extends Point {
  rot: Turn;
}

/** Where things happen on a counter with a till, relative to the piece. The other places are named points of its model. */
export interface TillSpec {
  /** The middle of its end at the scanner, on its upper face. It comes from the −x side; speed is in metres per second. */
  belt: { x: number; y: number; z: number; length: number; width: number; speed: number };
  /** Where money and cards are laid down. */
  tray: { x: number; y: number; z: number };
  /** Where goods go once they are rung up. */
  bag: { x: number; y: number; z: number };
  /** Where on the customers' edge there is room for the basket of whoever unpacks at these points. */
  baskets: { customer: { x: number; y: number; z: number }; queue: { x: number; y: number; z: number } };
}

export interface Lamp {
  /** Height of the light above the floor. */
  y: number;
  /** Metres until it is no longer of use. */
  reach: number;
  /** 1 for an ordinary lamp. */
  strength: number;
  /** 'down' unless given: a shade throws most of its light to the floor. */
  shines?: 'down' | 'around';
}

/* ------------------------------------------------------------------ goods */

/** Dairy, Drinks, …: what one sees as a corner of the shop. */
export interface Department {
  id: DepartmentId;
  name: string;
  /** On the sign over its shelves, where one reads it from the door. */
  sign: string;
}

/** Goods that can stand in for each other. Pairings join groups. */
export interface Group {
  id: GroupId;
  name: string;
}

export interface Brand {
  id: BrandId;
  name: string;
}

/** What a supplier sells as one: the player takes it on as a whole. */
export interface Line {
  id: LineId;
  name: string;
  department: DepartmentId;
  /** Cents one pays once to be supplied. 0: from the first day, without asking. */
  fee: number;
  /** Day on which the supplier offers it by themselves; null if somebody has to bring it, as a favour or in a story. */
  from: number | null;
}

export interface Product {
  id: ProductId;
  /** As on the package: "Garden Peas". */
  name: string;
  brand: BrandId;
  line: LineId;
  group: GroupId;
  tier: 'basic' | 'standard' | 'fine';
  package: PackageId;
  /** As printed: "400 g". */
  size: string;
  storage: Storage;
  /** Units in a full carton. */
  carton: number;
  /** Cents we pay for one. */
  cost: number;
  /** Fair price in cents: what people expect to pay. A multiple of 5. */
  price: number;
  /** Days it stays fresh after delivery, or null if it keeps. */
  keeps: number | null;
  /** Has no bars to scan: at the till it goes on the scale. */
  loose?: true;
}

/* ------------------------------------------------------------------ beginnings */

/** A shop as one finds it: the start of the game, or a situation for tests. */
export interface ShopStart {
  rooms: Partial<Record<RoomId, StartRoom>>;
  front: FrontId;
  furniture: StartPiece[];
  cartons: StartCarton[];
}

export interface StartRoom {
  use: 'sales' | 'storage';
  /** null outdoors. */
  floor: FloorId | null;
  wall: FinishId | null;
}

export interface StartPiece extends Point {
  kind: FurnitureKind;
  rot?: Turn;
  colours?: Ink[];
  /** Lamps and machines are on unless this is false. */
  on?: boolean;
  /** By "level:index", counted from 0: product, units, and units already gone from the front. */
  goods?: Record<string, [ProductId, number, number?]>;
}

/** A carton on the floor or pavement, or in a rack (`rack` counts in the list of furniture above). */
export type StartCarton = { product: ProductId; count?: number; open?: boolean } & (
  | { x: number; z: number; y?: number; heading?: number }
  | { rack: number; level: number; index: number }
);
