// The models of what lies on the bagel (content/plates.ts): seeds, flakes, rings, corns and blocks of salt, each at three
// levels of detail, in the frame and the way of shapes.ts: x along the piece, y across it, z up, z = 0 on the ground; a
// corner's normal is as long as its face is toned.
//
// Most of them are one thing: a row of arches along x, each from foot to foot over the back (`back`), as wide and as high as
// that kind is there. That gives a sesame seed its drop, caraway its bend and ribs, and the three big seeds of zone 7 the
// same corners in the same order, so that one draw can hold all three and the vertex shader picks the piece's own
// (field.ts, KINDS_IN_ONE).

import type { ToppingDef } from '../content/toppings.ts';

/** A model's corners, three a triangle: where, and which way it looks (as long as its face's tone). */
export interface Corners {
  pos: number[];
  nor: number[];
}

type At = (s: number, c: number) => readonly [number, number, number];

const scaled = (v: readonly number[], to: number): number[] => {
  const l = (Math.hypot(v[0], v[1], v[2]) || 1) / to;
  return [v[0] / l, v[1] / l, v[2] / l];
};

const across = (a: readonly number[], b: readonly number[]): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a: readonly number[], b: readonly number[]): number[] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** One flat triangle of a tone. */
function flat(out: Corners, a: readonly number[], b: readonly number[], c: readonly number[], tone: number): void {
  const n = scaled(across(less(b, a), less(c, a)), tone);
  out.pos.push(...a, ...b, ...c);
  out.nor.push(...n, ...n, ...n);
}

/**
 * A surface given by its points at (s, c), s along x and c from the right side to the left, both 0..1, cut at these places. Its
 * corners look the way it does there; `tone` is a corner's own, `face` that of the strip between two cuts of c.
 */
function skin(out: Corners, at: At, ss: readonly number[], cs: readonly number[], tone: (s: number, c: number) => number, face: (k: number) => number = () => 1): void {
  const looks = (s: number, c: number): number[] => {
    // (measured a little inside its ends, where it may come to a point)
    const s0 = Math.min(0.97, Math.max(0.03, s));
    const c0 = Math.min(0.985, Math.max(0.015, c));
    return across(less(at(s0 + 0.015, c0), at(s0 - 0.015, c0)), less(at(s0, c0 + 0.01), at(s0, c0 - 0.01)));
  };
  for (let i = 0; i + 1 < ss.length; i++) {
    for (let k = 0; k + 1 < cs.length; k++) {
      const four = [[ss[i], cs[k]], [ss[i + 1], cs[k]], [ss[i + 1], cs[k + 1]], [ss[i], cs[k + 1]]].map(([s, c]) => ({ p: at(s, c), n: scaled(looks(s, c), tone(s, c) * face(k)) }));
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
        const three = [four[a], four[b], four[c]];
        // (at a tip two corners of a strip are one)
        const size = across(less(three[1].p, three[0].p), less(three[2].p, three[0].p));
        if (Math.hypot(size[0], size[1], size[2]) < 1e-9) continue;
        for (const { p, n } of three) {
          out.pos.push(...p);
          out.nor.push(...n);
        }
      }
    }
  }
}

/** How wide a long thing is on its way from one end (0) to the other (1), 1 at its widest: `a` and `b` say how blunt its ends are (0.5 round, 1 a point). */
const taper = (a: number, b: number) => (s: number): number => {
  const m = a / (a + b);
  return (Math.max(s, 0) / m) ** a * (Math.max(1 - s, 0) / (1 - m)) ** b;
};

/** How far below its middle an arch begins on either side, radians, so that what lies there is widest a little over the ground, as a seed is. */
const UNDERCUT = 0.36;
const LOW = Math.sin(UNDERCUT) / (1 + Math.sin(UNDERCUT));

/** A rounded back along x: how wide it is to either side and how high at s, how far it is bent aside, and what its height is times over at c across it (its ribs, its rim). */
interface Back {
  long: number;
  wide: (s: number) => number;
  high: (s: number) => number;
  aside?: (s: number) => number;
  relief?: (s: number, c: number) => number;
}

