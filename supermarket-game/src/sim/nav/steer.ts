/**
 * How somebody on the way deals with others: looks a few seconds ahead, prefers a small detour to the right over
 * stopping, stopping over pushing, and does not change its mind without need.
 */
import * as exact from '../../shared/exact';
import { roomNear, type Floor } from './floor';
import { abreast, airOf, type Mover } from './mover';
import { freeTowards } from './route';

/** Seconds one looks ahead. */
const AHEAD = 2.6;
/** Metres of air people like to have between them. */
const COMFORT = 0.05;
/** Metres one saves by turning the shoulders. */
const TURNED = 0.06;
/** The price of going closer than that. */
const BRUSH = 0.3;
/** Metres before the end of the way from which on only what stands before the end matters. */
const LAST = 1.3;
/** Metres to a wall one keeps beyond the least. */
const SPARE = 0.015;
/** Metres per second squared to come to rest in front of somebody without a jolt. */
const BRAKE = 1.6;

/** Metres per second sideways to make room while squeezing past. */
const STEP_OUT = 0.4;

/** Directions to try, in radians from the wanted one: to the right first. */
const TURNS = [0, -0.2, 0.2, -0.42, 0.42, -0.7, 0.7, -1.05, 1.05, -1.45, 1.45];
const PACES = [1, 0.65, 0.35];
const COS = TURNS.map(exact.cos);
const SIN = TURNS.map(exact.sin);

/** One person who matters now, seen from the one who chooses. */
interface Other {
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Distance not to go below, and the one people like to keep. */
  least: number;
  keep: number;
  /** How much of the evading is left to us: 1 all of it. */
  share: number;
  /** Comes towards us. */
  meets: boolean;
  /** There is just enough room for the two side by side: one walks along the wall instead of round the other. */
  narrow: boolean;
  /** The side on which we pass then: +1 with our right shoulder to the wall, −1 the left. */
  passes: 1 | -1;
  mover: Mover;
}

const others: Other[] = [];
/** Somebody is to be passed in a place that is just wide enough: +1 with the right shoulder to the wall, −1 the left. */
let hugs = 0;

/** Sets go, gx, gz, blocker and tight of `me`, who has not got on for `stuck` ticks. */
export function steer(me: Mover, floor: Floor, stuck: number): void {
  me.gx = me.dx;
  me.gz = me.dz;
  me.go = me.want;
  me.blocker = -1;
  me.tight = -1;
  if (me.want <= 0.01) return;

  const count = lookAround(me, floor);
  if (count === 0) return;
  if (hugs !== 0) hug(me, floor);
  // The way along a wall leads close to it.
  const clear = hugs !== 0 ? worstOf(me, me.dx, me.dz, me.want, count) : priceOf(me, me.dx, me.dz, me.want, count, floor);
  let least = clear;
  if (clear > 0.04) {
    // Standing still is fine for a moment; after that a step to the side is better.
    const wait = 1.1 + Math.min(1.6, Math.max(0, stuck - 3) * 0.1);
    const pace = Math.max(0.5, me.want);
    const oncoming = isMeeting(count);
    for (let t = 0; t < TURNS.length; t++) {
      const ux = me.dx * (COS[t] as number) + me.dz * (SIN[t] as number);
      const uz = me.dz * (COS[t] as number) - me.dx * (SIN[t] as number);
      for (const part of PACES) {
        const speed = me.want * part;
        const vx = ux * speed;
        const vz = uz * speed;
        let price = (exact.square(vx - me.dx * me.want) + exact.square(vz - me.dz * me.want)) / (pace * pace);
        price += (0.22 * (exact.square(vx - me.vx) + exact.square(vz - me.vz))) / (pace * pace);
        if (oncoming && (TURNS[t] as number) > 0) price += 0.12;
        if (price >= least) continue;
        price += priceOf(me, ux, uz, speed, count, floor);
        if (price < least) {
          least = price;
          me.gx = ux;
          me.gz = uz;
          me.go = speed;
        }
      }
    }
    if (least > wait) me.go = 0;
    if (me.gx !== me.dx || me.gz !== me.dz) me.evades = nearestInFront(me, count);
  }
  holdBack(me, count, floor);
}

