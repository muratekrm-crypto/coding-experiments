// The list of everything that can be heard, for those who build the pen, the land and the flow. Nothing here needs an ear or a
// browser to be read:
//
//   sounds.play('riverDrains', { at, x: 0.3, depth: 0.7, to: { x: 0.35, depth: 0.1 }, length: 5 })
//
// Every call may also be given
//   at      when it starts, in seconds on `sounds.now`; left out, at once. Give times ahead: a wave knows when it will be where
//   x       0 the left edge of the land, 1 its right      (ignored by the hand, whose place is the paper)
//   depth   0 at our feet, 1 at the horizon
//   louder  decibels more (or less) than the list says
// and gives back something with `stop(at?, fade?)`.
//
// What lasts as long as something else lasts is not in this list: `sounds.pen(...)` for the moving pen, `sounds.room(...)` for the
// air, the water, the wood, the wind and the night. See sounds.ts.
import type { Bus } from '../engine/engine.ts';
import type { Spot } from '../engine/place.ts';

export type Ground = 'grass' | 'mud' | 'snow' | 'ice' | 'wood' | 'stone';
export type Songbird = 'blackbird' | 'chaffinch' | 'tit' | 'robin' | 'pigeon';

/** For what runs across the land: it starts at x and depth and ends here. */
interface Run { to?: Spot; /** cells it covers; 4 */ length?: number; /** seconds until it gets there; by default what the waves need */ duration?: number }
interface Lasting { /** seconds */ duration?: number }
interface Sized { /** 0 a puddle, 1 the biggest lake a sheet can hold; 0.5 */ size?: number }

export interface Params {
  // the hand
  nibDown: object;
  refuse: object;
  wellClinks: object;
  inkDrop: object;
  slipLift: object;
  slipDrop: object;
  paperSlide: Lasting;
  unfold: Lasting & { /** how many folds open, one after the other; 3 */ creases?: number };
  fold: Lasting & { creases?: number };
  hover: object;
  // water
  riverRuns: Run;
  riverDrains: Run;
  lakeBursts: Lasting & Sized;
  lakeFills: Lasting & Sized;
  lakeDrains: Lasting & Sized;
  splash: { /** 0 a pebble, 1 a cow; 0.3 */ size?: number };
  fishFlaps: Lasting;
  // winter
  frost: Run;
  thaw: Lasting;
  // wood
  woodGrows: Lasting & { to?: Spot; /** when (seconds after `at`) and where each tree comes up; left out, nine of them on the way to `to` */ trees?: readonly Tree[] };
  woodSinks: Lasting & { to?: Spot; trees?: readonly Tree[] };
  logsKnock: Lasting;
  // ground
  landRises: Lasting & Sized;
  landSinks: Lasting & Sized;
  roadLaid: Run;
  planks: Lasting & { to?: Spot; count?: number };
  // post
  boot: { ground?: Ground; run?: boolean };
  letterPulled: object;
  letterboxFlap: { /** `opens`, `shuts`, or both a third of a second apart */ move?: 'opens' | 'shuts' };
  letterFalls: object;
  flagUp: object;
  postmark: object;
  stampAwarded: object;
  reel: Lasting;
  catch: object;
  // creatures
  sheep: { /** 0 ewe, 1 ram, 2 lamb */ who?: 0 | 1 | 2 };
  duck: object;
  geese: { on?: 'water' | 'ice' | 'grass' };
  songbird: { who?: Songbird };
  cuckoo: object;
  owl: object;
  bull: { does?: 'breathes' | 'snorts' | 'lows' };
  frogs: Lasting;
  bell: { strokes?: number };
  // interface
  undo: object;
  reset: object;
  press: object;
}

export interface Tree extends Spot { at: number; /** 1 is a grown tree */ size?: number }

export type EventName = keyof Params;

export interface Entry {
  bus: Bus;
  /** Typical length in seconds, without the air that answers. */
  seconds: number;
  /** Loudness of its loudest 0.4 s in the middle of the land, in LUFS. The air of a meadow is about -36, the postmark -16. */
  level: number;
  /** How many may sound at once. One more, and the oldest makes room. */
  most: number;
  /** Who gives way when everything sounds at once: 1 nobody would miss it, 9 never. */
  rank: number;
  /** Decibels by which everything else steps back for a moment. */
  clears?: number;
  means: string;
}

