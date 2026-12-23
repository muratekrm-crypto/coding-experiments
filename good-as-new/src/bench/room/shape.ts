/**
 * A small kit for test geometry in the vertex layout of the game (docs/architecture.md, section 4).
 * Real models come out of Blender; this is only for the bench, and it runs in Node as well, where
 * the test light is baked. Rows of a patch run along V, the direction of the grain.
 */
import { BufferAttribute, BufferGeometry, Euler, Matrix3, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three';
import { craftIndex } from '../../world/render/craft.ts';
import type { CraftName } from '../../world/render/craft.ts';
import { colourIndex } from '../../world/render/palette.ts';
import type { ColourName, SlotName } from '../../world/render/palette.ts';

export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

/** Seeded, so the room is the same every time and baked light keeps fitting. */
export function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** Slow, small unevenness in space, so nothing is ruler-straight. */
export function wobble(x: number, y: number, z: number): P3 {
  const s = Math.sin;
  return [
    s(y * 3.1 + z * 1.7 + 0.4) * 0.6 + s(z * 5.3 - y * 2.2) * 0.4,
    s(x * 2.7 + z * 2.3 + 1.9) * 0.6 + s(x * 4.9 - z * 3.7) * 0.4,
    s(x * 2.9 + y * 1.9 + 3.1) * 0.6 + s(y * 5.7 + x * 3.3) * 0.4,
  ];
}

export class Shape {
  p: number[] = [];
  n: number[] = [];
  uv: number[] = [];
  uv1: number[] = [];
  mat: number[] = [];
  /** open, bare, dirt, oil: 0..1 */
  mask: number[] = [];
  index: number[] = [];

  get count(): number {
    return this.p.length / 3;
  }

  vertex(p: P3, n: P3, uv: P2, mask: readonly [number, number, number, number] = [1, 0, 0, 0]): number {
    this.p.push(...p);
    this.n.push(...n);
    this.uv.push(...uv);
    this.uv1.push(0, 0);
    this.mat.push(0, 0, 128, 0);
    this.mask.push(...mask);
    return this.count - 1;
  }

  /** What it is made of. `shine` −1..1. */
  of(craft: CraftName, colour: ColourName | SlotName, shine = 0, flags = 0): this {
    const row = [craftIndex(craft), colourIndex(colour), Math.round(128 + shine * 127), flags];
    for (let i = 0; i < this.count; i++) this.mat.splice(i * 4, 4, ...row);
    return this;
  }

  /** Calls `change` with every vertex and its mask. */
  wear(change: (p: P3, n: P3, mask: number[]) => void): this {
    for (let i = 0; i < this.count; i++) {
      const mask = this.mask.slice(i * 4, i * 4 + 4);
      change(this.p.slice(i * 3, i * 3 + 3) as unknown as P3, this.n.slice(i * 3, i * 3 + 3) as unknown as P3, mask);
      this.mask.splice(i * 4, 4, ...mask.map((m) => Math.min(1, Math.max(0, m))));
    }
    return this;
  }

  apply(matrix: Matrix4): this {
    const v = new Vector3();
    const turn = new Matrix3().getNormalMatrix(matrix);
    for (let i = 0; i < this.p.length; i += 3) {
      v.fromArray(this.p, i).applyMatrix4(matrix).toArray(this.p, i);
      v.fromArray(this.n, i).applyMatrix3(turn).normalize().toArray(this.n, i);
    }
    if (matrix.determinant() < 0) this.flip();
    return this;
  }

  /** Turns the triangles round, not the normals. */
  flip(): this {
    for (let i = 0; i < this.index.length; i += 3) {
      const [a, b] = [this.index[i] as number, this.index[i + 1] as number];
      this.index[i] = b;
      this.index[i + 1] = a;
    }
    return this;
  }

  /** The other side of a thin sheet. */
  flipped(): this {
    this.n = this.n.map((c) => -c);
    return this.flip();
  }

  /** Moves and turns; angles in degrees. */
  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    const d = Math.PI / 180;
    return this.apply(new Matrix4().compose(
      new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx * d, ry * d, rz * d)), new Vector3(1, 1, 1)));
  }

  scale(x: number, y = x, z = x): this {
    this.uv = this.uv.map((c) => c * Math.cbrt(x * y * z));
    return this.apply(new Matrix4().makeScale(x, y, z));
  }

  /** Bends every point and works the normals out again from what the neighbours do. */
  bend(move: (p: P3) => P3): this {
    const [step, a, b, c] = [1e-3, new Vector3(), new Vector3(), new Vector3()];
    for (let i = 0; i < this.p.length; i += 3) {
      const p = this.p.slice(i, i + 3) as unknown as P3;
      const n = new Vector3().fromArray(this.n, i);
      const t = new Vector3(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
      const q = new Vector3().crossVectors(n, t);
      a.set(...move(p));
      b.set(...move([p[0] + t.x * step, p[1] + t.y * step, p[2] + t.z * step])).sub(a);
      c.set(...move([p[0] + q.x * step, p[1] + q.y * step, p[2] + q.z * step])).sub(a);
      a.toArray(this.p, i);
      b.cross(c).normalize().toArray(this.n, i);
    }
    return this;
  }

  /** Works the normals out from the triangles, large ones counting most, across every seam. */
  smooth(): this {
    const key = (i: number) => [0, 1, 2].map((k) => Math.round((this.p[i * 3 + k] as number) * 5000)).join();
    const sums = new Map<string, Vector3>();
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let t = 0; t < this.index.length; t += 3) {
      const corners = this.index.slice(t, t + 3) as [number, number, number];
      a.fromArray(this.p, corners[0] * 3);
      b.fromArray(this.p, corners[1] * 3).sub(a);
      c.fromArray(this.p, corners[2] * 3).sub(a);
      b.cross(c);
      for (const corner of corners) {
        const at = key(corner);
        sums.set(at, (sums.get(at) ?? new Vector3()).add(b));
      }
    }
    for (let i = 0; i < this.count; i++) sums.get(key(i))?.clone().normalize().toArray(this.n, i * 3);
    return this;
  }

  add(...others: Shape[]): this {
    for (const o of others) {
      const base = this.count;
      for (const key of ['p', 'n', 'uv', 'uv1', 'mat', 'mask'] as const) for (const x of o[key]) this[key].push(x);
      for (const i of o.index) this.index.push(i + base);
    }
    return this;
  }

  copy(): Shape {
    return new Shape().add(this);
  }

  /** Leaves out the triangles that turn their back on every point of a box, because no eye goes further. */
  seenFrom(low: P3, high: P3): this {
    const [a, b, c, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const kept: number[] = [];
    for (let i = 0; i < this.index.length; i += 3) {
      const corners = this.index.slice(i, i + 3) as [number, number, number];
      [a, b, c].forEach((v, k) => v.fromArray(this.p, (corners[k] as number) * 3));
      normal.copy(b).sub(a).cross(c.sub(a));
      // The box's corner furthest along the normal is the first that would see it.
      const eye = [0, 1, 2].map((k) => (normal.getComponent(k) > 0 ? high : low)[k] as number);
      if (b.fromArray(eye).sub(a).dot(normal) > 0) kept.push(...corners);
    }
    this.index = kept;
    return this;
  }

  /** The two longest sides of its box multiplied, m². */
  get spread(): number {
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    this.p.forEach((x, i) => {
      low[i % 3] = Math.min(low[i % 3] as number, x);
      high[i % 3] = Math.max(high[i % 3] as number, x);
    });
    const sides = high.map((h, k) => h - (low[k] as number)).sort((x, y) => y - x);
    return (sides[0] as number) * (sides[1] as number);
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('uv1', new BufferAttribute(new Float32Array(this.uv1), 2));
    g.setAttribute('mat', new BufferAttribute(new Uint8Array(this.mat), 4));
    g.setAttribute('mask', new BufferAttribute(new Uint8Array(this.mask.map((m) => Math.round(m * 255))), 4, true));
    g.setIndex(this.index);
    return g;
  }
}

