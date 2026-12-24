// A small procedural mesh builder: every model in the game is made here, in code.
//
// Two ways to make a part:
//
//   - The first ones, `box`, `cyl`, `lathe`, `sphere`, `quad`, `tri`: flat faces and knife edges, one colour and a
//     gloss each (`color`). Right for what is small, far off or meant to be faceted (a mirror ball, a crystal).
//   - The ones for what the player looks at (M7-21): `block` (a box with rounded edges), `turn` (a lathe with smooth
//     walls), `plate` and `slab` (an outline with a profile round it: panels, doors, frames, buttons), `sweep` and
//     `tube` (a section along a curve), `sheet` (a thin sheet bent or stamped), `ball`, and the small things that
//     hold a prop together: `screw`, `rivet`, `hinge`, `louvre`. Their edges are round and their walls smooth, so
//     every edge takes a highlight. `mat` says what the part is made of (surface.ts), and the part knows its own
//     grain: which way it was brushed, sawn or combed.
//
// Outlines and profiles are drawn with `profile`: a line through points, each corner rounded by as much as it says.
// Shade where parts meet is worked out once, when the model is finished (`occlude`), and kept per corner.
//
// The numbers of a corner: `pos`, `nor`, `col` (colour and gloss), `uv` (a sign's picture), `surf` (where it is on
// its surface's detail, along the grain and across; the kind of surface; how open it is, 1 in the open and 0 in a
// crack) and `tan` (the way of the grain, and the wear: 1 on a worn edge). `idx` lists the triangles' corners.

import { BufferAttribute, BufferGeometry, Color, ShapeUtils, Sphere, Vector2, Vector3 } from 'three';
import { GLOSS, KIND, TILE, type Kind } from './surface.ts';

const _c = new Color();

/** sRGB hex string to linear RGB floats. */
export function linearRgb(hex: string): [number, number, number] {
  _c.set(hex);
  return [_c.r, _c.g, _c.b];
}

/** A corner of a profile or an outline: where, which way out, how far along the line, and how worn (1 at the middle of a rounded corner). */
export interface Pt {
  x: number;
  y: number;
  nx: number;
  ny: number;
  s: number;
  e: number;
  /** How open it is: 1 in the open, less in a crack. */
  o: number;
}

/**
 * A line through `pts`, each [x, y, corner radius (0), openness (1)], with its normals on the right of its way (so
 * outward for an outline drawn counter-clockwise, and for a lathe's profile drawn from the bottom up). A corner
 * with a radius is rounded in `seg` steps; one without is sharp, unless the line only bends a little there
 * (`crease`, radians): then it is a point of a smooth curve. A closed line comes back to its first point.
 */
export function profile(pts: readonly (readonly number[])[], o: { closed?: boolean; seg?: number; crease?: number } = {}): Pt[] {
  const n = pts.length;
  const seg = o.seg ?? 2;
  const crease = o.crease ?? 0.62;
  const out: Pt[] = [];
  const spans = o.closed ? n : n - 1;
  const dir: [number, number, number][] = [];
  for (let i = 0; i < spans; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1e-12;
    dir.push([dx / l, dy / l, l]);
  }
  const put = (x: number, y: number, nx: number, ny: number, e: number, open: number): void => {
    out.push({ x, y, nx, ny, s: 0, e, o: open });
  };
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0, open = 1] = pts[i] as [number, number, number?, number?];
    const before = i > 0 ? dir[i - 1] : o.closed ? dir[spans - 1] : null;
    const after = i < spans ? dir[i] : null;
    if (!before || !after) {
      const d = (before ?? after)!;
      put(x, y, d[1], -d[0], 0, open);
      continue;
    }
    const cross = before[0] * after[1] - before[1] * after[0];
    const dot = before[0] * after[0] + before[1] * after[1];
    const turn = Math.atan2(cross, dot);
    if (r > 0 && Math.abs(turn) > 1e-4) {
      const half = Math.tan(Math.abs(turn) / 2);
      const t = Math.min(r * half, before[2] * 0.499, after[2] * 0.499);
      const rr = t / half;
      const side = turn > 0 ? 1 : -1;
      const n0x = before[1];
      const n0y = -before[0];
      const cx = x - before[0] * t - n0x * rr * side;
      const cy = y - before[1] * t - n0y * rr * side;
      for (let k = 0; k <= seg; k++) {
        const a = (turn * k) / seg;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const nx = n0x * c - n0y * s;
        const ny = n0x * s + n0y * c;
        put(cx + nx * rr * side, cy + ny * rr * side, nx, ny, side > 0 ? Math.sin((Math.PI * k) / seg) : 0, open);
      }
    } else if (Math.abs(turn) < crease) {
      let nx = before[1] + after[1];
      let ny = -before[0] - after[0];
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      put(x, y, nx, ny, 0, open);
    } else {
      put(x, y, before[1], -before[0], 0, open);
      put(x, y, after[1], -after[0], 0, open);
    }
  }
  if (o.closed) out.push({ ...out[0] });
  let s = 0;
  for (let i = 0; i < out.length; i++) {
    if (i > 0) s += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
    out[i].s = s;
  }
  return out;
}

/** A smooth curve through `pts` (Catmull-Rom), `n` steps from each to the next; any number of coordinates. */
export function curve(pts: readonly (readonly number[])[], n: number, closed = false): number[][] {
  const out: number[][] = [];
  const c = pts.length;
  const at = (i: number): readonly number[] => (closed ? pts[((i % c) + c) % c] : pts[Math.max(0, Math.min(c - 1, i))]);
  const spans = closed ? c : c - 1;
  for (let i = 0; i < spans; i++) {
    const [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(q.map((_, d) => 0.5 * (2 * q[d] + (r[d] - p[d]) * t + (2 * p[d] - 5 * q[d] + 4 * r[d] - s[d]) * t * t + (3 * q[d] - p[d] - 3 * r[d] + s[d]) * t * t * t)));
    }
  }
  out.push([...at(closed ? 0 : c - 1)]);
  return out;
}

/** A closed line round a flat part, seen from its front; it can be drawn at any distance outside (or, below zero, inside) itself. */
export interface Outline {
  /** Points in it; the last is the first again. */
  n: number;
  at(k: number, out: number, p: Pt): void;
}

/** A rectangle w across (x) and h up (y) about the origin, its corners rounded by r. */
export function rect(w: number, h: number, r = 0, seg = 2): Outline {
  const per = seg + 1;
  const n = per * 4 + 1;
  const len = 2 * (w + h);
  return {
    n,
    at(k, out, p) {
      const j = k % (n - 1);
      const c = Math.floor(j / per);
      const a = (c + (j % per) / seg) * (Math.PI / 2);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      // corners in turn: right top, left top, left bottom, right bottom
      const sx = c === 0 || c === 3 ? 1 : -1;
      const sy = c < 2 ? 1 : -1;
      const rr = Math.max(0, r + out);
      p.x = sx * (w / 2 + out - rr) + nx * rr;
      p.y = sy * (h / 2 + out - rr) + ny * rr;
      p.nx = nx;
      p.ny = ny;
      // how far round: a side a quarter of the way each
      p.s = ((k === n - 1 ? 4 : c + (j % per) / seg / 8) / 4) * len;
      p.e = 0;
      p.o = 1;
    },
  };
}

/** A circle of radius r, or an ellipse r by ry. */
export function circle(r: number, seg: number, ry = r): Outline {
  return {
    n: seg + 1,
    at(k, out, p) {
      const a = (k / seg) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      p.x = c * (r + out);
      p.y = s * (ry + out);
      const l = Math.hypot(c * ry, s * r) || 1;
      p.nx = (c * ry) / l;
      p.ny = (s * r) / l;
      p.s = (a * (r + ry)) / 2;
      p.e = 0;
      p.o = 1;
    },
  };
}

