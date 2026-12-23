// Sprinkle models: one per topping shape, at three levels of detail. Local
// frame: x along the piece, y across it, z up out of the glaze, z = 0 on the
// surface. Sizes come from content/toppings.ts in metres.

import { BufferAttribute, BufferGeometry } from 'three';
import { POPPING_CANDY, type ToppingDef } from '../content/toppings.ts';
import { hash32, unit } from '../sim/hash.ts';
import { linearRgb } from './build.ts';

class Tri {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  /** Add a triangle with flat or given normals. */
  add(a: number[], b: number[], c: number[], na?: number[], nb?: number[], nc?: number[]): void {
    this.pos.push(...a, ...b, ...c);
    if (na && nb && nc) this.nor.push(...na, ...nb, ...nc);
    else {
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[], na?: number[], nb?: number[], nc?: number[], nd?: number[]): void {
    this.add(a, b, c, na, nb, nc);
    this.add(a, c, d, na, nc, nd);
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    return g;
  }
}

const norm = (v: number[]): number[] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** A capsule along x, radius r, total length len, resting on z = 0 and sunk a little into the glaze. */
function capsule(t: Tri, len: number, r: number, radial: number, capRings: number, sink: number): void {
  const half = len / 2 - r;
  const cz = r - sink;
  // Profile along x: list of (x, radius) from one tip to the other.
  const prof: [number, number, number, number][] = []; // x, radius, normal x, normal radial
  for (let i = 0; i <= capRings; i++) {
    const a = Math.PI / 2 - (i / capRings) * (Math.PI / 2); // 90 deg at the tip down to 0
    prof.push([-half - Math.sin(a) * r, Math.cos(a) * r, -Math.sin(a), Math.cos(a)]);
  }
  for (let i = 0; i <= capRings; i++) {
    const a = (i / capRings) * (Math.PI / 2);
    prof.push([half + Math.sin(a) * r, Math.cos(a) * r, Math.sin(a), Math.cos(a)]);
  }
  const pt = (i: number, k: number): number[] => {
    const a = (k / radial) * Math.PI * 2;
    return [prof[i][0], Math.cos(a) * prof[i][1], cz + Math.sin(a) * prof[i][1]];
  };
  const nr = (i: number, k: number): number[] => {
    const a = (k / radial) * Math.PI * 2;
    return norm([prof[i][2], Math.cos(a) * prof[i][3], Math.sin(a) * prof[i][3]]);
  };
  for (let i = 0; i + 1 < prof.length; i++) {
    for (let k = 0; k < radial; k++) {
      const p00 = pt(i, k);
      const p01 = pt(i, k + 1);
      const p10 = pt(i + 1, k);
      const p11 = pt(i + 1, k + 1);
      // Counter-clockwise seen from outside: around the axis first, then along it.
      if (prof[i][1] > 1e-9) t.add(p00, p01, p11, nr(i, k), nr(i, k + 1), nr(i + 1, k + 1));
      if (prof[i + 1][1] > 1e-9) t.add(p00, p11, p10, nr(i, k), nr(i + 1, k + 1), nr(i + 1, k));
    }
  }
}

/** A cheap prism along x with pointed ends: `sides` faces around. */
function prism(t: Tri, len: number, r: number, sides: number, sink: number): void {
  const half = len / 2 - r * 0.9;
  const cz = r - sink;
  const ring = (x: number, k: number): number[] => {
    const a = (k / sides) * Math.PI * 2 + Math.PI / 2; // one edge on top
    return [x, Math.cos(a) * r, cz + Math.sin(a) * r];
  };
  const smooth = (k: number): number[] => {
    const a = (k / sides) * Math.PI * 2 + Math.PI / 2;
    return [0, Math.cos(a), Math.sin(a)];
  };
  const tipA = [-len / 2, 0, cz];
  const tipB = [len / 2, 0, cz];
  for (let k = 0; k < sides; k++) {
    const a0 = ring(-half, k);
    const a1 = ring(-half, k + 1);
    const b0 = ring(half, k);
    const b1 = ring(half, k + 1);
    t.quad(a0, a1, b1, b0, smooth(k), smooth(k + 1), smooth(k + 1), smooth(k));
    t.add(tipA, a1, a0, [-1, 0, 0], smooth(k + 1), smooth(k));
    t.add(tipB, b0, b1, [1, 0, 0], smooth(k), smooth(k + 1));
  }
}

/** The far level of detail for long pieces: a little roof, two quads. */
function tent(t: Tri, len: number, width: number, height: number): void {
  const x0 = -len / 2;
  const x1 = len / 2;
  const w = width / 2;
  const nL = norm([0, -height, w]);
  const nR = norm([0, height, w]);
  t.quad([x0, -w, 0], [x1, -w, 0], [x1, 0, height], [x0, 0, height], nL, nL, [0, 0, 1], [0, 0, 1]);
  t.quad([x0, 0, height], [x1, 0, height], [x1, w, 0], [x0, w, 0], [0, 0, 1], [0, 0, 1], nR, nR);
}

/** A low pyramid for round pieces far away: four triangles. */
function pyramid(t: Tri, radius: number, height: number): void {
  const top = [0, 0, height];
  for (let k = 0; k < 4; k++) {
    const a0 = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const a1 = ((k + 1) / 4) * Math.PI * 2 + Math.PI / 4;
    const p0 = [Math.cos(a0) * radius, Math.sin(a0) * radius, 0];
    const p1 = [Math.cos(a1) * radius, Math.sin(a1) * radius, 0];
    t.add(p0, p1, top, norm([p0[0], p0[1], radius]), norm([p1[0], p1[1], radius]), [0, 0, 1]);
  }
}

/** A ball resting on the glaze. */
function ball(t: Tri, r: number, segments: number, rings: number, sink: number): void {
  const cz = r - sink;
  const pt = (i: number, k: number): number[] => {
    const lat = -Math.PI / 2 + (i / rings) * Math.PI;
    const a = (k / segments) * Math.PI * 2;
    return [Math.cos(lat) * Math.cos(a) * r, Math.cos(lat) * Math.sin(a) * r, cz + Math.sin(lat) * r];
  };
  const nr = (p: number[]): number[] => norm([p[0], p[1], p[2] - cz]);
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < segments; k++) {
      const p00 = pt(i, k);
      const p01 = pt(i, k + 1);
      const p10 = pt(i + 1, k);
      const p11 = pt(i + 1, k + 1);
      if (i > 0) t.add(p00, p01, p11, nr(p00), nr(p01), nr(p11));
      if (i < rings - 1) t.add(p00, p11, p10, nr(p00), nr(p11), nr(p10));
    }
  }
}

