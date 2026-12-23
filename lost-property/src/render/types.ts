/**
 * What a thing is, as content modules write it down. Plain data: no pictures, no three.js.
 *
 * Coordinates of a thing: origin in its middle, x to the right, y down, z towards the player when the front is up.
 * 1 unit = 1 stage px when the thing is held at normal size. Angles in degrees.
 */
import type { Cut } from './kit.ts';

export type V2 = [x: number, y: number];
export type V3 = [x: number, y: number, z: number];
export type Flags = Record<string, boolean | number | string>;

/** What covers a face: the id of a plate, a plate with switches of its own, or one ink all over. */
export type Skin = string | { plate: string; v?: Flags } | Plain;
export interface Plain { ink: string; cut?: Cut; ang?: number; gloss?: number }

// ───────────────────────────────────────────────────────────── shapes

/** Where a sheet folds: a straight line right across it. The side that `turn` names is folded over. */
export interface Fold {
  /** Upright fold at x, or level fold at y, measured from the middle of the sheet. */
  x?: number; y?: number;
  /** Which side moves. Default: right or bottom. */
  turn?: 'left' | 'right' | 'top' | 'bottom';
  /** Angle when folded: 180 comes to lie on the front, -180 behind the back. */
  shut?: number;
  /** Angle that stays in the crease when it is open. Used paper never lies quite flat. */
  open?: number;
}
export type Outline = { r?: number } | { round: true } | { pts: V2[]; smooth?: boolean };

/**
 * Shape and its faces (in brackets). Every face takes a skin. The size a plate should have stands behind it;
 * another size is stretched to fit.
 */
export type Geo =
  /** Paper, card, cloth [front, back: w × h]. Folds are given in the order in which they were folded: they open the other way round. */
  | { kind: 'sheet'; w: number; h: number; thick?: number; folds?: Fold[] }
  /** Swells out of its own drawing: cut out along the silhouette, raised by the relief [front, back]. Without a back the front shows through mirrored.
   *  `depth` is a factor for the relief. `bend` wraps the whole of it around the upright axis by so many degrees: 0 flat, 180 half round with the
   *  middle nearest to the player, negative the other way. The middle of the plate stays at the origin of the part, the sides move back. */
  | { kind: 'relief'; depth?: number; bend?: number }
  /** Solid board of any outline [front, back: w × h · side: way round × d]. */
  | { kind: 'slab'; w: number; h: number; d: number; outline?: Outline; bevel?: number }
  /** Six sides, each with its own plate [front, back: w × h · top, bottom: w × d · left, right: d × h]. */
  | { kind: 'box'; w: number; h: number; d: number; bevel?: number }
  /** Open towards the player [back: w × h · wall: way round × d · floor: inside size · inner: way round inside × depth · rim]. */
  | { kind: 'shell'; w: number; h: number; d: number; outline?: Outline; wall?: number; bevel?: number }
  /** A coin, a watch [front, back: 2r × 2r · side: way round × d]. */
  | { kind: 'disc'; r: number; d: number; bevel?: number }
  /** Standing upright, so that one looks across it into the far inside [outer: way round × w · inner: way round inside × w · rim]. */
  | { kind: 'ring'; r: number; w: number; thick: number }
  /** Turned on a lathe around the upright axis. Profile from top to bottom as [radius, y]; a third value 1 makes a sharp corner
   *  [outer: way round × length of the profile · inner, if it has a wall]. */
  | { kind: 'lathe'; profile: ([r: number, y: number] | [r: number, y: number, sharp: 1])[]; wall?: number }
  /** Wire, cord, handle along a smooth path [outer: length × way round]. */
  | { kind: 'tube'; path: V3[]; r: number | number[]; closed?: boolean };

export type Face = 'front' | 'back' | 'side' | 'top' | 'bottom' | 'left' | 'right' | 'wall' | 'floor' | 'inner' | 'outer' | 'rim';