const back = (b: Back): At => (s, c) => {
  const a = -UNDERCUT + c * (Math.PI + 2 * UNDERCUT);
  const w = b.wide(s);
  const r = b.relief ? b.relief(s, c) : 1;
  return [(s - 0.5) * b.long, (b.aside ? b.aside(s) : 0) - w * Math.cos(a) * (0.5 + 0.5 * r), b.high(s) * r * (LOW + (1 - LOW) * Math.sin(a))];
};

/** The flat underside of such a back, for a piece that is seen from below. */
function sole(out: Corners, at: At, ss: readonly number[], tone: number): void {
  for (let i = 0; i + 1 < ss.length; i++) {
    const [a, b, c, d] = [at(ss[i], 0), at(ss[i], 1), at(ss[i + 1], 1), at(ss[i + 1], 0)];
    if (Math.abs(b[1] - a[1]) > 1e-6) flat(out, a, b, d, tone);
    if (Math.abs(c[1] - d[1]) > 1e-6) flat(out, d, b, c, tone);
  }
}

const evenly = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i / n);

/** Where a rounded back is cut at each level of detail: along it, and across. */
const ALONG = [[0, 0.07, 0.22, 0.42, 0.62, 0.82, 0.95, 1], [0, 0.16, 0.5, 0.84, 1], [0, 0.22, 0.78, 1]] as const;
const ACROSS = [[0, 0.13, 0.3, 0.5, 0.7, 0.87, 1], [0, 0.25, 0.75, 1], [0, 0.5, 1]] as const;

/** The three big seeds, in the order of their colours (content/plates.ts): pine nut, sunflower seed, pumpkin seed. */
export const BIG_SEEDS = 3;
const SEED_ACROSS = [[0, 0.12, 0.26, 0.42, 0.58, 0.74, 0.88, 1], [0, 0.26, 0.42, 0.58, 0.74, 1], [0, 0.5, 1]] as const;

function bigSeed(out: Corners, L: number, lod: number, which: number, whole: boolean): void {
  const cs = SEED_ACROSS[lod];
  let b: Back;
  let tone = (_s: number, _c: number): number => 1;
  let face = (_k: number): number => 1;
  if (which === 0) {
    // a pine nut: a plump drop, waxy, a little toasted at its point
    const w = taper(0.86, 0.46);
    b = { long: L * 0.92, wide: (s) => 0.0185 * w(s), high: (s) => 0.031 * w(s) ** 0.9 };
    tone = (s) => (s < 0.12 ? 0.72 : s < 0.3 ? 0.93 : 1.06);
  } else if (which === 1) {
    // a sunflower seed in its shell: a long drop with a blunt end, pale stripes from end to end
    const w = taper(0.9, 0.5);
    b = { long: L, wide: (s) => 0.0195 * w(s), high: (s) => 0.021 * w(s) ** 0.8 };
    // (every second strip; at the farthest level, two halves, as much of it as comes to)
    face = lod < 2 ? (k) => ((lod === 0 ? k % 2 === 1 : k === 1 || k === 3) ? 1.92 : 0.8) : () => 1.33;
  } else {
    // a pumpkin seed: flat, a point at one end, a raised rim all round and a shallow belly within it
    const w = taper(0.78, 0.5);
    const rim = (c: number): number => {
      const e = Math.min(c, 1 - c);
      return lod === 0 ? (e < 0.05 ? 1 : e < 0.2 ? 1.5 : e < 0.35 ? 0.8 : 1.02) : 1;
    };
    b = { long: L, wide: (s) => 0.0235 * w(s), high: (s) => 0.0145 * w(s) ** 0.5, relief: (_s, c) => rim(c) };
    tone = (_s, c) => {
      const e = Math.min(c, 1 - c);
      return lod < 2 ? (e < 0.05 ? 0.8 : e < 0.2 ? 1.5 : e < 0.35 ? 0.72 : 1) : 1;
    };
  }
  const at = back(b);
  skin(out, at, ALONG[lod], cs, tone, face);
  if (whole) sole(out, at, ALONG[lod], 0.8);
}