/**
 * A flat disc or polygon with a rim. A square one, the farthest level of the quins and of the gold leaf, has its top in two
 * triangles and not four round a middle: the same shape, and up to a hundred thousand of them are on screen in the two
 * densest views there are (job M7-12: with four, the densest of all was 1.29 million triangles, over the brief's 1.2).
 */
function disc(t: Tri, r: number, thick: number, sides: number, rim: boolean): void {
  const top = [0, 0, thick];
  const at = (k: number): number[] => {
    const a = (k / sides) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, thick];
  };
  const up = (p: number[]): number[] => norm([p[0] * 0.35, p[1] * 0.35, r]);
  if (sides === 4) t.quad(at(0), at(1), at(2), at(3), up(at(0)), up(at(1)), up(at(2)), up(at(3)));
  for (let k = 0; k < sides; k++) {
    const p0 = at(k);
    const p1 = at(k + 1);
    // A slightly domed top so the candy sheen has something to catch.
    if (sides !== 4) t.add(top, p0, p1, [0, 0, 1], up(p0), up(p1));
    if (rim) {
      const q0 = [p0[0], p0[1], 0];
      const q1 = [p1[0], p1[1], 0];
      t.quad(q0, q1, p1, p0, norm([p0[0], p0[1], 0]), norm([p1[0], p1[1], 0]), norm([p1[0], p1[1], 0]), norm([p0[0], p0[1], 0]));
    }
  }
}

/** A five-pointed star, extruded. */
function star(t: Tri, r: number, thick: number, rim: boolean): void {
  const inner = r * 0.46;
  const top = [0, 0, thick * 1.15];
  const pts: number[][] = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = k % 2 === 0 ? r : inner;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr, thick]);
  }
  for (let k = 0; k < 10; k++) {
    const p0 = pts[k];
    const p1 = pts[(k + 1) % 10];
    t.add(top, p0, p1);
    if (rim) t.quad([p0[0], p0[1], 0], [p1[0], p1[1], 0], p1, p0);
  }
}

/** An irregular lump (nuts, crystals): a jittered polyhedron, flat shaded. */
function lump(t: Tri, len: number, width: number, height: number, sides: number, seed: number, pointed: boolean): void {
  const rx = len / 2;
  const ry = width / 2;
  let s = seed;
  const rnd = (): number => {
    s = hash32(s + 0x9e3779b9);
    return unit(s);
  };
  const base: number[][] = [];
  const mid: number[][] = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    const j = 0.8 + rnd() * 0.35;
    base.push([Math.cos(a) * rx * j, Math.sin(a) * ry * j, 0]);
    const j2 = 0.7 + rnd() * 0.4;
    mid.push([Math.cos(a) * rx * j2 * (pointed ? 0.85 : 0.95), Math.sin(a) * ry * j2 * (pointed ? 0.85 : 0.95), height * (pointed ? 0.55 : 0.6 + rnd() * 0.25)]);
  }
  const top = [(rnd() - 0.5) * rx * 0.4, (rnd() - 0.5) * ry * 0.4, height];
  for (let k = 0; k < sides; k++) {
    const k1 = (k + 1) % sides;
    t.quad(base[k], base[k1], mid[k1], mid[k]);
    t.add(mid[k], mid[k1], top);
  }
}

