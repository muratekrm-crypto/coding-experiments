/** A tiny ray tracer over triangles: enough for corners in shade and a test bake of one room. */
import type { Shape } from '../../world/corner/shape.ts';

const LEAF = 4;

/** Makes a box [low, high] large enough for a triangle. */
function grow(box: number[], triangle: number, corners: Float32Array): void {
  for (let k = 0; k < 9; k++) {
    const c = corners[triangle * 9 + k] as number;
    if (c < (box[k % 3] as number)) box[k % 3] = c;
    if (c > (box[(k % 3) + 3] as number)) box[(k % 3) + 3] = c;
  }
}

export interface Hit { distance: number; triangle: number; u: number; v: number; behind: boolean }

export class Tracer {
  /** Corners of every triangle, nine numbers each. */
  readonly corners: Float32Array;
  readonly #order: Uint32Array;
  /** Per node: low and high corner, then first child or triangle, then number of triangles or −1 − axis of the cut. */
  readonly #nodes: Float32Array;
  readonly #stack = new Int32Array(128);
  readonly hit: Hit = { distance: 0, triangle: -1, u: 0, v: 0, behind: false };

  constructor(shapes: readonly Shape[]) {
    const count = shapes.reduce((sum, s) => sum + s.index.length / 3, 0);
    this.corners = new Float32Array(count * 9);
    let at = 0;
    for (const s of shapes) {
      for (const i of s.index) {
        this.corners[at++] = s.p[i * 3] as number;
        this.corners[at++] = s.p[i * 3 + 1] as number;
        this.corners[at++] = s.p[i * 3 + 2] as number;
      }
    }
    this.#order = Uint32Array.from({ length: count }, (_, i) => i);
    this.#nodes = new Float32Array(Math.max(1, count * 2) * 8);
    let used = 1;
    const middle = (t: number, axis: number) =>
      (this.#c(t, axis) + this.#c(t, axis + 3) + this.#c(t, axis + 6)) / 3;
    const build = (node: number, from: number, to: number) => {
      const low = [Infinity, Infinity, Infinity];
      const high = [-Infinity, -Infinity, -Infinity];
      for (let i = from; i < to; i++) {
        for (let k = 0; k < 9; k++) {
          const c = this.#c(this.#order[i] as number, k);
          low[k % 3] = Math.min(low[k % 3] as number, c);
          high[k % 3] = Math.max(high[k % 3] as number, c);
        }
      }
      this.#nodes.set([...low, ...high], node * 8);
      if (to - from <= LEAF) {
        this.#nodes[node * 8 + 6] = from;
        this.#nodes[node * 8 + 7] = to - from;
        return;
      }
      const split = this.#split(from, to, middle);
      const child = used;
      used += 2;
      this.#nodes[node * 8 + 6] = child;
      this.#nodes[node * 8 + 7] = -1 - split.axis;
      build(child, from, split.at);
      build(child + 1, split.at, to);
    };
    if (count > 0) build(0, 0, count);
  }

  /** Cuts a pile of triangles where rays will have the least to do, judged by surface times number. */
  #split(from: number, to: number, middle: (t: number, axis: number) => number): { axis: number; at: number } {
    const BINS = 12;
    const pile = this.#order.subarray(from, to);
    let best = { cost: Infinity, axis: 0, edge: 0 };
    for (let axis = 0; axis < 3; axis++) {
      let [low, high] = [Infinity, -Infinity];
      for (const t of pile) {
        const m = middle(t, axis);
        low = Math.min(low, m);
        high = Math.max(high, m);
      }
      if (high - low < 1e-6) continue;
      const boxes = Array.from({ length: BINS }, () => ({ count: 0, box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }));
      for (const t of pile) {
        const bin = boxes[Math.min(BINS - 1, Math.floor(((middle(t, axis) - low) / (high - low)) * BINS))] as (typeof boxes)[number];
        bin.count++;
        grow(bin.box, t, this.corners);
      }
      const sweep = (order: typeof boxes): number[] => {
        const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        let count = 0;
        return order.map((bin) => {
          count += bin.count;
          for (let k = 0; k < 3; k++) {
            box[k] = Math.min(box[k] as number, bin.box[k] as number);
            box[k + 3] = Math.max(box[k + 3] as number, bin.box[k + 3] as number);
          }
          const [x, y, z] = [0, 1, 2].map((k) => Math.max(0, (box[k + 3] as number) - (box[k] as number))) as [number, number, number];
          return count === 0 ? 0 : count * (x * y + y * z + z * x);
        });
      };
      const [left, right] = [sweep(boxes), sweep(boxes.toReversed()).toReversed()];
      for (let i = 1; i < BINS; i++) {
        const cost = (left[i - 1] as number) + (right[i] as number);
        if (cost < best.cost) best = { cost, axis, edge: low + ((high - low) * i) / BINS };
      }
    }
    pile.sort((a, b) => middle(a, best.axis) - middle(b, best.axis));
    let at = from + pile.findIndex((t) => middle(t, best.axis) >= best.edge);
    // All in one spot: any cut is as good as the other.
    if (best.cost === Infinity || at <= from || at >= to) at = (from + to) >> 1;
    return { axis: best.axis, at };
  }