/** Somebody comes towards us who has to be walked round. */
function isMeeting(count: number): boolean {
  for (let i = 0; i < count; i++) {
    const { meets, narrow } = others[i] as Other;
    if (meets && !narrow) return true;
  }
  return false;
}

/** Collects those who could get in the way. */
function lookAround(me: Mover, floor: Floor): number {
  let count = 0;
  hugs = 0;
  let closestHug = Infinity;
  for (const it of me.near) {
    const x = it.x - me.x;
    const z = it.z - me.z;
    const square = x * x + z * z;
    const distance = Math.sqrt(square);
    const near = me.radius + it.radius;
    const forwards = x * me.dx + z * me.dz;
    const closing = (x * (me.vx - it.vx) + z * (me.vz - it.vz)) / Math.max(0.01, distance);
    // Behind us, or far away and not coming closer.
    if (forwards < -0.1 && distance > near + 0.05) continue;
    if (distance > near + 1.2 && closing + me.want < (distance - near) / AHEAD) continue;

    if (me.rest < LAST && !it.going && isBeyondTheEnd(me, it, x, z)) continue;
    if (distance > near + 0.1 && isBehindWall(floor, me, x, z)) continue;
    // Of two who walk the same way side by side the one in front does not mind the other.
    const isSameWay = it.going && it.tx * me.tx + it.tz * me.tz > 0.4;
    if (isSameWay && x * (me.tx + it.tx) + z * (me.tz + it.tz) < (it.id > me.id ? 0.01 : -0.01)) continue;

    const meets = it.going && it.want > 0.05 && it.tx * me.tx + it.tz * me.tz < -0.3;
    const air = airOf(me, it);
    let keep = near + air + COMFORT;
    let least = abreast(me, it, me.tx, me.tz) + 0.015 + air;
    let narrow = false;
    let passes: 1 | -1 = 1;
    if (it === me.round) {
      // Where to pass is clear already.
      narrow = true;
      passes = me.side;
      if (me.roundTight && distance < near + 0.45) {
        me.tight = it.id;
        me.tightSide = passes;
      }
    } else if (distance < 3.6) {
      // How much room there is for two depends on the aisle: in a narrow one they come close.
      const right = { x: -me.tz, z: me.tx };
      // Two who walk meet half-way.
      const there = meets ? { x: me.x + x / 2, z: me.z + z / 2 } : it;
      // More room than that is as good as any, so nobody has to look further.
      const edges = me.wall + it.wall + 2 * SPARE;
      const enough = near + Math.max(0.2, air + COMFORT) + edges;
      const onRight = freeTowards(floor, there, right, 1, enough);
      const onLeft = onRight < enough ? freeTowards(floor, there, right, -1, enough) : 0;
      const room = onRight + onLeft - edges;
      if (onRight + onLeft < enough) {
        const slim = abreast(me, it, me.tx, me.tz) - TURNED;
        keep = Math.min(keep, Math.max(slim + 0.01, room));
        least = Math.min(least, Math.max(slim + TURNED + 0.015, room - 0.02));
        narrow = room < near + 0.2 && room > slim - SPARE && x * me.tx + z * me.tz > -0.3 && (meets || !it.going || it.speed < 0.15);
        if (narrow) {
          const beside = x * right.x + z * right.z;
          passes = meets ? (beside > 0.2 ? -1 : 1) : onRight > onLeft ? 1 : -1;
          if (distance < closestHug) {
            closestHug = distance;
            hugs = passes;
          }
          if (distance < near + 0.45) {
            me.tight = it.id;
            me.tightSide = passes;
          }
        }
      }
    }
    const other = (others[count] ??= { x: 0, z: 0, vx: 0, vz: 0, least: 0, keep: 0, share: 1, meets: false, narrow: false, passes, mover: it });
    other.x = x;
    other.z = z;
    other.vx = it.vx;
    other.vz = it.vz;
    other.least = Math.min(keep, least);
    other.keep = keep;
    other.meets = meets;
    other.narrow = narrow;
    other.passes = passes;
    other.mover = it;
    other.share = it.going && it.speed > 0.15 ? shareOf(me, other) : 1;
    count++;
  }
  return count;
}

