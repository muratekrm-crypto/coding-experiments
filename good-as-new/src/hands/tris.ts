/**
 * All still metal as a heap of triangles in a grid of cells: what is under a ray, and what a line
 * goes through. Asked a few times a frame, and thousands of times by the tests.
 */
import { Vector3 } from 'three';
import type { StillPart } from '../world/render/merge.ts';

const CELL = 0.025;
/** Of the car, only the front end is worth a grid. */
const BOX = { low: [-0.9, 0.2, -2.0], high: [0.9, 1.7, -0.75] } as const;

/** What a hand asks of all that is hard here. */
export interface Metal {
  /** Metres from `from` along `way` to the first of it, or null if there is none within `most`. */
  cast(from: Vector3, way: Vector3, most: number): number | null;
  meets(from: Vector3, way: Vector3, most: number): { readonly far: number; readonly craft: number } | null;
  /** Whether the line between two points goes through it. */
  crosses(a: Vector3, b: Vector3): boolean;
}

export class Tris implements Metal {
  /** Three corners for each triangle, one after the other. */
  readonly #corners: Float64Array;
  /** What each triangle is made of, as `mat` says it. */
  readonly #crafts: Uint8Array;
  /** The box all of it lies in, as many cells as it takes. */
  readonly #low = [Infinity, Infinity, Infinity] as [number, number, number];
  readonly #size = [0, 0, 0] as [number, number, number];
  /** Where in `#inside` the triangles of a cell begin. They end where those of the next cell begin. */
  readonly #first: Int32Array;
  readonly #inside: Int32Array;
  /** The ray that has asked for a triangle last, so that none is asked twice. */
  readonly #asked: Uint32Array;
  #ray = 0;

  constructor(parts: readonly StillPart[]) {
    const corners: number[] = [];
    const crafts: number[] = [];
    const p = [new Vector3(), new Vector3(), new Vector3()] as const;
    const high = [-Infinity, -Infinity, -Infinity];
    for (const { geometry, matrix } of parts) {
      const [position, mat, index] = [geometry.getAttribute('position'), geometry.getAttribute('mat'), geometry.index!];
      const all = new Float64Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        p[0].fromBufferAttribute(position, i);
        if (matrix !== undefined) p[0].applyMatrix4(matrix);
        p[0].toArray(all, i * 3);
      }
      for (let i = 0; i < index.count; i += 3) {
        const at = [index.getX(i) * 3, index.getX(i + 1) * 3, index.getX(i + 2) * 3] as const;
        const near = BOX.low.every((low, k) => Math.max(all[at[0] + k]!, all[at[1] + k]!, all[at[2] + k]!) >= low && Math.min(all[at[0] + k]!, all[at[1] + k]!, all[at[2] + k]!) <= BOX.high[k]!);
        if (!near) continue;
        crafts.push(mat.getX(index.getX(i)));
        for (const o of at) for (let k = 0; k < 3; k++) {
          const value = all[o + k]!;
          corners.push(value);
          this.#low[k] = Math.min(this.#low[k]!, Math.max(value, BOX.low[k]!));
          high[k] = Math.max(high[k]!, Math.min(value, BOX.high[k]!));
        }
      }
    }
    this.#corners = new Float64Array(corners);
    this.#crafts = new Uint8Array(crafts);
    this.#asked = new Uint32Array(crafts.length);
    if (crafts.length > 0) for (let k = 0; k < 3; k++) this.#size[k] = Math.floor((high[k]! - this.#low[k]!) / CELL) + 1;
    [this.#first, this.#inside] = this.#sort();
  }

  /** Counts first and fills then. */
  #sort(): [Int32Array, Int32Array] {
    const [w, h, d] = this.#size;
    const first = new Int32Array(w * h * d + 1);
    const each = (does: (cell: number, i: number) => void) => {
      const t = this.#corners;
      const [low, high] = [[0, 0, 0], [0, 0, 0]] as [number[], number[]];
      for (let i = 0; i < this.#crafts.length; i++) {
        for (let k = 0; k < 3; k++) {
          const [a, b, c] = [t[i * 9 + k]!, t[i * 9 + 3 + k]!, t[i * 9 + 6 + k]!];
          const cell = (value: number) => Math.min(this.#size[k]! - 1, Math.max(0, Math.floor((value - this.#low[k]!) / CELL)));
          [low[k], high[k]] = [cell(Math.min(a, b, c)), cell(Math.max(a, b, c))];
        }
        for (let a = low[0]!; a <= high[0]!; a++) for (let b = low[1]!; b <= high[1]!; b++) for (let c = low[2]!; c <= high[2]!; c++) does((a * h + b) * d + c, i);
      }
    };
    each((cell) => { first[cell + 1]!++; });
    for (let i = 1; i < first.length; i++) first[i]! += first[i - 1]!;
    const inside = new Int32Array(first[first.length - 1]!);
    const next = first.slice();
    each((cell, i) => { inside[next[cell]!++] = i; });
    return [first, inside];
  }