/** Any closed line (`profile` with `closed`): its points move out along their normals. */
export function loop(pts: readonly Pt[]): Outline {
  return {
    n: pts.length,
    at(k, out, p) {
      const q = pts[k];
      p.x = q.x + q.nx * out;
      p.y = q.y + q.ny * out;
      p.nx = q.nx;
      p.ny = q.ny;
      p.s = q.s;
      p.e = q.e;
      p.o = q.o;
    },
  };
}

/** An outline through points (as `profile` takes them), whichever way round they are given; corners with a radius rounded in `seg` steps. */
export function shape(pts: readonly (readonly number[])[], seg = 2, crease?: number): Outline {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  return loop(profile(area < 0 ? [...pts].reverse() : pts, { closed: true, seg, crease }));
}

const newPt = (): Pt => ({ x: 0, y: 0, nx: 1, ny: 0, s: 0, e: 0, o: 1 });
const _pt = newPt();

export class MeshBuilder {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  readonly uv: number[] = [];
  readonly surf: number[] = [];
  readonly tan: number[] = [];
  readonly idx: number[] = [];
  private nextUv: number[] | null = null;
  /** Current colour (linear) and gloss, kind of surface, and how open it is, applied to everything added. */
  private r = 1;
  private g = 1;
  private b = 1;
  private gloss = 0.3;
  private kind: Kind = 'plain';
  private open = 1;
  /** The local axis the grain runs along (0 x, 1 y, 2 z), or -1: the part's own long way. */
  private along = -1;
  /** Parts made so far: each lies somewhere else on its surface's detail, so no two look alike. */
  private parts = 0;
  /** Corners that `occlude` leaves as they are (`bare`). */
  private readonly left: number[] = [];
  private spare = 0;
  /** Whether corners are shared, and whether any part has a kind or a shade (then `surf` and `tan` go into the geometry), or a picture. */
  private smooth = false;
  private made = false;
  private pictured = false;
  /** Current transform: column-major 3x4 (rotation and scale, then translation). */
  private m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  private readonly stack: number[][] = [];

  /** A plain surface: a colour and a gloss (solid.ts), without grain. */
  color(hex: string, gloss = 0.3): this {
    [this.r, this.g, this.b] = linearRgb(hex);
    this.gloss = gloss;
    this.kind = 'plain';
    return this;
  }

  /** What the next parts are made of (surface.ts), their colour, and their gloss when it is not the kind's own. */
  mat(kind: Kind, hex: string, gloss = GLOSS[kind]): this {
    [this.r, this.g, this.b] = linearRgb(hex);
    this.gloss = gloss;
    this.kind = kind;
    return this;
  }

  /** The local axis the grain of the next parts runs along (0 = x, 1 = y, 2 = z), or none given: each part's long way. */
  grain(axis: 0 | 1 | 2 | -1 = -1): this {
    this.along = axis;
    return this;
  }

  /** How open the next parts are: 1 in the open, 0 at the bottom of a crack. */
  shade(open = 1): this {
    this.open = open;
    return this;
  }

  push(): this {
    this.stack.push(this.m.slice());
    return this;
  }
  pop(): this {
    const m = this.stack.pop();
    if (m) this.m = m;
    return this;
  }
  translate(x: number, y: number, z: number): this {
    const m = this.m;
    m[9] += m[0] * x + m[3] * y + m[6] * z;
    m[10] += m[1] * x + m[4] * y + m[7] * z;
    m[11] += m[2] * x + m[5] * y + m[8] * z;
    return this;
  }
  scale(x: number, y: number, z: number): this {
    const m = this.m;
    m[0] *= x;
    m[1] *= x;
    m[2] *= x;
    m[3] *= y;
    m[4] *= y;
    m[5] *= y;
    m[6] *= z;
    m[7] *= z;
    m[8] *= z;
    return this;
  }
  /** Rotate about a local axis (0 = x, 1 = y, 2 = z) by an angle in radians. */
  rotate(axis: 0 | 1 | 2, angle: number): this {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const m = this.m;
    const a = ((axis + 1) % 3) * 3;
    const b = ((axis + 2) % 3) * 3;
    for (let i = 0; i < 3; i++) {
      const p = m[a + i];
      const q = m[b + i];
      m[a + i] = p * c + q * s;
      m[b + i] = q * c - p * s;
    }
    return this;
  }

  /** Turn to face the way local x points: x becomes across (what y was), y up (what z was), z out of the face. */
  face(): this {
    const m = this.m;
    this.m = [m[3], m[4], m[5], m[6], m[7], m[8], m[0], m[1], m[2], m[9], m[10], m[11]];
    return this;
  }