/**
 * Where the granules of a piece of popping candy sit and how big each is:
 * x, y (metres from the piece's centre) and size, largest first. The candy
 * shader colours each fragment by the nearest centre; the far levels of detail
 * keep the first few, at the same places.
 */
export const CANDY_GRANULES: readonly (readonly [number, number, number])[] = [
  [0.006, 0.004, 0.037],
  [-0.023, -0.013, 0.03],
  [0.026, -0.017, 0.026],
  [-0.012, 0.025, 0.025],
];

/**
 * The colour a piece of popping candy is painted in beyond the range where it
 * is a model: its granules' colours mixed in linear light, each weighted by
 * how much of the piece it is from above (its size squared).
 */
export function candyFarColour(): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  let total = 0;
  CANDY_GRANULES.forEach(([, , size], k) => {
    const c = linearRgb(POPPING_CANDY.granules[k]);
    const w = size * size;
    out[0] += c[0] * w;
    out[1] += c[1] * w;
    out[2] += c[2] * w;
    total += w;
  });
  return [out[0] / total, out[1] / total, out[2] / total];
}

/**
 * A piece of popping candy: a few small faceted granules fused in a cluster,
 * each turned its own way and sunk a little into the glaze. Four granules up
 * close, three a little farther, two low pyramids farthest.
 */
export function buildCandyGeometry(lod: number): BufferGeometry {
  if (lod === 0) return candyModel(0);
  candyNear ??= silhouette(candyModel(0));
  return shadeLike(fitOutline(candyModel(lod), candyNear), candyModel(0));
}
let candyNear: Outline | null = null;

/** Popping candy's outline seen from above and from the side (silhouette), as the far field covers the glaze with it. */
export function candyOutline(): Outline {
  candyNear ??= silhouette(candyModel(0));
  return candyNear;
}

function candyModel(lod: number): BufferGeometry {
  const t = new Tri();
  const n = lod === 0 ? 4 : lod === 1 ? 3 : 2;
  for (let k = 0; k < n; k++) {
    const [cx, cy, size] = CANDY_GRANULES[k];
    const g = new Tri();
    if (lod < 2) lump(g, size, size * 0.86, size * 0.74, lod === 0 ? 6 : 5, 71 + k * 13, false);
    else pyramid(g, size * 0.5, size * 0.62);
    const a = k * 2.1 + 0.4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (let i = 0; i < g.pos.length; i += 3) {
      const x = g.pos[i];
      const y = g.pos[i + 1];
      t.pos.push(cx + c * x - s * y, cy + s * x + c * y, g.pos[i + 2] - 0.0015);
      const nx = g.nor[i];
      const ny = g.nor[i + 1];
      t.nor.push(c * nx - s * ny, s * nx + c * ny, g.nor[i + 2]);
    }
  }
  return t.geometry();
}

/** A thin curved ribbon (coconut curls), bent upward in the middle. Double-sided in the shader. */
function curl(t: Tri, len: number, width: number, lift: number, segs: number): void {
  const pt = (i: number, side: number): number[] => {
    const f = i / segs;
    const x = (f - 0.5) * len;
    const bend = Math.sin(f * Math.PI);
    return [x, side * (width / 2) + bend * width * 0.9 * (f - 0.5), 0.004 + bend * lift];
  };
  for (let i = 0; i < segs; i++) {
    t.quad(pt(i, -1), pt(i + 1, -1), pt(i + 1, 1), pt(i, 1));
  }
}

/** A thin irregular flake (gold leaf), slightly crumpled. Double-sided in the shader. */
function flake(t: Tri, r: number, sides: number, seed: number): void {
  let s = seed;
  const rnd = (): number => {
    s = hash32(s + 0x9e3779b9);
    return unit(s);
  };
  const centre = [0, 0, 0.006 + r * 0.12];
  const pts: number[][] = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    const j = 0.65 + rnd() * 0.5;
    pts.push([Math.cos(a) * r * j, Math.sin(a) * r * j * 0.8, 0.003 + rnd() * r * 0.22]);
  }
  for (let k = 0; k < sides; k++) t.add(centre, pts[k], pts[(k + 1) % sides]);
}

export const LOD_COUNT = 3;