export const all = (...shapes: Shape[]): Shape => new Shape().add(...shapes);

/** A skin over rows × columns of points. U runs across the columns, V along the rows, both in metres. */
export function patch(rows: number, columns: number, point: (row: number, column: number) => P3): Shape {
  const shape = new Shape();
  const at: Vector3[][] = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: columns + 1 }, (_, c) => new Vector3(...point(r / rows, c / columns))));
  const get = (r: number, c: number) => (at[r] as Vector3[])[c] as Vector3;
  const same = (a: Vector3, b: Vector3) => a.distanceToSquared(b) < 1e-10;
  const loopU = at.every((row) => same(row[0] as Vector3, row[columns] as Vector3));
  const loopV = (at[0] as Vector3[]).every((p, c) => same(p, get(rows, c)));
  const wrap = (i: number, n: number, loop: boolean) => (loop ? ((i % n) + n) % n : Math.min(n, Math.max(0, i)));
  const v = Array.from({ length: rows + 1 }, () => 0);
  for (let r = 1; r <= rows; r++) {
    let sum = 0;
    for (let c = 0; c <= columns; c++) sum += get(r, c).distanceTo(get(r - 1, c));
    v[r] = (v[r - 1] as number) + sum / (columns + 1);
  }
  let wide = 0;
  let widest = 0;
  for (let r = 0; r <= rows; r++) {
    let sum = 0;
    for (let c = 1; c <= columns; c++) sum += get(r, c).distanceTo(get(r, c - 1));
    if (sum > wide) [wide, widest] = [sum, r];
  }
  const u = [0];
  for (let c = 1; c <= columns; c++) u.push((u[c - 1] as number) + get(widest, c).distanceTo(get(widest, c - 1)));
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= columns; c++) {
      const across = get(r, wrap(c + 1, columns, loopU)).clone().sub(get(r, wrap(c - 1, columns, loopU)));
      const along = get(wrap(r + 1, rows, loopV), c).clone().sub(get(wrap(r - 1, rows, loopV), c));
      const n = across.cross(along);
      if (n.lengthSq() < 1e-16) {
        // A pole: every column meets here, so the neighbouring row knows the way.
        const near = r === 0 ? 1 : rows - 1;
        const middle = new Vector3();
        for (let k = 0; k < columns; k++) middle.add(get(near, k));
        n.copy(get(r, c)).sub(middle.multiplyScalar(1 / columns));
      }
      shape.vertex(get(r, c).toArray(), n.normalize().toArray(), [u[c] as number, v[r] as number]);
    }
  }
  const w = columns + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const [i, j] = [r * w + c, (r + 1) * w + c];
      shape.index.push(i, i + 1, j + 1, i, j + 1, j);
    }
  }
  return shape;
}