  private tx(x: number, y: number, z: number, out: number[]): void {
    const m = this.m;
    out.push(m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]);
  }

  /** One triangle, counter-clockwise seen from outside; flat normal unless normals are given (local space). */
  tri(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, normals?: number[]): this {
    const p: number[] = [];
    this.tx(ax, ay, az, p);
    this.tx(bx, by, bz, p);
    this.tx(cx, cy, cz, p);
    const first = this.pos.length / 3;
    this.pos.push(...p);
    if (normals) {
      for (let i = 0; i < 9; i += 3) this.normal(normals[i], normals[i + 1], normals[i + 2]);
    } else {
      const ux = p[3] - p[0];
      const uy = p[4] - p[1];
      const uz = p[5] - p[2];
      const vx = p[6] - p[0];
      const vy = p[7] - p[1];
      const vz = p[8] - p[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    for (let i = 0; i < 3; i++) {
      this.col.push(this.r, this.g, this.b, this.gloss);
      this.left.push(this.spare);
    }
    if (this.nextUv) {
      this.uv.push(...this.nextUv);
      this.nextUv = null;
      this.pictured = true;
    } else this.uv.push(0, 0, 0, 0, 0, 0);
    if (this.kind === 'plain') {
      for (let i = 0; i < 3; i++) this.surf.push(0, 0, 0, this.open);
      this.tan.push(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0);
      if (this.open !== 1) this.made = true;
    } else {
      // laid flat on the face it lies nearest to, the grain along its axis
      const wx = Math.abs((by - ay) * (cz - az) - (bz - az) * (cy - ay));
      const wy = Math.abs((bz - az) * (cx - ax) - (bx - ax) * (cz - az));
      const wz = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
      const out = wx >= wy && wx >= wz ? 0 : wy >= wz ? 1 : 2;
      const q = [ax, ay, az, bx, by, bz, cx, cy, cz];
      const [u, v] = this.lay(out, this.along < 0 ? 0 : this.along);
      const [tu, tv] = TILE[this.kind];
      for (let i = 0; i < 9; i += 3) {
        this.surf.push(q[i + u] / tu, q[i + v] / tv, KIND[this.kind], this.open);
        this.grainWay(u === 0 ? 1 : 0, u === 1 ? 1 : 0, u === 2 ? 1 : 0, 0);
      }
      this.made = true;
    }
    this.idx.push(first, first + 1, first + 2);
    return this;
  }

  /** The two axes of a face that looks along axis `out`: the one the grain runs along, then the other. */
  private lay(out: number, along: number): [number, number] {
    const a = (out + 1) % 3;
    const b = (out + 2) % 3;
    return b === along ? [b, a] : [a, b];
  }

  /** Whether `occlude` leaves the next parts as they are: a large face with few corners, whose shade would lie wrong between them. */
  bare(on = true): this {
    this.spare = on ? 1 : 0;
    return this;
  }

  /** A normal (local) into the arrays, square to the surface whatever the scale. */
  private normal(x: number, y: number, z: number): void {
    const m = this.m;
    // by the cofactors of the transform: right for a stretched part too, and with the sign of a mirrored one undone
    let nx = (m[4] * m[8] - m[5] * m[7]) * x + (m[7] * m[2] - m[8] * m[1]) * y + (m[1] * m[5] - m[2] * m[4]) * z;
    let ny = (m[5] * m[6] - m[3] * m[8]) * x + (m[8] * m[0] - m[6] * m[2]) * y + (m[2] * m[3] - m[0] * m[5]) * z;
    let nz = (m[3] * m[7] - m[4] * m[6]) * x + (m[6] * m[1] - m[7] * m[0]) * y + (m[0] * m[4] - m[1] * m[3]) * z;
    let l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    if (m[0] * (m[4] * m[8] - m[5] * m[7]) + m[1] * (m[5] * m[6] - m[3] * m[8]) + m[2] * (m[3] * m[7] - m[4] * m[6]) < 0) l = -l;
    nx /= l;
    ny /= l;
    nz /= l;
    this.nor.push(nx, ny, nz);
  }

  /** The way of the grain (local) and the wear, into the arrays. */
  private grainWay(x: number, y: number, z: number, wear: number): void {
    const m = this.m;
    const tx = m[0] * x + m[3] * y + m[6] * z;
    const ty = m[1] * x + m[4] * y + m[7] * z;
    const tz = m[2] * x + m[5] * y + m[8] * z;
    const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    this.tan.push(tx / l, ty / l, tz / l, wear);
  }

  /** One shared corner: where, its normal, the way of its grain, its place on the detail in metres along and across, its wear and how open it is. */
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, tx: number, ty: number, tz: number, u: number, v: number, wear = 0, open = 1): number {
    const m = this.m;
    this.pos.push(m[0] * x + m[3] * y + m[6] * z + m[9], m[1] * x + m[4] * y + m[7] * z + m[10], m[2] * x + m[5] * y + m[8] * z + m[11]);
    this.normal(nx, ny, nz);
    this.col.push(this.r, this.g, this.b, this.gloss);
    this.left.push(this.spare);
    this.uv.push(0, 0);
    const tile = TILE[this.kind];
    // each part begins somewhere else on the detail
    this.surf.push(u / tile[0] + ((this.parts * 0.7548776662) % 1), v / tile[1] + ((this.parts * 0.5698402909) % 1), KIND[this.kind], this.open * open);
    this.grainWay(tx, ty, tz, wear);
    if (this.kind !== 'plain' || this.open * open !== 1) this.made = true;
    this.smooth = true;
    return this.pos.length / 3 - 1;
  }

  /** A triangle between three corners, turned the way their normals look; nothing when it has no area. */
  link(a: number, b: number, c: number): this {
    const p = this.pos;
    const n = this.nor;
    const i = a * 3;
    const j = b * 3;
    const k = c * 3;
    const ux = p[j] - p[i];
    const uy = p[j + 1] - p[i + 1];
    const uz = p[j + 2] - p[i + 2];
    const vx = p[k] - p[i];
    const vy = p[k + 1] - p[i + 1];
    const vz = p[k + 2] - p[i + 2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-22) return this;
    if (x * (n[i] + n[j] + n[k]) + y * (n[i + 1] + n[j + 1] + n[k + 1]) + z * (n[i + 2] + n[j + 2] + n[k + 2]) >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
    return this;
  }

  /** The squares between `rows` rows of `cols` corners made one after another from corner `first`. */
  weave(first: number, rows: number, cols: number): this {
    for (let i = 0; i + 1 < rows; i++) {
      for (let k = 0; k + 1 < cols; k++) {
        const a = first + i * cols + k;
        const c = a + cols;
        this.link(a, a + 1, c + 1).link(a, c + 1, c);
      }
    }
    return this;
  }

  /**
   * A quad a-b-c-d that shows a rectangle of the sign texture: a is the lower
   * left corner of the picture, b the lower right, c the upper right, d the upper left.
   */
  texQuad(a: number[], b: number[], c: number[], d: number[], rect: { u0: number; v0: number; u1: number; v1: number }): this {
    this.nextUv = [rect.u0, rect.v0, rect.u1, rect.v0, rect.u1, rect.v1];
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.nextUv = [rect.u0, rect.v0, rect.u1, rect.v1, rect.u0, rect.v1];
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    return this;
  }

  /** Add everything another builder holds, moved by this one's transform (a uniform scale at most, as in tri). */
  place(other: MeshBuilder): this {
    const m = this.m;
    const p = other.pos;
    const n = other.nor;
    const t = other.tan;
    this.take(other);
    for (let i = 0; i < p.length; i += 3) {
      this.tx(p[i], p[i + 1], p[i + 2], this.pos);
      const nx = m[0] * n[i] + m[3] * n[i + 1] + m[6] * n[i + 2];
      const ny = m[1] * n[i] + m[4] * n[i + 1] + m[7] * n[i + 2];
      const nz = m[2] * n[i] + m[5] * n[i + 1] + m[8] * n[i + 2];
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      this.nor.push(nx / l, ny / l, nz / l);
      const k = (i / 3) * 4;
      this.grainWay(t[k], t[k + 1], t[k + 2], t[k + 3]);
    }
    return this;
  }

  /** Add everything another builder holds (already transformed). */
  append(other: MeshBuilder): this {
    this.take(other);
    copy(other.pos, this.pos);
    copy(other.nor, this.nor);
    copy(other.tan, this.tan);
    return this;
  }

  /** Turn everything built so far about the y axis, x toward z. */
  swing(angle: number): this {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (const [list, step] of [[this.pos, 3], [this.nor, 3], [this.tan, 4]] as const) {
      for (let i = 0; i < list.length; i += step) {
        const x = list[i];
        const z = list[i + 2];
        list[i] = c * x - s * z;
        list[i + 2] = s * x + c * z;
      }
    }
    return this;
  }

  /** What `place` and `append` take over as it is. */
  private take(other: MeshBuilder): void {
    const first = this.pos.length / 3;
    for (let i = 0; i < other.idx.length; i++) this.idx.push(first + other.idx[i]);
    copy(other.col, this.col);
    copy(other.uv, this.uv);
    copy(other.surf, this.surf);
    copy(other.left, this.left);
    this.smooth ||= other.smooth;
    this.made ||= other.made;
    this.pictured ||= other.pictured;
  }

  /** A quad a-b-c-d, counter-clockwise seen from outside. */
  quad(a: number[], b: number[], c: number[], d: number[]): this {
    this.tri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.tri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    return this;
  }

  /** A box centred at (cx, cy, cz) with full sizes (sx, sy, sz). */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number): this {
    const x0 = cx - sx / 2;
    const x1 = cx + sx / 2;
    const y0 = cy - sy / 2;
    const y1 = cy + sy / 2;
    const z0 = cz - sz / 2;
    const z1 = cz + sz / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); // top (+z)
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]); // bottom
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); // -y
    this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); // +y
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); // +x
    this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); // -x
    return this;
  }

  /**
   * A lathe about the local z axis: profile is a list of [radius, z] pairs from
   * bottom to top. Smooth around the axis, faceted along it. Open ends are
   * capped when their radius is not zero and cap is true.
   */
  lathe(profile: [number, number][], segments: number, cap = true): this {
    const ring = (r: number, z: number, k: number): number[] => {
      const a = (k / segments) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    };
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, z0] = profile[i];
      const [r1, z1] = profile[i + 1];
      // Outward normal of this band in the (radius, z) plane.
      const dr = r1 - r0;
      const dz = z1 - z0;
      const l = Math.hypot(dr, dz) || 1;
      const nr = dz / l;
      const nz = -dr / l;
      for (let k = 0; k < segments; k++) {
        const a0 = (k / segments) * Math.PI * 2;
        const a1 = ((k + 1) / segments) * Math.PI * 2;
        const n0 = [Math.cos(a0) * nr, Math.sin(a0) * nr, nz];
        const n1 = [Math.cos(a1) * nr, Math.sin(a1) * nr, nz];
        const p00 = ring(r0, z0, k);
        const p01 = ring(r0, z0, k + 1);
        const p10 = ring(r1, z1, k);
        const p11 = ring(r1, z1, k + 1);
        if (r0 > 1e-9) this.tri(p00[0], p00[1], p00[2], p01[0], p01[1], p01[2], p11[0], p11[1], p11[2], [...n0, ...n1, ...n1]);
        if (r1 > 1e-9) this.tri(p00[0], p00[1], p00[2], p11[0], p11[1], p11[2], p10[0], p10[1], p10[2], [...n0, ...n1, ...n0]);
      }
    }
    if (cap) {
      const [rb, zb] = profile[0];
      const [rt, zt] = profile[profile.length - 1];
      for (let k = 0; k < segments; k++) {
        if (rb > 1e-9) {
          const a = ring(rb, zb, k + 1);
          const b = ring(rb, zb, k);
          this.tri(0, 0, zb, a[0], a[1], a[2], b[0], b[1], b[2]);
        }
        if (rt > 1e-9) {
          const a = ring(rt, zt, k);
          const b = ring(rt, zt, k + 1);
          this.tri(0, 0, zt, a[0], a[1], a[2], b[0], b[1], b[2]);
        }
      }
    }
    return this;
  }

  /** A cylinder along local z from z0 to z1. */
  cyl(cx: number, cy: number, z0: number, z1: number, radius: number, segments = 12): this {
    this.push().translate(cx, cy, 0);
    this.lathe(
      [
        [radius, z0],
        [radius, z1],
      ],
      segments,
    );
    return this.pop();
  }

  /** A sphere of the given radius, smooth shaded. */
  sphere(cx: number, cy: number, cz: number, radius: number, segments = 10, rings = 6): this {
    const prof: [number, number][] = [];
    for (let i = 0; i <= rings; i++) {
      const a = -Math.PI / 2 + (i / rings) * Math.PI;
      prof.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    prof[0][0] = 0;
    prof[rings][0] = 0;
    this.push().translate(cx, cy, cz);
    // Smooth along the profile too: use the sphere's own normals.
    for (let i = 0; i < rings; i++) {
      for (let k = 0; k < segments; k++) {
        const pt = (ii: number, kk: number): number[] => {
          const a = (kk / segments) * Math.PI * 2;
          return [Math.cos(a) * prof[ii][0], Math.sin(a) * prof[ii][0], prof[ii][1]];
        };
        const p00 = pt(i, k);
        const p01 = pt(i, k + 1);
        const p10 = pt(i + 1, k);
        const p11 = pt(i + 1, k + 1);
        const n = (p: number[]): number[] => [p[0] / radius, p[1] / radius, p[2] / radius];
        if (i > 0) this.tri(p00[0], p00[1], p00[2], p01[0], p01[1], p01[2], p11[0], p11[1], p11[2], [...n(p00), ...n(p01), ...n(p11)]);
        if (i < rings - 1) this.tri(p00[0], p00[1], p00[2], p11[0], p11[1], p11[2], p10[0], p10[1], p10[2], [...n(p00), ...n(p11), ...n(p10)]);
      }
    }
    return this.pop();
  }

  get triangles(): number {
    return this.idx.length / 3;
  }

  // ---- parts with round edges and smooth walls ----

  /**
   * A box with rounded edges, centred at (cx, cy, cz), full sizes (sx, sy, sz), its edges rounded by r. `cuts` adds
   * lines across the faces along an axis (local, from the centre), where a shade needs corners to lie on; `no` names
   * sides that are never seen ('-z +x').
   */
  block(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, r: number, o: { seg?: number; cuts?: readonly [number[]?, number[]?, number[]?]; no?: string } = {}): this {
    const seg = o.seg ?? 1;
    const half = [sx / 2, sy / 2, sz / 2];
    const rr = Math.min(r, half[0] * 0.98, half[1] * 0.98, half[2] * 0.98);
    const along = this.along >= 0 ? this.along : sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    // the lines along each axis: how far out the inner box reaches there, and how the edge turns
    const lines = half.map((h, a) => {
      const out: [number, number][] = [];
      for (let i = 0; i <= seg; i++) out.push([-(h - rr), -Math.tan((Math.PI / 4) * (1 - i / seg))]);
      for (const c of [...(o.cuts?.[a] ?? [])].sort((p, q) => p - q)) if (Math.abs(c) < h - rr) out.push([c, 0]);
      for (let i = seg; i >= 0; i--) out.push([h - rr, Math.tan((Math.PI / 4) * (1 - i / seg))]);
      return out;
    });
    const c = [cx, cy, cz];
    const p = [0, 0, 0];
    const n = [0, 0, 0];
    const kind = this.kind;
    this.parts++;
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = this.lay(axis, along);
      // a plank's ends are sawn
      if (kind === 'wood' && axis === along) this.kind = 'endgrain';
      for (const side of [1, -1]) {
        if (o.no?.includes((side > 0 ? '+' : '-') + 'xyz'[axis])) continue;
        const first = this.pos.length / 3;
        for (const [bu, tu] of lines[u]) {
          for (const [bv, tv] of lines[v]) {
            const l = Math.hypot(tu, tv, 1);
            n[u] = tu / l;
            n[v] = tv / l;
            n[axis] = side / l;
            p[u] = bu + n[u] * rr;
            p[v] = bv + n[v] * rr;
            p[axis] = side * (half[axis] - rr) + n[axis] * rr;
            const wear = Math.max(Math.abs(tu), Math.abs(tv));
            this.vert(c[0] + p[0], c[1] + p[1], c[2] + p[2], n[0], n[1], n[2], u === 0 ? 1 : 0, u === 1 ? 1 : 0, u === 2 ? 1 : 0, p[u] + axis * 0.31 * side, p[v] + axis * 0.17 * side, wear);
          }
        }
        this.weave(first, lines[u].length, lines[v].length);
      }
      this.kind = kind;
    }
    return this;
  }

  /**
   * A lathe about the local z axis, smooth round it and along it: `prof` is [radius, z] from the bottom up (points
   * as `profile` takes them, or its result). The grain runs round it (turned metal) unless `grain` is 'along' (a
   * turned handle). `from` and `to`: a part of the turn, radians; `paint`: called before each ring of points with how
   * high it is, to give it a colour of its own (`mat`).
   */
  turn(prof: readonly (readonly number[])[] | readonly Pt[], seg: number, o: { grain?: 'round' | 'along'; from?: number; to?: number; steps?: number; paint?: (z: number) => void } = {}): this {
    const pts = asProfile(prof, o.steps);
    const from = o.from ?? 0;
    const arc = (o.to ?? from + Math.PI * 2) - from;
    const round = (o.grain ?? 'round') === 'round';
    let most = 0;
    for (const p of pts) most = Math.max(most, p.x);
    // whole repeats of the detail round it, so that it closes on itself
    const tile = TILE[this.kind][round ? 0 : 1];
    const girth = Math.max(1, Math.round((arc * most * 0.8) / tile)) * tile;
    this.parts++;
    const first = this.pos.length / 3;
    const way: number[] = [];
    for (let k = 0; k <= seg; k++) way.push(Math.cos(from + (arc * k) / seg), Math.sin(from + (arc * k) / seg));
    for (const p of pts) {
      o.paint?.(p.y);
      for (let k = 0; k <= seg; k++) {
        const c = way[k * 2];
        const s = way[k * 2 + 1];
        const g = (girth * k) / seg;
        if (round) this.vert(p.x * c, p.x * s, p.y, p.nx * c, p.nx * s, p.ny, -s, c, 0, g, p.s, p.e, p.o);
        else this.vert(p.x * c, p.x * s, p.y, p.nx * c, p.nx * s, p.ny, -p.ny * c, -p.ny * s, p.nx, p.s, g, p.e, p.o);
      }
    }
    return this.weave(first, pts.length, seg + 1);
  }

  /** A ball of radius r (or half axes r, ry, rz). */
  ball(cx: number, cy: number, cz: number, r: number, seg = 14, rings = 8, ry = r, rz = r): this {
    const pts: Pt[] = [];
    for (let i = 0; i <= rings; i++) {
      const a = -Math.PI / 2 + (i / rings) * Math.PI;
      pts.push({ x: i === 0 || i === rings ? 0 : Math.cos(a), y: Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), s: ((a + Math.PI / 2) * (r + rz)) / 2, e: 0, o: 1 });
    }
    return this.push().translate(cx, cy, cz).scale(r, ry, rz).turn(pts, seg).pop();
  }

  /**
   * An outline (in x and y) with a profile round it: `prof` is [how far outside the outline, z], drawn from the back
   * edge round to the front (points as `profile` takes them, or its result). The ends are closed flat, unless `open`
   * says otherwise ('back', 'front', 'both'). Panels with rounded edges, frames, trays, doors, buttons.
   */
  plate(outline: Outline, prof: readonly (readonly number[])[] | readonly Pt[], o: { open?: 'back' | 'front' | 'both'; steps?: number; concave?: boolean } = {}): this {
    const pts = asProfile(prof, o.steps);
    this.parts++;
    const first = this.pos.length / 3;
    const q = _pt;
    for (const p of pts) {
      for (let k = 0; k < outline.n; k++) {
        outline.at(k, p.x, q);
        // the grain runs round the edge
        this.vert(q.x, q.y, p.y, q.nx * p.nx, q.ny * p.nx, p.ny, -q.ny, q.nx, 0, q.s, p.s, Math.max(p.e, q.e), p.o * q.o);
      }
    }
    this.weave(first, pts.length, outline.n);
    if (o.open !== 'back' && o.open !== 'both') this.cap(outline, pts[0].x, pts[0].y, -1, o.concave, pts[0].o);
    if (o.open !== 'front' && o.open !== 'both') this.cap(outline, pts[pts.length - 1].x, pts[pts.length - 1].y, 1, o.concave, pts[pts.length - 1].o);
    return this;
  }

  /** The flat inside of an outline at height z, looking up (1) or down (-1) z. */
  cap(outline: Outline, out: number, z: number, side: 1 | -1, concave = false, open = 1): this {
    const along = this.along === 1 ? 1 : 0;
    const q = _pt;
    const first = this.pos.length / 3;
    const n = outline.n - 1;
    let x = 0;
    let y = 0;
    for (let k = 0; k < n; k++) {
      outline.at(k, out, q);
      x += q.x / n;
      y += q.y / n;
      this.vert(q.x, q.y, z, 0, 0, side, 1 - along, along, 0, along ? q.y : q.x, along ? q.x : q.y, 0, open);
    }
    if (concave) {
      const flat: Vector2[] = [];
      for (let k = 0; k < n; k++) {
        outline.at(k, out, q);
        flat.push(new Vector2(q.x, q.y));
      }
      for (const [a, b, c] of ShapeUtils.triangulateShape(flat, [])) this.link(first + a, first + b, first + c);
      return this;
    }
    const mid = this.vert(x, y, z, 0, 0, side, 1 - along, along, 0, along ? y : x, along ? x : y, 0, open);
    for (let k = 0; k < n; k++) this.link(mid, first + k, first + ((k + 1) % n));
    return this;
  }

  /** A flat part between z0 and z1 with this outline, its edges rounded by r. */
  slab(outline: Outline, z0: number, z1: number, r: number, o: { steps?: number; concave?: boolean; open?: 'back' | 'front' | 'both' } = {}): this {
    const rr = Math.min(r, (z1 - z0) * 0.49);
    const at = -rr * 1.001;
    return this.plate(outline, [[at, z0], [0, z0, rr], [0, z1, rr], [at, z1]], o);
  }

  /**
   * A section carried along a path: `path` in local coordinates (smooth it with `curve`), the section an outline whose
   * x lies toward `up` (local; any way when none is given). `size`: how large the section is along the way (0..1).
   * The ends are closed flat, round ('round') or not at all ('open'). The grain runs along it, or round it.
   */
  sweep(path: readonly (readonly number[])[], section: Outline, o: { up?: readonly number[]; size?: (t: number) => number; ends?: 'flat' | 'round' | 'open'; closed?: boolean; grain?: 'round' | 'along' } = {}): this {
    const n = path.length;
    const last = n - 1;
    const t = [0, 0, 0];
    // how far the section is from side to side, for round ends
    let reach = 0;
    for (let k = 0; k < section.n; k++) {
      section.at(k, 0, _pt);
      reach = Math.max(reach, Math.hypot(_pt.x, _pt.y));
    }
    let ax = [0, 0, 0];
    const way = (i: number): void => {
      const a = path[i === 0 ? (o.closed ? last - 1 : 0) : i - 1];
      const b = path[i === last ? (o.closed ? 1 : last) : i + 1];
      for (let d = 0; d < 3; d++) t[d] = b[d] - a[d];
      const l = Math.hypot(t[0], t[1], t[2]) || 1;
      for (let d = 0; d < 3; d++) t[d] /= l;
    };
    way(0);
    ax = o.up ? [...o.up] : Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    this.parts++;
    const first = this.pos.length / 3;
    let rows = 0;
    let s = 0;
    const round = o.grain === 'round';
    const ring = (at: readonly number[], size: number, nose: number, side: number, along: number): void => {
      // square to the way: `ax`, and its other side
      const k = ax[0] * t[0] + ax[1] * t[1] + ax[2] * t[2];
      let x = ax[0] - k * t[0];
      let y = ax[1] - k * t[1];
      let z = ax[2] - k * t[2];
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
      ax = [x, y, z];
      const bx = t[1] * z - t[2] * y;
      const by = t[2] * x - t[0] * z;
      const bz = t[0] * y - t[1] * x;
      const c = Math.sqrt(1 - nose * nose);
      for (let i = 0; i < section.n; i++) {
        section.at(i, 0, _pt);
        const px = _pt.x * size;
        const py = _pt.y * size;
        const nx = (x * _pt.nx + bx * _pt.ny) * c + t[0] * nose * side;
        const ny = (y * _pt.nx + by * _pt.ny) * c + t[1] * nose * side;
        const nz = (z * _pt.nx + bz * _pt.ny) * c + t[2] * nose * side;
        const px3 = at[0] + x * px + bx * py;
        const py3 = at[1] + y * px + by * py;
        const pz3 = at[2] + z * px + bz * py;
        if (round) this.vert(px3, py3, pz3, nx, ny, nz, bx * _pt.nx - x * _pt.ny, by * _pt.nx - y * _pt.ny, bz * _pt.nx - z * _pt.ny, _pt.s, along, _pt.e, _pt.o);
        else this.vert(px3, py3, pz3, nx, ny, nz, t[0], t[1], t[2], along, _pt.s, _pt.e, _pt.o);
      }
      rows++;
    };
    const NOSE = [0.98, 0.7];
    for (let i = 0; i < n; i++) {
      if (i > 0) s += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]);
      way(i);
      const size = o.size ? o.size(i / last) : 1;
      const p = path[i];
      const tip = (side: number, k: number): void => {
        const c = Math.sqrt(1 - k * k);
        ring([p[0] + t[0] * k * side * reach * size, p[1] + t[1] * k * side * reach * size, p[2] + t[2] * k * side * reach * size], size * c, k, side, s + side * k * reach);
      };
      if (i === 0 && o.ends === 'round') for (const k of NOSE) tip(-1, k);
      ring(p, size, 0, 1, s);
      if (i === last && o.ends === 'round') for (let k = NOSE.length - 1; k >= 0; k--) tip(1, NOSE[k]);
    }
    this.weave(first, rows, section.n);
    if (o.closed || o.ends === 'open') return this;
    // the ends, flat across
    for (const [row, side] of [[0, -1], [rows - 1, 1]] as const) {
      const p = path[side < 0 ? 0 : last];
      way(side < 0 ? 0 : last);
      const at = first + row * section.n;
      const m = this.m;
      // the ring's own corners again, looking along the way
      const base = this.pos.length / 3;
      const q = this.pos;
      const k = o.ends === 'round' ? side * NOSE[0] * reach * (o.size ? o.size(side < 0 ? 0 : 1) : 1) : 0;
      this.vert(p[0] + t[0] * k, p[1] + t[1] * k, p[2] + t[2] * k, t[0] * side, t[1] * side, t[2] * side, ax[0], ax[1], ax[2], 0, 0);
      this.m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
      const nn = this.nor.slice(base * 3, base * 3 + 3);
      const tt = this.tan.slice(base * 4, base * 4 + 3);
      for (let i = 0; i < section.n; i++) {
        const j = (at + i) * 3;
        section.at(i, 0, _pt);
        this.vert(q[j], q[j + 1], q[j + 2], nn[0], nn[1], nn[2], tt[0], tt[1], tt[2], _pt.x, _pt.y);
      }
      this.m = m;
      for (let i = 0; i + 1 < section.n; i++) this.link(base, base + 1 + i, base + 2 + i);
    }
    return this;
  }

  /**
   * A skin over sections that change along the way (a blade, a turned-in handle, a heel): each row says where its
   * section stands (`at`), its two ways across (`u` for the outline's x, `v` for its y) and its outline; all of them
   * with as many points. Closed flat at both ends unless `open`. The grain runs along it.
   */
  loft(rows: readonly { at: readonly number[]; u: readonly number[]; v: readonly number[]; line: Outline }[], o: { open?: boolean } = {}): this {
    const n = rows[0].line.n;
    const xyz: number[][] = [];
    const nor: number[][] = [];
    const s: number[] = [];
    for (const r of rows) {
      const p: number[] = [];
      const q: number[] = [];
      for (let k = 0; k < n; k++) {
        r.line.at(k, 0, _pt);
        for (let d = 0; d < 3; d++) {
          p.push(r.at[d] + r.u[d] * _pt.x + r.v[d] * _pt.y);
          q.push(r.u[d] * _pt.nx + r.v[d] * _pt.ny);
        }
        s.push(_pt.s);
      }
      xyz.push(p);
      nor.push(q);
    }
    this.parts++;
    const first = this.pos.length / 3;
    let far = 0;
    for (let i = 0; i < rows.length; i++) {
      const a = xyz[Math.max(0, i - 1)];
      const b = xyz[Math.min(rows.length - 1, i + 1)];
      if (i > 0) far += Math.hypot(rows[i].at[0] - rows[i - 1].at[0], rows[i].at[1] - rows[i - 1].at[1], rows[i].at[2] - rows[i - 1].at[2]);
      for (let k = 0; k < n; k++) {
        const j = k * 3;
        // along the skin, and square to it
        let tx = b[j] - a[j];
        let ty = b[j + 1] - a[j + 1];
        let tz = b[j + 2] - a[j + 2];
        const l = Math.hypot(tx, ty, tz) || 1;
        tx /= l;
        ty /= l;
        tz /= l;
        const q = nor[i];
        const d = q[j] * tx + q[j + 1] * ty + q[j + 2] * tz;
        const p = xyz[i];
        this.vert(p[j], p[j + 1], p[j + 2], q[j] - d * tx, q[j + 1] - d * ty, q[j + 2] - d * tz, tx, ty, tz, far, s[i * n + k]);
      }
    }
    this.weave(first, rows.length, n);
    if (o.open) return this;
    const way = [0, 1, 2].map((d) => rows[rows.length - 1].at[d] - rows[0].at[d]);
    for (const [i, end] of [[0, -1], [rows.length - 1, 1]] as const) {
      const { at, u, v } = rows[i];
      const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      // out of this end, whichever way round u and v are given
      const side = q[0] * way[0] + q[1] * way[1] + q[2] * way[2] < 0 ? -end : end;
      const [nx, ny, nz] = [q[0] * side, q[1] * side, q[2] * side];
      const mid = this.vert(at[0], at[1], at[2], nx, ny, nz, u[0], u[1], u[2], 0, 0);
      const p = xyz[i];
      for (let k = 0; k < n; k++) this.vert(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], nx, ny, nz, u[0], u[1], u[2], s[i * n + k], 0);
      for (let k = 0; k + 1 < n; k++) this.link(mid, mid + 1 + k, mid + 2 + k);
    }
    return this;
  }

  /** A round bar or a hose along a path, radius r. */
  tube(path: readonly (readonly number[])[], r: number, seg = 10, o: { size?: (t: number) => number; ends?: 'flat' | 'round' | 'open'; closed?: boolean; grain?: 'round' | 'along' } = {}): this {
    return this.sweep(path, circle(r, seg), o);
  }

  /**
   * A thin sheet, bent or stamped: `at(a, b)` says where each point of it lies for a and b from 0 to 1 (across and
   * up), looking out on the side from which a runs right and b runs up. Its normals follow its shape. `us` and `vs`:
   * where its lines run (or how many steps, evenly); `size`: its measure for the grain, metres; `paint`: called
   * before each point, to give it a colour of its own (`mat`).
   */
  sheet(us: number | readonly number[], vs: number | readonly number[], at: (a: number, b: number) => readonly number[], o: { size?: readonly [number, number]; upright?: boolean; both?: boolean; open?: (a: number, b: number) => number; uv?: (a: number, b: number) => readonly [number, number]; paint?: (a: number, b: number) => void } = {}): this {
    const list = (q: number | readonly number[]): readonly number[] => (typeof q === 'number' ? Array.from({ length: q + 1 }, (_, i) => i / q) : q);
    const A = list(us);
    const B = list(vs);
    const [w, h] = o.size ?? [1, 1];
    const e = 1e-3;
    // which way it runs at a point along a and along b, and the normal there
    const runs = (a: number, b: number): readonly number[] => {
      const a0 = at(Math.max(0, a - e), b);
      const a1 = at(Math.min(1, a + e), b);
      const b0 = at(a, Math.max(0, b - e));
      const b1 = at(a, Math.min(1, b + e));
      const ux = a1[0] - a0[0];
      const uy = a1[1] - a0[1];
      const uz = a1[2] - a0[2];
      const vx = b1[0] - b0[0];
      const vy = b1[1] - b0[1];
      const vz = b1[2] - b0[2];
      return [ux, uy, uz, vx, vy, vz, uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    };
    for (const side of o.both ? [1, -1] : [1]) {
      this.parts++;
      const first = this.pos.length / 3;
      for (const b of B) {
        for (const a of A) {
          const p = at(a, b);
          let way = runs(a, b);
          // at a tip, where all of an edge is one point, it has no width to take a normal from: what it is just inside
          if (Math.hypot(way[6], way[7], way[8]) <= 1e-6 * way.slice(0, 6).reduce((sum, x) => sum + x * x, 0)) way = runs(a + (0.5 - a) * 0.02, b + (0.5 - b) * 0.02);
          const [ux, uy, uz, vx, vy, vz] = way;
          const nx = way[6] * side;
          const ny = way[7] * side;
          const nz = way[8] * side;
          const l = Math.hypot(nx, ny, nz) || 1;
          o.paint?.(a, b);
          const k = o.upright ? this.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, vx, vy, vz, b * h, a * w, 0, o.open?.(a, b)) : this.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, ux, uy, uz, a * w, b * h, 0, o.open?.(a, b));
          if (o.uv) {
            const q = o.uv(a, b);
            this.uv[k * 2] = q[0];
            this.uv[k * 2 + 1] = q[1];
            this.pictured = true;
          }
        }
      }
      this.weave(first, B.length, A.length);
    }
    return this;
  }

  // ---- what holds a prop together: each about the origin, looking out along z (turn there with `face`) ----

  /** A slotted screw, its head r across the radius, the slot turned by `turned`. */
  screw(r: number, turned = 0): this {
    this.turn([[r, -r * 0.1], [r * 0.88, r * 0.26], [0, r * 0.42]], 8);
    // the slot, a dark line let into the head
    const was = this.open;
    this.push().rotate(2, turned).shade(0.08);
    this.quad([-r * 0.86, -r * 0.13, r * 0.43], [r * 0.86, -r * 0.13, r * 0.43], [r * 0.86, r * 0.13, r * 0.43], [-r * 0.86, r * 0.13, r * 0.43]);
    return this.shade(was).pop();
  }

  /** A domed rivet. */
  rivet(r: number, seg = 6): this {
    return this.turn([[r, -r * 0.1], [r * 0.74, r * 0.48], [0, r * 0.68]], seg);
  }

  /** A butt hinge's knuckles, `len` long up y, r their radius: three on a pin with a ball at each end. */
  hinge(len: number, r: number): this {
    this.push().rotate(0, -Math.PI / 2).translate(0, 0, -len / 2);
    const e = r * 0.16;
    const pts: number[][] = [[0, -r * 0.7], [r * 0.7, -r * 0.3]];
    for (let i = 0; i < 3; i++) pts.push([r, (i * len) / 3 + e], [r, ((i + 1) * len) / 3 - e], [r * 0.7, ((i + 1) * len) / 3]);
    this.turn([...pts, [0, len + r * 0.6]], 6);
    return this.pop();
  }

  /** A louvre pressed out of a sheet, w across (x) and h high (y): a hood over a dark slot, open at the bottom. */
  louvre(w: number, h: number, deep = h * 0.55): this {
    const was = this.open;
    const c = [this.r, this.g, this.b, this.gloss] as const;
    // the slot under the hood
    this.shade(0.12).quad([-w * 0.462, -h / 2, h * 0.02], [w * 0.462, -h / 2, h * 0.02], [w * 0.44, h * 0.1, h * 0.02], [-w * 0.44, h * 0.1, h * 0.02]);
    [this.r, this.g, this.b, this.gloss] = c;
    this.shade(was);
    const across = [0, 0.05, 0.13, 0.87, 0.95, 1];
    const lift = [0, 0.6, 1, 1, 0.6, 0];
    return this.sheet(across, [0, 0.14, 0.52, 1], (a, b) => {
      let i = 0;
      while (i < 4 && a > across[i + 1]) i++;
      const f = (a - across[i]) / (across[i + 1] - across[i]);
      const l = lift[i] + (lift[i + 1] - lift[i]) * f;
      const q = Math.cos((b * Math.PI) / 2);
      return [(a - 0.5) * w, -h / 2 + b * h, deep * l * q ** 0.7];
    }, { size: [w, h] });
  }

  /** Apply a function to every corner's position, normal and way of the grain: used to bend flat models onto the donut. */
  mapVertices(fn: (p: number[], n: number[], t: number[]) => void): this {
    const p = [0, 0, 0];
    const n = [0, 0, 0];
    const t = [0, 0, 0];
    for (let i = 0, k = 0; i < this.pos.length; i += 3, k += 4) {
      p[0] = this.pos[i];
      p[1] = this.pos[i + 1];
      p[2] = this.pos[i + 2];
      n[0] = this.nor[i];
      n[1] = this.nor[i + 1];
      n[2] = this.nor[i + 2];
      t[0] = this.tan[k];
      t[1] = this.tan[k + 1];
      t[2] = this.tan[k + 2];
      fn(p, n, t);
      this.pos[i] = p[0];
      this.pos[i + 1] = p[1];
      this.pos[i + 2] = p[2];
      this.nor[i] = n[0];
      this.nor[i + 1] = n[1];
      this.nor[i + 2] = n[2];
      this.tan[k] = t[0];
      this.tan[k + 1] = t[1];
      this.tan[k + 2] = t[2];
    }
    return this;
  }

  /**
   * Work out how open each corner is and keep it: dark where parts meet, under a lid, inside a funnel. The model is
   * put into a grid of small cubes (`cell` metres a side), and from each corner a few ways out are looked along: what
   * stands in the way within ten cells takes light away, near things most. `floor`: the height (z) of the ground the
   * model stands on, which takes some too. `strength` scales it all.
   */
  occlude(cell: number, o: { floor?: number; strength?: number } = {}): this {
    const p = this.pos;
    if (p.length === 0) return this;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < p.length; i++) {
      const d = i % 3;
      if (p[i] < lo[d]) lo[d] = p[i];
      if (p[i] > hi[d]) hi[d] = p[i];
    }
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 3;
    const ny = Math.ceil((hi[1] - lo[1]) / cell) + 3;
    const nz = Math.ceil((hi[2] - lo[2]) / cell) + 3;
    const ox = lo[0] - cell;
    const oy = lo[1] - cell;
    const oz = lo[2] - cell;
    const grid = new Uint8Array(nx * ny * nz);
    const k = 1 / cell;
    const idx = this.idx;
    const far = (i: number, j: number): number => (p[i] - p[j]) ** 2 + (p[i + 1] - p[j + 1]) ** 2 + (p[i + 2] - p[j + 2]) ** 2;
    for (let t = 0; t < idx.length; t += 3) {
      let a = idx[t] * 3;
      let b = idx[t + 1] * 3;
      let c = idx[t + 2] * 3;
      // from the corner across from its longest side, so that a long sliver takes one short row of steps
      const ab = far(a, b);
      const bc = far(b, c);
      const ca = far(c, a);
      if (ab > bc && ab > ca) [a, b, c] = [c, a, b];
      else if (ca > bc) [a, b, c] = [b, c, a];
      const ax = (p[a] - ox) * k;
      const ay = (p[a + 1] - oy) * k;
      const az = (p[a + 2] - oz) * k;
      const ux = (p[b] - p[a]) * k;
      const uy = (p[b + 1] - p[a + 1]) * k;
      const uz = (p[b + 2] - p[a + 2]) * k;
      const vx = (p[c] - p[a]) * k;
      const vy = (p[c + 1] - p[a + 1]) * k;
      const vz = (p[c + 2] - p[a + 2]) * k;
      const nu = Math.ceil(Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz)) * 1.15);
      const nv = Math.ceil(Math.max(Math.abs(vx), Math.abs(vy), Math.abs(vz)) * 1.15);
      for (let i = 0; i <= nu; i++) {
        const fu = i / nu;
        const x = ax + ux * fu;
        const y = ay + uy * fu;
        const z = az + uz * fu;
        const last = Math.floor(nv * (1 - fu) + 1e-6);
        for (let j = 0; j <= last; j++) {
          const fv = j / nv;
          grid[(((z + vz * fv) | 0) * ny + ((y + vy * fv) | 0)) * nx + ((x + vx * fv) | 0)] = 1;
        }
      }
    }
    const strength = o.strength ?? 1;
    const ground = o.floor === undefined ? -Infinity : (o.floor - oz) * k;
    const n = this.nor;
    const s = this.surf;
    for (let i = 0, q = 3; i < p.length; i += 3, q += 4) {
      if (this.left[i / 3] === 1) continue;
      const ax = n[i];
      const ay = n[i + 1];
      const az = n[i + 2];
      // a frame round the normal
      const sg = az >= 0 ? 1 : -1;
      const h = -1 / (sg + az);
      const g = ax * ay * h;
      const tx = 1 + sg * ax * ax * h;
      const ty = sg * g;
      const tz = -sg * ax;
      const bx = g;
      const by = sg + ay * ay * h;
      const bz = -ay;
      const x0 = (p[i] - ox) * k + ax * 1.45;
      const y0 = (p[i + 1] - oy) * k + ay * 1.45;
      const z0 = (p[i + 2] - oz) * k + az * 1.45;
      let shut = 0;
      for (let w = 0; w < WAYS.length; w += 4) {
        const wx = WAYS[w];
        const wy = WAYS[w + 1];
        const wz = WAYS[w + 2];
        const dx = tx * wx + bx * wy + ax * wz;
        const dy = ty * wx + by * wy + ay * wz;
        const dz = tz * wx + bz * wy + az * wz;
        for (let e = 0; e < STEPS.length; e += 2) {
          const far = STEPS[e];
          const z = z0 + dz * far;
          const X = (x0 + dx * far) | 0;
          const Y = (y0 + dy * far) | 0;
          const Z = z | 0;
          if (z < ground || (X >= 0 && Y >= 0 && z >= 0 && X < nx && Y < ny && Z < nz && grid[(Z * ny + Y) * nx + X] === 1)) {
            shut += WAYS[w + 3] * STEPS[e + 1];
            break;
          }
        }
      }
      s[q] *= 1 - Math.min(1, shut * strength) * 0.82;
    }
    this.made = true;
    return this;
  }

  geometry(): BufferGeometry {
    return MeshBuilder.join([this]);
  }

  /**
   * One geometry of several builders' parts, in this order; each part's triangles last made first. A model is built
   * from the inside out (a case, the door on it, the handle on that), so drawn the other way round what lies on top
   * hides what is under it before that is lit.
   */
  static join(parts: readonly MeshBuilder[]): BufferGeometry {
    let corners = 0;
    let links = 0;
    for (const p of parts) {
      corners += p.pos.length / 3;
      links += p.idx.length;
    }
    const pos = new Float32Array(corners * 3);
    const nor = new Float32Array(corners * 3);
    const col = new Float32Array(corners * 4);
    const uv = parts.some((p) => p.pictured) ? new Float32Array(corners * 2) : null;
    const made = parts.some((p) => p.made);
    const surf = made ? new Float32Array(corners * 4) : null;
    const tan = made ? new Float32Array(corners * 4) : null;
    const idx = parts.some((p) => p.smooth) ? (corners > 65_535 ? new Uint32Array(links) : new Uint16Array(links)) : null;
    let at = 0;
    let k = 0;
    for (const p of parts) {
      pos.set(p.pos, at * 3);
      nor.set(p.nor, at * 3);
      col.set(p.col, at * 4);
      uv?.set(p.uv, at * 2);
      surf?.set(p.surf, at * 4);
      tan?.set(p.tan, at * 4);
      if (idx) for (let i = p.idx.length - 3; i >= 0; i -= 3) for (let c = 0; c < 3; c++) idx[k++] = at + p.idx[i + c];
      at += p.pos.length / 3;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 4));
    if (uv) g.setAttribute('uv', new BufferAttribute(uv, 2));
    if (surf && tan) {
      g.setAttribute('surf', new BufferAttribute(surf, 4));
      g.setAttribute('tan', new BufferAttribute(tan, 4));
    }
    if (idx) g.setIndex(new BufferAttribute(idx, 1));
    g.boundingSphere = ballRound([pos]);
    return g;
  }
}