/** True for shapes thin enough to need both faces drawn. */
export function isThinShape(shape: ToppingDef['shape']): boolean {
  return shape === 'curl' || shape === 'leaf';
}

/**
 * Build the model of one topping at one level of detail (0 = closest).
 * The sink value pushes pieces a little into the glaze so they sit in it, not on it.
 */
export function buildSprinkleGeometry(tp: ToppingDef, lod: number): BufferGeometry {
  if (lod === 0) return aboveTheGlaze(sprinkleModel(tp, 0));
  return shadeLike(fitOutline(sprinkleModel(tp, lod), outlineOf(tp)), sprinkleModel(tp, 0));
}

/** The closest model with its underside, for a piece in the air. */
export const wholeSprinkle = (tp: ToppingDef): BufferGeometry => sprinkleModel(tp, 0);

/**
 * A model without the triangles that lie under the glaze however the piece leans (the field's shader tips it by up to 0.15
 * along x, and the ground's flat facets fall away from it by up to 0.0175 on either side): the bottom of the balls, a tenth
 * of their triangles, which nobody can see while they lie on the glaze.
 */
function aboveTheGlaze(geo: BufferGeometry): BufferGeometry {
  const p = geo.getAttribute('position').array as Float32Array;
  const n = geo.getAttribute('normal').array as Float32Array;
  const under = (i: number): boolean => p[i + 2] + 0.15 * Math.abs(p[i]) + 0.03 * Math.hypot(p[i], p[i + 1]) < 0;
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < p.length; i += 9) {
    if (under(i) && under(i + 3) && under(i + 6)) continue;
    pos.push(...p.subarray(i, i + 9));
    nor.push(...n.subarray(i, i + 9));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return g;
}

const outlines = new Map<string, Outline>();
const farOutlines = new Map<string, Outline>();

/** A topping's outline seen from above and from the side (silhouette of its closest model), lying flat: what its other models are fitted to. */
export function outlineOf(tp: ToppingDef): Outline {
  let o = outlines.get(tp.id);
  if (!o) outlines.set(tp.id, (o = silhouette(sprinkleModel(tp, 0))));
  return o;
}

/** A topping's outline with the ground it hides seen at each of FAR_ELEVATIONS (Outline.hides): what the far field covers the glaze with. */
export function farOutlineOf(tp: ToppingDef): Outline {
  let o = farOutlines.get(tp.id);
  if (!o) farOutlines.set(tp.id, (o = silhouette(sprinkleModel(tp, 0), 64, FAR_ELEVATIONS)));
  return o;
}

/**
 * A farther level of detail, scaled so that its outline covers what the closest model's covers from above
 * and from the side: across (x and y) for the area from above, then up (z) for the area from the side. The
 * pieces do not grow or shrink, nor cover more or less of the glaze at any angle, as they change level.
 */
function fitOutline(geo: BufferGeometry, near: Outline): BufferGeometry {
  const s = silhouette(geo);
  if (!(s.top > 0)) return geo;
  const sh = Math.sqrt(near.top / s.top);
  const sz = s.side > 0 ? near.side / (s.side * sh) : 1;
  const p = geo.getAttribute('position').array as Float32Array;
  const n = geo.getAttribute('normal').array as Float32Array;
  for (let i = 0; i < p.length; i += 3) {
    p[i] *= sh;
    p[i + 1] *= sh;
    p[i + 2] *= sz;
    // normals of a model stretched by (sh, sh, sz) go by the inverse
    const nx = n[i] / sh;
    const ny = n[i + 1] / sh;
    const nz = n[i + 2] / sz;
    const l = Math.hypot(nx, ny, nz) || 1;
    n[i] = nx / l;
    n[i + 1] = ny / l;
    n[i + 2] = nz / l;
  }
  return geo;
}

/**
 * A farther level of detail shaded like the closest model: each corner takes the normal of the closest
 * model's corner nearest it (the two laid over each other box to box), kept on its own face's side. A
 * low pyramid standing in for a rounded nut would otherwise turn its flat faces up to the lamps and go a
 * shade lighter than the nut it stands for, a step in colour where the levels change.
 */
