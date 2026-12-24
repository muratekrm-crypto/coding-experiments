/** Everybody as numbers, for the length of one tick: read from the state at its beginning, written back at its end. */
import * as exact from '../../shared/exact';
import type { Body } from '../state/people';
import type { Walk } from '../state/walking';
import { isWide, needOf, type Ways } from './floor';
import type { Door } from './grid';

/** Seconds per tick. */
export const DT = 0.1;
/** Metres within which others matter. */
const NEAR = 4.5;
/** Metres two people may come closer than they are wide, and one person to a wall: arms and coats give way. */
const YIELD = { people: 0.05, walls: 0.08 };
/** Somebody is so many times as deep as wide. */
const DEPTH = 0.6;
/** Metres a pram or wheelchair is narrower on each side than the circle it needs to turn. */
const SLENDER = 0.2;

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
    id: 0, body: null, walk: null, near: [], x: 0, z: 0, vx: 0, vz: 0, course: 0, heading: 0, speed: 0, radius: 0, halfWidth: 0, halfDepth: 0, fx: 0, fz: 1, wide: false, wall: 0, need: 0, ways: null, foot: -1,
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
  mover.radius = radius;
  mover.wide = isWide(radius);
  mover.halfWidth = mover.wide ? radius - SLENDER : radius;
  mover.halfDepth = mover.wide ? radius : radius * DEPTH;
  mover.wall = wallOf(radius);
  mover.need = needOf(radius);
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

/** The distance these two never go below, the way they stand to each other now. */
export function closest(a: Mover, b: Mover): number {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const distance = Math.sqrt(x * x + z * z);
  if (distance < 1e-6) return a.halfWidth + b.halfWidth;
  return reachOf(a, x / distance, z / distance) + reachOf(b, x / distance, z / distance) - YIELD.people;
}

/** The distance between the ways of two people so that `me`, walking in the direction x, z, gets past the other one. */
export function abreast(me: Mover, it: Mover, x: number, z: number): number {
  return me.halfWidth + reachOf(it, -z, x) - YIELD.people;
}
