/**
 * Everything that falls, and how it falls: water that leaves a hole as a string, gets thinner as it gets
 * faster and tears into drops; drops that hang until they are too heavy; crumbs and sparks. Water is hard
 * and fast, so it runs smoothly and not in poses.
 *
 *     water.pour(source, dt, at, velocity, thickness, colour);   // as long as it runs
 *     water.step(dt);  water.draw(threads);
 */
import type { ColourName } from '../render/palette.ts';
import { colourIndex } from '../render/vertex.ts';
import { luck } from '../looks/motion/twos.ts';
import type { Puddles } from './puddles.ts';
import { OPEN } from './space.ts';
import type { Space } from './space.ts';
import { CLEAR, CRUMB, GLOWING } from './threads.ts';
import type { Threads } from './threads.ts';

type P = { readonly x: number; readonly y: number; readonly z: number };

export const GRAVITY = 9.8;
/** Seconds between two points of a string. */
const BEAT = 1 / 50;
/** Longest step: a drop that falls from the roof is stopped by the floor and not found under it. */
const STEP = 1 / 60;
/** Litres of a drop of radius r, and how much more of it one is to find on the floor. */
const litres = (r: number): number => (4 / 3) * Math.PI * r ** 3 * 1000 * 5;

interface Point {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  /** Which one left just before it, and which life of that place it was. */
  before: number;
  life: number;
  of: number;
  age: number;
  /** Seconds after which it lets go of the one before it. */
  tears: number;
  /** How fast it left: a string is as much thinner as it has got faster. */
  pace: number;
  number: number;
  /** Seconds until it is gone, whatever happens. 0 is a free place. */
  left: number;
  madeOf: number;
  colour: ColourName;
  index: number;
  /** Light it gives, and what the air takes of its speed each second. */
  glow: number;
  drag: number;
}

/** Where a string comes out. Whoever has one keeps it. */
export interface Source {
  last: number;
  life: number;
  owed: number;
}
export const source = (): Source => ({ last: -1, life: 0, owed: 0 });

export class Water {
  space: Space;
  /** Where water lands that nobody stops. */
  puddles: Puddles | null;
  /** Hears of everything that hits the floor: where, how hard, how thick. */
  lands: ((x: number, y: number, z: number, speed: number, r: number) => void) | null = null;
  /** Half as many drops, for a computer that is slow. */
  few = false;
  readonly #points: Point[] = [];
  #next = 0;
  #count = 0;

  constructor(room: number, space: Space = OPEN, puddles: Puddles | null = null) {
    this.space = space;
    this.puddles = puddles;
    for (let i = 0; i < room; i++) {
      this.#points.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, before: -1, life: 0, of: 0, age: 0, tears: 0, pace: 1, number: 0, left: 0, madeOf: CLEAR, colour: 'white', index: 0, glow: 0, drag: 0 });
    }
  }

