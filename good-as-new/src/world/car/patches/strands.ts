/**
 * Whatever is strung from one end to the other: wire where a cable was, rope for a rubber mount, and tights for
 * a fan belt, which really run. A loop goes round its pulleys with the turns the rules say it has made, and
 * the knot goes round with it.
 */
import { Vector3 } from 'three';
import { chance, clamp, mix, smooth, wander, wrap } from '../sums.ts';
import { dirtOf, lookNow, slackOf, wetOf } from './age.ts';
import type { Age } from './age.ts';
import type { Clay, Look, Worn } from './clay.ts';
import { CORDS, hangs, sweep } from './cords.ts';
import { turnsOf } from './handwork.ts';
import type { Handwork } from './handwork.ts';

const TAU = Math.PI * 2;

const looksOf = (work: Handwork, age: Age, name: string): { look: (t: number) => Look; worn: Worn } => ({
  look: (t) => lookNow(work.stuff, age, chance(name, Math.floor(t * 9))), worn: { dirt: dirtOf(age, 0.6), wet: wetOf(age), open: 0.9 },
});

/** From `a` to `b`, there and back as often as somebody went, and wound round itself in the middle. */
export function strand(clay: Clay, work: Handwork, { a, b, down, age }: { readonly a: Vector3; readonly b: Vector3; readonly down: Vector3; readonly age: Age }): void {
  const cord = CORDS[work.stuff] ?? CORDS['rope']!;
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const pull = clamp(((work.end ?? 20) / 100) * (1 - 0.6 * slackOf(age)));
  const strands = clamp(Math.round(turnsOf(work)) + 1, 2, 4);
  const long = a.distanceTo(b);
  const along = b.clone().sub(a).normalize();
  const side = along.clone().cross(down);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0).addScaledVector(along, -along.x);
  side.normalize();
  const up = side.clone().cross(along).normalize();
  const { look, worn } = looksOf(work, age, name);
  const gone = age.gone?.t ?? 0;
  const breaks = 0.3 + 0.4 * chance(name, 3);
  const twists = mix(1.2, 5, pull) * clamp(long / 0.12, 0.5, 2.2) * work.round;
  const apart = cord.radius * mix(2.4, 1.02, pull) * (strands > 2 ? 1.35 : 1);
  const steps = clamp(Math.round(long / 0.006), 10, strands > 2 ? 18 : 28);
  for (let n = 0; n < strands; n++) {
    for (const half of gone > 0.05 ? [0, 1] : [0]) {
      const points: Vector3[] = [];
      const [from, to] = gone > 0.05 ? (half === 0 ? [0, breaks] : [1, breaks]) : [0, 1];
      const count = Math.max(3, Math.round(steps * Math.abs(to - from)));
      for (let i = 0; i <= count; i++) {
        const t = mix(from, to, i / count);
        const belly = Math.sin(Math.PI * t);
        const angle = (n / strands) * TAU + twists * t * TAU;
        // Both ends go round what they hang on, and need room for that.
        const wide = apart + 0.004 * (smooth(0.12, 0, t) + smooth(0.88, 1, t));
        const point = a.clone().addScaledVector(along, long * t).addScaledVector(side, Math.cos(angle) * wide).addScaledVector(up, Math.sin(angle) * wide);
        point.addScaledVector(down, belly * long * 0.22 * (1 - pull) ** 1.5);
        // What has snapped hangs from the end that still holds it.
        const free = gone * smooth(0, 1, i / count);
        if (free > 0) point.addScaledVector(down, free * Math.min(0.09, long * 0.6) * (i / count) * (1 - 0.6 * cord.stiff)).addScaledVector(along, (half === 0 ? -1 : 1) * free * 0.02 * (n + 1)).addScaledVector(side, free * 0.012 * (chance(name, n + half * 5) - 0.5) * 2);
        points.push(point);
      }
      sweep(clay, { points, radius: () => cord.radius, sides: cord.sides, look, worn, flat: work.stuff === 'tie' ? [1, 0.35] : [1, 1] });
    }
  }
  // Round each end once more, so that it stays there.
  for (const [end, sign] of [[a, 1], [b, -1]] as const) {
    const points = Array.from({ length: 15 }, (_, i) => {
      const angle = (i / 14) * TAU * 1.6;
      return end.clone().addScaledVector(along, sign * (0.003 + i * cord.radius * 0.24)).addScaledVector(side, Math.cos(angle) * (0.0042 + cord.radius)).addScaledVector(up, Math.sin(angle) * (0.0042 + cord.radius));
    });
    sweep(clay, { points, radius: () => cord.radius * 0.95, sides: cord.sides, look, worn });
    const way = points.at(-1)!.clone().sub(points.at(-2)!).normalize();
    sweep(clay, { points: hangs(points.at(-1)!, way, down, cord.tail * (0.5 + 0.6 * chance(name, sign + 7)), cord.stiff, (t) => Math.sin(t * 4 + sign)), radius: (t) => cord.radius * (t > 0.85 ? 1.2 : 0.95), sides: cord.sides, look, worn });
  }
}

