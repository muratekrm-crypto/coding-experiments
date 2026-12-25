/** Everybody as numbers, for the length of one tick: read from the state at its beginning, written back at its end. */
import * as exact from '../../shared/exact';
import type { Point } from '../../shared/grid';
import type { Body } from '../state/people';
import type { Walk } from '../state/walking';
import { isWide, needOf, type Ways } from './floor';
import type { Door } from './grid';

/** Seconds per tick. */
export const DT = 0.1;
/** Metres within which others matter. */
const NEAR = 4.5;
/** Metres two people may come closer than they are wide if one of them does not get on otherwise, and one person to a wall: arms and coats give way. */
const YIELD = { people: 0.05, walls: 0.08 };
/**
 * Ticks after which patience begins to end, and is at an end: without getting on, and without having got a metre further.
 * Until then one leaves others their air.
 */
const PATIENCE = { stuck: [4, 12], slow: [25, 40] } as const;
/** Metres round the middle of a door that belong to it. */
const DOORWAY = 1.8;
/** Somebody is so many times as deep as wide. */
const DEPTH = 0.8;
/** Metres of air on each side of somebody, with a basket on the arm and without. */
const AIR = { usual: 0.05, laden: 0.15 };
/** Metres a pram or wheelchair is narrower on each side than the circle it needs to turn. */
const SLENDER = 0.2;
/** Half as wide as the player, on all sides: where they stand nobody is to be seen from within. */
export const PLAYER = 0.28;
/** Half as wide as somebody who has tipped up their pram, and ticks without having got a metre further after which one does that. */
const TIPPED = 0.28;
const TIPS_AFTER = 40;
/** Metres that somebody else has to be nearer than a pram lets them before one knows that it is still tipped up. */
const AMONG = 0.08;

/** The room somebody's legs keep to a wall. It is a little less than what a way is planned with. */
export const wallOf = (radius: number) => radius - YIELD.walls;

export interface Mover {
  /** 0 is the player. */
  id: number;
  body: Body | null;
  walk: Walk | null;
  /** Everybody else within NEAR metres when the tick began. */
  near: Mover[];
  x: number;
  z: number;
  /** Metres per second during the last tick. */
  vx: number;
  vz: number;
  /** Direction it moves in and direction it faces. */
  course: number;
  heading: number;
  speed: number;
  radius: number;
  /** Half its width at the shoulders, and half its depth from front to back. */
  halfWidth: number;
  halfDepth: number;
  /** The direction it faces, as a step of length 1. */
  fx: number;
  fz: number;
  wide: boolean;
  /** Has a basket on the left arm. */
  laden: boolean;
  /** Metres of air others leave on each side of it, where there is room for that. */
  air: number;
  /** How much of that it still leaves to others itself: 1 all of it, 0 for somebody who has not got on for a while. */
  patient: number;
  /** Free room it has to keep to walls, and the least it plans with. */
  wall: number;
  need: number;
  /** The floor there is for it, and the point of that floor its feet are on: footOf() in floor.ts. The player goes anywhere. */
  ways: Ways | null;
  foot: number;
  /** On its way: it has a route and is not there yet. */
  going: boolean;
  /** Busy with its hands: it does not step aside. */
  still: boolean;
  /** The place in a queue, or −1. */
  inLine: number;

  /** Where it would like to go now if nobody was in the way: a step of length 1, and metres per second. */
  dx: number;
  dz: number;
  want: number;
  /** Where the route itself leads here, wherever it stands beside it. */
  tx: number;
  tz: number;
  /** What it does instead, after looking at the others. */
  gx: number;
  gz: number;
  go: number;
  /** Metres left of its route, and the way straight to its end. */
  rest: number;
  ex: number;
  ez: number;
  /** Who stands on its way and is to be walked round, on which side: +1 the right one. */
  round: Mover | null;
  side: 1 | -1;
  /** How far the way is moved aside for them, and after how many points of the route. */
  shiftX: number;
  shiftZ: number;
  shiftAt: number;
  /** Goes through the line at a till, in front of this one. */
  crosses: Mover | null;
  /** That gap is only just wide enough. */
  roundTight: boolean;
  /** Who is in its way, or −1. */
  blocker: number;
  /** Because of whom it does not go straight on, or −1. */
  evades: number;
  /** Whom it squeezes past, or −1. */
  tight: number;
  /** Which side that is on: +1 left. */
  tightSide: number;
  /** Goes through a gap in which there is hardly more room than it needs. */
  gap: boolean;
  /** The door it is about to go through, in which direction, and how many metres to its middle. */
  door: Door | null;
  doorWay: 1 | -1;
  doorFar: number;
  /** Lets others through a door first. */
  waits: boolean;
  /** Lets this one past somebody who stands in a narrow place. */
  waitsTurnOf: Mover | null;
}

