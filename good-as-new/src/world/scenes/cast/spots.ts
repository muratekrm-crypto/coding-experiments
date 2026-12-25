/**
 * From the name of a place to somewhere one can stand. A spot is only where somebody would stand if
 * nobody else did: you may be in it, a car may have its door open there, and "with you" is wherever
 * you are. And a spot has a direction, but people stand towards whom they mean.
 */
import { Vector3 } from 'three';
import { SPOTS } from '../../../content/story/places.ts';
import type { SpotId } from '../../../content/story/places.ts';
import { ahead, between, yawOf } from '../../people/puppet-moves.ts';
import type { Seat } from '../../people/puppet-moves.ts';
import { REACH } from './reach.ts';
import type { Room } from './room.ts';
import type { PersonId } from '../../../sim/index.ts';

export interface Stand {
  readonly at: Vector3;
  readonly yaw: number;
  /** He sits here, and `at` is where he stands before he does. */
  readonly seat: string | null;
}

/** From the middle of you to the middle of whoever has come to you: near enough for a hand. */
const WITH_YOU = 0.98;
/** Nobody stands closer to you than that by himself. */
const APART = 0.74;
/** What is this far round to the side, degrees, one turns to; and then not quite. */
const ASIDE = 48;
const NOT_QUITE = 18;

/** Somebody's direction towards whom he means: a shoulder is always a little open. */
export function towards(from: Vector3, to: Vector3, now: number): number {
  const yaw = yawOf(to.clone().sub(from).setY(0));
  const off = between(now, yaw);
  return Math.abs(off) <= ASIDE ? now : yaw - Math.sign(off) * NOT_QUITE;
}

/** Beside something that is taken: the nearest place round it where one fits and is out of your way. */
function beside(who: unknown, at: Vector3, from: Vector3, room: Room): Vector3 {
  const fits = (p: Vector3): boolean => flat(p, room.you) >= APART && room.ways.fits(p.x, p.z) && room.ways.free(who, p);
  if (fits(at)) return at;
  let [best, least] = [at, Infinity];
  for (const far of [0.35, 0.6, 0.9, 1.2]) {
    for (let i = 0; i < 16; i++) {
      const p = at.clone().add(ahead(i * 22.5, far));
      const cost = far + 0.15 * flat(p, from);
      if (cost < least && fits(p)) [best, least] = [p, cost];
    }
    if (least < Infinity) break;
  }
  return best;
}

/** An arm's length from you, where you can see him without turning round, and on the side he comes from. */
function withYou(who: unknown, from: Vector3, room: Room): Vector3 {
  const { you } = room;
  const yours = yawOf(room.ahead);
  let [best, least] = [you.clone().setY(0).add(ahead(yours, WITH_YOU)), Infinity];
  for (let i = -5; i <= 5; i++) {
    for (const far of [WITH_YOU, WITH_YOU + 0.3]) {
      const p = you.clone().setY(0).add(ahead(yours + i * 24, far));
      if (!room.ways.fits(p.x, p.z) || !room.ways.free(who, p)) continue;
      // Not in front of your nose, and not behind your ear.
      const cost = flat(p, from) + Math.abs(Math.abs(i) - 2) * 0.22 + (far > WITH_YOU ? 0.4 : 0);
      if (cost < least) [best, least] = [p, cost];
    }
  }
  return best;
}

const flat = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);

interface Wants {
  readonly who: PersonId;
  /** What he is to `ways`. */
  readonly me: unknown;
  readonly from: Vector3;
  /** Whom or what it is about. */
  readonly to: Vector3 | null;
  /** He is there already and faces that way, and has no reason to turn. */
  readonly stays: number | null;
  /** He may sit where there is a seat. */
  readonly sits: boolean;
}

export function standAt(spot: SpotId, { who, me, from, to, stays, sits }: Wants, room: Room): Stand {
  if (spot === 'you') {
    const at = withYou(me, from, room);
    return { at, yaw: yawOf(room.you.clone().sub(at).setY(0)), seat: null };
  }
  const { at: [x, , z], turn, car } = SPOTS[spot] as { at: readonly [number, number, number]; turn: number; car?: true };
  const { seat = null, fixed } = REACH[spot] ?? {};
  const found: Seat | null = sits && seat !== null ? room.seat(seat) : null;
  if (found !== null) return { at: found.at.clone().setY(0).add(ahead(found.yaw, 0.42)), yaw: found.yaw, seat };
  const at = new Vector3(x, 0, z);
  let yaw = turn;
  const wheels = car === true ? room.car(who) : null;
  if (wheels !== null && !wheels.rolls) {
    // Beside the car is beside the car, wherever that stands. While it rolls it is where it is going to.
    at.applyMatrix4(wheels.at).setY(0);
    yaw += yawOf(new Vector3(0, 0, -1).transformDirection(wheels.at));
  }
  // Before a chair and not in it.
  const before = seat !== null && !sits ? room.seat(seat) : null;
  if (before !== null) at.copy(before.at).setY(0).add(ahead(before.yaw, 0.46));
  const free = fixed === true ? at : beside(me, at, from, room);
  return { at: free, yaw: to === null || fixed === true ? stays ?? yaw : towards(free, to, yaw), seat: null };
}