export interface Wheel {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** What drives it right now, as `signals.belt` says it, and how fast. */
export interface Runs {
  readonly turns: number;
  readonly speed: number;
  readonly tension: number;
  readonly slip: number;
}

export const STILL: Runs = { turns: 0, speed: 0, tension: 1, slip: 0 };

/** Turns of the crank a second from which nobody can follow a knot any more. */
const FAST = 5.5;

/** The way round some pulleys, as a string of places with the way out at each, `sag` metres deep where nothing holds it. */
class Way {
  readonly long: number;
  readonly #far: number[] = [0];
  readonly #places: { x: number; y: number; ox: number; oy: number; free: number; run: number }[] = [];

  constructor(wheels: readonly Wheel[]) {
    const n = wheels.length;
    const x = wheels.reduce((sum, one) => sum + one.x, 0) / n;
    const y = wheels.reduce((sum, one) => sum + one.y, 0) / n;
    const round = [...wheels].sort((a, b) => Math.atan2(a.y - y, a.x - x) - Math.atan2(b.y - y, b.x - x));
    const outs = round.map((a, i) => {
      const b = round[(i + 1) % n]!;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const d = Math.hypot(dx, dy);
      const k = (a.r - b.r) / d;
      const h = Math.sqrt(Math.max(0, 1 - k * k));
      return Math.atan2((dy / d) * k - (dx / d) * h, (dx / d) * k + (dy / d) * h);
    });
    round.forEach((a, i) => {
      const [from, to] = [outs[(i + n - 1) % n]!, outs[i]!];
      const over = wrap(to - from, TAU);
      for (let k = 0; k <= 7; k++) this.#push(a, from + (over * k) / 7, 0, i);
      const b = round[(i + 1) % n]!;
      const [c, s] = [Math.cos(to), Math.sin(to)];
      for (let k = 1; k < 10; k++) {
        const t = k / 10;
        this.#places.push({ x: mix(a.x + c * a.r, b.x + c * b.r, t), y: mix(a.y + s * a.r, b.y + s * b.r, t), ox: c, oy: s, free: Math.sin(Math.PI * t), run: i });
      }
    });
    this.#places.push(this.#places[0]!);
    for (let i = 1; i < this.#places.length; i++) {
      const [a, b] = [this.#places[i - 1]!, this.#places[i]!];
      this.#far.push(this.#far[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.long = this.#far.at(-1)!;
  }

  #push({ x, y, r }: Wheel, angle: number, free: number, run: number): void {
    const [ox, oy] = [Math.cos(angle), Math.sin(angle)];
    this.#places.push({ x: x + ox * r, y: y + oy * r, ox, oy, free, run });
  }

  at(s: number, waves: (run: number) => number, at: Vector3, out: Vector3): void {
    const far = wrap(s, this.long);
    let i = 1;
    while (i < this.#far.length - 1 && this.#far[i]! < far) i++;
    const [a, b] = [this.#places[i - 1]!, this.#places[i]!];
    const t = clamp((far - this.#far[i - 1]!) / Math.max(1e-9, this.#far[i]! - this.#far[i - 1]!));
    out.set(mix(a.ox, b.ox, t), mix(a.oy, b.oy, t), 0).normalize();
    const free = mix(a.free, b.free, t);
    at.set(mix(a.x, b.x, t), mix(a.y, b.y, t), 0).addScaledVector(out, 0.0012 + free * waves(a.free > 0 ? a.run : b.run));
  }
}

const ways = new WeakMap<readonly Wheel[], Way>();
const [at, out] = [new Vector3(), new Vector3()];

function wayRound(wheels: readonly Wheel[]): Way {
  let way = ways.get(wheels);
  if (way === undefined) ways.set(wheels, way = new Way(wheels));
  return way;
}

/** Where a belt lies that somebody has led so much of the way round, and the way out there. */
export function roundWheels(wheels: readonly Wheel[], share: number, place: Vector3, off: Vector3): void {
  const way = wayRound(wheels);
  way.at(share * way.long, () => 0, place, off);
}

/** Something with a knot in it that does the work of a belt. */
export function looped(clay: Clay, work: Handwork, wheels: readonly Wheel[], age: Age, { turns, speed, tension, slip }: Runs, down: Vector3): void {
  const way = wayRound(wheels);
  const cord = CORDS[work.stuff] ?? CORDS['rope']!;
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const { look, worn } = looksOf(work, age, name);
  const gone = age.gone?.t ?? 0;
  const strands = work.stuff === 'tights' || work.stuff === 'tube' ? 1 : clamp(Math.round(turnsOf(work)), 1, 2);
  const travel = turns * (wheels[0]?.r ?? 0.05) * TAU * (speed > FAST ? 1 / 12 : 1);
  const running = smooth(0.4, 4, speed);
  // Nylon gives: the older it is the further it hangs, until it only touches where it is lowest.
  const slack = clamp(1 - tension) * 0.7 + 0.5 * slackOf(age) + 0.5 * (1 - (work.end ?? 0) / 100);
  // Somebody still leads it round, and it is as long as they have got.
  const led = work.end === null ? clamp(turnsOf(work)) : 1;
  const waves = (run: number): number => {
    const p = TAU * 0.43 * turns;
    return 0.03 * slack * (0.4 - 0.7 * (run % 2)) + running * (0.0012 + 0.009 * slack) * Math.sin(p * (run + 1.3) + run * 2) + 0.0014 * smooth(0.05, 0.4, slip) * running * Math.sin(17 * p);
  };
  const thin = work.stuff === 'tights' ? mix(1.1, 0.74, clamp((work.end ?? 40) / 100)) : 1;
  const steps = 56;
  if (gone > 0.05) return snapped(clay, work, way, gone, down, name, { look, worn });
  for (let n = 0; n < strands; n++) {
    const points: Vector3[] = [];
    const outs: Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      way.at(work.round * (i / steps) * led * way.long + travel, waves, at, out);
      at.z += (n - (strands - 1) / 2) * cord.radius * 2 + 0.0008 * Math.sin(i * 1.7 + n);
      points.push(at.clone());
      outs.push(out.clone());
    }
    // A stocking is thick where nobody has stretched it yet: beside the knot, and at its heel.
    sweep(clay, { points, outs, radius: (t) => cord.radius * thin * (1 + (work.stuff === 'tights' ? 0.3 * smooth(0.06, 0, Math.min(t, 1 - t)) + 0.25 * wander(t * 9, chance(name) * 9, 1) : 0)), sides: cord.sides, look, worn, flat: work.stuff === 'tights' ? [1.2, 0.8] : [1, 1] });
  }
  if (led < 1) return;
  // ---- The knot, and two ends that beat against everything they pass
  way.at(travel, waves, at, out);
  const [here, off] = [at.clone(), out.clone()];
  way.at(travel + 0.01, waves, at, out);
  const ahead = at.clone().sub(here).normalize();
  const across = new Vector3(0, 0, 1);
  const size = cord.radius * 2;
  const knot = Array.from({ length: 19 }, (_, i) => {
    const t = (i / 18) * TAU;
    return here.clone().addScaledVector(ahead, (size * (Math.sin(t) + 2 * Math.sin(2 * t))) / 3).addScaledVector(across, (size * (Math.cos(t) - 2 * Math.cos(2 * t))) / 3.4).addScaledVector(off, (size * (0.9 - 0.6 * Math.sin(3 * t))) / 1.5);
  });
  sweep(clay, { points: knot, radius: () => cord.radius * thin * 0.9, sides: 5, look, worn: { ...worn, open: 0.75 } });
  for (const sign of [1, -1]) {
    const long = cord.tail * (0.7 + 0.5 * chance(name, sign + 12));
    const flung = running;
    const way_ = off.clone().multiplyScalar(0.7 + flung).addScaledVector(ahead, sign * 0.5 - 0.9 * flung).addScaledVector(across, sign * 0.35);
    const points = hangs(here.clone().addScaledVector(off, size * 0.6), way_, flung > 0.3 ? off.clone().addScaledVector(ahead, -1).normalize() : down, long, 0.25 * flung + cord.stiff * 0.5, (t) => Math.sin(t * 5 + sign + turns * 9 * running), 6);
    sweep(clay, { points, radius: (t) => cord.radius * (work.stuff === 'tights' ? mix(0.75, 1.8, smooth(0.45, 0.85, t)) : 1) * (t > 0.96 ? 0.5 : 1), sides: cord.sides, look, worn, flat: work.stuff === 'tights' ? [1.25, 0.6] : [1, 1] });
  }
}

/** It has let go: from the highest pulley it hangs down on both sides. */
function snapped(clay: Clay, work: Handwork, way: Way, gone: number, down: Vector3, name: string, { look, worn }: { look: (t: number) => Look; worn: Worn }): void {
  const cord = CORDS[work.stuff] ?? CORDS['rope']!;
  let [top, high] = [0, -Infinity];
  for (let i = 0; i < 40; i++) {
    way.at((i / 40) * way.long, () => 0, at, out);
    if (-at.dot(down) > high) [top, high] = [(i / 40) * way.long, -at.dot(down)];
  }
  for (const sign of [1, -1]) {
    const points: Vector3[] = [];
    const long = way.long * (sign > 0 ? 0.34 : 0.5) * (0.9 + 0.2 * chance(name, 2));
    for (let i = 0; i <= 12; i++) {
      const s = (i / 12) * long;
      way.at(top + sign * Math.min(s, 0.045), () => 0, at, out);
      const free = Math.max(0, s - 0.045);
      points.push(at.clone().addScaledVector(down, free * mix(0.55, 0.95, gone)).add(new Vector3(sign * free * 0.12 * (1 - gone) + 0.006 * Math.sin(i * 1.3), 0, 0.006 * Math.sin(i * 1.9 + sign))));
    }
    sweep(clay, { points, radius: (t) => cord.radius * (work.stuff === 'tights' ? mix(0.8, 1.7, smooth(0.8, 0.98, t)) : 1) * (t > 0.97 ? 0.5 : 1), sides: cord.sides, look, worn });
  }
}
