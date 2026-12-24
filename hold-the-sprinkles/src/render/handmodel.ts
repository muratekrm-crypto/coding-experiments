// The giant's hands, made in code: the one that takes the plate (ending.ts) and the one that lifts the mug (moments.ts).
//
// A hand is soft: the fingers run into the palm, the palm into the wrist, without a line between them. So it is given as
// a field, how far every point of space is from the skin, blended from rounded bones (Bones), and the skin is laid where
// that is nothing (Skin.wrap: a net of squares over the cells the skin passes through, each corner moved onto it, lit by
// the field's own slope, so that no edge between two triangles shows). Nails and the lines of the joints are laid on it.

import { MeshBuilder, curve } from './build.ts';
import type { Pieces } from './making.ts';
import { WEAR } from './person.ts';
import { SKIN } from './rig.ts';

type V = readonly number[];
/** A rounded bone: from `a`, `ra` thick, to `b`, `rb` thick. */
interface Bone {
  a: V;
  b: V;
  ra: number;
  rb: number;
}

/** Skin where the blood shows (tips, knuckles), in its folds, and a nail; all lit as skin (a gloss below nothing: solid.ts). */
const WARM = '#D4705C';
const FOLD = '#A65E4A';
/** Skin another finger lies close to: what light gets there has been through both. */
const DEEP = '#A85A42';
/** Skin with a pad of fat under it, pressed pale: the heel of the hand, the balls of the fingers. */
const PALE = '#DDAE94';
const NAIL = '#DFA48E';
const NAIL_EDGE = '#E8C2AE';
const GLOSS = -0.25;

/** A chain of bones through `joints`, `radii` thick at each. */
function chain(joints: readonly V[], radii: readonly number[]): Bone[] {
  return joints.slice(1).map((b, i) => ({ a: joints[i], b, ra: radii[i], rb: radii[i + 1] }));
}

