/**
 * What a patch lies on: the skin of a hose, or the metal round a hole, felt out from the very mesh that is drawn.
 * On it there are two ways to go, along and across, and one out of it. Everything that is wound, smeared or
 * tapped on says where it is in these three, so it hugs whatever it is put on, sagging hose or bent pipe.
 */
import { Quaternion, Ray, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { craftIndex } from '../../render/vertex.ts';
import { clamp, mix, smooth, wrap } from '../sums.ts';

/** A place on it: metres along, then radians round what is round, or metres across what is flat, and metres above the skin. */
export interface Spot {
  readonly u: number;
  readonly v: number;
  readonly h: number;
}

/** Half its length and its width, and how square its corners are: 2 is round, 6 a gasket somebody would have cut with a knife. */
export type Outline = readonly [half: number, wide: number, square: number];

export interface Bed {
  /** One can go round it. */
  readonly round: boolean;
  /** Of what is round. Of what is flat, how far one gets from its middle. */
  readonly radius: number;
  /** How far there is anything to lie on, along. */
  readonly low: number;
  readonly high: number;
  /** What two parts are pressed together on, for whatever goes between them. */
  readonly outline: Outline | null;
  /** The way things fall, in the space of the part. */
  readonly down: Vector3;
  /** The place `h` above the skin, and the way out there. */
  on(u: number, v: number, h: number, at: Vector3, out: Vector3): void;
  /** Where on it a point is. */
  find(point: Vector3): Spot;
}

const TAU = Math.PI * 2;
/** Rays round a hose, and stations of a hose that has bent away from its first guess: metres between them as a share of its radius. */
const RAYS = 12;
const APART = 0.4;
/** Metres one gets either way along something round. Nobody wraps more of a hose than that. */
const LONG = 0.2;
/** A share of its radius by which something may get thinner or thicker before it is something else. */
const SAME = 0.35;
/** Of the rays, so many have to meet anything. */
const ENOUGH = 8;

/** The triangles of a part. Crust doesn't count: it comes and goes. */
class Skin {
  readonly #corners: Float32Array;

  constructor(geometry: BufferGeometry) {
    const { index } = geometry;
    const [position, mat] = [geometry.getAttribute('position'), geometry.getAttribute('mat')];
    const crust = craftIndex('plaster');
    const corners: number[] = [];
    if (index !== null) {
      for (let i = 0; i < index.count; i += 3) {
        if (mat.getX(index.getX(i)) === crust) continue;
        for (let k = 0; k < 3; k++) {
          const one = index.getX(i + k);
          corners.push(position.getX(one), position.getY(one), position.getZ(one));
        }
      }
    }
    this.#corners = Float32Array.from(corners);
  }

  /** Those with a corner that near. */
  near(at: Vector3, far: number): Vector3[] {
    const found: Vector3[] = [];
    const c = this.#corners;
    for (let i = 0; i < c.length; i += 9) {
      let close = false;
      for (let k = 0; k < 9 && !close; k += 3) close = (c[i + k]! - at.x) ** 2 + (c[i + k + 1]! - at.y) ** 2 + (c[i + k + 2]! - at.z) ** 2 < far * far;
      if (close) for (let k = 0; k < 9; k += 3) found.push(new Vector3(c[i + k], c[i + k + 1], c[i + k + 2]));
    }
    return found;
  }
}

const [ray, hit] = [new Ray(), new Vector3()];

/** Metres from `from` to the first of these triangles that way, or nothing within `most`. */
function first(corners: readonly Vector3[], from: Vector3, way: Vector3, most: number): number | null {
  ray.set(from, way);
  let best = most;
  for (let i = 0; i < corners.length; i += 3) {
    if (ray.intersectTriangle(corners[i]!, corners[i + 1]!, corners[i + 2]!, false, hit) !== null) best = Math.min(best, hit.distanceTo(from));
  }
  return best < most ? best : null;
}

/** One slice of something round. */
interface Slice {
  readonly at: Vector3;
  readonly way: Vector3;
  /** Where the way round begins, and a quarter of it further on. */
  readonly a: Vector3;
  readonly b: Vector3;
  readonly radii: Float64Array;
}

const [way, side, o, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** Feels all round one place. The middle one gave is only a guess. */
function slice(skin: Skin, guess: Vector3, along: Vector3, from: Vector3, radius: number): Slice | null {
  const at = guess.clone();
  const a = from.clone().addScaledVector(along, -from.dot(along)).normalize();
  const b = along.clone().cross(a);
  const radii = new Float64Array(RAYS);
  const corners = skin.near(at, 3.2 * radius);
  for (let again = 0; again < 3; again++) {
    let found = 0;
    const off = new Vector3();
    for (let k = 0; k < RAYS; k++) {
      const angle = (k / RAYS) * TAU;
      o.copy(a).multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
      const far = first(corners, p.copy(at).addScaledVector(o, 1.9 * radius), side.copy(o).negate(), 1.9 * radius);
      radii[k] = far === null ? NaN : 1.9 * radius - far;
      if (far === null) continue;
      found++;
      off.addScaledVector(o, radii[k]!);
    }
    if (found < ENOUGH) return null;
    if (again < 2) at.addScaledVector(off, 2 / found);
  }
  const known = [...radii].filter(Number.isFinite);
  const usual = known.reduce((sum, one) => sum + one, 0) / known.length;
  if (Math.abs(usual / radius - 1) > SAME) return null;
  // Where the rubber folds in on itself a ray finds something else.
  for (let k = 0; k < RAYS; k++) if (!(Math.abs(radii[k]! / usual - 1) < 0.4)) radii[k] = usual;
  return { at, way: along.clone(), a, b, radii };
}

class Round implements Bed {
  readonly round = true;
  readonly outline = null;
  readonly radius: number;
  readonly low: number;
  readonly high: number;
  readonly down: Vector3;
  readonly #slices: readonly Slice[];
  readonly #apart: number;
  readonly #middle: number;

  constructor(slices: readonly Slice[], middle: number, apart: number, down: Vector3) {
    [this.#slices, this.#middle, this.#apart, this.down] = [slices, middle, apart, down];
    this.low = -middle * apart;
    this.high = (slices.length - 1 - middle) * apart;
    this.radius = slices.reduce((sum, { radii }) => sum + radii.reduce((all, one) => all + one, 0) / RAYS, 0) / slices.length;
  }

  on(u: number, v: number, h: number, at: Vector3, out: Vector3): void {
    const last = this.#slices.length - 1;
    const x = u / this.#apart + this.#middle;
    const i = clamp(Math.floor(x), 0, Math.max(0, last - 1));
    const t = clamp(x - i);
    const [one, two] = [this.#slices[i]!, this.#slices[Math.min(last, i + 1)]!];
    const k = wrap(v / TAU) * RAYS;
    const [low, high, s] = [Math.floor(k) % RAYS, (Math.floor(k) + 1) % RAYS, k - Math.floor(k)];
    const radius = mix(mix(one.radii[low]!, one.radii[high]!, s), mix(two.radii[low]!, two.radii[high]!, s), t);
    const [c, d] = [Math.cos(v), Math.sin(v)];
    out.set(0, 0, 0).addScaledVector(one.a, c * (1 - t)).addScaledVector(one.b, d * (1 - t)).addScaledVector(two.a, c * t).addScaledVector(two.b, d * t).normalize();
    at.copy(one.at).lerp(two.at, t).addScaledVector(out, radius + h);
    // Past its ends it goes on straight.
    const over = x < 0 ? x : x > last ? x - last : 0;
    if (over !== 0) at.addScaledVector(one.way, over * this.#apart);
  }

  find(point: Vector3): Spot {
    let [best, far] = [0, Infinity];
    this.#slices.forEach(({ at }, i) => {
      const away = at.distanceToSquared(point);
      if (away < far) [best, far] = [i, away];
    });
    const { at, way: along, a, b, radii } = this.#slices[best]!;
    p.subVectors(point, at);
    const on = p.dot(along);
    p.addScaledVector(along, -on);
    const v = Math.atan2(p.dot(b), p.dot(a));
    const k = Math.round(wrap(v / TAU) * RAYS) % RAYS;
    return { u: (best - this.#middle) * this.#apart + clamp(on, -this.#apart, this.#apart), v, h: p.length() - radii[k]! };
  }
}

/** Where something round is that a node of the pack lies on, and the way it runs there. */
export interface Runs {
  readonly at: Vector3;
  readonly way: Vector3;
  readonly radius: number;
}

/** Follows something round as far as it goes. `down`: the way things fall, in the space of the part. Null if there is nothing round. */
export function roundBed(geometry: BufferGeometry, { at, way: along, radius }: Runs, down: Vector3): Bed | null {
  const skin = new Skin(geometry);
  const up = down.clone().negate();
  // Upright, up is no way round. Then any other does.
  if (Math.abs(up.dot(along)) > 0.94) up.set(Math.abs(along.x) < 0.7 ? 1 : 0, 0, Math.abs(along.x) < 0.7 ? 0 : 1);
  const middle = slice(skin, at, along.clone().normalize(), up, radius);
  if (middle === null) return null;
  const apart = Math.max(0.0025, APART * radius);
  const walk = (sign: 1 | -1): Slice[] => {
    const found: Slice[] = [];
    let last = middle;
    const ahead = middle.way.clone().multiplyScalar(sign);
    for (let gone = apart; gone <= LONG; gone += apart) {
      p.copy(last.at).addScaledVector(ahead, apart);
      const next = slice(skin, p, last.way, last.a, radius);
      if (next === null) break;
      // It has gone a little to the side: that is the way it runs.
      way.copy(next.at).sub(last.at);
      if (way.length() < 0.3 * apart) break;
      ahead.lerp(way.normalize(), 0.6).normalize();
      const turned = slice(skin, next.at, ahead.clone().multiplyScalar(sign), last.a, radius);
      if (turned === null) break;
      found.push(turned);
      last = turned;
    }
    return found;
  };
  const [before, after] = [walk(-1).reverse(), walk(1)];
  return new Round([...before, middle, ...after], before.length, apart, down);
}

/** Something round that no mesh has: what is left when nothing could be felt. */
export function rod({ at, way: along, radius }: Runs, long: number, down: Vector3): Bed {
  const forward = along.clone().normalize();
  const from = down.clone().negate();
  if (Math.abs(from.dot(forward)) > 0.94) from.set(0, 0, 1);
  const a = from.addScaledVector(forward, -from.dot(forward)).normalize();
  const b = forward.clone().cross(a);
  const radii = new Float64Array(RAYS).fill(radius);
  const of = (u: number): Slice => ({ at: at.clone().addScaledVector(forward, u), way: forward, a, b, radii });
  return new Round([of(-long / 2), of(0), of(long / 2)], 1, long / 2, down);
}

/** Places each way at which a flat bed is felt. */
const FEELS = 13;
/** Metres above and below its middle where it can still be. */
const DEEP = { over: 0.02, under: 0.012 } as const;

class Flat implements Bed {
  readonly round = false;
  readonly radius: number;
  readonly low: number;
  readonly high: number;
  readonly down: Vector3;
  readonly outline: Outline | null;
  readonly #at: Vector3;
  readonly #x: Vector3;
  readonly #y: Vector3;
  readonly #z: Vector3;
  readonly #high: Float64Array;

  constructor(at: Vector3, turned: Quaternion, radius: number, high: Float64Array, down: Vector3, outline: Outline | null) {
    [this.#at, this.radius, this.#high, this.down, this.outline] = [at, radius, high, down, outline];
    this.low = -radius;
    this.high = radius;
    this.#x = new Vector3(1, 0, 0).applyQuaternion(turned);
    this.#y = new Vector3(0, 1, 0).applyQuaternion(turned);
    this.#z = new Vector3(0, 0, 1).applyQuaternion(turned);
  }

  #height(u: number, v: number): number {
    const at = (x: number) => clamp(((x / this.radius + 1) / 2) * (FEELS - 1), 0, FEELS - 1 - 1e-6);
    const [i, j] = [at(u), at(v)];
    const [a, b] = [Math.floor(i), Math.floor(j)];
    const of = (x: number, y: number) => this.#high[y * FEELS + x]!;
    return mix(mix(of(a, b), of(a + 1, b), i - a), mix(of(a, b + 1), of(a + 1, b + 1), i - a), j - b);
  }

  on(u: number, v: number, h: number, at: Vector3, out: Vector3): void {
    const step = this.radius / FEELS;
    const [du, dv] = [this.#height(u + step, v) - this.#height(u - step, v), this.#height(u, v + step) - this.#height(u, v - step)];
    out.copy(this.#y).addScaledVector(this.#x, -du / (2 * step)).addScaledVector(this.#z, -dv / (2 * step)).normalize();
    at.copy(this.#at).addScaledVector(this.#x, u).addScaledVector(this.#z, v).addScaledVector(this.#y, this.#height(u, v)).addScaledVector(out, h);
  }

  find(point: Vector3): Spot {
    p.subVectors(point, this.#at);
    const [u, v] = [p.dot(this.#x), p.dot(this.#z)];
    return { u, v, h: p.dot(this.#y) - this.#height(u, v) };
  }
}

/** The surface round a node, its Y the way out. `hole` metres round the middle there is nothing, and whatever lies there spans it. */
export function flatBed(geometry: BufferGeometry, at: Vector3, turned: Quaternion, { reach, hole, outline = null }: { readonly reach: number; readonly hole: number; readonly outline?: Outline | null }, down: Vector3): Bed {
  const skin = new Skin(geometry);
  const [x, y, z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)].map((one) => one.applyQuaternion(turned)) as [Vector3, Vector3, Vector3];
  const corners = skin.near(at, reach * 1.6 + DEEP.over);
  const inwards = y.clone().negate();
  const felt = new Float64Array(FEELS * FEELS).fill(NaN);
  for (let j = 0; j < FEELS; j++) for (let i = 0; i < FEELS; i++) {
    const [u, v] = [((i / (FEELS - 1)) * 2 - 1) * reach, ((j / (FEELS - 1)) * 2 - 1) * reach];
    if (Math.hypot(u, v) < hole) continue;
    const from = at.clone().addScaledVector(x, u).addScaledVector(z, v).addScaledVector(y, DEEP.over);
    const far = first(corners, from, inwards, DEEP.over + DEEP.under);
    if (far !== null) felt[j * FEELS + i] = DEEP.over - far;
  }
  const known = [...felt].filter(Number.isFinite).sort((a, b) => a - b);
  const usual = known[known.length >> 1] ?? 0;
  const high = felt.map((one) => (Number.isFinite(one) ? clamp(one, usual - 0.004, usual + 0.006) : usual));
  // Whoever presses something on bridges what is steep.
  for (let again = 0; again < 2; again++) {
    const was = high.slice();
    for (let j = 1; j + 1 < FEELS; j++) for (let i = 1; i + 1 < FEELS; i++) {
      const n = j * FEELS + i;
      high[n] = mix(was[n]!, (was[n - 1]! + was[n + 1]! + was[n - FEELS]! + was[n + FEELS]!) / 4, smooth(0, 1, 0.5));
    }
  }
  return new Flat(at.clone(), turned.clone(), reach, high, down, outline);
}
