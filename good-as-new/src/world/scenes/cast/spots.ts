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
/** Nearer than that nobody comes to somebody he only wants to tell something. */
export const NOSE = 0.8;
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

/** So far round it one looks for another place, metres. */
const ROUND = [0.1, 0.2, 0.3, 0.45, 0.6, 0.9, 1.2] as const;

/**
 * Where a spot is taken, or in the edge of something: the nearest place round it where one fits and is
 * out of your way. Whoever has something before him would rather take a step back from it than to the side.
 */
function beside(wants: Wants, at: Vector3, room: Room, back: number | null): Vector3 {
  const { who, me, from } = wants;
  const fits = (p: Vector3): boolean => flat(p, room.you) >= APART && room.ways.fits(p.x, p.z) && room.ways.free(me, p);
  const near = (is: (p: Vector3) => boolean): Vector3 | null => {
    if (is(at)) return at;
    let [best, least]: [Vector3 | null, number] = [null, Infinity];
    for (const far of ROUND) {
      for (let i = 0; i < 16; i++) {
        const p = at.clone().add(ahead(i * 22.5, far));
        const cost = far + (back === null ? 0.15 * flat(p, from) : 0.01 * Math.abs(between(back, i * 22.5)));
        if (cost < least && is(p)) [best, least] = [p, cost];
      }
      if (least < Infinity && far >= least) break;
    }
    return best;
  };
  const shuts = shutter(wants, room);
  // Better in the way of a car than in the wall: whoever stands there can still go aside.
  return near((p) => fits(p) && !room.crossed(who, p) && !shuts(p)) ?? near((p) => fits(p) && !room.crossed(who, p)) ?? near(fits) ?? at;
}

/** Of so many places beside you the way there is worked out. */
const TRIED = 5;
/** Degrees from one of them to the next, and metres between two that have the same way for all but the last steps. */
const [FAN, SAME_WAY] = [24, 0.9] as const;
/** Metres that another place has to be better for somebody who is with you already. */
const SETTLED = 0.5;
/** Metres that somebody would rather walk than speak to the back of your head. */
const BEHIND = 1.6;

/** Nobody stands with his back between you and somebody else you are looking at: degrees, how far away, and in metres how much he minds. */
const [HIDES, SIGHT, MINDS] = [17, 7, 2.2] as const;
/** And how much, in metres, to stand where a car is about to drive, or where you can't get past him. */
const [CROSSED, SHUTS] = [9, 6] as const;

/** Out of the gate, and to the back of the shop. */
const OUT = [SPOTS.gate, SPOTS.spanners].map(({ at: [x, , z] }) => new Vector3(x, 0, z));
/** Metres that you walk round somebody without calling it a detour, and so near your way one has to look closely. */
const [DETOUR, NEARLY] = [0.6, 0.7] as const;
/** Whoever is farther away than that isn't with you, and whoever has only so far to go is there already. */
const [HERE, STOOD] = [2.6, 0.4] as const;

/**
 * Whether somebody who stood there would shut you in: where you lean over an engine there is a car on one side and a
 * bench on the other, and you may want to get up at any moment. If you have come to him and not he to you, he stays
 * where he is: when you walk he goes out of your way.
 */
function shutter({ me, from }: Wants, room: Room): (at: Vector3) => boolean {
  const { you, ways } = room;
  let ways_out: { readonly to: Vector3; readonly long: number; readonly points: readonly Vector3[] }[] | null = null;
  const others = ways.others(me).filter((p) => flat(p, you) > 0.01 && flat(p, you) < HERE * 2);
  return (at) => {
    if (you.y < 0.6 || flat(at, you) > HERE || flat(at, from) < STOOD) return false;
    ways_out ??= OUT.flatMap((to) => {
      const way = ways.yours(you, to, others);
      return way === null ? [] : [{ to, ...way }];
    });
    return ways_out.some(({ to, long: far, points }) => near(points, at) < NEARLY && ways.yours(you, to, [...others, at], far + DETOUR) === null);
  };
}

