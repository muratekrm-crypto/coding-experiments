/**
 * Finds the line in the middle of a hose, a lead or a cable from nothing but its mesh. Models come
 * and go, and none of them says where its hoses run; but whoever wants one to swell, to sag or to
 * bend between two things that move has to know.
 */
import { Ray, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { craftIndex } from '../render/vertex.ts';

/** Metres: parts of a mesh that lie this close belong together, even if no triangle joins them. */
const TOUCHES = 0.006;

export class Tube {
  /** The line, from one end to the other. */
  readonly line: readonly Vector3[];
  readonly length: number;
  /** Radius in the middle. */
  readonly radius: number;
  /** What it was measured from, or the rounder one that is drawn. */
  #mesh: BufferGeometry | null;
  /** Its triangles, three corners each, round the place that `skin` was asked about last. */
  #round: { readonly at: Vector3; readonly corners: readonly Vector3[] } | null = null;

  constructor(line: readonly Vector3[], radius: number, mesh: BufferGeometry | null = null) {
    this.line = line;
    this.radius = radius;
    this.#mesh = mesh;
    this.length = line.slice(1).reduce((sum, p, i) => sum + p.distanceTo(line[i] as Vector3), 0);
  }

  /** `start` says which end is 0: the one nearer to it. */
  static of(geometry: BufferGeometry, start: Vector3): Tube {
    const net = netOf(geometry);
    const { points } = net;
    const near = closed(net);
    const end = farthest(walk(near, points, 0));
    const one = walk(near, points, end);
    const other = farthest(one);
    const turned = (points[end] as Vector3).distanceTo(start) > (points[other] as Vector3).distanceTo(start);
    const way = turned ? walk(near, points, other) : one;
    const long = Math.max(...way.filter(Number.isFinite));
    const box = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3();
    let thick = Math.max(0.012, Math.min(box.x, box.y, box.z) * 0.45);
    let line = middles(points, way.map((far) => far / long), Math.min(26, Math.max(6, Math.ceil(long / thick))));
    // The first guess is askew at the ends, because the way round a ring counts as way along the
    // hose. Asking which point of that line each corner is next to, a few times over, puts it right.
    for (let round = 0; round < 5; round++) {
      const rough = new Tube(line, 0);
      thick = Math.max(0.012, rough.#across(points) * 1.1);
      line = middles(points, points.map((p) => rough.along(p)), Math.min(26, Math.max(6, Math.ceil(rough.length / thick))));
    }
    return new Tube(line, new Tube(line, 0).#across(points), geometry);
  }

  /** Radius in the middle, going by what lies round the line. */
  #across(points: readonly Vector3[]): number {
    const all = points.map((p) => this.nearest(p)).filter(({ t }) => t > 0.2 && t < 0.8).map(({ away }) => away).sort((a, b) => a - b);
    return all[all.length >> 1] ?? 0.004;
  }

  /** Like `t` of `nearest`, but going on beyond both ends. */
  along(p: Vector3): number {
    const { t } = this.nearest(p);
    if (t > 0 && t < 1) return t;
    const [end, next] = (t <= 0 ? [this.line[0], this.line[1]] : [this.line.at(-1), this.line.at(-2)]) as [Vector3, Vector3];
    const out = end.clone().sub(next).normalize();
    const over = Math.max(0, p.clone().sub(end).dot(out)) / this.length;
    return t <= 0 ? -over : 1 + over;
  }

  /** It is drawn with another mesh, whose skin lies a little further out. */
  wears(mesh: BufferGeometry): void {
    this.#mesh = mesh;
    this.#round = null;
  }

  /**
   * How far the skin really is from a point of the line, going `out`. The line cuts corners, most of
   * all in a hairpin, so whatever is to lie on the rubber has to ask here, or it lies in it.
   */
  skin(on: Vector3, out: Vector3): number {
    const { radius } = this;
    if (this.#round === null || this.#round.at.distanceTo(on) > 3 * radius) this.#round = { at: on.clone(), corners: this.#near(on, 6 * radius) };
    const { corners } = this.#round;
    // From outside inwards: whatever comes first is what one sees.
    const from = 2 * radius;
    ray.origin.copy(on).addScaledVector(out, from);
    ray.direction.copy(out).negate();
    let first = Infinity;
    for (let i = 0; i < corners.length; i += 3) {
      if (ray.intersectTriangle(corners[i] as Vector3, corners[i + 1] as Vector3, corners[i + 2] as Vector3, true, hit) !== null) first = Math.min(first, hit.distanceTo(ray.origin));
    }
    return first < from ? from - first : radius;
  }

  /** Triangles with a corner that lies this close. Crust doesn't count: it comes and goes. */
  #near(at: Vector3, far: number): Vector3[] {
    const [index, position, mat] = [this.#mesh?.index, this.#mesh?.getAttribute('position'), this.#mesh?.getAttribute('mat')];
    const found: Vector3[] = [];
    if (index === undefined || index === null || position === undefined) return found;
    const crust = craftIndex('plaster');
    for (let i = 0; i < index.count; i += 3) {
      const three = [0, 1, 2].map((k) => index.getX(i + k));
      if (mat?.getX(three[0] as number) === crust) continue;
      const corners = three.map((k) => new Vector3().fromBufferAttribute(position, k));
      if (corners.some((p) => p.distanceTo(at) < far)) found.push(...corners);
    }
    return found;
  }

  /** Where along the line a point is, 0 to 1, how far from it, and the point of the line next to it. */
  nearest(p: Vector3): { t: number; away: number; on: Vector3 } {
    let [best, t, walked] = [Infinity, 0, 0];
    const on = new Vector3();
    const [way, c] = [new Vector3(), new Vector3()];
    for (let i = 0; i + 1 < this.line.length; i++) {
      const [a, b] = [this.line[i], this.line[i + 1]] as [Vector3, Vector3];
      way.subVectors(b, a);
      const long = way.length();
      const s = long === 0 ? 0 : Math.min(1, Math.max(0, c.subVectors(p, a).dot(way) / (long * long)));
      c.copy(a).addScaledVector(way, s);
      const away = c.distanceTo(p);
      if (away < best) {
        [best, t] = [away, (walked + s * long) / this.length];
        on.copy(c);
      }
      walked += long;
    }
    return { t, away: best, on };
  }

  /** The point at `t` of the way. */
  at(t: number, out: Vector3): Vector3 {
    let left = Math.min(1, Math.max(0, t)) * this.length;
    for (let i = 0; i + 1 < this.line.length; i++) {
      const [a, b] = [this.line[i], this.line[i + 1]] as [Vector3, Vector3];
      const long = a.distanceTo(b);
      if (left <= long || i + 2 === this.line.length) return out.copy(a).lerp(b, long === 0 ? 0 : Math.min(1, left / long));
      left -= long;
    }
    return out.copy(this.line[0] as Vector3);
  }

  /** The way it runs at `t`, one metre long. */
  way(t: number, out: Vector3): Vector3 {
    const step = 0.04;
    this.at(Math.min(1, t + step), out);
    return out.sub(this.at(Math.max(0, t - step), new Vector3())).normalize();
  }

  /** Where it bends hardest, away from its ends. That is where rubber gives up first. */
  bend(): { t: number; outside: Vector3 } {
    let [sharpest, t] = [-1, 0.5];
    const outside = new Vector3(0, 1, 0);
    const [a, b] = [new Vector3(), new Vector3()];
    for (let k = 0.24; k <= 0.76; k += 0.02) {
      this.way(k - 0.12, a);
      this.way(k + 0.12, b);
      const bent = 1 - a.dot(b);
      if (bent <= sharpest) continue;
      [sharpest, t] = [bent, k];
      // A road that turns left has its outside on the right.
      if (bent > 0.01) outside.copy(a).sub(b).normalize();
    }
    return { t, outside };
  }
}

const [ray, hit] = [new Ray(), new Vector3()];

/** Cuts a cloud of points into slices by a number each has, and joins the middles of those. */
function middles(points: readonly Vector3[], along: readonly number[], count: number): Vector3[] {
  const known = along.filter(Number.isFinite);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const slices = Array.from({ length: count }, () => ({ at: new Vector3(), n: 0 }));
  points.forEach((p, i) => {
    const slice = slices[Math.min(count - 1, Math.floor((((along[i] as number) - low) / (high - low)) * count))];
    if (slice === undefined) return;
    slice.at.add(p);
    slice.n++;
  });
  const line = slices.filter(({ n }) => n > 0).map(({ at, n }) => at.divideScalar(n));
  const soft = line.map((p, i) => (i === 0 || i === line.length - 1 ? p.clone()
    : p.clone().multiplyScalar(2).add(line[i - 1] as Vector3).add(line[i + 1] as Vector3).multiplyScalar(0.25)));
  // The middle of the last slice lies half a slice before the end.
  const ends = [[soft[0], soft[1]], [soft.at(-1), soft.at(-2)]] as [Vector3, Vector3][];
  for (const [end, next] of ends) end.addScaledVector(next.clone().sub(end), -0.5);
  return soft;
}

/** The corners of a mesh, those in the same place taken as one, and which lie next to which. */
export function netOf(geometry: BufferGeometry): { points: Vector3[]; near: number[][]; whose: Int32Array } {
  const position = geometry.getAttribute('position');
  const points: Vector3[] = [];
  const whose = new Int32Array(position.count);
  const known = new Map<string, number>();
  const p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const key = `${Math.round(p.x * 1e4)} ${Math.round(p.y * 1e4)} ${Math.round(p.z * 1e4)}`;
    let at = known.get(key);
    if (at === undefined) known.set(key, at = points.push(p.clone()) - 1);
    whose[i] = at;
  }
  const near = points.map((): number[] => []);
  const join = (a: number, b: number) => {
    if (a === b || near[a]?.includes(b) === true) return;
    near[a]?.push(b);
    near[b]?.push(a);
  };
  const { index } = geometry;
  for (let i = 0; index !== null && i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => whose[index.getX(i + k)] as number) as [number, number, number];
    join(a, b);
    join(b, c);
    join(c, a);
  }
  return { points, near, whose };
}

/** Joins what lies close together, too: the strands of a braid touch without sharing a corner. */
function closed({ points, near }: { points: Vector3[]; near: number[][] }): number[][] {
  points.forEach((p, a) => {
    for (let b = a + 1; b < points.length; b++) {
      const q = points[b] as Vector3;
      if (Math.abs(p.x - q.x) > TOUCHES || p.distanceToSquared(q) > TOUCHES * TOUCHES || near[a]?.includes(b) === true) continue;
      near[a]?.push(b);
      near[b]?.push(a);
    }
  });
  return near;
}

/** How far it is to each point along the mesh. */
function walk(near: readonly number[][], points: readonly Vector3[], from: number): number[] {
  const far = points.map(() => Infinity);
  const done = points.map(() => false);
  far[from] = 0;
  for (let round = 0; round < points.length; round++) {
    let here = -1;
    for (let i = 0; i < points.length; i++) if (done[i] === false && (here < 0 || (far[i] as number) < (far[here] as number))) here = i;
    const so = far[here] as number;
    if (so === Infinity) {
      // The next piece of the mesh: over to it from wherever it comes nearest.
      const jump = leap(points, done);
      if (jump === null) break;
      far[jump.to] = (far[jump.from] as number) + jump.away;
      round--;
      continue;
    }
    done[here] = true;
    const p = points[here] as Vector3;
    for (const next of near[here] as number[]) {
      const via = so + p.distanceTo(points[next] as Vector3);
      if (via < (far[next] as number)) far[next] = via;
    }
  }
  return far;
}

/** The shortest way from what has been reached to what hasn't. */
function leap(points: readonly Vector3[], done: readonly boolean[]): { from: number; to: number; away: number } | null {
  let best: { from: number; to: number; away: number } | null = null;
  for (let a = 0; a < points.length; a++) {
    if (done[a] !== true) continue;
    for (let b = 0; b < points.length; b++) {
      if (done[b] === true) continue;
      const away = (points[a] as Vector3).distanceTo(points[b] as Vector3);
      if (best === null || away < best.away) best = { from: a, to: b, away };
      if (away < TOUCHES / 4) return best;
    }
  }
  return best;
}

function farthest(way: readonly number[]): number {
  let at = 0;
  way.forEach((far, i) => { if (Number.isFinite(far) && far > (way[at] as number)) at = i; });
  return at;
}