/** The ball round all these points (x, y, z in turn), its middle that of the box round them. */
export function ballRound(of: readonly ArrayLike<number>[]): Sphere {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const pos of of) {
    for (let i = 0; i < pos.length; i++) {
      const d = i % 3;
      if (pos[i] < lo[d]) lo[d] = pos[i];
      if (pos[i] > hi[d]) hi[d] = pos[i];
    }
  }
  if (lo[0] > hi[0]) return new Sphere(new Vector3(), 0);
  const [x, y, z] = lo.map((least, d) => (least + hi[d]) / 2);
  let far = 0;
  for (const pos of of) for (let i = 0; i < pos.length; i += 3) far = Math.max(far, (pos[i] - x) * (pos[i] - x) + (pos[i + 1] - y) * (pos[i + 1] - y) + (pos[i + 2] - z) * (pos[i + 2] - z));
  return new Sphere(new Vector3(x, y, z), Math.sqrt(far));
}

/** Add `from` to the end of `to`. */
function copy(from: readonly number[], to: number[]): void {
  for (let i = 0; i < from.length; i++) to.push(from[i]);
}

/** The ways out of a corner that `occlude` looks along: x, y, z about the normal, and the share of the light each stands for. */
const WAYS = ((): Float64Array => {
  const out: number[] = [0, 0, 1, 0.24];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const tilt = i % 2 === 0 ? 1.08 : 0.85;
    out.push(Math.cos(a) * Math.sin(tilt), Math.sin(a) * Math.sin(tilt), Math.cos(tilt), 0.152);
  }
  return new Float64Array(out);
})();
/** ... how far along each it looks, in cells, and how much light something there takes. */
const STEPS = new Float64Array([0.2, 1, 1.8, 0.88, 4.2, 0.6, 8.5, 0.32]);