function shadeLike(geo: BufferGeometry, model: BufferGeometry): BufferGeometry {
  const p = geo.getAttribute('position').array as Float32Array;
  const n = geo.getAttribute('normal').array as Float32Array;
  const q = model.getAttribute('position').array as Float32Array;
  const m = model.getAttribute('normal').array as Float32Array;
  const box = (a: Float32Array): number[] => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < a.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        b[k] = Math.min(b[k], a[i + k]);
        b[k + 3] = Math.max(b[k + 3], a[i + k]);
      }
    }
    return b;
  };
  const bp = box(p);
  const bq = box(q);
  const span = (b: number[], k: number): number => Math.max(b[k + 3] - b[k], 1e-6);
  for (let i = 0; i < p.length; i += 3) {
    // this corner, laid over the closest model's box
    const x = [0, 1, 2].map((k) => bq[k] + ((p[i + k] - bp[k]) / span(bp, k)) * span(bq, k));
    const d = new Float64Array(q.length / 3);
    let dMin = Infinity;
    for (let j = 0; j < q.length; j += 3) {
      let e = 0;
      for (let k = 0; k < 3; k++) e += ((q[j + k] - x[k]) / span(bq, k)) ** 2;
      d[j / 3] = e;
      dMin = Math.min(dMin, e);
    }
    // of the corners there (a flat-shaded model has one per face meeting at it), the one facing most nearly
    // as this corner's own face: a level that keeps the model's shape keeps its shading exactly
    let best = 0;
    let bestDot = -Infinity;
    for (let j = 0; j < q.length; j += 3) {
      if (d[j / 3] > dMin * 1.0001 + 1e-10) continue;
      const c = m[j] * n[i] + m[j + 1] * n[i + 1] + m[j + 2] * n[i + 2];
      if (c > bestDot) {
        bestDot = c;
        best = j;
      }
    }
    const s = bestDot < 0 ? -1 : 1;
    n[i] = m[best] * s;
    n[i + 1] = m[best + 1] * s;
    n[i + 2] = m[best + 2] * s;
  }
  return geo;
}

function sprinkleModel(tp: ToppingDef, lod: number): BufferGeometry {
  const t = new Tri();
  const L = tp.length;
  const T = tp.thickness;
  const sink = T * 0.12;
  switch (tp.shape) {
    case 'jimmy':
      if (lod === 0) capsule(t, L, T / 2, 8, 3, sink);
      else if (lod === 1) prism(t, L, T / 2, 4, sink);
      else tent(t, L, T * 1.15, T * 0.95);
      break;
    case 'quin':
      if (lod === 0) disc(t, L / 2, T, 12, true);
      else if (lod === 1) disc(t, L / 2, T, 6, true);
      else disc(t, L / 2, T, 4, true);
      break;
    case 'bead':
    case 'pearl':
      if (lod === 0) ball(t, L / 2, 10, 6, sink);
      else if (lod === 1) ball(t, L / 2, 5, 3, sink);
      else pyramid(t, L / 2, L * 0.85);
      break;
    case 'star':
      if (lod === 0) star(t, L / 2, T, true);
      else if (lod === 1) star(t, L / 2, T, true);
      else lump(t, L * 0.9, L * 0.9, T * 1.15, 3, 7, false);
      break;
    case 'nut':
      if (lod === 0) lump(t, L, L * 0.62, T, 6, 11, false);
      else if (lod === 1) lump(t, L, L * 0.62, T, 4, 11, false);
      else lump(t, L, L * 0.62, T, 3, 11, false);
      break;
    case 'crystal':
      if (lod === 0) lump(t, L * 0.8, L * 0.62, T * 1.25, 6, 29, true);
      else if (lod === 1) lump(t, L * 0.8, L * 0.62, T * 1.25, 4, 29, true);
      else lump(t, L * 0.8, L * 0.62, T * 1.25, 3, 29, true);
      break;
    case 'curl':
      if (lod === 0) curl(t, L, 0.022, 0.028, 6);
      else if (lod === 1) curl(t, L, 0.022, 0.028, 3);
      else tent(t, L, 0.03, 0.022);
      break;
    case 'leaf':
      if (lod === 0) flake(t, L / 2, 7, 5);
      else if (lod === 1) flake(t, L / 2, 5, 5);
      else disc(t, L * 0.42, 0.008, 4, true);
      break;
  }
  return t.geometry();
}

/**
 * The extent of a piece's model along its length (x), metres: the colour-blind patterns are laid out on
 * it (src/render/pattern.ts), as they are on the painted piece's 2 (a + b) beyond the instanced range.
 */
export function patternSpan(tp: ToppingDef): number {
  return tp.shape === 'crystal' ? tp.length * 0.8 : tp.length;
}

/**
 * How the frosting shader paints this topping beyond the instanced range:
 * a capsule of half-length a and radius b (metres) and a height. Round pieces
 * have a = 0. It covers as much of the glaze, seen from above, as the piece's
 * closest model does.
 */