/** A flake of dried onion: a scrap of one of its skins, curled as the bulb was, veined along, browned round the edge. Seen from both sides. */
function scale(out: Corners, L: number, lod: number): void {
  const at: At = (s, c) => {
    const u = 2 * s - 1;
    const v = 2 * c - 1;
    // a square with its corners taken off, no side of it straight
    const a = Math.atan2(v, u);
    const k = 1 + 0.07 * Math.sin(3 * a + 0.7) + 0.05 * Math.sin(5 * a + 2);
    const x = (L / 2) * u * Math.sqrt(1 - 0.36 * v * v) * k;
    const y = L * 0.38 * v * Math.sqrt(1 - 0.36 * u * u) * k;
    return [x, y, 0.0015 + 0.0165 * (1 - v * v) + 0.006 * u * u * (u > 0 ? 1 : 0.3) + 0.003 * u * v];
  };
  const edge = (s: number, c: number): number => Math.max(Math.abs(2 * s - 1), Math.abs(2 * c - 1));
  if (lod === 2) skin(out, at, [0, 1], [0, 0.5, 1], () => 0.98);
  else if (lod === 1) skin(out, at, evenly(2), [0, 0.3, 0.7, 1], (s, c) => (edge(s, c) > 0.9 ? 0.82 : 1.1));
  else skin(out, at, evenly(4), [0, 0.16, 0.38, 0.62, 0.84, 1], (s, c) => (edge(s, c) > 0.9 ? 0.78 : 1.1), (k) => (k % 2 === 0 ? 1 : 0.9));
}

/** A slice of a garlic clove, fried: thin, wider at one end, its ends curled up, its edge brown. Seen from both sides. */
function slice(out: Corners, L: number, lod: number): void {
  const w = taper(0.62, 0.46);
  const at: At = (s, c) => {
    const v = 2 * c - 1;
    const u = 2 * s - 1;
    const y = L * 0.27 * w(s) * v + 0.006 * Math.sin(3 * s);
    return [(L / 2) * u * 0.96, y, 0.0025 + 0.018 * u * u * (u > 0 ? 1 : 0.72) + 0.007 * v * v * (1 - u * u) + 0.004 * u * v];
  };
  const tone = (s: number, c: number): number => {
    const e = Math.min(1, Math.max(Math.abs(2 * c - 1), Math.abs(2 * s - 1) ** 3));
    return e > 0.9 ? 0.5 : e > 0.5 ? 1.04 : 1.16;
  };
  if (lod === 2) skin(out, at, [0.03, 0.5, 0.98], [-0.08, 1.08], () => 0.83);
  else if (lod === 1) skin(out, at, [0.02, 0.22, 0.58, 0.88, 0.99], [0, 0.5, 1], (s, c) => 0.5 + 0.5 * tone(s, c));
  else skin(out, at, [0.005, 0.07, 0.24, 0.46, 0.68, 0.86, 0.96, 0.995], [0, 0.2, 0.5, 0.8, 1], tone);
}

