/**
 * All still metal as a heap of triangles in a grid of cells: what is under a ray, and what a line
 * goes through. Asked a few times a frame, and thousands of times by the tests.
 */
import { Matrix4, Vector3 } from 'three';
import type { StillPart } from '../world/render/merge.ts';

const CELL = 0.025;
export interface Box {
  readonly low: readonly [number, number, number];
  readonly high: readonly [number, number, number];
}
/** Of the car, only the front end is worth a grid. */
const BOX: Box = { low: [-0.9, 0.2, -2.0], high: [0.9, 1.7, -0.75] };
const STILL = new Matrix4();

/** What a hand asks of all that is hard here. */
export interface Metal {
  /** Metres from `from` along `way` to the first of it, or null if there is none within `most`. */
  cast(from: Vector3, way: Vector3, most: number): number | null;
  meets(from: Vector3, way: Vector3, most: number): { readonly far: number; readonly craft: number } | null;
  /** Whether the line between two points goes through it. */
  crosses(a: Vector3, b: Vector3): boolean;
}

/**
 * A net spread over the metal, looked at from straight above: how high whatever is under each of its knots
 * stands. One look at every triangle does all of them, where a ray for each would ask for the same one again and again.
 */
export interface Net {
  /** From the world to the net: x counts its columns, z its rows, and y are metres still. */
  readonly matrix: Matrix4;
  readonly columns: number;
  readonly rows: number;
  /** What doesn't reach the lower one doesn't count, and nothing above the upper one is there. */
  readonly between: readonly [number, number];
  /** Row by row. Where nothing is it keeps what it was filled with. */
  readonly high: Float64Array;
}
export interface Ground {
  tops(net: Net): void;
}

/** A net with a knot every so many metres, turned about the vertical, its first knot at that place in the world. */
export function netOver({ x, z }: { readonly x: number; readonly z: number }, turn: number, step: number, columns: number, rows: number, between: readonly [number, number]): Net {
  const [across, along] = [Math.cos(turn) * step, Math.sin(turn) * step];
  const matrix = new Matrix4().set(across, 0, along, x, 0, 1, 0, 0, -along, 0, across, z, 0, 0, 0, 1).invert();
  return { matrix, columns, rows, between, high: new Float64Array(columns * rows).fill(between[0]) };
}

export class Tris implements Metal, Ground {
  /** Three corners for each triangle, one after the other. */
  readonly #corners: Float64Array;
  /** What each triangle is made of, as `mat` says it, and which of the parts it belongs to. */
  readonly #crafts: Uint8Array;
  readonly #parts: Uint16Array;
  /** The box all of it lies in, as many cells as it takes. */
  readonly #low = [Infinity, Infinity, Infinity] as [number, number, number];
  readonly #size = [0, 0, 0] as [number, number, number];
  readonly #cell: number;
  /** Where in `#inside` the triangles of a cell begin. They end where those of the next cell begin. */
  readonly #first: Int32Array;
  readonly #inside: Int32Array;
  /** The ray that has asked for a triangle last, so that none is asked twice. */
  readonly #asked: Uint32Array;
  #ray = 0;