interface Rim { x: number; y: number; nx: number; ny: number; edge: number; along: number }

/** A polygon with round corners: points with exact normals, `edge` 1 on the corners. */
function rounded(points: readonly P2[], radius: number, closed: boolean, steps = 3): Rim[] {
  const out: Rim[] = [];
  const n = points.length;
  const side = (i: number): [number, number, number] => {
    const [a, b] = [points[i % n] as P2, points[(i + 1) % n] as P2];
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l, l];
  };
  const push = (x: number, y: number, dx: number, dy: number, edge: number) => {
    const last = out.at(-1);
    out.push({ x, y, nx: dy, ny: -dx, edge, along: last === undefined ? 0 : last.along + Math.hypot(x - last.x, y - last.y) });
  };
  for (let i = 0; i < (closed ? n + 1 : n); i++) {
    const [px, py] = points[i % n] as P2;
    const last = !closed && i === n - 1;
    const first = !closed && i === 0;
    const before = first ? null : side((i - 1 + n) % n);
    const after = last ? null : side(i % n);
    if (before === null && after !== null) push(px, py, after[0], after[1], 0);
    else if (after === null && before !== null) push(px, py, before[0], before[1], 0);
    else if (before !== null && after !== null) {
      const turn = before[0] * after[1] - before[1] * after[0];
      const r = Math.min(radius, before[2] * 0.45, after[2] * 0.45);
      if (Math.abs(turn) < 0.36) {
        const l = Math.hypot(before[0] + after[0], before[1] + after[1]) || 1;
        push(px, py, (before[0] + after[0]) / l, (before[1] + after[1]) / l, 0);
        continue;
      }
      const [ax, ay] = [px - before[0] * r, py - before[1] * r];
      const [bx, by] = [px + after[0] * r, py + after[1] * r];
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const [p, q, s] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
        const [dx, dy] = [before[0] * (1 - t) + after[0] * t, before[1] * (1 - t) + after[1] * t];
        const l = Math.hypot(dx, dy) || 1;
        const middle = 1 - Math.abs(t * 2 - 1);
        push(p * ax + q * px + s * bx, p * ay + q * py + s * by, dx / l, dy / l, turn > 0 ? 0.35 + 0.65 * middle : -0.5 - 0.5 * middle);
      }
    }
  }
  return out;
}

/** What an edge does to a mask: outer ones get rubbed, inner ones collect dirt. */
const edgeMask = (edge: number, worn: number): [number, number, number, number] =>
  [edge < 0 ? 0.75 : 1, Math.max(0, edge) * worn, Math.max(0, -edge) * 0.7, 0];

/**
 * Turned around the Y axis from points [radius, height], given from the bottom outside upwards.
 * `round` softens the corners, `worn` rubs them.
 */
