/** Where everybody is going, who stands in line, and which doors are in use. Kept by systems/movement.ts. */
import type { Point, Turn } from '../../shared/grid';

/** Where somebody wants to be. `pace` in walkTo() says how fast. */
export type Goal =
  /** A place on the floor, looking this way when there. With `pass` it is reached in passing, without a stop. */
  | { to: 'point'; x: number; z: number; heading?: number; pass?: boolean }
  /** In front of a slot ("12:3:0"), near enough to reach it; next to those who are there already. */
  | { to: 'slot'; slot: string }
  /** Anywhere along one side of a piece of furniture; the front unless given. */
  | { to: 'side'; piece: number; side?: Turn }
  /** A named point of a piece of furniture: `customer`, `operator`, … */
  | { to: 'stand'; piece: number; point: string }
  /** The end of the queue at a till, and step by step to its points `queue` and `customer`. */
  | { to: 'queue'; piece: number }
  /** Just inside or just outside a door. */
  | { to: 'door'; door: string; side: 'in' | 'out' }
  /** Out of sight along the street, the nearest way unless given. */
  | { to: 'away'; way?: Exit }
  /** Beside somebody, to talk to them. 0 is the player. */
  | { to: 'body'; body: number };

/** The ends of the street, seen from the street: our pavement and the one across, and the side street. */
export type Exit = 'left' | 'right' | 'far_left' | 'far_right' | 'side';

/** A place to stand at. */
export interface Post extends Point {
  /** Which way to look there, or null if it does not matter. */
  heading: number | null;
}

/**
 * What the legs of one body are to do. Everybody has one; who was never sent anywhere has no goal.
 *
 * What may hold together, at the end of every tick (checked by walksOf() in tests/sim/nav-helpers.ts):
 * - Everybody stands on the floor there is for them (footOf() in nav/floor.ts), or is on the way out to it: `out`.
 * - Without a goal one is `there`. With a goal and not `there` one has a route, or it is clear what one waits for: a turn
 *   to look for a way (`look`, a second or two), a place that is taken (`second`), the line one stands in, somebody one has
 *   made way for (`aside`), or the way `out`.
 * - A route ends at the post, or a step aside from the way of somebody else.
 * - Who comes `out` has no route and makes way for nobody. Who waits for a place is not there.
 * - `trouble` is about one goal, and begins anew with the next one. `watch` is about the person, and no new goal resets it.
 */
export interface Walk {
  goal: Goal | null;
  /** Metres per second on this way. */
  pace: number;
  /** Where it stands or is going to stand; with a new goal still the last place, until a way is looked for. */
  post: Post | null;
  /** It has arrived. It may have made way for a moment, but comes back by itself. */
  there: boolean;
  /** The place it wanted is taken, and this is one close by where it waits for it. */
  second: boolean;
  /** The way as x, z, x, z, …, a quarter of a metre from point to point. Empty if there is nowhere to go. */
  route: number[];
  /** How many points of it are behind. Not a whole number. */
  at: number;
  /** Tick from which on it may look for a way. Whoever has waited longest is next. */
  look: number;
  /** Wants a better way than this route, and walks on along it until then. */
  again: boolean;
  /** Radians per second it turns with. */
  spin: number;
  /** Radians the body is turned away from the way it walks, while it squeezes past somebody. */
  twist: number;
  trouble: Trouble;
  /** Makes way for somebody. */
  aside: Aside | null;
  /** The way out from where there is no floor for it, as x, z, x, z, …; shelves do not count on it. */
  out: number[] | null;
  /** Whom it made way for last, and the tick until which that one goes first. */
  lets: { to: number; until: number } | null;
  watch: Watch;
}

/** What the watch of nav/watch.ts knows about somebody. */
export interface Watch {
  /** Where they were when it began, and the last tick in which they wanted to get anywhere. */
  x: number;
  z: number;
  last: number;
  /** Ticks since then without getting on and without a reason. */
  ticks: number;
  /** Kinds of help they have had. */
  step: number;
  /** The last goal since then to which they knew no way. Whoever wants to get there once more has not got on, whatever they did in between. */
  failed: Goal | null;
}

/**
 * Nothing leads there; the place or person does not exist (any more); stuck for 15 s; waited 15 s for a place at a
 * shelf, or the line at the till is as long as it can be.
 */
export type FailReason = 'unreachable' | 'gone' | 'stuck' | 'taken';

/** What the watch does for somebody who does not get on, one after the other. */
export type Help = 'way' | 'place' | 'goal' | 'out';

/** What is known about not getting on. */
export interface Trouble {
  /** Fewest metres that were left on this route so far, and the tick at which that was. */
  left: number;
  since: number;
  /** Tick since which it has not come further than a metre from x, z. */
  begin: number;
  x: number;
  z: number;
  /** Other ways tried since then. */
  tries: number;
  /** `walk.blocked` was sent. */
  told: boolean;
  /** Tick at which it last said excuse me. */
  excused: number;
}

/** Steps out of the way of this body, and goes on when it is past. */
export interface Aside {
  for: number;
  /** Tick after which it goes on in any case, and ticks without getting on after which it does so earlier. */
  until: number;
  patience: number;
  /** Where it was in the way. */
  x: number;
  z: number;
}

export interface Queue {
  /** The first one in front. */
  line: Waiting[];
}

export interface Waiting {
  id: number;
  /** Metres behind the front, along the line. */
  far: number;
  /** Metres it leaves to the one before it. */
  gap: number;
  /** Tick until which it leaves room for somebody to walk through the line. */
  opens: number;
  /** The last place at the till, 1 or 0, of which `queue.reached` told; 2 before that. */
  told: number;
}

export interface DoorState {
  /** 0 closed, 1 open. */
  open: number;
  /** Bodies on their way through, with their direction: +1 or −1 along z or x. */
  users: { id: number; way: 1 | -1 }[];
  /** Holds the door for the next one. */
  heldBy: number | null;
  /** Tick until which it stays open. */
  until: number;
  /** How many went through one after the other while somebody waited on the other side; negative in direction −1. */
  row: number;
}

export interface WalkingState {
  walks: Record<number, Walk>;
  /** By the number of the piece of furniture with the till. */
  queues: Record<number, Queue>;
  /** By the id of the opening. Doors that nobody has used yet are missing. */
  doors: Record<string, DoorState>;
  /** The floor all routes were made for. */
  floor: string;
  /** Where the player was a tick ago. */
  player: Point;
  /** How often the watch had to help somebody. In a healthy shop that is never. */
  helped: number;
}