  /** `within`: what lies outside of that isn't worth a grid. */
  constructor(parts: readonly StillPart[], { within = BOX, cell = CELL }: { readonly within?: Box; readonly cell?: number } = {}) {
    this.#cell = cell;
    let [most, points] = [0, 0];
    for (const { geometry } of parts) {
      most += geometry.index!.count / 3;
      points = Math.max(points, geometry.getAttribute('position').count);
    }
    const [corners, crafts, owners, all] = [new Float64Array(most * 9), new Uint8Array(most), new Uint16Array(most), new Float64Array(points * 3)];
    const [lowX, lowY, lowZ] = within.low;
    const [highX, highY, highZ] = within.high;
    let [minX, minY, minZ, maxX, maxY, maxZ] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    let n = 0;
    for (let part = 0; part < parts.length; part++) {
      const { geometry, matrix } = parts[part]!;
      const [position, mat] = [geometry.getAttribute('position'), geometry.getAttribute('mat')];
      const [from, index, kinds] = [position.array, geometry.index!.array, mat.array];
      const [wide, each] = [position.itemSize, mat.itemSize];
      const e = (matrix ?? STILL).elements;
      const [a, b, c, d, f, g, h, i, j, k, l, m] = [e[0]!, e[4]!, e[8]!, e[12]!, e[1]!, e[5]!, e[9]!, e[13]!, e[2]!, e[6]!, e[10]!, e[14]!];
      for (let v = 0, o = 0, to = 0; v < position.count; v++, o += wide, to += 3) {
        const x = from[o]!;
        const y = from[o + 1]!;
        const z = from[o + 2]!;
        all[to] = a * x + b * y + c * z + d;
        all[to + 1] = f * x + g * y + h * z + i;
        all[to + 2] = j * x + k * y + l * z + m;
      }
      for (let t = 0; t < index.length; t += 3) {
        const p = index[t]! * 3;
        const q = index[t + 1]! * 3;
        const r = index[t + 2]! * 3;
        const px = all[p]!;
        const qx = all[q]!;
        const rx = all[r]!;
        const left = Math.min(px, qx, rx);
        const right = Math.max(px, qx, rx);
        if (right < lowX || left > highX) continue;
        const py = all[p + 1]!;
        const qy = all[q + 1]!;
        const ry = all[r + 1]!;
        const under = Math.min(py, qy, ry);
        const over = Math.max(py, qy, ry);
        if (over < lowY || under > highY) continue;
        const pz = all[p + 2]!;
        const qz = all[q + 2]!;
        const rz = all[r + 2]!;
        const front = Math.min(pz, qz, rz);
        const rear = Math.max(pz, qz, rz);
        if (rear < lowZ || front > highZ) continue;
        const o = n * 9;
        corners[o] = px; corners[o + 1] = py; corners[o + 2] = pz;
        corners[o + 3] = qx; corners[o + 4] = qy; corners[o + 5] = qz;
        corners[o + 6] = rx; corners[o + 7] = ry; corners[o + 8] = rz;
        crafts[n] = kinds[index[t]! * each]!;
        owners[n] = part;
        n++;
        if (left < minX) minX = left;
        if (under < minY) minY = under;
        if (front < minZ) minZ = front;
        if (right > maxX) maxX = right;
        if (over > maxY) maxY = over;
        if (rear > maxZ) maxZ = rear;
      }
    }
    [this.#corners, this.#crafts, this.#parts] = [corners.slice(0, n * 9), crafts.slice(0, n), owners.slice(0, n)];
    this.#asked = new Uint32Array(n);
    if (n > 0) {
      const high = [Math.min(maxX, highX), Math.min(maxY, highY), Math.min(maxZ, highZ)];
      this.#low = [Math.max(minX, lowX), Math.max(minY, lowY), Math.max(minZ, lowZ)];
      for (let k = 0; k < 3; k++) this.#size[k] = Math.floor((high[k]! - this.#low[k]!) / cell) + 1;
    }
    const [w, h, d] = this.#size;
    this.#first = new Int32Array(w * h * d + 1);
    // Counts first and fills then.
    this.#sort(null);
    const first = this.#first;
    for (let i = 1; i < first.length; i++) first[i]! += first[i - 1]!;
    this.#inside = new Int32Array(first[first.length - 1]!);
    this.#sort(first.slice());
  }

  /** Goes through all cells a triangle may touch: counts them for the one after, or, once it is known where each cell begins, writes it down there. */
  #sort(next: Int32Array | null): void {
    const [corners, first, inside, cell] = [this.#corners, this.#first, this.#inside, this.#cell];
    const h = this.#size[1];
    const d = this.#size[2];
    const count = this.#crafts.length;
    const from = new Int32Array(3);
    const to = new Int32Array(3);
    for (let i = 0; i < count; i++) {
      for (let k = 0, o = i * 9; k < 3; k++, o++) {
        const a = corners[o]!;
        const b = corners[o + 3]!;
        const c = corners[o + 6]!;
        const last = this.#size[k]! - 1;
        const low = this.#low[k]!;
        from[k] = Math.min(last, Math.max(0, Math.floor((Math.min(a, b, c) - low) / cell)));
        to[k] = Math.min(last, Math.max(0, Math.floor((Math.max(a, b, c) - low) / cell)));
      }
      for (let x = from[0]!; x <= to[0]!; x++) for (let y = from[1]!; y <= to[1]!; y++) {
        const row = (x * h + y) * d;
        for (let at = row + from[2]!; at <= row + to[2]!; at++) {
          if (next === null) first[at + 1]!++;
          else inside[next[at]!++] = i;
        }
      }
    }
  }

  /** How many triangles of it there are here at all. */
  get count(): number {
    return this.#crafts.length;
  }

  cast(from: Vector3, way: Vector3, most: number): number | null {
    return this.meets(from, way, most)?.far ?? null;
  }

  /** `part` counts them as they were given. */
  meets(from: Vector3, way: Vector3, most: number): { readonly far: number; readonly craft: number; readonly part: number } | null {
    const hit = this.#through(from, way, most, false);
    return hit < 0 ? null : { far: this.#far, craft: this.#crafts[hit]!, part: this.#parts[hit]! };
  }

  crosses(a: Vector3, b: Vector3): boolean {
    line.copy(b).sub(a);
    const far = line.length();
    return far >= 1e-6 && this.#through(a, line.divideScalar(far), far, true) >= 0;
  }

  tops({ matrix, columns, rows, between: [least, most], high }: Net): void {
    if (this.#crafts.length === 0) return;
    // Only the cells the net lies over.
    const back = matrix.clone().invert();
    const [near, far] = [new Vector3(Infinity, Infinity, Infinity), new Vector3(-Infinity, -Infinity, -Infinity)];
    for (let i = 0; i < 8; i++) {
      line.set((i & 1) * (columns - 1), i & 2 ? most : least, (i >> 2) * (rows - 1)).applyMatrix4(back);
      near.min(line);
      far.max(line);
    }
    const from = near.toArray().map((at, k) => Math.max(0, Math.floor((at - this.#low[k]!) / this.#cell)));
    const to = far.toArray().map((at, k) => Math.min(this.#size[k]! - 1, Math.floor((at - this.#low[k]!) / this.#cell)));
    const [t, e] = [this.#corners, matrix.elements];
    const [, h, d] = this.#size;
    this.#ray++;
    for (let a = from[0]!; a <= to[0]!; a++) for (let b = from[1]!; b <= to[1]!; b++) for (let c = from[2]!; c <= to[2]!; c++) {
      const at = (a * h + b) * d + c;
      for (let n = this.#first[at]!; n < this.#first[at + 1]!; n++) {
        const i = this.#inside[n]!;
        if (this.#asked[i] === this.#ray) continue;
        this.#asked[i] = this.#ray;
        for (let k = 0, o = i * 9; k < 9; k += 3, o += 3) {
          const x = t[o]!;
          const y = t[o + 1]!;
          const z = t[o + 2]!;
          seen[k] = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!;
          seen[k + 1] = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!;
          seen[k + 2] = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!;
        }
        const ay = seen[1]!;
        const by = seen[4]!;
        const cy = seen[7]!;
        if (Math.max(ay, by, cy) < least) continue;
        const ax = seen[0]!;
        const az = seen[2]!;
        const ux = seen[3]! - ax;
        const uz = seen[5]! - az;
        const vx = seen[6]! - ax;
        const vz = seen[8]! - az;
        const det = ux * vz - uz * vx;
        // It stands upright, and has no top.
        if (Math.abs(det) < 1e-9) continue;
        const left = Math.max(0, Math.ceil(ax + Math.min(0, ux, vx)));
        const right = Math.min(columns - 1, Math.floor(ax + Math.max(0, ux, vx)));
        const front = Math.max(0, Math.ceil(az + Math.min(0, uz, vz)));
        const rear = Math.min(rows - 1, Math.floor(az + Math.max(0, uz, vz)));
        for (let row = front; row <= rear; row++) for (let column = left; column <= right; column++) {
          const px = column - ax;
          const pz = row - az;
          const u = (px * vz - pz * vx) / det;
          if (u < 0 || u > 1) continue;
          const v = (ux * pz - uz * px) / det;
          if (v < 0 || u + v > 1) continue;
          const top = ay + u * (by - ay) + v * (cy - ay);
          const knot = row * columns + column;
          if (top < most && top > high[knot]!) high[knot] = top;
        }
      }
    }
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
      const high = low + this.#size[k]! * this.#cell;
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
      cell[k] = Math.min(this.#size[k]! - 1, Math.max(0, Math.floor(inside / this.#cell)));
      step[k] = along > 0 ? 1 : -1;
      wide[k] = Math.abs(along) < 1e-12 ? Infinity : this.#cell / Math.abs(along);
      next[k] = Math.abs(along) < 1e-12 ? Infinity : ((cell[k]! + (along > 0 ? 1 : 0)) * this.#cell + this.#low[k]! - at) / along;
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
    const ax = t[o]!;
    const ay = t[o + 1]!;
    const az = t[o + 2]!;
    const ux = t[o + 3]! - ax;
    const uy = t[o + 4]! - ay;
    const uz = t[o + 5]! - az;
    const vx = t[o + 6]! - ax;
    const vy = t[o + 7]! - ay;
    const vz = t[o + 8]! - az;
    const px = dy * vz - dz * vy;
    const py = dz * vx - dx * vz;
    const pz = dx * vy - dy * vx;
    const det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-14) return -1;
    const sx = ox - ax;
    const sy = oy - ay;
    const sz = oz - az;
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) return -1;
    const qx = sy * uz - sz * uy;
    const qy = sz * ux - sx * uz;
    const qz = sx * uy - sy * ux;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) return -1;
    const far = (vx * qx + vy * qy + vz * qz) / det;
    return far > 1e-6 ? far : -1;
  }
}

const line = new Vector3();
const ray = new Float64Array(6);
const seen = new Float64Array(9);
const [cell, step, wide, next] = [new Int32Array(3), new Int32Array(3), new Float64Array(3), new Float64Array(3)];