/** Metres from a place to a way. */
function near(points: readonly Vector3[], at: Vector3): number {
  let least = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const [x, z] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((at.x - a.x) * x + (at.z - a.z) * z) / Math.max(1e-6, x * x + z * z)));
    least = Math.min(least, Math.hypot(a.x + x * t - at.x, a.z + z * t - at.z));
  }
  return least;
}

/**
 * An arm's length from you, where you can see him without turning round, and on the side he comes from.
 * But nobody walks round the whole pit for that when he sits a step behind you: he comes up behind you, then.
 * And whoever is with you already doesn't set out again for a hand's width.
 */
function withYou(wants: Wants, room: Room): Vector3 {
  const { who, me, from } = wants;
  const { you } = room;
  const yours = yawOf(room.ahead);
  const others = room.ways.others(me).map((p) => p.clone().sub(you).setY(0)).filter((p) => p.length() > 0.5 && p.length() < SIGHT && Math.abs(between(yours, yawOf(p))) < 60).map(yawOf);
  const hides = (yaw: number): boolean => others.some((other) => Math.abs(between(other, yaw)) < HIDES);
  let found: { at: Vector3; cost: number }[] = [];
  /** `round`: degrees from where you look. Not in front of your nose, and not behind your ear. */
  const finds = (at: Vector3, round: number, far: number): void => {
    if (!room.ways.fits(at.x, at.z) || !room.ways.free(me, at)) return;
    const turn = Math.abs(round) / FAN;
    found.push({ at, cost: Math.abs(turn - 2) * 0.22 + (far > WITH_YOU + 0.15 ? 0.4 : 0) + (turn > 5 ? BEHIND : 0) + (hides(yours + round) ? MINDS : 0) + (room.crossed(who, at) ? CROSSED : 0) });
  };
  const far = flat(from, you);
  if (far >= NOSE && far < WITH_YOU + 0.45) finds(from.clone().setY(0), between(yours, yawOf(from.clone().sub(you).setY(0))), far);
  const [here] = found;
  for (let i = -7; i <= 7; i++) {
    for (const far of [WITH_YOU, WITH_YOU + 0.3]) finds(you.clone().setY(0).add(ahead(yours + i * FAN, far)), i * FAN, far);
  }
  const shuts = shutter(wants, room);
  let [best, least] = here === undefined ? [you.clone().setY(0).add(ahead(yours, WITH_YOU)), Infinity] : [here.at, here.cost - SETTLED];
  const tried: { at: Vector3; way: number }[] = [];
  // As the crow flies it is only a step to the other side of you. What has been tried near a place knows how far it is on foot.
  const hopes = ({ at, cost }: { at: Vector3; cost: number }): number =>
    cost + tried.reduce((long, one) => (flat(one.at, at) < SAME_WAY ? Math.max(long, one.way - flat(one.at, at)) : long), flat(at, from));
  while (tried.length < TRIED && found.length > 0) {
    found.sort((a, b) => hopes(a) - hopes(b));
    const { at, cost } = found[0]!;
    if (hopes(found[0]!) >= least) break;
    // Its neighbours are reached the same way.
    found = found.filter((one) => flat(one.at, at) >= 0.5);
    const way = long(from, room.ways.way(me, from, at, true), at);
    tried.push({ at, way });
    const all = cost + way + (cost + way < least && shuts(at) ? SHUTS : 0);
    if (all < least) [best, least] = [at, all];
  }
  return best;
}

/** Metres there, and what is missing in the end counts three times. */
function long(from: Vector3, points: readonly Vector3[], to: Vector3): number {
  let [sum, last] = [0, from];
  for (const point of points) [sum, last] = [sum + flat(last, point), point];
  return sum + 3 * flat(last, to);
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

export function standAt(spot: SpotId, wants: Wants, room: Room): Stand {
  const { who, to, stays, sits } = wants;
  if (spot === 'you') {
    const at = withYou(wants, room);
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
  const free = beside(wants, at, room, fixed === true ? yaw + 180 : null);
  // You stand where he meant to stand and say something to you. He won't do that into your collar.
  if (fixed !== true && to !== null && to.distanceTo(room.you) < 0.01 && flat(free, room.you) < NOSE) return standAt('you', wants, room);
  return { at: free, yaw: to === null || fixed === true ? stays ?? yaw : towards(free, to, yaw), seat: null };
}