/** The nearer of two, run into each other over `k`. */
function blend(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** A hand's bones: the palm with the forearm, and each finger by itself; `soft`: how far they run into each other. */
interface Bones {
  palm: Bone[];
  fingers: Bone[][];
  soft: number;
}

/** Bones as plain numbers, nine a bone: where it starts, the way to its end, one over that way squared, its thickness at the start and how much more it is at the end. */
const flat = (bones: readonly Bone[]): number[] =>
  bones.flatMap(({ a, b, ra, rb }) => {
    const [x, y, z] = sub(b, a);
    return [a[0], a[1], a[2], x, y, z, 1 / (x * x + y * y + z * z), ra, rb - ra];
  });
const SIZE = 9;

class Skin {
  private readonly bones: Float64Array;
  /** The first number of each finger's bones, and where the last one's end: before the first of them lies the palm. */
  private readonly ends: readonly number[];
  private readonly soft: number;
  /** How much blood shows at a point. */
  private readonly warm: (p: V) => number;
  /** How far over the net what is laid on it lies: the net cuts the corners of a hollow. */
  private lift = 0;

  constructor({ palm, fingers, soft }: Bones, warm: (p: V) => number) {
    this.warm = warm;
    const parts = [palm, ...fingers].map(flat);
    this.bones = new Float64Array(parts.flat());
    let n = 0;
    this.ends = parts.map((p) => (n += p.length));
    this.soft = soft;
  }

  /** How far (x, y, z) is from the skin: less than nothing inside. */
  far(x: number, y: number, z: number): number {
    const m = this.bones;
    const soft = this.soft;
    let palm = 1e9;
    let all = 1e9;
    let o = 0;
    for (let part = 0; part < this.ends.length; part++) {
      const end = this.ends[part];
      const k = part === 0 ? soft : soft * 0.3;
      let d = 1e9;
      for (; o < end; o += SIZE) {
        const px = x - m[o];
        const py = y - m[o + 1];
        const pz = z - m[o + 2];
        const bx = m[o + 3];
        const by = m[o + 4];
        const bz = m[o + 5];
        let h = (px * bx + py * by + pz * bz) * m[o + 6];
        h = h < 0 ? 0 : h > 1 ? 1 : h;
        const dx = px - bx * h;
        const dy = py - by * h;
        const dz = pz - bz * h;
        d = blend(d, Math.sqrt(dx * dx + dy * dy + dz * dz) - m[o + 7] - m[o + 8] * h, k);
      }
      // the fingers touch, but do not grow together; each runs into the palm
      if (part === 0) palm = d;
      else all = blend(all, d, soft * 0.3);
    }
    return blend(palm, all, soft * 0.85);
  }

  /** The way out of the skin at p, of length one. */
  out(p: V, e: number): number[] {
    // four samples at the corners of a tetrahedron
    const a = this.far(p[0] + e, p[1] - e, p[2] - e);
    const b = this.far(p[0] - e, p[1] - e, p[2] + e);
    const c = this.far(p[0] - e, p[1] + e, p[2] - e);
    const d = this.far(p[0] + e, p[1] + e, p[2] + e);
    const n = [a - b - c + d, -a - b + c + d, -a + b - c + d];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    return [n[0] / l, n[1] / l, n[2] / l];
  }

  /** p moved onto the skin, and `lift` out of it. */
  onto(p: V, e: number, lift = 0, times = 3): number[] {
    let q = [p[0], p[1], p[2]];
    for (let i = 0; i < times; i++) {
      const n = this.out(q, e);
      const d = this.far(q[0], q[1], q[2]) - lift;
      q = [q[0] - n[0] * d, q[1] - n[1] * d, q[2] - n[2] * d];
    }
    return q;
  }

  /** The skin itself, in cells this big, within the box from `lo` to `hi` (it is cut open where it leaves the box). In pieces of work of some milliseconds each. */
  *wrap(b: MeshBuilder, cell: number, lo: V, hi: V): Generator<undefined, void> {
    const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
    this.lift = cell * 0.13;
    const [nx, ny, nz] = n;
    const row = nx * ny;
    const d = new Float32Array(row * nz).fill(1e9);
    // the field is asked only near the skin: in blocks of cells whose middle is near enough
    const B = 6;
    const near = cell * (B * 0.87 + 0.5);
    const h = (B * cell) / 2;
    for (let k0 = 0; k0 < nz; k0 += B) {
      yield;
      for (let j0 = 0; j0 < ny; j0 += B) {
        for (let i0 = 0; i0 < nx; i0 += B) {
          if (Math.abs(this.far(lo[0] + i0 * cell + h, lo[1] + j0 * cell + h, lo[2] + k0 * cell + h)) > near) continue;
          for (let k = k0; k < Math.min(nz, k0 + B + 1); k++) {
            for (let j = j0; j < Math.min(ny, j0 + B + 1); j++) {
              for (let i = i0; i < Math.min(nx, i0 + B + 1); i++) {
                const o = i + nx * j + row * k;
                if (d[o] === 1e9) d[o] = this.far(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
              }
            }
          }
        }
      }
    }
    // a corner in every cell the skin passes through
    const corner = new Int32Array(d.length).fill(-1);
    const bit = [0, 1, nx, nx + 1, row, row + 1, row + nx, row + nx + 1];
    for (let k = 0; k + 1 < nz; k++) {
      if (k % 5 === 0) yield;
      for (let j = 0; j + 1 < ny; j++) {
        for (let i = 0; i + 1 < nx; i++) {
          const o = i + nx * j + row * k;
          if (d[o] === 1e9) continue;
          let inside = 0;
          let asked = true;
          for (let c = 0; c < 8; c++) {
            const v = d[o + bit[c]];
            if (v === 1e9) asked = false;
            else if (v < 0) inside++;
          }
          if (asked && inside > 0 && inside < 8) corner[o] = this.corner(b, d, o, bit, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, cell);
        }
      }
    }
    yield;
    // a square across every edge of the cells that the skin cuts
    const step = [1, nx, row];
    for (let k = 1; k + 1 < nz; k++) {
      for (let j = 1; j + 1 < ny; j++) {
        for (let i = 1; i + 1 < nx; i++) {
          const o = i + nx * j + row * k;
          if (d[o] === 1e9) continue;
          for (let axis = 0; axis < 3; axis++) {
            const v = d[o + step[axis]];
            if (v === 1e9 || d[o] < 0 === v < 0) continue;
            const s = step[(axis + 1) % 3];
            const t = step[(axis + 2) % 3];
            const c = corner[o];
            if (c >= 0 && corner[o - s - t] >= 0 && corner[o - t] >= 0 && corner[o - s] >= 0) b.link(corner[o - s - t], corner[o - t], c).link(corner[o - s - t], c, corner[o - s]);
          }
        }
      }
    }
  }

  /** The corner of the cell from (x, y, z) on, whose own corners' distances stand in `d` at `o` and the `bit`s after it: amid where the skin cuts its edges, moved onto the skin. */
  private corner(b: MeshBuilder, d: Float32Array, o: number, bit: readonly number[], x: number, y: number, z: number, cell: number): number {
    let px = 0;
    let py = 0;
    let pz = 0;
    let m = 0;
    for (let i = 0; i < EDGES.length; i++) {
      const [s, t] = EDGES[i];
      const u = d[o + bit[s]];
      const v = d[o + bit[t]];
      if (u < 0 === v < 0) continue;
      const f = u / (u - v);
      const way = t - s;
      px += (s & 1) + (way === 1 ? f : 0);
      py += ((s >> 1) & 1) + (way === 2 ? f : 0);
      pz += (s >> 2) + (way === 4 ? f : 0);
      m++;
    }
    const e = cell * 0.5;
    const q = this.onto([x + (px / m) * cell, y + (py / m) * cell, z + (pz / m) * cell], e, 0, 1);
    const n = this.out(q, e);
    const [warm, open] = this.tone(q, n);
    b.color(tint(warm, open), GLOSS);
    return b.vert(q[0], q[1], q[2], n[0], n[1], n[2], 1, 0, 0, 0, 0, 0, open);
  }

  /** The colour of the skin at q, whose way out is `n`: from -1, pale, to 1, red with the blood under it and in its folds; and how open it lies. */
  private tone(q: V, n: V): [number, number] {
    // how far off the skin one is, a finger's breadth out along its slope
    const reach = this.soft * 1.4;
    const open = Math.min(1, Math.max(0, this.far(q[0] + n[0] * reach, q[1] + n[1] * reach, q[2] + n[2] * reach) / reach));
    return [Math.min(1, Math.max(-1, this.warm(q) + 0.35 * (1 - open))), 0.42 + 0.58 * open];
  }

  /** A line of a joint: a soft furrow in the skin through these points, about `r` wide, that runs out at both ends; `depth`: how dark (1: a fold). */
  crease(b: MeshBuilder, pts: readonly V[], r: number, depth = 1): void {
    const way = curve(pts, 11).map((p) => this.onto(p, r));
    const last = way.length - 1;
    const rows: number[][] = [];
    for (let i = 0; i <= last; i++) {
      const p = way[i];
      const n = this.out(p, r);
      const side = norm(cross(n, sub(way[Math.min(last, i + 1)], way[Math.max(0, i - 1)])));
      const t = i / last;
      const full = Math.min(1, 5 * t * (1 - t));
      const deep = depth * full;
      const wide = r * (0.6 + 2.1 * full);
      rows.push(FURROW.map(([k, dark, lean]) => {
        const q = this.onto([p[0] + side[0] * k * wide, p[1] + side[1] * k * wide, p[2] + side[2] * k * wide], r, this.lift * (1.4 * full - 0.4));
        const m = this.out(q, r);
        const [warm, open] = this.tone(q, m);
        b.color(mixHex(tint(warm, open), FOLD, dark * deep), GLOSS);
        const l = lean * deep;
        return b.vert(q[0], q[1], q[2], m[0] + side[0] * l, m[1] + side[1] * l, m[2] + side[2] * l, 1, 0, 0, 0, 0, 0, open * (1 - 0.4 * dark * deep));
      }));
    }
    b.weave(rows[0][0], rows.length, FURROW.length);
  }

  /** The nail of a finger whose last bone goes from `from` to `tip`, `r` thick at the end, on the side that looks along `up`. */
  nail(b: MeshBuilder, from: V, tip: V, r: number, up: V): void {
    const ax = norm(sub(tip, from));
    const side = norm(cross(ax, up));
    const over = cross(side, ax);
    b.sheet(16, NAIL_ROWS, (a, q) => {
      // longer than it is wide, straight-sided, round at the root and at its free edge; its rim goes under the skin
      const s = a * 2 - 1;
      const t = q * 2 - 1;
      const x = s * (t < 0 ? 0.86 + 0.14 * (1 + t) : 1 - 0.06 * t) * Math.sqrt(1 - 0.42 * t * t * t * t);
      const y = t * Math.sqrt(1 - (t < 0 ? 0.5 : 0.42) * s * s);
      const turn = x * 0.86;
      const along = -0.56 * r + y * r * 0.9;
      const p = [0, 1, 2].map((c) => tip[c] + ax[c] * along + (side[c] * Math.sin(turn) + over[c] * Math.cos(turn)) * r);
      // its sides and its root lie in the skin; its free edge ends short of the fingertip and comes down to it, or its
      // rim would stand against the light as a pale line wherever the finger is seen from its tip
      const in1 = Math.min(1, 5 * Math.min(1 - Math.abs(s), 1 + t));
      return this.onto(p, r * 0.1, r * (-0.06 + 0.1 * in1 * (2 - in1) - 0.04 * Math.max(0, q - 0.86) / 0.14));
    }, { size: [r, r], paint: (a: number, q: number) => {
      const s = a * 2 - 1;
      // the half moon at its root, and the free edge
      const moon = q < 0.24 - 0.2 * s * s ? 0.7 : 0;
      b.color(q > 0.925 ? NAIL_EDGE : mixHex(NAIL, NAIL_EDGE, moon), -0.75);
    } });
  }
}

/** Across a furrow of the skin: where (-1..1), how dark, how much its walls lean toward the middle. */
const FURROW: readonly (readonly [number, number, number])[] = [[-1, 0, 0], [-0.42, 0.18, 0.5], [0, 1, 0], [0.42, 0.18, -0.5], [1, 0, 0]];
/** The rows along a nail, closer at its ends. */
const NAIL_ROWS: readonly number[] = [0, 0.03, 0.09, 0.16, 0.23, 0.3, 0.42, 0.55, 0.68, 0.8, 0.89, 0.92, 0.93, 1];

/** The twelve edges of a cell, by its corners (a corner's bits: x, y, z). */
const EDGES: readonly (readonly [number, number])[] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

/** Skin from its palest to its reddest, in steps (its own colour in the middle), each from lying open to shut in between others. */
const REDS = 16;
const SHUTS = 20;
const TINTS: readonly string[] = Array.from({ length: (2 * REDS + 1) * (SHUTS + 1) }, (_, i) => {
  const red = (i % (2 * REDS + 1)) / REDS - 1;
  return mixHex(mixHex(SKIN.albedo, red < 0 ? PALE : WARM, Math.abs(red)), DEEP, (0.75 * Math.floor(i / (2 * REDS + 1))) / SHUTS);
});
/** The colour of skin `warm` (-1..1) that lies `open` (as tone() has them). */
const tint = (warm: number, open: number): string => TINTS[Math.round((warm + 1) * REDS) + (2 * REDS + 1) * Math.round(Math.min(1, (1 - open) / 0.58) * SHUTS)];

function mixHex(a: string, b: string, k: number): string {
  const part = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * k).toString(16).padStart(2, '0')).join('');
}
function sub(a: V, b: V): number[] {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a: V, b: V): number[] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(a: V): number[] {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
/** Along a line of points, 0..1 from the first to the last. */
function between(line: readonly V[], q: number): number[] {
  const at = q * (line.length - 1);
  const i = Math.min(line.length - 2, Math.floor(at));
  return line[i].map((c, k) => c + (line[i + 1][k] - c) * (at - i));
}
const mix = (a: V, b: V, k: number): number[] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** How near p is to one of these points: 1 there, 0 from `reach` on. */
function close(p: V, of: readonly V[], reach: number): number {
  let k = 0;
  for (const q of of) k = Math.max(k, 1 - Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / reach);
  return k;
}

/** Skin is never one colour all over: soft blotches, about `size` across, -1..1. */
function blotch(p: V, size: number): number {
  const k = 3 / size;
  return Math.sin(p[0] * k + 1.7 * Math.sin(p[2] * k * 0.63 + 0.8)) * Math.sin(p[1] * k * 0.9 + 1.3 * Math.sin(p[0] * k * 0.71 + 2.1)) * Math.sin(p[2] * k * 1.1 + 0.9);
}

/** A sleeve round the way from `a` to `b`: its cross-section `ry` and `rx` (along `across`), its folds, its cuff. */
interface Sleeve {
  a: V;
  b: V;
  /** The way the wider half of the arm lies. */
  across: V;
  /** Half its width along `across` and square to it. */
  wide: number;
  deep: number;
  /** How long the cuff is, and which way round (radians from `across`) its button sits. */
  cuff: number;
  button: number;
}

/** A shirt's cuff with its seam, its slit and a button, and the knitted sleeve it comes out of, off along the arm in soft folds. */
function sleeve(b: MeshBuilder, s: Sleeve): void {
  const ax = norm(sub(s.b, s.a));
  const long = Math.hypot(...(sub(s.b, s.a) as [number, number, number]));
  const u = norm(sub(s.across, ax.map((c) => c * (s.across[0] * ax[0] + s.across[1] * ax[1] + s.across[2] * ax[2]))));
  const v = cross(ax, u);
  const TAU = Math.PI * 2;
  /** A point round the arm: `t` round it, `z` along it, `out` out from the cuff's own surface. */
  const at = (t: number, z: number, out: number): number[] => {
    const [c, d] = [Math.cos(t), Math.sin(t)];
    return [0, 1, 2].map((i) => s.a[i] + ax[i] * z + (u[i] * c * (s.wide + out) + v[i] * d * (s.deep + out)));
  };
  const k = s.wide;
  const ruck = (t: number): number => k * (0.012 * Math.sin(t * 3 + 1) + 0.008 * Math.sin(t * 7));
  // the cuff: a turned edge, starched, a little wider at the hand; dark inside it
  const lip = [[-0.9, 0.98, 0.1], [-0.85, 0.5, 0.2], [-0.8, 0.12, 0.5], [-0.55, -0.02, 0.8], [-0.28, -0.05, 1], [-0.06, -0.035, 1], [0, -0.01, 1], [0, 0.03, 1], [-0.015, 0.07, 1], [-0.02, 0.5, 1], [-0.035, 0.93, 1], [-0.05, 1.04, 0.6]];
  b.mat('cloth', WEAR.cuff, 0.12);
  round(b, 56, lip.length - 1, (a, q) => {
    const row = between(lip, q);
    // where the two ends of the cuff meet, one lies on the other
    const t = a * TAU + s.button;
    const lap = k * 0.05 * Math.max(0, 1 - Math.abs(a - 0.96) / 0.05);
    return at(t, row[1] * s.cuff, k * (0.075 + row[0] * 0.2) + ruck(t) * (row[1] > 0 ? 1 : 0.5) + (row[1] >= 0 ? lap : 0));
  }, (_a, q) => void b.shade(between(lip, q)[2]), k);
  b.shade(1);
  // a line of stitches along its edge, and one along its other
  for (const z of [0.13, 0.86]) {
    b.mat('cloth', '#B9A994', 0.1).tube(Array.from({ length: 57 }, (_, i) => {
      const t = (i / 56) * TAU + s.button;
      return at(t, z * s.cuff, k * 0.0765 + ruck(t) + k * 0.05 * Math.max(0, 1 - Math.abs(i / 56 - 0.96) / 0.05));
    }), k * 0.006, 4, { ends: 'open' });
  }
  // the button: four holes, sewn on
  const t0 = s.button - 0.32;
  const c0 = at(t0, s.cuff * 0.5, k * 0.1);
  const out = norm(sub(at(t0, s.cuff * 0.5, k), at(t0, s.cuff * 0.5, 0)));
  const e1 = norm(cross(ax, out));
  b.push();
  const place = (x: number, y: number, z: number): number[] => [0, 1, 2].map((i) => c0[i] + e1[i] * x + ax[i] * y + out[i] * z);
  const rb = k * 0.135;
  const disc: [number, number][] = [[1, -0.05], [1, 0.12], [0.93, 0.2], [0.8, 0.2], [0.72, 0.13], [0.03, 0.13]];
  b.mat('plastic', '#F2E8DA', 0.6);
  round(b, 22, disc.length - 1, (a, q) => {
    const row = between(disc, q);
    return place(Math.cos(a * TAU) * rb * row[0], Math.sin(a * TAU) * rb * row[0], rb * row[1]);
  }, null, rb);
  b.mat('plastic', '#6B5748', 0.2);
  for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    round(b, 7, 1, (a, q) => place(rb * (0.22 * x + Math.cos(a * TAU) * 0.085 * (1 - 0.97 * q)), rb * (0.22 * y + Math.sin(a * TAU) * 0.085 * (1 - 0.97 * q)), rb * 0.145), null, rb);
  }
  b.pop();
  // the sleeve: ribbed where it ends, then knitted, lying in folds that run round the arm and slacken upward
  const rows = 26;
  b.mat('cloth', WEAR.sleeve, 0.1);
  round(b, 48, rows, (a, q) => {
    const t = a * TAU;
    const z = s.cuff * 0.72 + (long - s.cuff * 0.72) * (q < 0.3 ? q * 0.35 : 0.105 + (q - 0.3) * 1.2786);
    const m = z / k;
    const grow = Math.min(1, q * 9);
    const fold = 0.05 * Math.sin(m * 4.4 + 1.5 * Math.sin(t + 0.6)) * Math.min(1, m * 0.55) + 0.03 * Math.sin(m * 7.1 - 1.2 * Math.sin(t - 1.1)) * Math.min(1, m * 0.4);
    return at(t, z, k * (0.06 + 0.1 * Math.sqrt(grow) + fold + 0.035 * Math.min(2, m)));
  }, null, k);
  b.mat('cloth', WEAR.trim, 0.1);
  round(b, 56, 7, (a, q) => {
    const t = a * TAU;
    const w = Math.sin(q * Math.PI);
    return at(t, s.cuff * (0.7 + 0.42 * q), k * (0.1 + 0.095 * w ** 0.6 + 0.012 * w * Math.sin(t * 28)));
  }, null, k);
}