/** Close to the end of the way: does not have to get past somebody who only stands next to it. */
function isBeyondTheEnd(me: Mover, it: Mover, x: number, z: number): boolean {
  const part = Math.min(1, Math.max(0, (x * me.ex + z * me.ez) / Math.max(1e-6, me.ex * me.ex + me.ez * me.ez)));
  const least = me.radius + it.radius - 0.04;
  return exact.square(x - me.ex * part) + exact.square(z - me.ez * part) > least * least;
}

/** Something solid stands between the two. */
function isBehindWall(floor: Floor, { x, z }: Mover, dx: number, dz: number): boolean {
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.3);
  for (let i = 1; i < steps; i++) if (roomNear(floor, x + (dx * i) / steps, z + (dz * i) / steps) < 0.06) return true;
  return false;
}

/** Walks along the wall on that side, as close as one can. */
function hug(me: Mover, floor: Floor): void {
  const side = { x: -me.tz * hugs, z: me.tx * hugs };
  const ahead = { x: me.x + me.tx * 0.5, z: me.z + me.tz * 0.5 };
  const free = Math.min(freeTowards(floor, me, side, 1, 1), freeTowards(floor, ahead, side, 1, 1));
  const shift = Math.max(-0.3, Math.min(0.4, free - me.wall - SPARE));
  const x = me.tx * 0.45 + side.x * shift;
  const z = me.tz * 0.45 + side.z * shift;
  const length = Math.sqrt(x * x + z * z);
  me.dx = me.gx = x / length;
  me.dz = me.gz = z / length;
}

/** Who arrives later where two ways cross gives way more; two who meet head-on do the same amount each. */
function shareOf(me: Mover, { x, z, vx, vz, meets }: Other): number {
  if (meets) return 0.6;
  const rx = vx - me.vx;
  const rz = vz - me.vz;
  const square = rx * rx + rz * rz;
  if (square < 0.01) return 0.8;
  const time = Math.max(0, -(x * rx + z * rz) / square);
  const infront = (x + rx * time) * me.dx + (z + rz * time) * me.dz;
  return infront > 0 ? 0.9 : 0.35;
}

/** How soon one would run into somebody like this, as a price. To brush past somebody costs a little. */
function worstOf(me: Mover, ux: number, uz: number, speed: number, count: number): number {
  let worst = 0;
  for (let i = 0; i < count; i++) {
    const { x, z, vx, vz, least, keep, share, narrow } = others[i] as Other;
    if (narrow) continue;
    // We only change our own part of the difference; the other one does the rest.
    const wx = (ux * speed - me.vx) / share + me.vx - vx;
    const wz = (uz * speed - me.vz) / share + me.vz - vz;
    const towards = x * wx + z * wz;
    // Whatever leads apart is fine.
    if (towards <= 0) continue;
    const distance = x * x + z * z;
    const square = wx * wx + wz * wz;
    const hits = towards * towards - square * (distance - least * least);
    if (hits > 0) {
      const time = Math.max(0, (towards - Math.sqrt(hits)) / square);
      if (time < AHEAD) worst = Math.max(worst, soon(time));
    } else if (distance < keep * keep) {
      worst = Math.max(worst, BRUSH);
    } else {
      const brushes = towards * towards - square * (distance - keep * keep);
      if (brushes <= 0) continue;
      const time = (towards - Math.sqrt(brushes)) / square;
      if (time < AHEAD) worst = Math.max(worst, Math.min(BRUSH, 0.5 * soon(time)));
    }
  }
  return worst;
}