  #new(at: P, vx: number, vy: number, vz: number, r: number, colour: ColourName, madeOf: number, left: number): Point {
    const i = this.#next;
    this.#next = (i + 1) % (this.few ? this.#points.length >> 1 : this.#points.length);
    const one = this.#points[i]!;
    one.x = at.x; one.y = at.y; one.z = at.z;
    one.vx = vx; one.vy = vy; one.vz = vz;
    one.r = r;
    one.before = -1;
    one.life++;
    one.age = one.glow = one.drag = 0;
    one.left = left;
    one.madeOf = madeOf;
    one.colour = colour;
    one.index = colourIndex(colour);
    one.pace = Math.max(0.05, Math.hypot(vx, vy, vz));
    one.number = this.#count++;
    return one;
  }

  /** A string leaves at `at`. `r` is half its thickness there; `holds` is how many seconds it stays whole. */
  pour(from: Source, dt: number, at: P, velocity: P, r: number, colour: ColourName, holds: number): void {
    from.owed += dt;
    while (from.owed >= BEAT) {
      from.owed -= BEAT;
      const { last, life } = from;
      const n = this.#count;
      const place = this.#next;
      // Never two alike: a string that is as smooth as a tube is a tube.
      const swell = 0.82 + 0.36 * luck(n, 21);
      const one = this.#new(at, velocity.x, velocity.y, velocity.z, r * swell, colour, CLEAR, 3);
      one.x += velocity.x * from.owed;
      one.y += velocity.y * from.owed;
      one.z += velocity.z * from.owed;
      one.tears = holds * (0.55 + 0.9 * luck(n, 22));
      const before = last < 0 ? undefined : this.#points[last];
      if (before !== undefined && before.life === life && before.left > 0) {
        one.before = last;
        one.of = life;
      }
      from.last = place;
      from.life = one.life;
    }
  }

  /** The next that leaves there is not tied to the last. */
  static cut(from: Source): void {
    from.last = -1;
    from.owed = BEAT;
  }

  drop(at: P, vx: number, vy: number, vz: number, r: number, colour: ColourName): void {
    this.#new(at, vx, vy, vz, r, colour, CLEAR, 3);
  }

  /** A bit of soot, rust or paint. */
  crumb(at: P, vx: number, vy: number, vz: number, r: number, colour: ColourName, left = 1.2): void {
    const one = this.#new(at, vx, vy, vz, r, colour, CRUMB, left);
    one.drag = 2.2;
  }

  /** Red-hot, and cooler with every metre. */
  spark(at: P, vx: number, vy: number, vz: number, left: number): void {
    const one = this.#new(at, vx, vy, vz, 0.0011, 'glow_orange', GLOWING, left);
    // Any brighter and the film makes white of it.
    one.glow = 10;
    one.drag = 1.1;
  }

  step(dt: number): void {
    for (let rest = dt; rest > 1e-6; rest -= STEP) this.#move(Math.min(rest, STEP));
  }

  #move(dt: number): void {
    const { space } = this;
    for (let i = 0; i < this.#points.length; i++) {
      const one = this.#points[i]!;
      if (one.left <= 0) continue;
      one.left -= dt;
      one.age += dt;
      const kept = one.drag === 0 ? 1 : Math.exp(-one.drag * dt);
      one.vx *= kept;
      one.vz *= kept;
      one.vy = one.vy * kept - GRAVITY * dt;
      one.x += one.vx * dt;
      one.y += one.vy * dt;
      one.z += one.vz * dt;
      const floor = space.floor(one.x, one.z), top = space.ceiling(one.x, one.z);
      if (one.y <= floor && one.vy < 0) this.#down(one, floor);
      else if (one.y >= top - 0.01 && one.vy > 0) this.#bounces(one, top - 0.015);
    }
  }

  /** The ceiling stops it, and it comes back as rain. */
  #bounces(one: Point, y: number): void {
    const n = this.#count, hard = one.vy;
    one.before = -1;
    one.y = y;
    const a = luck(n, 31) * 6.28, aside = hard * (0.15 + 0.35 * luck(n, 32));
    one.vx = Math.cos(a) * aside;
    one.vz = Math.sin(a) * aside;
    one.vy = -0.2;
    one.tears = 0;
    one.r = Math.min(one.r, 0.0035);
  }

  #down(one: Point, floor: number): void {
    const speed = Math.hypot(one.vx, one.vy, one.vz), { r, x, z, madeOf, colour } = one;
    if (madeOf === GLOWING && speed > 0.8) {
      // Hot metal hops.
      one.y = floor;
      one.vy = -one.vy * 0.35;
      return;
    }
    one.left = 0;
    if (madeOf !== CLEAR) return;
    this.lands?.(x, floor, z, speed, r);
    // Small ones jump off again, and those that did stay down.
    if (r > 0.0011 && speed > 0.9) {
      const n = this.#count, many = Math.min(5, 2 + Math.floor(r * 900 + luck(n, 41) * 1.5));
      where.x = x; where.y = floor + 0.002; where.z = z;
      for (let k = 0; k < many; k++) {
        const a = ((k + luck(n + k, 42) * 0.7) / many) * 6.28, up = speed * (0.13 + 0.14 * luck(n + k, 43)), out = up * (0.4 + 0.5 * luck(n + k, 44));
        this.#new(where, Math.cos(a) * out, up, Math.sin(a) * out, r * (0.25 + 0.2 * luck(n + k, 45)), colour, CLEAR, 1);
      }
    }
    this.puddles?.pour(x, floor, z, litres(r), colour);
  }

  draw(threads: Threads): void {
    for (const one of this.#points) {
      if (one.left <= 0) continue;
      const speed = Math.max(0.05, Math.hypot(one.vx, one.vy, one.vz));
      run.x = one.vx / speed; run.y = one.vy / speed; run.z = one.vz / speed;
      const before = one.before < 0 ? undefined : this.#points[one.before]!;
      if (before !== undefined && before.life === one.of && before.left > 0 && one.age < one.tears) {
        const fast = Math.max(0.05, Math.hypot(before.vx, before.vy, before.vz));
        ahead.x = before.vx / fast; ahead.y = before.vy / fast; ahead.z = before.vz / fast;
        const whole = before.before >= 0 && before.age < before.tears;
        threads.span(one, wide(one, speed), before, whole ? wide(before, fast) : 0.0002, run, ahead, one.index);
      } else if (one.madeOf === GLOWING) {
        threads.drop(one, one.r, run, Math.min(0.10, speed * 0.018), one.index, GLOWING, one.glow * Math.min(1, one.left * 4));
      } else if (one.madeOf === CRUMB) threads.drop(one, one.r, run, one.r * 0.6, one.index, CRUMB);
      else threads.drop(one, one.r, run, Math.min(one.r * 9, speed * 0.009), one.index);
    }
  }

  get alive(): number {
    let sum = 0;
    for (const one of this.#points) if (one.left > 0) sum++;
    return sum;
  }

  clear(): void {
    for (const one of this.#points) one.left = 0;
  }
}

/** Beads form on a string long before it tears, and they are what makes it tear. */
const wide = ({ r, pace, age, tears, number }: Point, speed: number): number =>
  r * Math.sqrt(pace / Math.max(speed, pace * 0.5)) * (1 + Math.min(0.55, (0.55 * age) / tears) * (number % 2 === 0 ? 1 : -1));

const [where, run, ahead] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
