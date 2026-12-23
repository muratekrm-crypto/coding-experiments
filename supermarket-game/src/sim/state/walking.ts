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

/** What the legs of one body are to do. Everybody has one; who was never sent anywhere has no goal. */
export interface Walk {
  goal: Goal | null;
  /** Metres per second on this way. */
  pace: number;
  /** Where it stands or is going to stand. Null as long as no way was looked for. */
  post: Post | null;
  /** It has arrived. It may have made way for a moment, but comes back by itself. */
  there: boolean;
  /** The place it wanted is taken, and this is one close by where it waits for it. */
  second: boolean;
  /** The way as x, z, x, z, …, a quarter of a metre from point to point. Empty if there is nowhere to go. */
  route: number[];
  /** How many points of it are behind. Not a whole number. */
  at: number;
  /** Tick from which on it may look for a way. */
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
  /** The way out from under a shelf that was put there, as x, z, x, z, …; walls and shelves do not count on it. */
  out: number[] | null;
  /** Whom it made way for last, and the tick until which that one goes first. */
  lets: { to: number; until: number } | null;
}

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
}