/** A slice of a chilli: a ring with a rib across its hole and two seeds on that; from afar the ring alone. */
function chilliRing(out: Corners, L: number, T: number, lod: number, whole: boolean): void {
  const R = L / 2;
  if (lod === 2) {
    // (eight triangles, as there are ten times as many of these as of the rest: five corners outside, three about the hole)
    const [low, high, tone] = [1.22 * R, 0.8 * R, 1.06];
    const corner = (r: number, z: number, k: number, of: number, from: number): { p: number[]; n: number[] } => {
      const a = from + (k / of) * Math.PI * 2;
      return { p: [Math.cos(a) * r, Math.sin(a) * r * 0.93, z], n: scaled([Math.cos(a) * T * 1.25, Math.sin(a) * T * 1.25, low - high], tone) };
    };
    const o = [0, 1, 2, 3, 4].map((k) => corner(low, 0, k, 5, 0));
    const i = [0, 1, 2].map((k) => corner(high, T * 1.25, k, 3, Math.PI / 5));
    for (const three of [[o[0], o[1], i[0]], [o[1], i[1], i[0]], [o[1], o[2], i[1]], [o[2], o[3], i[1]], [o[3], i[2], i[1]], [o[3], o[4], i[2]], [o[4], o[0], i[2]], [o[0], i[0], i[2]]])
      for (const { p, n } of three) {
        out.pos.push(...p);
        out.nor.push(...n);
      }
    return;
  }
  const n = lod === 0 ? 12 : 6;
  // from the outside in: how far out, how high, and the tone of the strip up to the next
  const rows = lod === 0 ? [[1, 0, 1.06], [0.94, T, 1.5], [0.68, T * 0.82, 0.62], [0.64, 0, 0]] : [[1, 0, 1], [0.95, T, 1.4], [0.66, T * 0.8, 0]];
  const at = (k: number, i: number): number[] => {
    const a = ((k % n) / n) * Math.PI * 2;
    // (no chilli is round)
    const wide = R * rows[i][0] * (1 + 0.045 * Math.cos(2 * a + 0.5) + 0.03 * Math.cos(3 * a));
    return [Math.cos(a) * wide, Math.sin(a) * wide * 0.93, rows[i][1]];
  };
  const looks = (k: number, i: number, tone: number): number[] => {
    const a = ((k % n) / n) * Math.PI * 2;
    const [r0, z0] = rows[i];
    const [r1, z1] = rows[i + 1];
    // each strip looks its own way, round the ring
    const [out2, up] = [(z1 - z0) / R, r0 - r1];
    return scaled([Math.cos(a) * out2, Math.sin(a) * out2, up], tone);
  };
  for (let k = 0; k < n; k++) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const [a, b, c, d] = [at(k, i), at(k + 1, i), at(k + 1, i + 1), at(k, i + 1)];
      const [p, q] = [looks(k, i, rows[i][2]), looks(k + 1, i, rows[i][2])];
      out.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      out.nor.push(...p, ...q, ...q, ...p, ...q, ...p);
    }
  }
  // the rib, a little ridge from wall to wall
  const [x, y, h] = [R * 0.66, R * 0.12, T * 0.72];
  const rib = [[-x, -y, 0], [x, -y, 0], [x, 0, h], [-x, 0, h], [x, y, 0], [-x, y, 0]];
  for (const [a, b, c, t] of [[0, 1, 2, 1.45], [0, 2, 3, 1.45], [3, 2, 4, 1.2], [3, 4, 5, 1.2]]) flat(out, rib[a], rib[b], rib[c], t);
  if (lod === 0) {
    for (const [sx, sy, turn] of [[-0.27, 0.27, 0.6], [0.26, -0.28, 2.3]]) {
      const top = [sx * R, sy * R, T * 0.62];
      const foot = [0, 1, 2, 3].map((k) => {
        const a = turn + (k * Math.PI) / 2;
        const r = R * (k % 2 === 0 ? 0.25 : 0.17);
        return [sx * R + Math.cos(a) * r, sy * R + Math.sin(a) * r, 0];
      });
      for (let k = 0; k < 4; k++) flat(out, foot[k], foot[(k + 1) % 4], top, k % 2 === 0 ? 1.95 : 1.75);
    }
  }
  if (whole) {
    for (let k = 0; k < n; k++) {
      const [a, b, c, d] = [at(k, 0), at(k + 1, 0), at(k + 1, rows.length - 1), at(k, rows.length - 1)];
      flat(out, a, c, b, 1.3);
      flat(out, a, d, c, 1.3);
    }
  }
}