export function paintedShape(tp: ToppingDef): { a: number; b: number; h: number } {
  const p = paintedBase(tp);
  // the same length end to end (a round one stays round), as wide as makes it cover what the closest model
  // covers from above, as the near field lays it (farOutlineOf): 4 (l - b) b + pi b^2 = top, for l = a + b
  const l = p.a + p.b;
  const o = farOutlineOf(tp);
  const top = o.top;
  const k = 4 - Math.PI;
  const b = p.a === 0 || top >= Math.PI * l * l ? Math.sqrt(top / Math.PI) : (4 * l - Math.sqrt(16 * l * l - 4 * k * top)) / (2 * k);
  // and as tall as makes the pieces it paints in front hide as much of the ground behind as the model does
  // seen 12 degrees up, about where pieces are painted (donut.ts looks toward the eye for pieces within about
  // 1.14 b of a point, over h cot E): h (1.27 a + 2.28 b) cot E = hides - top
  const a = p.a === 0 ? 0 : l - b;
  const e = FAR_ELEVATIONS.indexOf(12);
  const side = Math.max(0, o.hides[e] - o.top) * Math.tan((12 * Math.PI) / 180);
  return { a, b, h: side / (1.27 * a + 2.28 * b) };
}

function paintedBase(tp: ToppingDef): { a: number; b: number; h: number } {
  switch (tp.shape) {
    case 'jimmy':
      return { a: tp.length / 2 - tp.thickness / 2, b: tp.thickness / 2, h: tp.thickness };
    case 'curl':
      return { a: tp.length / 2 - 0.011, b: 0.011, h: 0.024 };
    case 'quin':
    case 'star':
      return { a: 0, b: tp.length * 0.46, h: tp.thickness };
    case 'leaf':
      return { a: 0, b: tp.length * 0.4, h: 0.012 };
    case 'bead':
    case 'pearl':
      return { a: 0, b: tp.length / 2, h: tp.length * 0.9 };
    case 'nut':
      return { a: tp.length * 0.16, b: tp.length * 0.3, h: tp.thickness };
    case 'crystal':
      return { a: tp.length * 0.1, b: tp.length * 0.3, h: tp.thickness * 1.2 };
  }
}

/** A model's outline: square metres from straight above and from the side (silhouette). */
export interface Outline {
  top: number;
  side: number;
  /** The share of `side` above a height, at PROFILE heights from the glaze (0) to the top of the model (`tall`): 1 down to 0. */
  above: number[];
  tall: number;
  /**
   * The ground it hides seen at each of the elevations asked for (silhouette), square metres: the model's
   * shadow cast along the line of sight, averaged over the ways it lies. For a block this is top + side *
   * cot E; a thin curved piece hides less, as what stands up of it hides itself in part.
   */
  hides: number[];
}

/** Heights the outline's profile is kept at (Outline.above). */
export const PROFILE = 17;

/**
 * What a model covers of the glaze seen from afar (the far field's coverage, donut.ts): the area of its
 * outline seen from straight above (`top`) and from the side (`side`, averaged over the turns a piece lies
 * at), square metres, of the part above the glaze (z >= 0). A pixel's ground seen at elevation E is hidden by
 * a piece over top + side * cot(E) of the ground, which is what makes far ground look covered at a low angle.
 * Measured by filling the outline's triangles on a fine grid (grid x grid over the outline's bounds); a
 * few milliseconds a model. With `elevations` (degrees), also the ground it hides seen at each (`hides`).
 */