  #c(triangle: number, k: number): number {
    return this.corners[triangle * 9 + k] as number;
  }

  /** The nearest triangle within `reach`; details are in `hit`. With `any` the first one found will do. */
  cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, reach: number, any = false): boolean {
    const nodes = this.#nodes;
    const c = this.corners;
    const order = this.#order;
    const stack = this.#stack;
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    const hit = this.hit;
    hit.distance = reach;
    hit.triangle = -1;
    let top = 0;
    stack[top++] = 0;
    while (top > 0) {
      const n = (stack[--top] as number) * 8;
      const x0 = ((nodes[n] as number) - ox) * ix, x1 = ((nodes[n + 3] as number) - ox) * ix;
      const y0 = ((nodes[n + 1] as number) - oy) * iy, y1 = ((nodes[n + 4] as number) - oy) * iy;
      const z0 = ((nodes[n + 2] as number) - oz) * iz, z1 = ((nodes[n + 5] as number) - oz) * iz;
      const near = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0);
      const far = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), hit.distance);
      if (near > far) continue;
      const first = nodes[n + 6] as number;
      const count = nodes[n + 7] as number;
      if (count < 0) {
        // The nearer half is looked at first, so that most of the farther one is never opened.
        const forward = (count === -1 ? dx : count === -2 ? dy : dz) > 0;
        stack[top++] = forward ? first + 1 : first;
        stack[top++] = forward ? first : first + 1;
        continue;
      }
      for (let i = first; i < first + count; i++) {
        const t = order[i] as number;
        const o = t * 9;
        const ax = c[o] as number, ay = c[o + 1] as number, az = c[o + 2] as number;
        const ex = (c[o + 3] as number) - ax, ey = (c[o + 4] as number) - ay, ez = (c[o + 5] as number) - az;
        const fx = (c[o + 6] as number) - ax, fy = (c[o + 7] as number) - ay, fz = (c[o + 8] as number) - az;
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx;
        const det = ex * px + ey * py + ez * pz;
        if (Math.abs(det) < 1e-14) continue;
        const k = 1 / det;
        const sx = ox - ax, sy = oy - ay, sz = oz - az;
        const u = (sx * px + sy * py + sz * pz) * k;
        if (u < 0 || u > 1) continue;
        const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex;
        const v = (dx * qx + dy * qy + dz * qz) * k;
        if (v < 0 || u + v > 1) continue;
        const d = (fx * qx + fy * qy + fz * qz) * k;
        if (d <= 1e-5 || d >= hit.distance) continue;
        hit.distance = d;
        hit.triangle = t;
        hit.u = u;
        hit.v = v;
        hit.behind = det < 0;
        if (any) return true;
      }
    }
    return hit.triangle >= 0;
  }
}

/** Steady directions over the half space around +Z, denser near the pole, as light falls on a surface. */
export function hemisphere(count: number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt((i + 0.5) / count);
    const a = i * 2.39996323;
    out.set([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)], i * 3);
  }
  return out;
}

/** Writes into `mask.x` how much of its surroundings each vertex can see, up to `reach` metres. */
export function shadeCorners(shapes: readonly Shape[], blockers: Tracer, reach = 0.35, rays = 24, lift = 0.0015): void {
  // `lift` keeps a coarse curved sheet from standing in its own light.
  const ways = hemisphere(rays);
  // Vertices shared by neighbouring patches get the same answer.
  for (const s of shapes) {
    for (let i = 0; i < s.count; i++) {
      const [px, py, pz] = [s.p[i * 3] as number, s.p[i * 3 + 1] as number, s.p[i * 3 + 2] as number];
      const [nx, ny, nz] = [s.n[i * 3] as number, s.n[i * 3 + 1] as number, s.n[i * 3 + 2] as number];
      const flat = Math.abs(ny) < 0.9;
      let [tx, ty, tz] = flat ? [nz, 0, -nx] : [0, -nz, ny];
      const l = Math.hypot(tx, ty, tz);
      [tx, ty, tz] = [tx / l, ty / l, tz / l];
      const [bx, by, bz] = [ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx];
      let open = 0;
      for (let k = 0; k < rays; k++) {
        const [a, b, c] = [ways[k * 3] as number, ways[k * 3 + 1] as number, ways[k * 3 + 2] as number];
        const hit = blockers.cast(px + nx * lift, py + ny * lift, pz + nz * lift,
          tx * a + bx * b + nx * c, ty * a + by * b + ny * c, tz * a + bz * b + nz * c, reach);
        open += hit ? (blockers.hit.distance / reach) ** 1.2 : 1;
      }
      s.mask[i * 4] = Math.min(s.mask[i * 4] as number, 0.06 + 0.94 * (open / rays));
    }
  }
}
