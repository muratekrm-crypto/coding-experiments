/** A belt that runs: its points wander along the line round the pulleys, and it flutters where it hangs free. */
import { BufferAttribute } from 'three';
import type { Mesh } from 'three';

export interface Pulley {
  slot: string;
  x: number;
  y: number;
  r: number;
}

type Flat = readonly [number, number];

/** The line a rope takes when it is pulled tight round all circles, as many short steps. */
export function tightLine(pulleys: readonly Pulley[], steps = 72): Flat[] {
  const points = pulleys.flatMap(({ x, y, r }) => Array.from({ length: steps }, (_, i): Flat => {
    const a = (i / steps) * 2 * Math.PI;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  })).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly Flat[]): Flat[] => {
    const hull: Flat[] = [];
    for (const p of list) {
      while (hull.length > 1) {
        const [a, b] = [hull.at(-2) as Flat, hull.at(-1) as Flat];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        hull.pop();
      }
      hull.push(p);
    }
    return hull.slice(0, -1);
  };
  return [...half(points), ...half(points.toReversed())];
}

export class Belt {
  readonly #position: BufferAttribute;
  readonly #normal: BufferAttribute;
  readonly #line: readonly Flat[];
  readonly #ends: number[] = [0];
  readonly #radii: number[];
  readonly #pulleys: readonly Pulley[];
  /** Per point: way along the line, distance from it, depth; and its normal in the same frame. */
  readonly #points: Float32Array;
  #travel = 0;

  /** The mesh gets a geometry of its own, because every point of it moves. */
  constructor(mesh: Mesh, pulleys: readonly Pulley[]) {
    mesh.geometry = mesh.geometry.clone();
    this.#pulleys = pulleys;
    this.#line = tightLine(pulleys);
    this.#line.forEach((p, i) => {
      const q = this.#line[(i + 1) % this.#line.length] as Flat;
      this.#ends.push((this.#ends[i] as number) + Math.hypot(q[0] - p[0], q[1] - p[1]));
    });
    const [position, normal] = [mesh.geometry.getAttribute('position'), mesh.geometry.getAttribute('normal')];
    this.#position = new BufferAttribute(new Float32Array(position.array), 3);
    this.#normal = new BufferAttribute(new Int8Array(normal.array), 4, true);
    mesh.geometry.setAttribute('position', this.#position);
    mesh.geometry.setAttribute('normal', this.#normal);
    this.#points = new Float32Array(position.count * 6);
    for (let i = 0; i < position.count; i++) {
      const s = this.#nearest(position.getX(i), position.getY(i));
      const { x, y, tx, ty } = this.#at(s);
      const [dx, dy, nx, ny] = [position.getX(i) - x, position.getY(i) - y, normal.getX(i), normal.getY(i)];
      this.#points.set([s, dx * ty - dy * tx, position.getZ(i), nx * ty - ny * tx, nx * tx + ny * ty, normal.getZ(i)], i * 6);
    }
    this.#radii = pulleys.map(({ r }) => r);
  }

  get length(): number {
    return this.#ends.at(-1) as number;
  }

  #nearest(x: number, y: number): number {
    let [best, at] = [Infinity, 0];
    this.#line.forEach((p, i) => {
      const q = this.#line[(i + 1) % this.#line.length] as Flat;
      const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
      const l = ex * ex + ey * ey;
      const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((x - p[0]) * ex + (y - p[1]) * ey) / l));
      const d = Math.hypot(p[0] + ex * t - x, p[1] + ey * t - y);
      if (d < best) [best, at] = [d, (this.#ends[i] as number) + Math.sqrt(l) * t];
    });
    return at;
  }

  /** Place and direction at a way along the line, softened over the corners of its short steps. */
  #at(way: number): { x: number; y: number; tx: number; ty: number } {
    const all = this.length;
    const s = ((way % all) + all) % all;
    let [low, high] = [0, this.#line.length];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if ((this.#ends[middle] as number) <= s) low = middle;
      else high = middle;
    }
    const n = this.#line.length;
    const [o, p, q, r] = [-1, 0, 1, 2].map((k) => this.#line[(low + k + n) % n] as Flat) as [Flat, Flat, Flat, Flat];
    const l = (this.#ends[low + 1] as number) - (this.#ends[low] as number);
    const t = l === 0 ? 0 : (s - (this.#ends[low] as number)) / l;
    const way2 = (a: Flat, b: Flat): Flat => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    };
    const [before, here, after] = [way2(o, p), way2(p, q), way2(q, r)];
    // Half way over from the step before, half way to the next.
    const [other, w] = t < 0.5 ? [before, 0.5 - t] : [after, t - 0.5];
    const [tx, ty] = [here[0] * (1 - w) + other[0] * w, here[1] * (1 - w) + other[1] * w];
    const d = Math.hypot(tx, ty) || 1;
    return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, tx: tx / d, ty: ty / d };
  }

  /** Moves on by `way` metres. `flutter` is how far the free runs swing out, in metres. */
  run(way: number, flutter: number, time: number): void {
    this.#travel = (this.#travel + way) % this.length;
    const [p, n] = [this.#position.array as Float32Array, this.#normal.array as Int8Array];
    for (let i = 0; i < p.length / 3; i++) {
      const o = i * 6;
      const { x, y, tx, ty } = this.#at((this.#points[o] as number) + this.#travel);
      let away = this.#points[o + 1] as number;
      if (flutter > 0) {
        const free = Math.min(...this.#pulleys.map((pulley, k) => Math.hypot(x - pulley.x, y - pulley.y) - (this.#radii[k] as number)));
        away += Math.sin(time * 71 + x * 40) * flutter * Math.min(1, free / 0.05);
      }
      p[i * 3] = x + ty * away;
      p[i * 3 + 1] = y - tx * away;
      const [across, along] = [this.#points[o + 3] as number, this.#points[o + 4] as number];
      n[i * 4] = Math.round((ty * across + tx * along) * 127);
      n[i * 4 + 1] = Math.round((-tx * across + ty * along) * 127);
    }
    this.#position.needsUpdate = this.#normal.needsUpdate = true;
  }
}