export function turned(profile: readonly P2[], { segments: wanted = 28, round = 0.002, worn = 0.4 } = {}): Shape {
  const shape = new Shape();
  const rim = rounded(profile, round, false, round > 0.0065 ? 3 : round > 0.0045 ? 2 : 1);
  const most = Math.max(...profile.map(([r]) => r));
  // Nobody counts the corners of a thing as thin as a finger.
  const segments = Math.min(wanted, Math.ceil(10 + 260 * most));
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    for (const { x, y, nx, ny, edge, along } of rim) {
      shape.vertex([x * s, y, x * c], [nx * s, ny, nx * c], [along, a * most], edgeMask(edge, worn));
    }
  }
  const w = rim.length;
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < w - 1; k++) {
      const [a, b] = [i * w + k, (i + 1) * w + k];
      shape.index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  return shape;
}

/** A plate cut to an outline (anticlockwise, seen from +Z), as thick as `depth`, corners softened. */
export function cut(outline: readonly P2[], depth: number, options: { round?: number; corner?: number; worn?: number; holes?: readonly (readonly P2[])[] } = {}): Shape {
  const { round = 0.002, worn = 0.4, holes = [] } = options;
  const corner = options.corner ?? round;
  const shape = new Shape();
  const half = depth / 2;
  const wall = (ring: Rim[], inward: number) => {
    // Across the thickness: face, round shoulder, side, round shoulder, face.
    const r = Math.min(round, half * 0.9);
    const across = (round > 0.0035 ? [0, 0.3, 0.65, 1] : [0, 0.5, 1]).map((t) => {
      const a = (t * Math.PI) / 2;
      return { off: r * (1 - Math.sin(a)), z: half - r + r * Math.cos(a), out: Math.sin(a), up: Math.cos(a), edge: 1 - Math.abs(t * 2 - 1) };
    });
    const rows = [...across, ...across.toReversed().map((x) => ({ ...x, z: -x.z, up: -x.up }))];
    const base = shape.count;
    for (const { x, y, nx, ny, edge, along } of ring) {
      for (const [k, { off, z, out, up, edge: e }] of rows.entries()) {
        shape.vertex([x - nx * off, y - ny * off, z], [nx * out, ny * out, up], [k * 0.002 + (half - z), along],
          edgeMask(Math.max(edge * inward, e * 0.9), worn));
      }
    }
    const w = rows.length;
    for (let i = 0; i < ring.length - 1; i++) {
      for (let k = 0; k < w - 1; k++) {
        const [a, b] = [base + i * w + k, base + (i + 1) * w + k];
        shape.index.push(a, a + 1, b + 1, a, b + 1, b);
      }
    }
  };
  const steps = corner > 0.0035 ? 2 : 1;
  const outer = rounded(outline, corner, true, steps);
  const inner = holes.map((hole) => rounded(hole.toReversed(), corner, true, steps));
  wall(outer, 1);
  inner.forEach((ring) => wall(ring, -1));
  const inset = (ring: Rim[]) => ring.slice(0, -1).map(({ x, y, nx, ny }) =>
    new Vector2(x - nx * Math.min(round, half * 0.9), y - ny * Math.min(round, half * 0.9)));
  const contour = inset(outer);
  const openings = inner.map(inset);
  const flat = [...contour, ...openings.flat()];
  const faces = ShapeUtils.triangulateShape(contour, openings);
  for (const z of [half, -half]) {
    const base = shape.count;
    for (const { x, y } of flat) shape.vertex([x, y, z], [0, 0, Math.sign(z)], [x, y]);
    for (const [a, b, c] of faces as [number, number, number][]) {
      if (z > 0) shape.index.push(base + a, base + b, base + c);
      else shape.index.push(base + b, base + a, base + c);
    }
  }
  return shape;
}

/**
 * A box whose edges are round, whose sides bow a little and whose grain follows its longest side.
 * `round` 0 is for things across the street, where nobody sees an edge.
 */