export function silhouette(geo: BufferGeometry, grid = 96, elevations: readonly number[] = []): Outline {
  const p = geo.getAttribute('position').array as Float32Array;
  // the triangles cut at the glaze (z >= 0), as polygons
  const polys: number[][][] = [];
  for (let i = 0; i < p.length; i += 9) {
    let poly: number[][] = [
      [p[i], p[i + 1], p[i + 2]],
      [p[i + 3], p[i + 4], p[i + 5]],
      [p[i + 6], p[i + 7], p[i + 8]],
    ];
    const out: number[][] = [];
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k];
      const b = poly[(k + 1) % poly.length];
      if (a[2] >= 0) out.push(a);
      if (a[2] >= 0 !== b[2] >= 0) {
        const t = a[2] / (a[2] - b[2]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]);
      }
    }
    poly = out;
    if (poly.length >= 3) polys.push(poly);
  }
  // the area a set of 2D polygons covers, on a grid x grid raster over their bounds (and, into rows, the
  // area of each row of the raster, from the least y up)
  const cover = (flat: number[][][], rows?: Float64Array): number => {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const q of flat) {
      for (const [x, y] of q) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
    if (!(x1 > x0 && y1 > y0)) return 0;
    const sx = (x1 - x0) / grid;
    const sy = (y1 - y0) / grid;
    const hit = new Uint8Array(grid * grid);
    for (const q of flat) {
      for (let k = 1; k + 1 < q.length; k++) {
        const a = q[0];
        const b = q[k];
        const c = q[k + 1];
        const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(d) < 1e-14) continue;
        const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - x0) / sx));
        const i1 = Math.min(grid - 1, Math.floor((Math.max(a[0], b[0], c[0]) - x0) / sx));
        const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - y0) / sy));
        const j1 = Math.min(grid - 1, Math.floor((Math.max(a[1], b[1], c[1]) - y0) / sy));
        for (let j = j0; j <= j1; j++) {
          const y = y0 + (j + 0.5) * sy;
          for (let i = i0; i <= i1; i++) {
            const x = x0 + (i + 0.5) * sx;
            const w0 = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / d;
            const w1 = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / d;
            if (w0 >= 0 && w1 >= 0 && w0 + w1 <= 1) hit[j * grid + i] = 1;
          }
        }
      }
    }
    let n = 0;
    for (let j = 0; j < grid; j++) {
      let r = 0;
      for (let i = 0; i < grid; i++) r += hit[j * grid + i];
      if (rows) rows[j] += r * sx * sy;
      n += r;
    }
    return n * sx * sy;
  };
  const top = cover(polys.map((q) => q.map(([x, y]) => [x, y])));
  let side = 0;
  let tall = 0;
  for (const q of polys) for (const v of q) tall = Math.max(tall, v[2]);
  const rows = new Float64Array(grid);
  const turns = 12;
  for (let k = 0; k < turns; k++) {
    const a = (k / turns) * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // the side views all span z from the glaze (0) to `tall`, so their rows line up
    side += cover(
      polys.map((q) => q.map(([x, y, z]) => [-s * x + c * y, z])),
      rows,
    );
  }
  // the share of the side outline above each of PROFILE heights
  const above: number[] = [];
  const total = rows.reduce((t, r) => t + r, 0) || 1;
  for (let k = 0; k < PROFILE; k++) {
    const at = (k / (PROFILE - 1)) * grid;
    let sum = 0;
    for (let j = 0; j < grid; j++) sum += rows[j] * Math.min(1, Math.max(0, j + 1 - at));
    above.push(sum / total);
  }
  // the ground hidden at each elevation: the outline cast along the line of sight onto the glaze, from eight
  // ways round (a model is not the same seen from either end)
  const hides = elevations.map((e) => {
    if (e >= 89.9) return top;
    const cot = 1 / Math.tan((e * Math.PI) / 180);
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const dx = Math.cos(a) * cot;
      const dy = Math.sin(a) * cot;
      sum += cover(polys.map((q) => q.map(([x, y, z]) => [x - z * dx, y - z * dy])));
    }
    return sum / 8;
  });
  return { top, side: side / turns, above, tall, hides };
}

/** The share of a model's side outline above height z (Outline.above, between its heights). */
export function aboveAt(o: Outline, z: number): number {
  if (!(o.tall > 0)) return 0;
  const t = Math.min(1, Math.max(0, z / o.tall)) * (PROFILE - 1);
  const k = Math.min(PROFILE - 2, Math.floor(t));
  return o.above[k] + (o.above[k + 1] - o.above[k]) * (t - k);
}

/** How a model's surface is seen from afar (surfaceOf): two kinds of face, each with its mean normal and contact shading. */
export interface Seen {
  /** Share of what is seen that is tops (normals more than 45 degrees up). */
  top: number;
  /** The tops' mean normal: toward the eye, up. */
  topOut: number;
  topUp: number;
  /** The sides' mean normal: toward the eye, to one side (half of them to either), up. */
  sideOut: number;
  sideAcross: number;
  sideUp: number;
  /** Contact shading (darker where a piece meets the glaze, field.ts), on the tops and on the sides. */
  topContact: number;
  sideContact: number;
  /** How closely the tops' and the sides' normals keep to their mean (the length of their mean, 0 to 1). */
  topRho: number;
  sideRho: number;
}

/**
 * How a model's surface is seen from afar, at each of `elevations` (radians above the glaze) and past each
 * of `depths` of pieces in front (FAR_DEPTHS), from every side (pieces lie turned every way): the faces the
 * eye sees, each by the area it shows (n . d) and by the chance that the pieces in front leave it in sight,
 * as tops and sides, with the mean normal and contact shading of each. The far field lights its pieces with
 * the three normals this gives (the tops', and the sides' to the left and to the right, donut.ts), as the
 * near field lights them face by face. Thin models (isThinShape) are seen from either face.
 *
 * The pieces in front: a ray toward the eye from height z on a piece passes the pieces standing within its
 * reach, n cot E times the side outline above z of ground, so it is clear with the chance
 * exp(-depth * share of the side outline above z), where depth = n * side * cot E (the far field's coverage).
 */