export const EVENTS: Record<EventName, Entry> = {
  nibDown: { bus: 'hand', seconds: 0.05, level: -40, most: 3, rank: 5, means: 'the nib touches the paper: a line begins' },
  refuse: { bus: 'hand', seconds: 0.12, level: -37.5, most: 2, rank: 6, means: 'a printed line will not move: small, dry, final' },
  wellClinks: { bus: 'hand', seconds: 0.3, level: -37, most: 2, rank: 6, means: 'no ink of that colour left: the nib taps the empty glass' },
  inkDrop: { bus: 'hand', seconds: 0.3, level: -32, most: 3, rank: 5, means: 'a drop goes back into the well' },
  slipLift: { bus: 'hand', seconds: 0.18, level: -34, most: 2, rank: 6, means: 'the pin comes out and the slip of paper lifts' },
  slipDrop: { bus: 'hand', seconds: 0.25, level: -33, most: 2, rank: 6, means: 'the slip lands and the pin goes in' },
  paperSlide: { bus: 'hand', seconds: 0.35, level: -32, most: 2, rank: 4, means: 'a sheet or a letter slides over the table' },
  unfold: { bus: 'hand', seconds: 1.0, level: -28, most: 2, rank: 7, means: 'the map opens, fold after fold' },
  fold: { bus: 'hand', seconds: 0.9, level: -28, most: 2, rank: 7, means: 'the paper is folded and the crease pressed flat' },
  hover: { bus: 'hand', seconds: 0.05, level: -50, most: 2, rank: 1, means: 'the pen passes over something it could touch: barely there' },

  riverRuns: { bus: 'land', seconds: 1.7, level: -23, most: 3, rank: 7, means: 'water comes down a bed; the front of it runs from x to `to`' },
  riverDrains: { bus: 'land', seconds: 1.4, level: -24, most: 3, rank: 7, means: 'the river runs dry from the cut downwards, gurgling as it goes' },
  lakeBursts: { bus: 'land', seconds: 2.2, level: -21, most: 2, rank: 8, clears: 3, means: 'the bank gives and the lake pours through the gap' },
  lakeFills: { bus: 'land', seconds: 2.6, level: -23, most: 2, rank: 7, means: 'water rises in a place and settles' },
  lakeDrains: { bus: 'land', seconds: 2.4, level: -22, most: 2, rank: 7, means: 'the lake is sucked away; last drops' },
  splash: { bus: 'land', seconds: 0.7, level: -26, most: 3, rank: 5, means: 'something falls into water' },
  fishFlaps: { bus: 'land', seconds: 1.3, level: -28, most: 2, rank: 5, means: 'a fish on mud, for as long as it is allowed to be funny' },

  frost: { bus: 'land', seconds: 1.7, level: -23, most: 2, rank: 7, means: 'frost runs over water from x to `to`: crackle, and the long falling notes of lake ice' },
  thaw: { bus: 'land', seconds: 2.2, level: -29, most: 2, rank: 5, means: 'winter leaves: drips and slush' },

  woodGrows: { bus: 'land', seconds: 2.2, level: -22, most: 2, rank: 7, means: 'trees push up one by one, each at its own time and place' },
  woodSinks: { bus: 'land', seconds: 2.0, level: -24, most: 2, rank: 7, means: 'the trees go back into the ground' },
  logsKnock: { bus: 'land', seconds: 1.2, level: -26, most: 2, rank: 5, means: 'floating trunks knock together' },

  landRises: { bus: 'land', seconds: 2.0, level: -21, most: 2, rank: 8, clears: 3, means: 'the ground lifts a storey: deep, slow, stones rolling off' },
  landSinks: { bus: 'land', seconds: 2.0, level: -22, most: 2, rank: 8, means: 'the ground comes down again and sits' },
  roadLaid: { bus: 'land', seconds: 0.9, level: -25, most: 2, rank: 6, means: 'cobbles are set down in a run from x to `to`, and tamped' },
  planks: { bus: 'land', seconds: 0.9, level: -24, most: 2, rank: 6, means: 'a bridge: planks dropped into place one after the other' },

  boot: { bus: 'post', seconds: 0.2, level: -34, most: 3, rank: 3, means: 'one step of the postie; never twice the same' },
  letterPulled: { bus: 'post', seconds: 0.3, level: -30, most: 2, rank: 5, means: 'a letter comes out of the bag' },
  letterboxFlap: { bus: 'post', seconds: 0.6, level: -29, most: 2, rank: 6, means: 'the iron flap of the letterbox' },
  letterFalls: { bus: 'post', seconds: 0.35, level: -29, most: 2, rank: 6, means: 'the letter lands at the bottom of the box' },
  flagUp: { bus: 'post', seconds: 0.4, level: -29, most: 2, rank: 6, means: 'the little red flag goes up' },
  postmark: { bus: 'post', seconds: 0.45, level: -16, most: 2, rank: 9, clears: 6, means: 'the stamp comes down: delivered. The best sound in the game' },
  stampAwarded: { bus: 'post', seconds: 1.8, level: -22, most: 1, rank: 8, clears: 4, means: 'a stamp is torn off its sheet and pressed into the album' },
  reel: { bus: 'post', seconds: 1.2, level: -28, most: 1, rank: 5, means: 'the Angler winds in' },
  catch: { bus: 'post', seconds: 1.5, level: -23, most: 1, rank: 7, means: 'the Angler has one' },

  sheep: { bus: 'land', seconds: 0.8, level: -29, most: 3, rank: 4, means: 'a sheep has an opinion' },
  duck: { bus: 'land', seconds: 0.9, level: -30, most: 2, rank: 4, means: 'a duck laughs' },
  geese: { bus: 'land', seconds: 2.4, level: -25, most: 1, rank: 6, means: 'geese come down on water, grass, or (to their surprise) ice' },
  songbird: { bus: 'land', seconds: 1.8, level: -34, most: 3, rank: 2, means: 'one phrase of a bird' },
  cuckoo: { bus: 'land', seconds: 1.8, level: -33, most: 1, rank: 2, means: 'twice, from far off' },
  owl: { bus: 'land', seconds: 2.8, level: -32, most: 1, rank: 3, means: 'night has come' },
  bull: { bus: 'land', seconds: 1.6, level: -33, most: 2, rank: 6, means: 'the bull breathes; snorts (7 dB more) or lows (10 more)' },
  frogs: { bus: 'land', seconds: 2.0, level: -33, most: 2, rank: 2, means: 'two or three frogs talk' },
  bell: { bus: 'land', seconds: 4.5, level: -26, most: 2, rank: 6, means: 'the chapel, far across the valley' },

  undo: { bus: 'interface', seconds: 0.4, level: -27.5, most: 4, rank: 6, means: 'one step back. Quick ones walk down a scale' },
  reset: { bus: 'interface', seconds: 0.9, level: -27, most: 1, rank: 7, means: 'the whole sheet as it was' },
  press: { bus: 'interface', seconds: 0.08, level: -39, most: 2, rank: 5, means: 'a pencil mark in the margin is pressed' },
};

export const EVENT_NAMES = Object.keys(EVENTS) as EventName[];
