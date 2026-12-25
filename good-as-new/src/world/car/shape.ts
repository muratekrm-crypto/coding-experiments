/**
 * What gives: hoses that swell and go soft, crust and fur that grow, a split that opens, a ring of
 * rubber that has gone, a battery that bulges. Only the corners of one part are moved, and only when
 * something about it has changed.
 *
 * How a part gives belongs to its model: `Hose`, `Gash` and the others are made once and remember
 * nothing. How far it has gone belongs to the car: that is its `Shape`.
 */
import { Matrix4, Vector3 } from 'three';
import type { Box3, BufferAttribute, BufferGeometry } from 'three';
import { colourIndex, craftIndex } from '../render/vertex.ts';
import type { CraftName } from '../render/vertex.ts';
import type { Batch, Piece } from './batch.ts';
import { grown, splitShape } from './marks.ts';
import type { Fur } from './marks.ts';
import { chance, smooth } from './sums.ts';
import { netOf } from './tube.ts';
import type { Tube } from './tube.ts';

/** Steps in which a picture changes: finer ones nobody could see. */
const FINE = 48;

/** A part of a car whose corners somebody moves. */
export class Shape {
  readonly piece: Piece;
  readonly #batch: Batch;
  /** All corners of the batch, as the model has them and as they are on this car. */
  readonly #rest: Float32Array;
  readonly #to: Float32Array;
  #now = NaN;

  constructor(batch: Batch, piece: Piece) {
    if (!batch.sheet.soft) throw new Error(`${piece.name} has the shape of its model, on every car`);
    this.#batch = batch;
    this.piece = piece;
    this.#rest = (batch.sheet.geometry.getAttribute('position') as BufferAttribute).array as Float32Array;
    this.#to = (batch.geometry.getAttribute('position') as BufferAttribute).array as Float32Array;
  }