export function seenTable(geo: BufferGeometry, thickness: number, thin: boolean, outline: Outline, elevations: number[], depths: number[]): Seen[][] {
  const p = geo.getAttribute('position').array as Float32Array;
  const contact = (z: number): number => {
    const t = Math.min(1, Math.max(0, z / (thickness * 0.7)));
    return 0.55 + 0.45 * t * t * (3 - 2 * t);
  };
  const E = elevations.length;
  const D = depths.length;
  // per elevation and depth: tops (weight, out, up, contact), sides (weight, out, across, up, contact)
  const acc = new Float64Array(E * D * 9);
  const ce = elevations.map(Math.cos);
  const se = elevations.map(Math.sin);
  const clear = new Float64Array(D);
  const turns = 24;
  for (let i = 0; i < p.length; i += 9) {
    const ux = p[i + 3] - p[i];
    const uy = p[i + 4] - p[i + 1];
    const uz = p[i + 5] - p[i + 2];
    const vx = p[i + 6] - p[i];
    const vy = p[i + 7] - p[i + 1];
    const vz = p[i + 8] - p[i + 2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const area2 = Math.hypot(nx, ny, nz);
    const z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
    if (area2 === 0 || z < 0) continue;
    nx /= area2;
    ny /= area2;
    nz /= area2;
    const cz = contact(z);
    const above = aboveAt(outline, z);
    for (let d = 0; d < D; d++) clear[d] = Math.exp(-depths[d] * above) * area2;
    for (let k = 0; k < turns; k++) {
      const a = ((k + 0.5) / turns) * Math.PI * 2;
      const hx = Math.cos(a);
      const hy = Math.sin(a);
      const out0 = nx * hx + ny * hy;
      const across0 = Math.abs(-nx * hy + ny * hx);
      for (let e = 0; e < E; e++) {
        let out = out0;
        let up = nz;
        let nd = out * ce[e] + up * se[e];
        if (nd < 0 && thin) {
          out = -out;
          up = -up;
          nd = -nd;
        }
        if (nd <= 0) continue;
        const top = up > Math.SQRT1_2;
        for (let d = 0; d < D; d++) {
          const w = nd * clear[d];
          const o = (e * D + d) * 9;
          if (top) {
            acc[o] += w;
            acc[o + 1] += w * out;
            acc[o + 2] += w * up;
            acc[o + 3] += w * cz;
          } else {
            acc[o + 4] += w;
            acc[o + 5] += w * out;
            acc[o + 6] += w * across0;
            acc[o + 7] += w * up;
            acc[o + 8] += w * cz;
          }
        }
      }
    }
  }
  return elevations.map((_, e) =>
    depths.map((_, d) => {
      const o = (e * D + d) * 9;
      const T = acc[o];
      const S = acc[o + 4];
      const tl = Math.hypot(acc[o + 1], acc[o + 2]) || 1;
      const sl = Math.hypot(acc[o + 5], acc[o + 6], acc[o + 7]) || 1;
      return {
        top: T / Math.max(1e-12, T + S),
        topOut: T > 0 ? acc[o + 1] / tl : 0,
        topUp: T > 0 ? acc[o + 2] / tl : 1,
        sideOut: S > 0 ? acc[o + 5] / sl : 1,
        sideAcross: S > 0 ? acc[o + 6] / sl : 0,
        sideUp: S > 0 ? acc[o + 7] / sl : 0,
        topContact: T > 0 ? acc[o + 3] / T : 1,
        sideContact: S > 0 ? acc[o + 8] / S : 1,
        topRho: T > 0 ? Math.min(1, tl / T) : 1,
        sideRho: S > 0 ? Math.min(1, sl / S) : 1,
      };
    }),
  );
}

/**
 * The depths of pieces (in front, toward the eye) the far field's look of a piece is kept at (seenTable):
 * doubling steps, as what is seen changes about as much from 1 to 3 as from 7 to 15.
 */
export const FAR_DEPTHS = [0, 1, 3, 7, 15, 31];

/** The elevations, degrees, the far field's look of a piece is kept at (seenTable): closer together low down, where it changes most. */
export const FAR_ELEVATIONS = [2, 6, 12, 24, 45, 90];

/**
 * What the far field needs of a topping's closest model: its outline and the ground it hides at each of
 * FAR_ELEVATIONS (farOutlineOf), and how it is seen at each of FAR_ELEVATIONS past each of FAR_DEPTHS of pieces
 * in front (seenTable).
 */
export function farLookOf(tp: ToppingDef): Outline & { seen: Seen[][] } {
  const o = farOutlineOf(tp);
  const elev = FAR_ELEVATIONS.map((e) => (Math.min(e, 89.9) * Math.PI) / 180);
  return { ...o, seen: seenTable(sprinkleModel(tp, 0), tp.thickness, isThinShape(tp.shape), o, elev, FAR_DEPTHS) };
}