export function block(x: number, y: number, z: number, { round = 0.006, worn = 0.5, bow = 0.004, cells = 0.35 } = {}): Shape {
  const shape = new Shape();
  const half: P3 = [x / 2, y / 2, z / 2];
  const r = Math.min(round, ...half.map((h) => h * 0.98));
  const longest = [0, 1, 2].reduce((a, b) => ((half[b] as number) > (half[a] as number) ? b : a), 0);
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [1, -1]) {
      const [ua, va] = axis === longest ? [(axis + 1) % 3, (axis + 2) % 3]
        : [3 - axis - longest, longest];
      const steps = (h: number) => {
        const flat = h - r;
        const inner = Math.max(1, Math.round((flat * 2) / cells));
        // Small radii are a bevel with bent normals, which nobody can tell from a round edge.
        const curve = r > 0.018 ? [0.3, 0.68] : [];
        const line = r === 0 ? [] : [-h, ...curve.map((k) => -h + r * k)];
        for (let i = 0; i <= inner; i++) line.push(-flat + (i / inner) * flat * 2);
        return r === 0 ? line : [...line, ...curve.toReversed().map((k) => h - r * k), h];
      };
      const [us, vs] = [steps(half[ua] as number), steps(half[va] as number)];
      const base = shape.count;
      for (const v of vs) {
        for (const u of us) {
          const q = [0, 0, 0];
          q[axis] = (half[axis] as number) * sign;
          q[ua] = u;
          q[va] = v;
          const core = q.map((c, i) => Math.min((half[i] as number) - r, Math.max(-(half[i] as number) + r, c)));
          const n = r === 0 ? new Vector3().setComponent(axis, sign)
            : new Vector3(...q.map((c, i) => c - (core[i] as number)) as [number, number, number]).normalize();
          const p = core.map((c, i) => c + n.getComponent(i) * r) as [number, number, number];
          const edge = 1 - Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z));
          shape.vertex(p, n.toArray(), [u, v], [1, Math.min(1, edge * 3.6) * worn, 0, 0]);
        }
      }
      const w = us.length;
      const right = new Vector3().setComponent(ua, 1).cross(new Vector3().setComponent(va, 1)).getComponent(axis) * sign > 0;
      for (let j = 0; j < vs.length - 1; j++) {
        for (let i = 0; i < w - 1; i++) {
          const [a, b] = [base + j * w + i, base + (j + 1) * w + i];
          if (right) shape.index.push(a, a + 1, b + 1, a, b + 1, b);
          else shape.index.push(a, b + 1, a + 1, a, b, b + 1);
        }
      }
    }
  }
  const size = Math.max(x, y, z);
  return bow === 0 ? shape : shape.bend(([a, b, c]) => {
    const w = wobble(a / size * 2 + x * 9, b / size * 2 + y * 7, c / size * 2 + z * 5);
    return [a + w[0] * size * bow, b + w[1] * size * bow * 0.6, c + w[2] * size * bow];
  });
}

/** A round rod or hose along a smooth line through points. `radius` may change along the way (0..1). */
export function tube(points: readonly P3[], radius: number | ((t: number) => number), { segments = 10, steps = 6, loop = false, flat = 1 } = {}): Shape {
  const line = points.map((p) => new Vector3(...p));
  const n = line.length;
  const get = (i: number) => line[loop ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i))] as Vector3;
  const spans = loop ? n : n - 1;
  const at = (t: number): Vector3 => {
    const x = t * spans;
    const i = Math.min(spans - 1, Math.floor(x));
    const f = x - i;
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const curve = (k: 0 | 1 | 2) => {
      const [p, q, r, s] = [a.getComponent(k), b.getComponent(k), c.getComponent(k), d.getComponent(k)];
      return 0.5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - s) * f * f + (3 * q - p - 3 * r + s) * f ** 3);
    };
    return new Vector3(curve(0), curve(1), curve(2));
  };
  const rows = spans * steps;
  const frames: { p: Vector3; x: Vector3; y: Vector3 }[] = [];
  let side = new Vector3();
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const p = at(t);
    const way = at(Math.min(1, t + 1e-3)).sub(at(Math.max(0, t - 1e-3))).normalize();
    if (r === 0) side = new Vector3(0, 1, 0).cross(way).lengthSq() > 0.01 ? new Vector3(0, 1, 0).cross(way) : new Vector3(1, 0, 0).cross(way);
    // Carried along instead of made anew, so the tube doesn't twist.
    side = side.sub(way.clone().multiplyScalar(side.dot(way))).normalize();
    frames.push({ p, x: side.clone(), y: way.clone().cross(side) });
  }
  const width = typeof radius === 'number' ? () => radius : radius;
  return patch(rows, segments, (v, u) => {
    const { p, x, y } = frames[Math.round(v * rows)] as (typeof frames)[number];
    const a = u * Math.PI * 2;
    const r = width(v);
    return [0, 1, 2].map((k) => p.getComponent(k) + (x.getComponent(k) * Math.cos(a) + y.getComponent(k) * Math.sin(a) * flat) * r) as unknown as P3;
  });
}

export function ball(radius: number, segments = 28): Shape {
  const rows = Math.round(segments / 2);
  return patch(rows, segments, (v, u) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    return [Math.sin(a) * Math.cos(b) * radius, Math.sin(b) * radius, Math.cos(a) * Math.cos(b) * radius];
  });
}

/** Points on a circle, for outlines and rings. */
export function ring(radius: number, count: number, turn = 0): P2[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + turn;
    return [Math.cos(a) * radius, Math.sin(a) * radius] as const;
  });
}