function soon(time: number): number {
  return 0.55 * (1 / (time + 0.12) - 1 / (AHEAD + 0.12));
}

/** The same with walls. */
function priceOf(me: Mover, ux: number, uz: number, speed: number, count: number, floor: Floor): number {
  let price = worstOf(me, ux, uz, speed, count);
  if (speed > 0.05) {
    const least = me.wall + SPARE;
    for (const far of [0.3, 0.6]) {
      const room = roomNear(floor, me.x + ux * far, me.z + uz * far);
      if (room < least) price += 0.6 + 6 * (least - room);
    }
  }
  return price;
}

/** Not past somebody before both have made room, but sideways until there is enough of it. */
function squeezeBy(me: Mover, { x, z, meets, passes, mover }: Other, floor: Floor): void {
  const least = abreast(me, mover, me.tx, me.tz) - TURNED;
  const beside = Math.abs(x * me.tz - z * me.tx);
  const forwards = x * me.tx + z * me.tz;
  if (beside >= least - 0.015 || forwards <= 0) return;
  const gap = gapTo(me, mover, forwards, beside, least);
  const most = Math.sqrt(2 * BRAKE * (meets ? gap / 2 : gap));
  const along = (me.gx * me.tx + me.gz * me.tz) * me.go;
  if (along <= most) return;
  const side = { x: -me.tz * passes, z: me.tx * passes };
  const free = freeTowards(floor, me, side, 1, 0.6) - me.wall - SPARE;
  const missing = Math.min(least - beside + 0.02, free);
  const across = Math.max(0, Math.min(STEP_OUT, missing / 0.2), (me.gx * side.x + me.gz * side.z) * me.go);
  const vx = me.tx * Math.max(0, Math.min(along, most)) + side.x * across;
  const vz = me.tz * Math.max(0, Math.min(along, most)) + side.z * across;
  me.go = Math.sqrt(vx * vx + vz * vz);
  if (me.go > 0.02) {
    me.gx = vx / me.go;
    me.gz = vz / me.go;
  }
  me.evades = mover.id;
  if (most < 0.25) me.blocker = mover.id;
}

/** Free metres in front of somebody who is so far ahead and beside; `least` beside one is past. `air` more are left between them. */
function gapTo(me: Mover, it: Mover, forwards: number, beside: number, least: number, air = 0): number {
  return Math.max(0, forwards - (me.radius + it.radius + air) * Math.sqrt(Math.max(0, 1 - exact.square(beside / least))) - 0.02);
}

/** Never faster than one can stop behind whoever is right in front, and not on their heels. */
function holdBack(me: Mover, count: number, floor: Floor): void {
  for (let i = 0; i < count; i++) {
    const { x, z, vx, vz, mover, narrow } = others[i] as Other;
    if (narrow) {
      squeezeBy(me, others[i] as Other, floor);
      continue;
    }
    const forwards = x * me.gx + z * me.gz;
    if (forwards <= 0) continue;
    const least = abreast(me, mover, me.gx, me.gz);
    const beside = Math.abs(x * me.gz - z * me.gx);
    if (beside >= least) continue;
    const gap = gapTo(me, mover, forwards, beside, least, airOf(me, mover));
    const along = Math.max(0, vx * me.gx + vz * me.gz);
    const most = along + Math.sqrt(2 * BRAKE * gap);
    if (most < me.go) {
      me.go = most;
      if (most < 0.25) me.blocker = mover.id;
    }
  }
  if (me.go === 0 && me.blocker < 0) me.blocker = nearestInFront(me, count);
}

function nearestInFront(me: Mover, count: number): number {
  let nearest = Infinity;
  let found = -1;
  for (let i = 0; i < count; i++) {
    const { x, z, mover } = others[i] as Other;
    const distance = x * x + z * z;
    if (distance >= nearest || x * me.dx + z * me.dz <= 0) continue;
    nearest = distance;
    found = mover.id;
  }
  return found;
}