const isPt = (p: readonly (readonly number[])[] | readonly Pt[]): p is readonly Pt[] => p.length > 0 && 'nx' in p[0];
const asProfile = (p: readonly (readonly number[])[] | readonly Pt[], steps = 2): readonly Pt[] => (isPt(p) ? p : profile(p, { seg: steps }));

/** A rod from a to c (local points), radius r. */
export function rod(b: MeshBuilder, a: readonly number[], c: readonly number[], r: number, seg = 8): void {
  const dx = c[0] - a[0];
  const dy = c[1] - a[1];
  const dz = c[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len <= 1e-9) return;
  b.push().translate(a[0], a[1], a[2]).rotate(2, Math.atan2(dy, dx)).rotate(1, Math.acos(Math.max(-1, Math.min(1, dz / len))));
  b.cyl(0, 0, 0, len, r, seg);
  b.pop();
}

/** A bent wire through the points, radius r, with round joints. */
export function wire(b: MeshBuilder, pts: readonly (readonly number[])[], r: number, seg = 6): void {
  for (let i = 0; i + 1 < pts.length; i++) rod(b, pts[i], pts[i + 1], r, seg);
  for (let i = 1; i + 1 < pts.length; i++) b.sphere(pts[i][0], pts[i][1], pts[i][2], r, seg, 3);
}