const pool: Mover[] = [];

function createMover(): Mover {
  return {
    id: 0, body: null, walk: null, near: [], x: 0, z: 0, vx: 0, vz: 0, course: 0, heading: 0, speed: 0, radius: 0, halfWidth: 0, halfDepth: 0, fx: 0, fz: 1, wide: false, laden: false, air: 0, patient: 1, wall: 0, need: 0, ways: null, foot: -1,
    going: false, still: false, inLine: -1, dx: 0, dz: 0, want: 0, tx: 0, tz: 0, gx: 0, gz: 0, go: 0, rest: 0, ex: 0, ez: 0, round: null, side: 1, shiftX: 0, shiftZ: 0, shiftAt: 0, crosses: null, roundTight: false, blocker: -1, evades: -1, tight: -1, tightSide: 0, gap: false,
    door: null, doorWay: 1, doorFar: 0, waits: false, waitsTurnOf: null,
  };
}

/** The mover at this place of the list, as if it was new. */
export function takeMover(index: number, id: number, x: number, z: number, radius: number): Mover {
  const mover = (pool[index] ??= createMover());
  mover.id = id;
  mover.body = null;
  mover.walk = null;
  mover.near.length = 0;
  mover.x = x;
  mover.z = z;
  mover.vx = 0;
  mover.vz = 0;
  mover.course = 0;
  mover.heading = 0;
  mover.speed = 0;
  widen(mover, radius);
  load(mover, false);
  mover.patient = 1;
  mover.ways = null;
  mover.foot = -1;
  mover.going = false;
  mover.still = false;
  mover.inLine = -1;
  mover.dx = 0;
  mover.dz = 0;
  mover.want = 0;
  mover.tx = 0;
  mover.tz = 0;
  mover.gx = 0;
  mover.gz = 0;
  mover.go = 0;
  mover.rest = 0;
  mover.ex = 0;
  mover.ez = 0;
  mover.round = null;
  mover.side = 1;
  mover.shiftX = 0;
  mover.shiftZ = 0;
  mover.shiftAt = 0;
  mover.crosses = null;
  mover.roundTight = false;
  mover.blocker = -1;
  mover.evades = -1;
  mover.tight = -1;
  mover.tightSide = 0;
  mover.gap = false;
  mover.door = null;
  mover.doorWay = 1;
  mover.doorFar = 0;
  mover.waits = false;
  mover.waitsTurnOf = null;
  return mover;
}

/** Tells everybody who is close enough to matter during this tick. */
export function introduce(movers: readonly Mover[]): void {
  for (let i = 0; i < movers.length; i++) {
    const a = movers[i] as Mover;
    for (let j = i + 1; j < movers.length; j++) {
      const b = movers[j] as Mover;
      const x = a.x - b.x;
      const z = a.z - b.z;
      if (x * x + z * z > NEAR * NEAR) continue;
      a.near.push(b);
      b.near.push(a);
    }
  }
}

function widen(mover: Mover, radius: number): void {
  mover.radius = radius;
  mover.wide = isWide(radius);
  mover.halfWidth = mover.wide ? radius - SLENDER : radius;
  mover.halfDepth = mover.wide || mover.id === 0 ? radius : radius * DEPTH;
  mover.wall = wallOf(radius);
  mover.need = needOf(radius);
}

/**
 * Three prams in one corner never get away from each other. Whoever has not got a metre further for some seconds tips
 * theirs up and takes no more room than others on foot, until nobody is that close any more. `slow`: ticks since that metre.
 */
export function tipUp(mover: Mover, slow: number): void {
  if (mover.wide && (slow > TIPS_AFTER || mover.near.some((it) => isAmong(mover, it)))) widen(mover, TIPPED);
}

function isAmong(me: Mover, it: Mover): boolean {
  const [x, z] = [it.x - me.x, it.z - me.z];
  const far = Math.max(1e-6, exact.length(x, z));
  return far < reachOf(me, x / far, z / far) + reachOf(it, x / far, z / far) - AMONG;
}

/** With a basket on the arm or without: others keep further away from it then. In a door everybody goes past everybody as close as they can. */
export function load(mover: Mover, laden: boolean, doors: readonly Door[] = []): void {
  mover.laden = laden;
  const isAtDoor = doors.some(({ x, z }) => exact.square(x - mover.x) + exact.square(z - mover.z) < exact.square(DOORWAY));
  mover.air = isAtDoor ? 0 : laden ? AIR.laden : AIR.usual;
}

