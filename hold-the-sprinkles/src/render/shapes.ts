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

/** A flat disc or polygon with a rim. */
function disc(t: Tri, r: number, thick: number, sides: number, rim: boolean): void {
  const top = [0, 0, thick];
  for (let k = 0; k < sides; k++) {
    const a0 = (k / sides) * Math.PI * 2;
    const a1 = ((k + 1) / sides) * Math.PI * 2;
    const p0 = [Math.cos(a0) * r, Math.sin(a0) * r, thick];
    const p1 = [Math.cos(a1) * r, Math.sin(a1) * r, thick];
    // A slightly domed top so the candy sheen has something to catch.
    t.add(top, p0, p1, [0, 0, 1], norm([p0[0] * 0.35, p0[1] * 0.35, r]), norm([p1[0] * 0.35, p1[1] * 0.35, r]));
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
      else disc(t, L / 2, T, 4, false);
      break;
    case 'bead':
    case 'pearl':
      if (lod === 0) ball(t, L / 2, 10, 6, sink);
      else if (lod === 1) ball(t, L / 2, 5, 3, sink);
      else pyramid(t, L / 2, L * 0.85);
      break;
    case 'star':
      if (lod === 0) star(t, L / 2, T, true);
      else if (lod === 1) star(t, L / 2, T, false);
      else pyramid(t, L * 0.4, T * 1.2);
      break;
    case 'nut':
      if (lod === 0) lump(t, L, L * 0.62, T, 6, 11, false);
      else if (lod === 1) lump(t, L, L * 0.62, T, 4, 11, false);
      else pyramid(t, L * 0.4, T);
      break;
    case 'crystal':
      if (lod === 0) lump(t, L * 0.8, L * 0.62, T * 1.25, 6, 29, true);
      else if (lod === 1) lump(t, L * 0.8, L * 0.62, T * 1.25, 4, 29, true);
      else pyramid(t, L * 0.36, T * 1.2);
      break;
    case 'curl':
      if (lod === 0) curl(t, L, 0.022, 0.028, 6);
      else if (lod === 1) curl(t, L, 0.022, 0.028, 3);
      else tent(t, L, 0.03, 0.022);
      break;
    case 'leaf':
      if (lod === 0) flake(t, L / 2, 7, 5);
      else if (lod === 1) flake(t, L / 2, 5, 5);
      else disc(t, L * 0.42, 0.008, 4, false);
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
 * have a = 0.
 */
export function paintedShape(tp: ToppingDef): { a: number; b: number; h: number } {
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