/**
 * An ellipsoid with half axes (rx, ry, rz) about (cx, cy, cz), smooth shaded
 * with its true normals (the builder's own scale would bend them).
 */
export function ellipsoid(b: MeshBuilder, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, segments = 12, rings = 7): void {
  const pt = (i: number, k: number): number[] => {
    const a = -Math.PI / 2 + (i / rings) * Math.PI;
    const t = (k / segments) * Math.PI * 2;
    const c = i === 0 || i === rings ? 0 : Math.cos(a);
    return [Math.cos(t) * c, Math.sin(t) * c, Math.sin(a)];
  };
  const p = (q: number[]): number[] => [cx + q[0] * rx, cy + q[1] * ry, cz + q[2] * rz];
  const n = (q: number[]): number[] => {
    const x = q[0] / rx;
    const y = q[1] / ry;
    const z = q[2] / rz;
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < segments; k++) {
      const q00 = pt(i, k);
      const q01 = pt(i, k + 1);
      const q10 = pt(i + 1, k);
      const q11 = pt(i + 1, k + 1);
      const [a, bb, c, d] = [p(q00), p(q01), p(q10), p(q11)];
      if (i > 0) b.tri(a[0], a[1], a[2], bb[0], bb[1], bb[2], d[0], d[1], d[2], [...n(q00), ...n(q01), ...n(q11)]);
      if (i < rings - 1) b.tri(a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2], [...n(q00), ...n(q11), ...n(q10)]);
    }
  }
}