// ───────────────────────────────────────────────────────────── joints

/**
 * How a part moves between shut (0) and open (1).
 * Parts that name the same `move` go together; `span` says in which stretch of the move this part has its turn.
 */
export type Joint = (
  /** Turns around a line through `at`, along `axis`, by `to` degrees. */
  | { type: 'hinge'; at: V3; axis: 'x' | 'y' | 'z' | V3; to: number }
  /** Slides by `by`. */
  | { type: 'slide'; by: V3 }
  /** Comes off: first straight up by `up`, then over to `by`, turned by `turn` degrees around z. */
  | { type: 'lift'; up: number; by: V3; turn?: number }
  /** Turns on the spot around `axis` through `at`. `stops` positions in a full circle: each click goes one further. */
  | { type: 'spin'; at?: V3; axis?: 'x' | 'y' | 'z'; stops: number }
  /** The folds of a sheet. */
  | { type: 'fold' }
) & {
  /** Name of the movement. Default: the id of the part. */
  move?: string;
  span?: [from: number, to: number];
};

/** Details of a movement, by name. All of it can be left out. */
export interface Move {
  /** Time of the first opening in ms. Later ones take 38 % of it. Default 280, folds 160 each. */
  ms?: number;
  /** Cannot be worked while this flag is not set. '!name' means: while it is set. */
  needs?: string;
  /** Other movements that must be open first, such as the clasp before the lid. */
  after?: string;
  /** Open when the thing first appears. */
  open?: boolean;
  /** Only for the pleasure of it: springs back by itself, like a bell or a button. */
  back?: boolean;
  /** false: the player cannot work it. The game moves it with thing.place(name, at): a needle, the hands of a clock. */
  hand?: boolean;
  /** Name for the sound of this movement, handed on in the events. */
  sound?: string;
}

// ───────────────────────────────────────────────────────────── things

export interface Part {
  id: string;
  /** Left out: only a joint that carries other parts. */
  geo?: Geo;
  /** Skins by face. `all` covers the faces that are not named. */
  skin?: Partial<Record<Face | 'all', Skin>>;
  at?: V3; rot?: V3; scale?: number;
  joint?: Joint;
  /** Only there while this flag is set. '!name' means: while it is not. */
  if?: string;
  /** Region for spots of this part that the plate does not name. */
  region?: string;
  parts?: Part[];
}

/** A place inside a thing for another thing: a pocket, a lid, an envelope. */
export interface Slot {
  id: string;
  /** Part it is fixed to, and where on it. */
  part: string; at?: V3; rot?: V3; scale?: number;
  /** Id of the thing that is in there at the beginning. */
  holds?: string;
  /** How it comes out before it is in the hand: far enough to clear the edge. */
  out?: V3;
  /** The movement that must be open to get at it. */
  when?: string;
}

/** A side on which a thing comes to rest while it is being turned. */
export interface Side {
  id: string;
  /** Turned around the upright axis, then tipped towards the player. front = 0, 0 · back = 180, 0 · top = 0, 90. */
  yaw: number; pitch: number;
  /** Any yaw will do: round things have no front. */
  round?: boolean;
}

export interface ThingDef {
  /** Material for the ear: the same words as in audio/types.ts. */
  mat: string;
  /** 0 a slip of paper, 1 a flat-iron: how much it tilts and lags in the hand. */
  weight?: number;
  parts: Part[];
  /** The E key goes through them in this order. */
  moves?: Record<string, Move>;
  slots?: Slot[];
  /** Default: front and back; for shapes with depth also left, right, top and bottom. */
  sides?: Side[];
  /** Size when it lies on the desk, as a factor. */
  rest?: number;
  /** How it lies on the desk. Default: front up. */
  lies?: { yaw?: number; pitch?: number };
  /** false: throws no shadow and takes none, like the lamp itself. */
  casts?: boolean;
  flags?: Flags;
}