/** A grain of rough salt: a block with its upper edges worn, two more grown into it askew, each face a light of its own, as clear things have. */
function saltBlock(out: Corners, L: number, T: number, lod: number, whole: boolean): void {
  // half its length and width, where its middle is, how high, how it is turned and how far it leans; how much of its edge is worn off
  const blocks = [
    { hx: 0.36, hy: 0.3, mx: 0.05, my: -0.02, high: 0.84, turn: 0.06, lean: 0, worn: 0.26 },
    { hx: 0.21, hy: 0.19, mx: -0.19, my: 0.09, high: 1.02, turn: 0.72, lean: 0.24, worn: 0 },
    { hx: 0.15, hy: 0.13, mx: 0.24, my: 0.2, high: 0.46, turn: -0.5, lean: -0.2, worn: 0 },
  ].slice(0, 3 - lod);
  const sides = [0.7, 1.24, 0.6, 1.02];
  blocks.forEach(({ hx, hy, mx, my, high, turn, lean, worn }, b) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    // (no two of its corners are alike, and it leans about its foot: none of it lies under the ground)
    const at = (k: number, z: number, less: number): number[] => {
      const x = hx * L * (k === 1 || k === 2 ? 1 : -1) * [1, 1.08, 0.94, 0.9][k] * (1 - less);
      const y = hy * L * (k > 1 ? 1 : -1) * [0.92, 1, 1.1, 0.96][k] * (1 - less) + lean * z * T * 2;
      return [mx * L + c * x - s * y, my * L + s * x + c * y, Math.max(0, z * T + (z > 0 ? lean * y * 1.1 : 0))];
    };
    const w = lod === 0 ? worn : 0;
    const shoulder = high * (1 - w * 0.75);
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      const tone = sides[(k + b) % 4];
      flat(out, at(k, 0, 0), at(k1, 0, 0), at(k1, shoulder, 0.04), tone);
      flat(out, at(k, 0, 0), at(k1, shoulder, 0.04), at(k, shoulder, 0.04), tone);
      if (w === 0) continue;
      flat(out, at(k, shoulder, 0.04), at(k1, shoulder, 0.04), at(k1, high, w), 0.55 + 0.75 * tone);
      flat(out, at(k, shoulder, 0.04), at(k1, high, w), at(k, high, w), 0.55 + 0.75 * tone);
    }
    const top = lod === 2 ? 1.3 : [1.16, 1.42, 1.3][b];
    const less = w === 0 ? 0.04 : w;
    flat(out, at(0, high, less), at(1, high, less), at(2, high, less), top);
    flat(out, at(0, high, less), at(2, high, less), at(3, high, less), top * 0.93);
    if (!whole) return;
    flat(out, at(0, 0, 0), at(2, 0, 0), at(1, 0, 0), 0.8);
    flat(out, at(0, 0, 0), at(3, 0, 0), at(2, 0, 0), 0.8);
  });
}

/** A poppy seed's half axes and a peppercorn's, as shares of the ball they are cut from (shapes.ts ballOf): along, across, up. */
export function ballAxes(tp: ToppingDef): readonly [number, number, number] {
  return tp.shape === 'bean' ? [1, 0.8, 0.84] : [1, 1, 1];
}

/** The model of a piece of a kind only the bagel has, at a level of detail, as its `which`th colour has it; `whole`: with its underside. */
export function bagelModel(tp: ToppingDef, lod: number, which: number, whole: boolean): Corners {
  const out: Corners = { pos: [], nor: [] };
  const l = Math.max(0, lod);
  const L = tp.length;
  const T = tp.thickness;
  switch (tp.shape) {
    case 'drop': {
      // a sesame seed: a flat drop, pointed at one end
      const w = taper(0.8, 0.48);
      const at = back({ long: L, wide: (s) => L * 0.25 * w(s), high: (s) => T * (0.3 + 0.7 * w(s)) * Math.min(1, w(s) * 4) });
      skin(out, at, ALONG[l], ACROSS[l], (s) => (s < 0.1 ? 0.88 : 1));
      if (whole) sole(out, at, ALONG[l], 0.9);
      break;
    }
    case 'crescent': {
      // caraway: bent, pointed at both ends, pale ribs with dark valleys between them
      const w = taper(0.62, 0.62);
      const rib = (c: number): number => 0.5 + 0.5 * Math.cos(c * 6 * Math.PI);
      const at = back({
        long: L,
        wide: (s) => T * 0.56 * w(s),
        high: (s) => T * 0.95 * w(s),
        aside: (s) => 0.012 * (1 - 1.5 * (2 * s - 1) ** 2),
        relief: l === 0 ? (_s, c) => 0.86 + 0.16 * rib(c) : undefined,
      });
      if (l === 0) skin(out, at, [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1], evenly(6), (_s, c) => (rib(c) > 0.5 ? 1.42 : 0.72));
      else skin(out, at, l === 1 ? [0, 0.15, 0.5, 0.85, 1] : [0, 0.3, 0.7, 1], l === 1 ? [0, 0.33, 0.67, 1] : [0, 0.5, 1], () => 1.05);
      if (whole) sole(out, at, [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1], 0.72);
      break;
    }
    case 'seed':
      bigSeed(out, L, l, which, whole);
      break;
    case 'scale':
      scale(out, L, l);
      break;
    case 'slice':
      slice(out, L, l);
      break;
    case 'ring':
      chilliRing(out, L, T, l, whole);
      break;
    case 'block':
      saltBlock(out, L, T, l, whole);
      break;
    default:
      throw new Error(`no model of ${tp.shape} here`);
  }
  return out;
}