  /** `state` stands for everything `move` depends on. Nothing happens while that stays the same. */
  form(state: number, move: (p: Vector3, i: number) => void): void {
    if (this.is(state)) return;
    this.#now = Math.round(state * FINE);
    const { from, count } = this.piece;
    for (let i = 0; i < count; i++) {
      move(p.fromArray(this.#rest, (from + i) * 3), i);
      p.toArray(this.#to, (from + i) * 3);
    }
    this.#batch.touch(this.piece, 'position');
  }

  /** Whether it already looks like that. */
  is(state: number): boolean {
    return Math.round(state * FINE) === this.#now;
  }
}
const p = new Vector3();

/** Lumps that sit on a part: crust on a hose, fur on a clamp. There is as much of them as there should be. */
export interface Lumps {
  /** Corners, counted from the first of the part. */
  which: Uint32Array;
  /** Where the lump of each corner sits, and how early it grows. */
  roots: Float32Array;
  ranks: Float32Array;
}

/** What somebody modelled onto a part in this craft, one entry per separate piece of it. */
export function lumpsOf(geometry: BufferGeometry, craft: CraftName, name: string): Lumps | null {
  const mat = geometry.getAttribute('mat');
  const wanted = craftIndex(craft);
  const { points, near, whose } = netOf(geometry);
  const of = new Int32Array(points.length).fill(-1);
  const which: number[] = [];
  for (let i = 0; i < mat.count; i++) if (mat.getX(i) === wanted) which.push(i);
  if (which.length === 0) return null;
  const heaps: Vector3[] = [];
  for (const i of which) {
    const first = whose[i] as number;
    if (of[first] !== -1) continue;
    const members = [first];
    of[first] = heaps.length;
    for (let k = 0; k < members.length; k++) {
      for (const next of near[members[k] as number] as number[]) {
        if (of[next] !== -1) continue;
        of[next] = heaps.length;
        members.push(next);
      }
    }
    heaps.push(members.reduce((sum, one) => sum.add(points[one] as Vector3), new Vector3()).divideScalar(members.length));
  }
  return {
    which: Uint32Array.from(which),
    roots: Float32Array.from(which.flatMap((i) => (heaps[of[whose[i] as number] as number] as Vector3).toArray())),
    ranks: Float32Array.from(which, (i) => 0.1 + 0.75 * chance(name, of[whose[i] as number] as number)),
  };
}

export const lumpsOfFur = ({ geometry, roots, ranks }: Fur): Lumps =>
  ({ which: Uint32Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i), roots, ranks });

/** How big lump corner `k` is now, pulled towards its root. */
export function grow({ roots, ranks }: Lumps, k: number, much: number, at: Vector3): void {
  const size = much < 0.02 ? 0 : grown(much, ranks[k] as number);
  root.fromArray(roots, k * 3);
  at.sub(root).multiplyScalar(size).add(root);
}
const root = new Vector3();

/** What a hose looks like: 0 to 1 each. */
export interface Rubber {
  /** Hard with pressure. */
  tight: number;
  /** Nothing in it any more. */
  empty: number;
  perished: number;
  crust: number;
}

/** A hose with water in it. */
export class Hose {
  readonly #tube: Tube;
  readonly #lumps: Lumps | null;
  /** Per corner: its lump, or -1; where along the hose; and the point in the middle next to it. */
  readonly #lump: Int32Array;
  readonly #along: Float32Array;
  readonly #middle: Float32Array;
  readonly #bend: number;
  readonly #crusts: number;

  /** `geometry` has the corners of all its copies. */
  constructor(name: string, geometry: BufferGeometry, tube: Tube) {
    const position = geometry.getAttribute('position');
    this.#tube = tube;
    this.#lumps = lumpsOf(geometry, 'plaster', name);
    this.#lump = whichLump(this.#lumps, position.count);
    this.#along = new Float32Array(position.count);
    this.#middle = new Float32Array(position.count * 3);
    this.#bend = tube.bend().t;
    this.#crusts = this.#lumps === null ? 0 : 1;
    for (let i = 0; i < position.count; i++) {
      const { t, on } = tube.nearest(p.fromBufferAttribute(position, i));
      this.#along[i] = t;
      on.toArray(this.#middle, i * 3);
    }
  }

  show(shape: Shape, { tight, empty, perished, crust }: Rubber): void {
    const long = this.#tube.length;
    const grows = 0.05 * tight * (1 + 0.9 * perished);
    // Four numbers in one, each with room for a hundred steps.
    const state = Math.round(tight * 40) + 100 * Math.round(empty * 40) + 1e4 * Math.round(perished * 20) + 1e6 * Math.round(crust * 40) * this.#crusts;
    shape.form(state / FINE, (at, i) => {
      const k = this.#lump[i] as number;
      if (k >= 0) return grow(this.#lumps as Lumps, k, crust, at);
      const t = this.#along[i] as number;
      // Under the clips nothing moves.
      const free = smooth(0.12, 0.24, t) * smooth(0.88, 0.76, t);
      if (free === 0) return;
      const weak = perished * smooth(0.17, 0, Math.abs(t - this.#bend));
      middle.fromArray(this.#middle, i * 3);
      at.sub(middle);
      const wide = 1 + free * (grows + (0.02 + 0.1 * tight) * weak);
      // Without water it falls in on itself: flat from above, and it hangs.
      at.x *= wide * (1 + 0.1 * empty * free);
      at.z *= wide * (1 + 0.1 * empty * free);
      at.y *= wide * (1 - 0.24 * empty * free);
      at.add(middle);
      at.y -= long * free * (0.03 * empty + 0.035 * perished * (1 - 0.8 * tight));
    });
  }
}
const middle = new Vector3();

/** Opens a split in a hose, from nothing to a burst. */
export class Gash {
  readonly #tube: Tube;
  readonly #up: Vector3;

  constructor(tube: Tube, up: Vector3) {
    this.#tube = tube;
    this.#up = up;
  }

  show(shape: Shape, much: number): void {
    const open = Math.round(much * 100) / 100;
    if (shape.is(open)) return;
    const corners = open > 0 ? splitShape(this.#tube, this.#up, open) : [];
    shape.form(open, (at, i) => {
      const to = corners[i];
      if (to !== undefined) at.copy(to);
    });
  }
}

/** Fur, crust or scale as a part of its own, or modelled onto one. */
export class Growth {
  readonly #lumps: Lumps;
  readonly #lump: Int32Array;

  /** `count`: how many corners the whole part has. */
  constructor(lumps: Lumps, count: number) {
    this.#lumps = lumps;
    this.#lump = whichLump(lumps, count);
  }

  show(shape: Shape, much: number): void {
    shape.form(much, (at, i) => {
      const k = this.#lump[i] as number;
      if (k >= 0) grow(this.#lumps, k, much, at);
    });
  }
}

/** For each corner of a part the number of its entry in the lumps, or -1. */
function whichLump(lumps: Lumps | null, count: number): Int32Array {
  const all = new Int32Array(count).fill(-1);
  lumps?.which.forEach((i, k) => { all[i] = k; });
  return all;
}

/** The ring of rubber in a cap: it shrinks, and in the end there is nothing left of it but a groove. */
export class Ring {
  readonly #rubber: Uint8Array;
  readonly #middle = new Vector3();
  readonly #top: number;

  constructor(geometry: BufferGeometry) {
    const [mat, position] = [geometry.getAttribute('mat'), geometry.getAttribute('position')];
    this.#rubber = Uint8Array.from({ length: mat.count }, (_, i) => Number(mat.getX(i) === craftIndex('rubber')));
    let [n, top] = [0, -Infinity];
    this.#rubber.forEach((is, i) => {
      if (is === 0) return;
      this.#middle.add(p.fromBufferAttribute(position, i));
      top = Math.max(top, p.y);
      n++;
    });
    this.#middle.divideScalar(Math.max(1, n));
    this.#top = top;
  }

  /** 0 sound, 1 gone. */
  show(shape: Shape, gone: number): void {
    shape.form(gone, (at, i) => {
      if (this.#rubber[i] === 0 || gone <= 0) return;
      const angle = Math.atan2(at.z - this.#middle.z, at.x - this.#middle.x);
      // It doesn't go evenly: a few crumbs stay in the groove for a long time.
      const left = 1 - smooth(0.25 + 0.5 * chance('ring', Math.floor(angle * 2.4 + 8)), 0.95, gone);
      at.y = this.#top + 0.0012 + (at.y - this.#top - 0.0012) * left;
      at.x = this.#middle.x + (at.x - this.#middle.x) * (1 - 0.08 * (1 - left));
      at.z = this.#middle.z + (at.z - this.#middle.z) * (1 - 0.08 * (1 - left));
    });
  }
}

/** A box whose sides come out: a battery that has been boiled once too often. What is printed on it, and what has
 * cracked or run down it, goes along: `place` leads from the space of such a piece into that of the box. */
export class Bulge {
  readonly #box: Box3;
  readonly #place: Matrix4;
  readonly #back: Matrix4;

  constructor(box: Box3, place = new Matrix4()) {
    this.#box = box;
    this.#place = place;
    this.#back = place.clone().invert();
  }

  show(shape: Shape, much: number): void {
    const { min: low, max: high } = this.#box;
    shape.form(much, (at) => {
      at.applyMatrix4(this.#place);
      const y = (at.y - low.y) / (high.y - low.y);
      const [x, z] = [(2 * at.x - low.x - high.x) / (high.x - low.x), (2 * at.z - low.z - high.z) / (high.z - low.z)];
      const belly = Math.sin(Math.PI * smooth(-0.05, 1.05, y)) * 0.009 * much;
      if (Math.abs(z) > 0.9) at.z += Math.sign(z) * belly * (1 - x * x);
      if (Math.abs(x) > 0.9) at.x += Math.sign(x) * belly * (1 - z * z);
      at.applyMatrix4(this.#back);
    });
  }
}

/** The contact points under the distributor cap: the arm swings off the anvil, and what is between them can be seen. */
export class Contacts {
  readonly #arm: Uint8Array;

  constructor(geometry: BufferGeometry) {
    const mat = geometry.getAttribute('mat');
    // The plate they are screwed to is zinc. Block, spring and contact are what moves.
    const [still, zinc] = [craftIndex('steel'), colourIndex('zinc')];
    this.#arm = Uint8Array.from({ length: mat.count }, (_, i) => Number(mat.getX(i) !== still || mat.getY(i) !== zinc));
  }

  /** `gap` in millimetres. Shown more than twice as wide, or nobody could tell a good one from a bad one. */
  show(shape: Shape, gap: number): void {
    shape.form(gap, (at, i) => {
      if (this.#arm[i] === 1) at.z += 0.0024 * gap * smooth(PIVOT, 0, at.x);
    });
  }
}
/** Metres from the middle to the pin the arm turns on. */
const PIVOT = -0.0125;