  /** How many triangles of it there are here at all. */
  get count(): number {
    return this.#crafts.length;
  }

  cast(from: Vector3, way: Vector3, most: number): number | null {
    return this.meets(from, way, most)?.far ?? null;
  }

  meets(from: Vector3, way: Vector3, most: number): { readonly far: number; readonly craft: number } | null {
    const hit = this.#through(from, way, most, false);
    return hit < 0 ? null : { far: this.#far, craft: this.#crafts[hit]! };
  }

  crosses(a: Vector3, b: Vector3): boolean {
    line.copy(b).sub(a);
    const far = line.length();
    return far >= 1e-6 && this.#through(a, line.divideScalar(far), far, true) >= 0;
  }

  /** How far away the triangle is that was met last. */
  #far = 0;

  /** The first triangle on the way, or any one of them, or -1. From cell to cell, as the way goes through them. */
  #through(from: Vector3, way: Vector3, most: number, any: boolean): number {
    if (this.#crafts.length === 0) return -1;
    const [w, h, d] = this.#size;
    ray[0] = from.x; ray[1] = from.y; ray[2] = from.z;
    ray[3] = way.x; ray[4] = way.y; ray[5] = way.z;
    let enters = 0;
    let leaves = most;
    for (let k = 0; k < 3; k++) {
      const at = ray[k]!;
      const along = ray[k + 3]!;
      const low = this.#low[k]!;
      const high = low + this.#size[k]! * CELL;
      if (along < 1e-12 && along > -1e-12) {
        if (at < low || at > high) return -1;
        continue;
      }
      const one = (low - at) / along;
      const other = (high - at) / along;
      const [near, far] = one < other ? [one, other] : [other, one];
      if (near > enters) enters = near;
      if (far < leaves) leaves = far;
      if (enters > leaves) return -1;
    }
    this.#ray++;
    for (let k = 0; k < 3; k++) {
      const at = ray[k]!;
      const along = ray[k + 3]!;
      const inside = at + along * enters - this.#low[k]!;
      cell[k] = Math.min(this.#size[k]! - 1, Math.max(0, Math.floor(inside / CELL)));
      step[k] = along > 0 ? 1 : -1;
      wide[k] = Math.abs(along) < 1e-12 ? Infinity : CELL / Math.abs(along);
      next[k] = Math.abs(along) < 1e-12 ? Infinity : ((cell[k]! + (along > 0 ? 1 : 0)) * CELL + this.#low[k]! - at) / along;
    }
    let [best, found] = [most, -1];
    for (;;) {
      const at = (cell[0]! * h + cell[1]!) * d + cell[2]!;
      for (let n = this.#first[at]!; n < this.#first[at + 1]!; n++) {
        const i = this.#inside[n]!;
        if (this.#asked[i] === this.#ray) continue;
        this.#asked[i] = this.#ray;
        const hit = this.#hit(i, from, way);
        if (hit < 0 || hit > best) continue;
        [best, found] = [hit, i];
        if (any) return i;
      }
      const k = next[0]! < next[1]! ? (next[0]! < next[2]! ? 0 : 2) : next[1]! < next[2]! ? 1 : 2;
      if (next[k]! > leaves || (found >= 0 && next[k]! > best)) break;
      cell[k]! += step[k]!;
      if (cell[k]! < 0 || cell[k]! >= (k === 0 ? w : k === 1 ? h : d)) break;
      next[k]! += wide[k]!;
    }
    this.#far = best;
    return found;
  }

  /** How far away it is, or less than nothing. */
  #hit(i: number, { x: ox, y: oy, z: oz }: Vector3, { x: dx, y: dy, z: dz }: Vector3): number {
    const t = this.#corners;
    const o = i * 9;
    const [ax, ay, az] = [t[o]!, t[o + 1]!, t[o + 2]!];
    const [ux, uy, uz] = [t[o + 3]! - ax, t[o + 4]! - ay, t[o + 5]! - az];
    const [vx, vy, vz] = [t[o + 6]! - ax, t[o + 7]! - ay, t[o + 8]! - az];
    const [px, py, pz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
    const det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-14) return -1;
    const [sx, sy, sz] = [ox - ax, oy - ay, oz - az];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) return -1;
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) return -1;
    const far = (vx * qx + vy * qy + vz * qz) / det;
    return far > 1e-6 ? far : -1;
  }
}

const line = new Vector3();
const ray = new Float64Array(6);
const [cell, step, wide, next] = [new Int32Array(3), new Int32Array(3), new Float64Array(3), new Float64Array(3)];