/** A sheet that goes once round and closes, `n` by `rows`: seen from outside when it goes round its way the way up. The detail of the cloth is a giant's: some twenty threads to its width `k`. */
function round(b: MeshBuilder, n: number, rows: number, at: (a: number, q: number) => number[], paint: ((a: number, q: number) => void) | null, k: number): void {
  b.sheet(n, rows, at, { size: [k * 0.02, k * 0.02], ...(paint ? { paint } : {}) });
}

/**
 * The hand holding the rim, in its own frame: x out from the plate's centre, y up, z along the rim, the origin on the
 * rim at the plate's face. The thumb lies on the plate; the fingers hook under the edge from outside (nothing is under
 * the plate itself, which is drawn behind everything); the wrist, the cuff and the sleeve go up and out to `end`.
 */
export function* plateHand(end: V, cell = 5): Pieces {
  const b = new MeshBuilder();
  const [wrist, arm] = [[122, 162, 8], [196, 268, 14]];
  const fingers = [
    chain([[95, 78, -47], [88, 10, -45], [54, -32, -42], [14, -41, -39]], [23, 20.5, 18, 15.5]),
    chain([[99, 74, -11], [92, 2, -10], [56, -40, -9], [12, -46, -8]], [23.5, 21, 18.5, 16]),
    chain([[96, 78, 25], [88, 8, 26], [54, -34, 26], [14, -44, 25]], [22.5, 20, 17.5, 15.5]),
    chain([[89, 90, 58], [82, 30, 59], [56, -8, 58], [22, -26, 55]], [20, 17, 15.5, 13.5]),
  ];
  const thumb = [[108, 150, -36], [54, 74, -76], [4, 34, -76], [-52, 21.5, -58]];
  const tips = [...fingers.map((f) => f[2].b), thumb[3]];
  const knuckles = [...fingers.flatMap((f) => [f[0].a, f[1].a, f[1].b]), thumb[1], thumb[2]];
  // the heel of the hand, the ball of the thumb, and the cushions between a finger's joints
  const pads = [[72, 122, 44], [52, 98, -46], ...fingers.flatMap((f) => [mix(f[1].a, f[1].b, 0.5), mix(f[0].a, f[0].b, 0.5)].map((c) => [c[0] - 16, c[1] + 5, c[2]]))];
  const skin = new Skin({
    soft: 26,
    palm: [
      ...[-47, -11, 25, 58].map((z, i): Bone => ({ a: [118, 156, 8 + (z - 6) * 0.5], b: [[95, 78], [99, 74], [96, 78], [89, 90]][i].concat(z), ra: 27, rb: [24, 25, 23.5, 21][i] })),
      // the heel of the hand, and the ball of the thumb
      { a: [104, 150, 42], b: [80, 104, 52], ra: 27, rb: 23 },
      { a: [102, 146, -26], b: [66, 88, -62], ra: 30, rb: 28 },
      // the wrist, wider than it is deep
      { a: [122, 162, -16], b: [arm[0], arm[1], -18], ra: 40, rb: 44 },
      { a: [122, 162, 32], b: [arm[0], arm[1], 44], ra: 40, rb: 44 },
    ],
    fingers: [...fingers, chain(thumb, [34, 26, 22.5, 18.5])],
  }, (p) => 0.95 * close(p, tips, 40) + 0.75 * close(p, knuckles, 30) - 0.8 * close(p, pads, 38) + 0.2 * blotch(p, 60));
  yield* skin.wrap(b, cell, [-84, -72, -118], [186, 250, 96]);
  skin.nail(b, thumb[2], thumb[3], 18.5, [0.1, 1, -0.12]);
  // the lines: across the thumb's joint, where the thumb leaves the palm, across the palm, and round the wrist
  for (const [f, w] of [[-0.1, 0.8], [0.06, 1.1]] as const) {
    const c = mix(thumb[2], thumb[3], f);
    skin.crease(b, [[c[0] - 2, c[1] + 14, c[2] - 20], [c[0] + 2, c[1] + 23, c[2]], [c[0] - 2, c[1] + 14, c[2] + 20]], w);
  }
  skin.crease(b, [[62, 126, 0], [54, 110, -14], [46, 88, -28], [44, 64, -36], [50, 48, -38]], 1.5);
  skin.crease(b, [[70, 100, 52], [70, 95, 30], [66, 90, 6], [60, 88, -14]], 1.05);
  skin.crease(b, [[74, 80, 62], [74, 71, 40], [74, 66, 14], [73, 68, -12], [72, 76, -28]], 1.2);
  for (const f of fingers) {
    for (const at of [0, 1]) {
      const c = at === 0 ? f[1].a : f[1].b;
      skin.crease(b, [[c[0] - 16, c[1] + 6, c[2] - 13], [c[0] - 22, c[1] + 4, c[2]], [c[0] - 16, c[1] + 6, c[2] + 13]], 1.1);
    }
  }
  for (const [y, w, l] of [[0, 1.3, 1], [15, 0.9, 0.7]] as const) skin.crease(b, [[88 + y * 0.7, 170 + y, 8 + 44 * l], [80 + y * 0.7, 175 + y, 8 + 20 * l], [77 + y * 0.7, 177 + y, 6], [80 + y * 0.7, 174 + y, 8 - 24 * l], [88 + y * 0.7, 171 + y, 8 - 46 * l]], w);
  yield;
  sleeve(b, { a: [wrist[0] + 34, wrist[1] + 49, 12], b: end, across: [0, 0, 1], wide: 74, deep: 56, cuff: 58, button: 2.05 });
  return b;
}

