/**
 * All still metal as a heap of triangles in a grid of cells: what is under a ray, and what a line
 * goes through. Asked a few times a frame, and thousands of times by the tests.
 */
import { Vector3 } from 'three';
import type { StillPart } from '../world/render/merge.ts';

const CELL = 0.025;
/** Of the car, only the front end is worth a grid. */
const BOX = { low: [-0.9, 0.2, -2.0], high: [0.9, 1.7, -0.75] } as const;
const SIZE = BOX.low.map((low, i) => Math.ceil((BOX.high[i]! - low) / CELL)) as [number, number, number];

export class Tris {
  readonly #corners: Float32Array;
  /** What each triangle is made of, as `mat` says it. */
  readonly #crafts: Uint8Array;
  readonly #cells = new Map<number, number[]>();

  constructor(parts: readonly StillPart[]) {
    const corners: number[] = [];
    const crafts: number[] = [];
    const p = [new Vector3(), new Vector3(), new Vector3()] as const;
    for (const { geometry, matrix } of parts) {
      const [position, mat, index] = [geometry.getAttribute('position'), geometry.getAttribute('mat'), geometry.index!];
      for (let i = 0; i < index.count; i += 3) {
        p.forEach((corner, k) => {
          corner.fromBufferAttribute(position, index.getX(i + k));
          if (matrix !== undefined) corner.applyMatrix4(matrix);
        });
        const range = [0, 1, 2].map((k) => {
          const of = p.map((corner) => corner.getComponent(k));
          return [Math.floor((Math.min(...of) - BOX.low[k]!) / CELL), Math.floor((Math.max(...of) - BOX.low[k]!) / CELL)] as const;
        });
        if (range.some(([low, high], k) => high < 0 || low >= SIZE[k]!)) continue;
        const at = corners.length / 9;
        crafts.push(mat.getX(index.getX(i)));
        for (const corner of p) corners.push(corner.x, corner.y, corner.z);
        const [x, y, z] = range.map(([low, high], k) => [Math.max(0, low), Math.min(SIZE[k]! - 1, high)] as const);
        for (let a = x![0]; a <= x![1]; a++) for (let b = y![0]; b <= y![1]; b++) for (let c = z![0]; c <= z![1]; c++) {
          const key = this.#key(a, b, c);
          const cell = this.#cells.get(key);
          if (cell === undefined) this.#cells.set(key, [at]);
          else cell.push(at);
        }
      }
    }
    this.#corners = new Float32Array(corners);
    this.#crafts = new Uint8Array(crafts);
  }

  #key(x: number, y: number, z: number): number {
    return (x * SIZE[1] + y) * SIZE[2] + z;
  }

  /** Metres from `from` along `way` to the first metal, or null if there is none within `most`. */
  cast(from: Vector3, way: Vector3, most: number): number | null {
    return this.meets(from, way, most)?.far ?? null;
  }

  /** The same, with what is met there as a number in `CRAFT_NAMES`. */
  meets(from: Vector3, way: Vector3, most: number): { readonly far: number; readonly craft: number } | null {
    let best = most;
    let found = -1;
    // From cell to cell, in steps too short to jump over one.
    const step = CELL * 0.45;
    let last = -1;
    const done = new Set<number>();
    for (let far = 0; far <= most + step; far += step) {
      if (found >= 0 && far > best + CELL) break;
      const [x, y, z] = [from.x + way.x * far, from.y + way.y * far, from.z + way.z * far];
      const [a, b, c] = [Math.floor((x - BOX.low[0]) / CELL), Math.floor((y - BOX.low[1]) / CELL), Math.floor((z - BOX.low[2]) / CELL)];
      if (a < 0 || b < 0 || c < 0 || a >= SIZE[0] || b >= SIZE[1] || c >= SIZE[2]) continue;
      const key = this.#key(a, b, c);
      if (key === last) continue;
      last = key;
      for (const i of this.#cells.get(key) ?? []) {
        if (done.has(i)) continue;
        done.add(i);
        const hit = this.#hit(i, from, way);
        if (hit !== null && hit < best) {
          best = hit;
          found = i;
        }
      }
    }
    return found < 0 ? null : { far: best, craft: this.#crafts[found]! };
  }

  /** Whether the line between two points goes through metal. */
  crosses(a: Vector3, b: Vector3): boolean {
    const way = b.clone().sub(a);
    const far = way.length();
    if (far < 1e-6) return false;
    return this.cast(a, way.divideScalar(far), far) !== null;
  }

  #hit(i: number, { x: ox, y: oy, z: oz }: Vector3, { x: dx, y: dy, z: dz }: Vector3): number | null {
    const t = this.#corners;
    const o = i * 9;
    const [ax, ay, az] = [t[o]!, t[o + 1]!, t[o + 2]!];
    const [ux, uy, uz] = [t[o + 3]! - ax, t[o + 4]! - ay, t[o + 5]! - az];
    const [vx, vy, vz] = [t[o + 6]! - ax, t[o + 7]! - ay, t[o + 8]! - az];
    const [px, py, pz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
    const det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-14) return null;
    const [sx, sy, sz] = [ox - ax, oy - ay, oz - az];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) return null;
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) return null;
    const far = (vx * qx + vy * qy + vz * qz) / det;
    return far > 1e-6 ? far : null;
  }
}