/** Ticks for which it has not got on, and for which it has not got a metre further. */
export function wear(mover: Mover, stuck: number, slow: number): void {
  mover.patient = mover.air === 0 ? 0 : Math.min(left(stuck, PATIENCE.stuck), left(slow, PATIENCE.slow));
}

const left = (ticks: number, [from, to]: readonly [number, number]) => Math.min(1, Math.max(0, (to - ticks) / (to - from)));

/** Metres of air between the two, as long as they have the patience for it. */
export const airOf = (a: Mover, b: Mover) => (a.air + b.air) * Math.min(a.patient, b.patient);

const yieldOf = (a: Mover, b: Mover) => (a.id === 0 || b.id === 0 ? 0 : YIELD.people * (1 - Math.min(a.patient, b.patient)));

/** Turns it, in the numbers that others look at. */
export function face(mover: Mover, heading: number): void {
  mover.heading = heading;
  mover.fx = exact.sin(heading);
  mover.fz = exact.cos(heading);
}

/** Metres it reaches in the direction x, z of length 1: people are ovals from above. */
export function reachOf({ halfWidth, halfDepth, fx, fz }: Mover, x: number, z: number): number {
  const side = (x * fz - z * fx) * halfWidth;
  const front = (x * fx + z * fz) * halfDepth;
  return Math.sqrt(side * side + front * front);
}

/** Metres of air between two who stand beside each other for a while. */
const ELBOWS = 0.03;
/** Where a basket hangs, to the left of its owner and ahead, and half as wide as it is (metres). */
const BASKET = { left: 0.38, ahead: 0.36, half: 0.21 };

/** The same with what hangs on the arm: that far others stay away who stand there as well. */
export function spaceOf(it: Mover, x: number, z: number): number {
  const own = reachOf(it, x, z);
  if (!it.laden) return own;
  return Math.max(own, (x * it.fz - z * it.fx) * BASKET.left + (x * it.fx + z * it.fz) * BASKET.ahead + BASKET.half);
}

/** Somebody who stands somewhere, or is going to. Without a heading nobody knows on which side the basket is. */
export interface Stand {
  x: number;
  z: number;
  heading: number | null;
  radius: number;
  laden: boolean;
}

/** Whether two can stand like that without an elbow or a basket of one of them in the other. */
export function fitTogether(a: Stand, b: Stand): boolean {
  const [x, z] = [b.x - a.x, b.z - a.z];
  const far = x * x + z * z;
  if (far < exact.square(a.radius + b.radius + ELBOWS)) return false;
  if (far > exact.square(a.radius + b.radius + 1)) return true;
  const [p, q] = [basketOf(a), basketOf(b)];
  if (p && exact.square(b.x - p.x) + exact.square(b.z - p.z) < exact.square(b.radius + BASKET.half)) return false;
  if (q && exact.square(a.x - q.x) + exact.square(a.z - q.z) < exact.square(a.radius + BASKET.half)) return false;
  return !p || !q || exact.square(p.x - q.x) + exact.square(p.z - q.z) >= exact.square(2 * BASKET.half);
}

function basketOf({ x, z, heading, laden }: Stand): Point | null {
  if (!laden || heading === null) return null;
  const [sin, cos] = [exact.sin(heading), exact.cos(heading)];
  return { x: x + cos * BASKET.left + sin * BASKET.ahead, z: z - sin * BASKET.left + cos * BASKET.ahead };
}

/** Metres that an arm needs beside somebody it goes past. */
const PAST = 0.1;

/** Whether an arm that goes from one place to the other gets in the way of whoever stands there. */
export function goesAcross(from: Point, to: Point, { x, z, radius }: Readonly<{ x: number; z: number; radius: number }>): boolean {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const [ox, oz] = [x - from.x, z - from.z];
  const part = Math.min(1, (ox * dx + oz * dz) / Math.max(1e-6, dx * dx + dz * dz));
  return part > 0 && exact.square(ox - dx * part) + exact.square(oz - dz * part) < exact.square(radius + PAST);
}

/** The distance these two never go below, the way they stand to each other now. */
export function closest(a: Mover, b: Mover): number {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const distance = Math.sqrt(x * x + z * z);
  if (distance < 1e-6) return a.halfWidth + b.halfWidth;
  return reachOf(a, x / distance, z / distance) + reachOf(b, x / distance, z / distance) - yieldOf(a, b);
}

/** The distance between the ways of two people so that `me`, walking in the direction x, z, gets past the other one. */
export function abreast(me: Mover, it: Mover, x: number, z: number): number {
  return me.halfWidth + reachOf(it, -z, x) - yieldOf(me, it);
}
