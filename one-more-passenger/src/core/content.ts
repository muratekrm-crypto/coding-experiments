import type { Effect } from './effects.ts';
import type { Sheet } from './sheet.ts';
import type { GameState } from './state.ts';

/** What an act brings along, as plain data. The files are in `data/`. */
export interface Content {
  /** Numbers of the bus that this act sets anew. */
  base: Partial<Sheet>;
  /** Holes in the body from the start, the usual one first. Parts can open more. */
  openings: readonly string[];
  kinds: readonly KindDef[];
  /** In the order in which they should turn up. */
  parts: readonly PartDef[];
  /** By number of people. The last one is the goal of the act. */
  milestones: readonly Milestone[];
  /** What may be going on at a stop. In the order in which it should turn up. */
  moods?: readonly MoodDef[];
}

/** Ordinary people. Whoever walks on by themselves is of this kind. */
export const REGULAR = 'regular';
/** From Act III on: a whole load of them, folded. It rides as one party, and two of them never become one. */
export const PARCEL = 'parcel';

export interface KindDef {
  id: string;
  name: string;
  about: string;
  /** Heads, room and fare of the party: a regular is 1, 1 and 1, and so is whatever is left out. */
  people?: number;
  room?: number;
  fare?: number;
  /** How rough it is to shove them. Default 1. */
  shock?: number;
  /** How much air they drag in with them, against others of their size. Default 1. */
  air?: number;
  /** They are as many as they are: a team, a bride. Everybody else comes by the armful, once there are armfuls (`bundle`). */
  whole?: boolean;
  /** How often they come, against the others. 0 = only where something brings them along. */
  weight: number;
  /** When they are seen for the first time. */
  meet?: Condition;
  /** At work while they are aboard. */
  effects?: readonly Effect[];
}

export interface PartDef {
  id: string;
  name: string;
  /** What it does, for the price tag. */
  about: string;
  /** One price for each level. */
  price: readonly number[];
  /** After those it can be bought for ever, each time this many times dearer. */
  more?: number;
  needs?: readonly string[];
  /** When it first hangs on the wall, and when it is taken off again. */
  shown?: Condition;
  until?: Condition;
  /** Where the view bolts it on. */
  slot: Slot;
  effects: readonly Effect[];
}

export interface Milestone {
  id: string;
  /** People at once. */
  at: number;
  /** For the road sign. What waits there, the goal finds out by itself. */
  name: string;
  /** From then on the body holds this many times more. The last one of an act splits the seams. */
  room?: number;
}

/** Something that is going on at a stop, and changes for one trip what is smart to do. */
export interface MoodDef {
  id: string;
  /** Painted on the picture as it comes into sight. Empty = it comes unannounced. */
  name: string;
  /** Under the name: what to do. */
  about: string;
  /** After so many trips at the earliest, and when this is met. */
  after?: number;
  meet?: Condition;
  /** So many times in a whole game. Default: whenever it is its turn. And when it is over with it: people have other things on their minds. */
  most?: number;
  until?: Condition;
  /** It goes on in the street inside the bus, not in the one outside. */
  inside?: true;
  /** In force from the moment the stop comes into sight until the bus leaves it or bursts. */
  effects: readonly Effect[];
}

/** The anchors of the bus art, the body as a whole, and the hand. */
export const SLOTS = [
  'roof.rear', 'roof.mid', 'roof.front', 'rear.top', 'door.top', 'door.bottom', 'skirt.rear', 'skirt.mid', 'skirt.front', 'belly.mid', 'cab.roof', 'cab.hood',
  'cab.mirror', 'cab.window', 'cab.nose', 'bumper', 'exhaust', 'wheel.rear', 'wheel.front', 'whistle', 'body', 'hand',
] as const;
export type Slot = (typeof SLOTS)[number];

/** Met when everything that is given is met. All of it only ever grows, so what is met stays met. */
export interface Condition {
  best?: number;
  trips?: number;
  bursts?: number;
  earned?: number;
  streak?: number;
  part?: string;
  /** This act has begun. */
  act?: string;
  /** Act IV: everybody who lives in this district is aboard. */
  empty?: string;
}

export function meets(s: GameState, c: Condition = {}): boolean {
  return (
    s.best >= (c.best ?? 0) && s.stats.trips >= (c.trips ?? 0) && s.stats.bursts >= (c.bursts ?? 0) && s.stats.earned >= (c.earned ?? 0) &&
    s.stats.longestStreak >= (c.streak ?? 0) && (c.part === undefined || (s.parts[c.part] ?? 0) > 0) && (c.act === undefined || c.act in s.layers) &&
    (c.empty === undefined || ((s.layers['city'] as { done?: readonly string[] } | undefined)?.done?.includes(c.empty) ?? false))
  );
}