/** The hand that holds the mug by its handle, in the mug's frame: the handle's bar stands at y = `bar` along z; x is toward the player. The arm goes off to `end`. */
export function* mugHand(bar: number, end: V, cell = 2): Pieces {
  const b = new MeshBuilder();
  const y = (d: number): number => bar + d;
  const finger = (z: number, r: number, drop = 0): Bone[] => chain([[16.5, y(1), z], [4, y(-11.2), z - drop * 0.3], [-9.6, y(-6.5), z - drop * 0.7], [-10.5, y(6.5), z - drop]], [r * 1.2, r, r * 0.93, r * 0.85]);
  const fingers = [finger(61, 6), finger(50.4, 6.1), finger(40, 5.8), chain([[17, y(4), 30.5], [7, y(-5), 25], [-4, y(-3), 23], [-7, y(7), 23.5]], [6.4, 5.2, 4.8, 4.4])];
  const thumb = [[22, y(36), 64], [12, y(17), 77], [4, y(0), 82.5], [-0.5, y(-15), 81.5]];
  const tips = [...fingers.map((f) => f[2].b), thumb[3]];
  const knuckles = [...fingers.flatMap((f) => [f[0].a, f[1].a]), thumb[1], thumb[2]];
  const skin = new Skin({
    soft: 9,
    palm: [
      ...[61, 50.4, 40, 30.5].map((z, i): Bone => ({ a: [24, y(43), 48 + (z - 46) * 0.45], b: [16.5, y(i === 3 ? 4 : 1), z], ra: 8.6, rb: [7.6, 7.8, 7.4, 6.8][i] })),
      { a: [19, y(40), 58], b: [13, y(20), 68], ra: 9.4, rb: 8.4 },
      { a: [19, y(40), 40], b: [14, y(16), 34], ra: 8.8, rb: 7.4 },
      { a: [24, y(44), 54], b: [29, y(84), 38], ra: 12.2, rb: 13.6 },
      { a: [24, y(44), 42], b: [29, y(84), 24], ra: 12.2, rb: 13.6 },
    ],
    fingers: [...fingers, chain(thumb, [9.4, 7.8, 6.8, 5.6])],
  }, (p) => 0.95 * close(p, tips, 13) + 0.75 * close(p, knuckles, 10) + 0.2 * blotch(p, 20));
  yield* skin.wrap(b, cell, [-20, y(-26), 8], [50, y(82), 98]);
  for (const f of fingers) skin.nail(b, f[2].a, f[2].b, f[2].rb, [-1, -0.25, 0]);
  skin.nail(b, thumb[2], thumb[3], 5.6, [0.1, 0, 1]);
  // folds over the knuckles and across the thumb
  for (const f of fingers) {
    const c = f[1].a;
    for (const d of [-1.6, 1.6]) skin.crease(b, [[c[0] + 4 + d * 0.7, c[1] - 4 + d * 0.4, c[2] - 5], [c[0] + 5 + d * 0.7, c[1] - 5 + d * 0.4, c[2]], [c[0] + 4 + d * 0.7, c[1] - 4 + d * 0.4, c[2] + 5]], 0.36, 0.45);
  }
  for (const f of [-0.08, 0.1]) {
    const c = mix(thumb[2], thumb[3], f);
    skin.crease(b, [[c[0] - 5.5, c[1], c[2] + 4], [c[0], c[1], c[2] + 7], [c[0] + 5.5, c[1], c[2] + 4]], 0.4, 0.6);
  }
  const a = [26.8, y(66), 40.5];
  yield;
  sleeve(b, { a, b: end, across: [0, 0.35, 1], wide: 24, deep: 18.5, cuff: 17, button: 3.6 });
  return b;
}
