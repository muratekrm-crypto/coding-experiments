// Sprinkle models: one per topping shape, at three levels of detail. Local
// frame: x along the piece, y across it, z up out of the glaze, z = 0 on the
// surface. Sizes come from content/toppings.ts in metres.
//
// Since job M7-22 a corner's normal is as long as its face is toned (TONE): 1 is the piece's own colour, less is deeper,
// more goes toward what is inside it. That is how a chopped nut has its skin and its pale cut side, a flake of coconut
// its browned edge, a crystal and a scrap of gold leaf a different light in every facet, at no cost but the length of a vector.
// A ball is the half of one that faces the eye, whichever way that is (facingBall): a rounder outline for a third of the triangles.

import { BufferAttribute, BufferGeometry } from 'three';
import { PLATES } from '../content/plates.ts';
import { POPPING_CANDY, type ToppingDef } from '../content/toppings.ts';
import { hash32, unit } from '../sim/hash.ts';
import { BIG_SEEDS, bagelModel, ballAxes } from './bagelmodels.ts';
import { linearRgb } from './build.ts';
import { PATTERNS } from './pattern.ts';

class Tri {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  /** The tone of the flat faces added from now on. */
  tone = 1;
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
      const l = (Math.hypot(nx, ny, nz) || 1) / this.tone;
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

const norm = (v: number[], tone = 1): number[] => {
  const l = (Math.hypot(v[0], v[1], v[2]) || 1) / tone;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/**
 * A palette colour (linear) as sugar has it. White paint would take all the light there is and leave a lamp nothing to shine on: the
 * whiter, the more is held back, up to a seventh from white. What has a colour of its own keeps all of it.
 */
export function sugared(a: readonly number[]): [number, number, number] {
  const white = Math.min(a[0], a[1], a[2]);
  const k = 1 - 0.15 * white * white;
  return [a[0] * k, a[1] * k, a[2] * k];
}

/** The colour (linear) of the glaze a topping lies on: its zone's frosting, on the plate that has it. */
export function groundOf(tp: ToppingDef): [number, number, number] {
  const { zones, toppings } = PLATES.find((p) => p.toppings.includes(tp)) ?? PLATES[0];
  return linearRgb((zones.find((z) => toppings[z.topping].id === tp.id) ?? zones[0]).frosting);
}

/** How many models a kind has, one for each of its colours, or one for them all. */
export function modelsOf(tp: ToppingDef): number {
  return tp.shape === 'seed' ? BIG_SEEDS : 1;
}

/**
 * What a face's tone makes of the piece's colour (linear): less than 1, deeper (browner on what is roasted, fuller of colour in what
 * is clear or metal, where the light has gone a longer way); more than 1, golden like the inside of what is roasted, or simply lighter. In
 * the near field's shader, and on average (tonedMean) in the far field's palette.
 */
const ROASTED = [0.92, 0.57, 0.19] as const;
const LIGHTER = 0.7;
/** The ribs of a caraway seed, the stripes of a sunflower's, the flesh of a chilli (tones 3). */
export const CREAM = [0.9, 0.8, 0.58] as const;
export const TONED_GLSL = /* glsl */ `
vec3 toned(vec3 a, float t, float kind) {
  // (on a face seen from its edge, thinner than a pixel, what comes between its corners can fall just below nothing)
  t = max(t, 0.0);
#ifdef BAGEL
  if (kind > 2.5) return t < 1.0 ? a * t * mix(a / max(max(a.r, max(a.g, a.b)), 1e-3), vec3(1.0), t) : mix(a, vec3(${CREAM.map((x) => x.toFixed(3)).join(', ')}), min(t - 1.0, 1.0));
#endif
  vec3 deep = kind > 1.5 ? a * vec3(t, t * sqrt(t), t * t) : a * t * mix(a / max(max(a.r, max(a.g, a.b)), 1e-3), vec3(1.0), t);
  vec3 pale = kind > 1.5 ? mix(a, vec3(${ROASTED.map((x) => x.toFixed(3)).join(', ')}), min(t - 1.0, 1.0)) : a * (1.0 + ${LIGHTER.toFixed(3)} * (t - 1.0));
  return t < 1.0 ? deep : pale;
}
`;
export function toned(a: readonly number[], t: number, kind: number): [number, number, number] {
  const most = Math.max(a[0], a[1], a[2], 1e-3);
  if (kind > 2.5) return [0, 1, 2].map((c) => (t < 1 ? a[c] * t * (a[c] / most + (1 - a[c] / most) * t) : a[c] + (CREAM[c] - a[c]) * Math.min(t - 1, 1))) as [number, number, number];
  const deep = kind > 1.5 ? [t, t * Math.sqrt(t), t * t] : [0, 1, 2].map((c) => t * (a[c] / most + (1 - a[c] / most) * t));
  const at = (c: number): number => (t < 1 ? a[c] * deep[c] : kind > 1.5 ? a[c] + (ROASTED[c] - a[c]) * Math.min(t - 1, 1) : a[c] * (1 + LIGHTER * (t - 1)));
  return [at(0), at(1), at(2)];
}

/** A capsule along x, radius r, total length len, resting on z = 0 and sunk a little into the glaze. */
function capsule(t: Tri, len: number, r: number, radial: number, capRings: number, sink: number): void {
  const half = len / 2 - r;
  const cz = r - sink;
  // Profile along x: list of (x, radius) from one tip to the other.
  // (Shaded as if it were a little thicker in the middle: a straight rod would show the lamp as a line from end to end, a
  // candy one shows it as one short streak.)
  const prof: [number, number, number, number][] = []; // x, radius, normal x, normal radial
  const lean = 0.3;
  for (let i = 0; i <= capRings; i++) {
    const a = Math.PI / 2 - (i / capRings) * (Math.PI / 2); // 90 deg at the tip down to 0
    const n = Math.max(a, lean);
    prof.push([-half - Math.sin(a) * r, Math.cos(a) * r, -Math.sin(n), Math.cos(n)]);
  }
  for (let i = 0; i <= capRings; i++) {
    const a = (i / capRings) * (Math.PI / 2);
    const n = Math.max(a, lean);
    prof.push([half + Math.sin(a) * r, Math.cos(a) * r, Math.sin(n), Math.cos(n)]);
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
 * The half of a ball of radius 1 that faces the eye, about its middle: x to the right, y up, z toward the eye. The near
 * field turns it to the eye piece by piece (field.ts, uBall), so its outline is a circle's, in 16 corners, 12 and 6, from
 * wherever it is seen, with nothing behind it that nobody sees: 32, 24 and 4 triangles, where a ball all round took 90 and 20
 * and was seen to have ten corners and five. (The corners stand out as far as makes the polygon as big as the circle.) How its
 * skin faces is worked out pixel by pixel from where on that circle a point lies (field.ts), so six corners are as round as sixteen.
 */
function facingBall(t: Tri, lod: number): void {
  const outer = [16, 12, 6][lod];
  const inner = outer / 2;
  const spread = Math.sqrt((2 * Math.PI) / (outer * Math.sin((2 * Math.PI) / outer)));
  const at = (k: number, n: number, tilt: number, wide: number): [number[], number[]] => {
    const a = (k / n) * Math.PI * 2;
    const s = Math.sin(tilt);
    return [[Math.cos(a) * s * wide, Math.sin(a) * s * wide, Math.cos(tilt)], [Math.cos(a) * s, Math.sin(a) * s, Math.cos(tilt)]];
  };
  if (lod === 2) {
    // six corners and no middle, as far toward the eye as the skin of the half ball lies on average (how open to the light a point is
    // goes by its height)
    const rim = Array.from({ length: outer }, (_, k) => {
      const [p, n] = at(k, outer, Math.PI / 2, spread);
      return [[p[0], p[1], 2 / 3], n];
    });
    for (let k = 1; k + 1 < outer; k++) t.add(rim[0][0], rim[k][0], rim[k + 1][0], rim[0][1], rim[k][1], rim[k + 1][1]);
    return;
  }
  const mid = (k: number): [number[], number[]] => at(k, inner, 0.75, 1);
  const rim = (k: number): [number[], number[]] => at(k, outer, Math.PI / 2, spread);
  for (let k = 0; k < inner; k++) {
    const [a, na] = mid(k);
    const [b, nb] = mid(k + 1);
    const [p, np] = rim(2 * k);
    const [q, nq] = rim(2 * k + 1);
    const [r, nr] = rim(2 * k + 2);
    t.add([0, 0, 1], a, b, [0, 0, 1], na, nb);
    t.add(a, p, q, na, np, nq);
    t.add(a, q, b, na, nq, nb);
    t.add(b, q, r, nb, nq, nr);
  }
}

/** Where a ball of a topping stands (field.ts, uBall): its radius and how high its middle is, metres; 0 for what is no ball. */
export function ballOf(tp: ToppingDef): [number, number] {
  if (tp.shape === 'bean' || tp.shape === 'corn') return [tp.length / 2, (tp.length / 2) * ballAxes(tp)[2] - tp.thickness * SINK];
  return tp.shape === 'bead' || tp.shape === 'pearl' ? [tp.length / 2, tp.length / 2 - tp.thickness * SINK] : [0, 0];
}

/** A pressed tablet (the confetti): flat on top, a rounded rim, an upright side. */
function tablet(t: Tri, r: number, thick: number, sides: number): void {
  const wide = r * Math.sqrt((2 * Math.PI) / (sides * Math.sin((2 * Math.PI) / sides)));
  const at = (k: number, x: number, z: number, out: number, up: number): [number[], number[]] => {
    const a = (k / sides) * Math.PI * 2;
    return [[Math.cos(a) * wide * x, Math.sin(a) * wide * x, z], norm([Math.cos(a) * out, Math.sin(a) * out, up])];
  };
  const rings = [
    [0.78, thick, 0.24, 1],
    [0.96, thick * 0.66, 0.72, 0.7],
    [1, 0, 1, 0.12],
  ];
  const ring = (i: number, k: number): [number[], number[]] => at(k, rings[i][0], rings[i][1], rings[i][2], rings[i][3]);
  const [p0, n0] = ring(0, 0);
  for (let k = 1; k + 1 < sides; k++) {
    const [p1, n1] = ring(0, k);
    const [p2, n2] = ring(0, k + 1);
    t.add(p0, p1, p2, n0, n1, n2);
  }
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < sides; k++) {
      const [a, na] = ring(i, k);
      const [b, nb] = ring(i, k + 1);
      const [c, nc] = ring(i + 1, k);
      const [d, nd] = ring(i + 1, k + 1);
      t.quad(c, d, b, a, nc, nd, nb, na);
    }
  }
}

/**
 * A flat disc or polygon with a rim. A square one, the farthest level of the quins, has its top in two triangles and not four
 * round a middle: the same shape, and up to a hundred thousand of them are on screen in one of the densest views there are (job
 * M7-12: with four, the densest of all was 1.29 million triangles, over the brief's 1.2).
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

/** A star pressed from sugar: raised in the middle, soft toward its edges; `fine`: with a ring more between the two. */
function star(t: Tri, r: number, thick: number, fine: boolean): void {
  const at = (k: number, x: number, z: number, out: number, up: number): [number[], number[]] => {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = (k % 2 === 0 ? r : r * 0.5) * x;
    return [[Math.cos(a) * rr, Math.sin(a) * rr, z], norm([Math.cos(a) * out, Math.sin(a) * out, up])];
  };
  // from the middle out: how far, how high, how it is turned
  const rings = [...(fine ? [[0.6, thick * 1.2, 0.28, 1]] : []), [0.97, thick * 0.66, 0.85, 0.7], [1, 0, 1, 0.1]];
  const top = [0, 0, thick * 1.36];
  for (let k = 0; k < 10; k++) {
    for (let i = 0; i < rings.length; i++) {
      const [c, nc] = at(k, rings[i][0], rings[i][1], rings[i][2], rings[i][3]);
      const [d, nd] = at(k + 1, rings[i][0], rings[i][1], rings[i][2], rings[i][3]);
      if (i === 0) {
        t.add(top, c, d, [0, 0, 1], nc, nd);
        continue;
      }
      const [a, na] = at(k, rings[i - 1][0], rings[i - 1][1], rings[i - 1][2], rings[i - 1][3]);
      const [b, nb] = at(k + 1, rings[i - 1][0], rings[i - 1][1], rings[i - 1][2], rings[i - 1][3]);
      t.quad(c, d, b, a, nc, nd, nb, na);
    }
  }
}

/**
 * A piece of a chopped nut: a rounded back in its skin, and on top the slanted face where the knife went through, pale.
 * `sides` corners round it; `belly`: with the bulge halfway up.
 */
function choppedNut(t: Tri, len: number, width: number, height: number, sides: number, seed: number, belly = true): void {
  const rnd = dice(seed);
  const rx = len / 2;
  const ry = width / 2;
  // the cut: a plane through here, leaning this much along x and y for each metre
  const cut = { z: height * 0.8, x: 0.5, y: 0.22 };
  const wob = Array.from({ length: sides }, () => 0.88 + rnd() * 0.24);
  const at = (k: number, i: number): [number[], number[]] => {
    const j = k % sides;
    const a = (j / sides) * Math.PI * 2 + 0.2;
    const c = Math.cos(a) * wob[j];
    const s = Math.sin(a) * wob[j];
    // the foot, the belly, the rim of the cut
    const x = [0.86, 1, 0.68][i];
    const px = c * rx * x;
    const py = s * ry * x;
    const z = i === 2 ? Math.max(height * 0.45, cut.z + cut.x * px + cut.y * py) : [0, height * 0.42][i];
    return [[px, py, z], norm([c / rx, s / ry, [-0.1, 0.35, 1.1][i] / (height * 0.7)], [0.8, 0.9, 1][i])];
  };
  const rows = belly ? [0, 1, 2] : [0, 2];
  for (let k = 0; k < sides; k++) {
    for (let i = 0; i + 1 < rows.length; i++) {
      const [a, na] = at(k, rows[i]);
      const [b, nb] = at(k + 1, rows[i]);
      const [c, nc] = at(k, rows[i + 1]);
      const [d, nd] = at(k + 1, rows[i + 1]);
      t.quad(a, b, d, c, na, nb, nd, nc);
    }
  }
  t.tone = 1.62;
  for (let k = 1; k + 1 < sides; k++) t.add(at(0, 2)[0], at(k, 2)[0], at(k + 1, 2)[0]);
  t.tone = 1;
}

/** A sugar crystal: upright facets, slanted ones above them, a small table on top, each a tone of its own, as clear things have. */
function crystal(t: Tri, len: number, width: number, height: number, sides: number, seed: number): void {
  const rnd = dice(seed);
  const wob = Array.from({ length: sides }, () => [0.86 + rnd() * 0.28, 0.86 + rnd() * 0.28, rnd()]);
  const at = (k: number, i: number): number[] => {
    const j = k % sides;
    const a = ((j + (i === 2 ? 0.35 : 0)) / sides) * Math.PI * 2 + 0.3;
    const w = i === 2 ? 0.5 : wob[j][i];
    const x = (Math.cos(a) * len * w) / 2;
    const y = (Math.sin(a) * width * w) / 2;
    return [x, y, i === 0 ? 0 : i === 1 ? height * (0.42 + 0.2 * wob[j][2]) : height * (0.9 + 9 * x + 6 * y)];
  };
  const tones = [0.66, 1.3, 0.85, 1.1, 0.72, 1.42, 0.95, 0.6, 1.2, 0.8];
  for (let k = 0; k < sides; k++) {
    t.tone = tones[(k * 3) % tones.length];
    t.quad(at(k, 0), at(k + 1, 0), at(k + 1, 1), at(k, 1));
    t.tone = tones[(k * 3 + 4) % tones.length];
    t.add(at(k, 1), at(k + 1, 1), at(k, 2));
    t.tone = tones[(k * 3 + 7) % tones.length];
    t.add(at(k + 1, 1), at(k + 1, 2), at(k, 2));
  }
  t.tone = 1.36;
  for (let k = 1; k + 1 < sides; k++) t.add(at(0, 2), at(k, 2), at(k + 1, 2));
  t.tone = 1;
}

/** Random numbers 0..1 in order, from a seed. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = hash32(s + 0x9e3779b9);
    return unit(s);
  };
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
    const c = sugared(linearRgb(POPPING_CANDY.granules[k]));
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

/** A shaving of coconut: a thin ribbon, arched along its length and curled across it, browned at its ends and edges. Double-sided in the shader. */
function curl(t: Tri, len: number, width: number, lift: number, segs: number, across: number): void {
  const at = (i: number, k: number): [number[], number[]] => {
    const f = i / segs;
    const side = (k / across) * 2 - 1;
    const x = (f - 0.5) * len;
    const bend = Math.sin(f * Math.PI);
    // narrower at the ends, twisted a little from one to the other (from a few metres off a sliver is a hair if its ends are thin)
    const ends = across > 1 ? 0.55 : 0.8;
    const w = (width / 2) * (ends + (1 - ends) * Math.sqrt(Math.max(bend, 0)));
    const twist = 0.5 * (f - 0.35);
    const y = side * w * Math.cos(twist) + bend * width * 1.1 * (f - 0.5);
    const z = 0.004 + bend * lift + side * w * Math.sin(twist) + (1 - side * side) * width * 0.1;
    const slope = (Math.cos(f * Math.PI) * Math.PI * lift) / len;
    // the skin of the nut along one edge, and toasted ends (a model with no middle to it would be skin over half its width)
    const toast = Math.max(side > 0.5 ? (across > 1 ? 0.38 : 0.1) : 0, 0.4 * (1 - bend) ** 2);
    return [[x, y, z], norm([-slope, side * 0.34 - Math.sin(twist), Math.cos(twist)], 1.12 - toast)];
  };
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < across; k++) {
      const [a, na] = at(i, k);
      const [b, nb] = at(i + 1, k);
      const [c, nc] = at(i + 1, k + 1);
      const [d, nd] = at(i, k + 1);
      t.quad(a, b, c, d, na, nb, nc, nd);
    }
  }
}

/** A scrap of gold leaf: metal foil, crumpled, so each of its facets shows another part of the room. Double-sided in the shader. */
function flake(t: Tri, r: number, sides: number, seed: number): void {
  const rnd = dice(seed);
  const inner = Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    const j = 0.42 + rnd() * 0.2;
    return [Math.cos(a) * r * j, Math.sin(a) * r * j * 0.85, 0.004 + (k % 2 === 0 ? 0.3 : 0.05) * r + rnd() * r * 0.1];
  });
  const outer = Array.from({ length: sides }, (_, k) => {
    const a = (k / sides) * Math.PI * 2;
    const j = 0.78 + rnd() * 0.36;
    return [Math.cos(a) * r * j, Math.sin(a) * r * j * 0.85, 0.003 + rnd() * r * 0.24];
  });
  const middle = [0, 0, 0.004 + r * 0.16];
  const tones = [1.12, 0.8, 1.22, 0.9, 0.74, 1.05];
  let n = 0;
  const face = (a: number[], b: number[], c: number[]): void => {
    t.tone = tones[n++ % tones.length];
    t.add(a, b, c);
  };
  for (let k = 0; k < sides; k++) {
    const k1 = (k + 1) % sides;
    if (sides > 5) face(middle, inner[k], inner[k1]);
    face(outer[k1], sides > 5 ? inner[k1] : middle, sides > 5 ? inner[k] : outer[k]);
    if (sides > 5) face(outer[k], outer[k1], inner[k]);
  }
  t.tone = 1;
}

export const LOD_COUNT = 3;

/** True for shapes thin enough to need both faces drawn. */
export function isThinShape(shape: ToppingDef['shape']): boolean {
  return shape === 'curl' || shape === 'leaf' || shape === 'scale' || shape === 'slice';
}

/** Shapes whose models are the bagel's (bagelmodels.ts), and balls that are not the donut's. */
const BAGEL_SHAPES: ReadonlySet<ToppingDef['shape']> = new Set(['drop', 'crescent', 'scale', 'ring', 'seed', 'slice', 'block']);

/**
 * Build the model of one topping at one level of detail (0 = closest).
 * The sink value pushes pieces a little into the glaze so they sit in it, not on it.
 * `which`: of a kind with a model for each of its colours (modelsOf), the one of that colour.
 */
export function buildSprinkleGeometry(tp: ToppingDef, lod: number, which = 0): BufferGeometry {
  if (ballOf(tp)[0] > 0) {
    const t = new Tri();
    facingBall(t, lod);
    return t.geometry();
  }
  // (these come with nothing under the ground, and with the tones of each level's own faces)
  if (BAGEL_SHAPES.has(tp.shape)) return lod === 0 ? sprinkleModel(tp, 0, which) : fitOutline(sprinkleModel(tp, lod, which), ownOutline(tp, which), true);
  if (lod === 0 || (lod === 1 && tp.shape === 'leaf')) return aboveTheGlaze(sprinkleModel(tp, 0));
  if (tp.shape === 'leaf') return leafFromAfar(fitOutline(sprinkleModel(tp, lod), outlineOf(tp)), sprinkleModel(tp, 0));
  return shadeLike(fitOutline(sprinkleModel(tp, lod), outlineOf(tp)), sprinkleModel(tp, 0));
}

/** The closest model with its underside, for a piece in the air. */
export const wholeSprinkle = (tp: ToppingDef, which = 0): BufferGeometry => sprinkleModel(tp, 0, which, true);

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

/** The mean of the outlines of a kind's models (of the one, where it has one). */
function meanOutline(of: readonly Outline[]): Outline {
  if (of.length === 1) return of[0];
  const mean = (x: (o: Outline) => number): number => of.reduce((s, o) => s + x(o), 0) / of.length;
  const side = mean((o) => o.side);
  const tall = Math.max(...of.map((o) => o.tall));
  return {
    top: mean((o) => o.top),
    side,
    tall,
    above: Array.from({ length: PROFILE }, (_, k) => mean((o) => o.side * aboveAt(o, (k / (PROFILE - 1)) * tall)) / side),
    hides: of[0].hides.map((_, e) => mean((o) => o.hides[e])),
  };
}

/** The outline of the model of one of a kind's colours. */
function ownOutline(tp: ToppingDef, which: number): Outline {
  const key = `${tp.id}:${which}`;
  let o = outlines.get(key);
  if (!o) outlines.set(key, (o = silhouette(sprinkleModel(tp, -1, which))));
  return o;
}

/** A topping's outline seen from above and from the side (silhouette of its closest model), lying flat: what its other models are fitted to. */
export function outlineOf(tp: ToppingDef): Outline {
  let o = outlines.get(tp.id);
  if (!o) outlines.set(tp.id, (o = meanOutline(Array.from({ length: modelsOf(tp) }, (_, i) => ownOutline(tp, i)))));
  return o;
}

/** A topping's outline with the ground it hides seen at each of FAR_ELEVATIONS (Outline.hides): what the far field covers the glaze with. */
export function farOutlineOf(tp: ToppingDef): Outline {
  let o = farOutlines.get(tp.id);
  if (!o) farOutlines.set(tp.id, (o = meanOutline(Array.from({ length: modelsOf(tp) }, (_, i) => silhouette(sprinkleModel(tp, -1, i), 64, FAR_ELEVATIONS)))));
  return o;
}

/**
 * A farther level of detail, scaled so that its outline covers what the closest model's covers from above
 * and from the side: across (x and y) for the area from above, then up (z) for the area from the side. The
 * pieces do not grow or shrink, nor cover more or less of the glaze at any angle, as they change level.
 * `toned`: its corners keep the tones they have.
 */
function fitOutline(geo: BufferGeometry, near: Outline, toned = false): BufferGeometry {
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
    let l = Math.hypot(nx, ny, nz) || 1;
    if (toned) l /= Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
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
      // (by direction: how long a normal is, is its face's tone)
      const c = (m[j] * n[i] + m[j + 1] * n[i + 1] + m[j + 2] * n[i + 2]) / (Math.hypot(m[j], m[j + 1], m[j + 2]) || 1);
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

/**
 * Gold leaf from afar: five faces, each shaded as one of the closest model's 18. Foil is as light as what its folds happen to mirror,
 * and at a low angle one fold hides another, so no mean of their tilts will do. Of all choices these five send the eye most nearly the
 * light the closest model does, seen from all round 8 to 16 degrees up (within 1.5 L*); and the leaf stands a little higher than its
 * outline from the side asks for, so that at those angles it hides as much of the glaze as the folded one.
 */
const LEAF_FACES = [3, 8, 0, 14, 15] as const;
const LEAF_HIGHER = 1.15;
function leafFromAfar(geo: BufferGeometry, model: BufferGeometry): BufferGeometry {
  const p = geo.getAttribute('position').array as Float32Array;
  const n = geo.getAttribute('normal').array as Float32Array;
  const m = model.getAttribute('normal').array as Float32Array;
  LEAF_FACES.forEach((f, i) => n.set(m.subarray(f * 9, f * 9 + 9), i * 9));
  for (let i = 2; i < p.length; i += 3) p[i] *= LEAF_HIGHER;
  return geo;
}

/** How far a rod or a ball is sunk into the glaze, as a share of its thickness. */
const SINK = 0.12;

/** A topping's model all round: 0 the closest; -1: finer than any that is drawn, for measuring (a ball's outline is a circle). */
export function sprinkleModel(tp: ToppingDef, lod: number, which = 0, whole = false): BufferGeometry {
  const t = new Tri();
  if (BAGEL_SHAPES.has(tp.shape)) {
    const { pos, nor } = bagelModel(tp, lod, which, whole);
    t.pos.push(...pos);
    t.nor.push(...nor);
    return t.geometry();
  }
  const L = tp.length;
  const T = tp.thickness;
  const sink = T * SINK;
  switch (tp.shape) {
    case 'jimmy':
      if (lod <= 0) capsule(t, L, T / 2, 8, 3, sink);
      else if (lod === 1) prism(t, L, T / 2, 4, sink);
      else tent(t, L, T * 1.15, T * 0.95);
      break;
    case 'quin':
      if (lod <= 0) tablet(t, L / 2, T, 12);
      else if (lod === 1) disc(t, L / 2, T, 8, true);
      else disc(t, L / 2, T, 4, true);
      break;
    case 'bead':
    case 'pearl':
      if (lod < 0) ball(t, L / 2, 28, 16, sink);
      else ball(t, L / 2, 12, 7, sink);
      break;
    case 'bean':
    case 'corn': {
      ball(t, L / 2, lod < 0 ? 28 : 12, lod < 0 ? 16 : 7, 0);
      // drawn in to its own axes, about its middle
      const k = ballAxes(tp);
      for (let i = 0; i < t.pos.length; i += 3) {
        for (let c = 0; c < 3; c++) t.pos[i + c] = (t.pos[i + c] - (c === 2 ? L / 2 : 0)) * k[c] + (c === 2 ? ballOf(tp)[1] : 0);
        [t.nor[i], t.nor[i + 1], t.nor[i + 2]] = norm([t.nor[i] / k[0], t.nor[i + 1] / k[1], t.nor[i + 2] / k[2]]);
      }
      break;
    }
    case 'star':
      if (lod <= 0) star(t, L / 2, T, true);
      else if (lod === 1) star(t, L / 2, T, false);
      else lump(t, L * 0.9, L * 0.9, T * 1.15, 3, 7, false);
      break;
    case 'nut':
      if (lod <= 0) choppedNut(t, L, L * 0.62, T, 8, 11);
      else if (lod === 1) choppedNut(t, L, L * 0.62, T, 5, 11);
      else choppedNut(t, L, L * 0.62, T, 4, 11, false);
      break;
    case 'crystal':
      if (lod <= 0) crystal(t, L * 0.8, L * 0.62, T * 1.25, 6, 29);
      else if (lod === 1) crystal(t, L * 0.8, L * 0.62, T * 1.25, 4, 29);
      else lump(t, L * 0.8, L * 0.62, T * 1.25, 3, 29, true);
      break;
    case 'curl':
      if (lod <= 0) curl(t, L, 0.024, 0.026, 6, 2);
      else if (lod === 1) curl(t, L, 0.027, 0.026, 4, 1);
      else tent(t, L, 0.03, 0.022);
      break;
    case 'leaf':
      flake(t, L / 2, lod <= 0 ? 6 : 5, 5);
      break;
  }
  return t.geometry();
}

/** Shapes that stand in their own sight: a low look at a crumpled leaf takes in the near sides of its folds, and not what lies behind them. */
function foldsOver(shape: ToppingDef['shape']): boolean {
  return shape !== 'jimmy' && shape !== 'quin' && shape !== 'bead' && shape !== 'pearl' && shape !== 'drop' && shape !== 'bean' && shape !== 'corn';
}

/** How much of the triangle at `i` of a model the rest of it leaves in sight, looked at along (dx, dy, dz) from the eye's side: of three points on it, so many thirds. */
function inSight(p: Float32Array, i: number, dx: number, dy: number, dz: number): number {
  let free = 3;
  for (let c = 0; c < 9; c += 3) {
    const ox = 0.2 * (p[i] + p[i + 3] + p[i + 6]) + 0.4 * p[i + c];
    const oy = 0.2 * (p[i + 1] + p[i + 4] + p[i + 7]) + 0.4 * p[i + c + 1];
    const oz = 0.2 * (p[i + 2] + p[i + 5] + p[i + 8]) + 0.4 * p[i + c + 2];
    for (let j = 0; j < p.length; j += 9) {
      if (j === i) continue;
      // (Moeller and Trumbore's test of a ray against a triangle)
      const ux = p[j + 3] - p[j], uy = p[j + 4] - p[j + 1], uz = p[j + 5] - p[j + 2];
      const vx = p[j + 6] - p[j], vy = p[j + 7] - p[j + 1], vz = p[j + 8] - p[j + 2];
      const hx = dy * vz - dz * vy, hy = dz * vx - dx * vz, hz = dx * vy - dy * vx;
      const a = ux * hx + uy * hy + uz * hz;
      if (Math.abs(a) < 1e-12) continue;
      const sx = ox - p[j], sy = oy - p[j + 1], sz = oz - p[j + 2];
      const b = (sx * hx + sy * hy + sz * hz) / a;
      if (b < 0 || b > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux;
      const g = (dx * qx + dy * qy + dz * qz) / a;
      if (g < 0 || b + g > 1) continue;
      if ((vx * qx + vy * qy + vz * qz) / a > 1e-5) {
        free--;
        break;
      }
    }
  }
  return free / 3;
}

interface Face {
  /** Its share of what is seen of the piece. */
  share: number;
  tone: number;
  /** Where it begins in the closest model's list of corners. */
  first: number;
}
const faces = new Map<string, Face[]>();
/** A look from afar: from five degrees up, with others in front of the piece, two and a half deep (about how the ground lies some fifteen to twenty metres off). */
const LOOK_AFAR = Math.PI / 36;
const LOOK_DEEP = 2.5;
/** What the eye sees of a piece from afar, face by face, every way round. */
function facesSeen(tp: ToppingDef, which: number): Face[] {
  const key = `${tp.id}:${which}`;
  let out = faces.get(key);
  if (out) return out;
  out = [];
  const g = sprinkleModel(tp, 0, which);
  const p = g.getAttribute('position').array as Float32Array;
  const n = g.getAttribute('normal').array as Float32Array;
  const outline = ownOutline(tp, which);
  const thin = isThinShape(tp.shape);
  const folded = foldsOver(tp.shape);
  const ce = Math.cos(LOOK_AFAR);
  const se = Math.sin(LOOK_AFAR);
  let all = 0;
  for (let i = 0; i < p.length; i += 9) {
    const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
    const v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    const nx = u[1] * v[2] - u[2] * v[1];
    const ny = u[2] * v[0] - u[0] * v[2];
    const nz = u[0] * v[1] - u[1] * v[0];
    const z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
    if (z < 0) continue;
    let w = 0;
    for (let k = 0; k < 12; k++) {
      const dx = Math.cos(((k + 0.5) / 12) * Math.PI * 2) * ce;
      const dy = Math.sin(((k + 0.5) / 12) * Math.PI * 2) * ce;
      const nd = nx * dx + ny * dy + nz * se;
      if (nd < 0 && !thin) continue;
      w += Math.abs(nd) * (folded ? inSight(p, i, dx, dy, se) : 1);
    }
    w *= Math.exp(-LOOK_DEEP * aboveAt(outline, z));
    const tone = (Math.hypot(n[i], n[i + 1], n[i + 2]) + Math.hypot(n[i + 3], n[i + 4], n[i + 5]) + Math.hypot(n[i + 6], n[i + 7], n[i + 8])) / 3;
    out.push({ share: w, tone, first: i });
    all += w;
  }
  for (const f of out) f.share /= all;
  faces.set(key, out);
  return out;
}

/** How much of a triangle lies below x that way, its corners at a, b and c. */
function shareBelow(x: number, a: number, b: number, c: number): number {
  const lo = Math.min(a, b, c);
  const hi = Math.max(a, b, c);
  if (x <= lo) return 0;
  if (x >= hi) return 1;
  const mid = a + b + c - lo - hi;
  return x < mid ? (x - lo) ** 2 / ((mid - lo) * (hi - lo)) : 1 - (hi - x) ** 2 / ((hi - mid) * (hi - lo));
}

/** How much of the triangle that begins at `first` in the closest model's list of corners a pattern marks. */
function markOn(tp: ToppingDef, p: Float32Array, first: number, pattern: number): number {
  const span = patternSpan(tp);
  // (a mark that ends with the piece takes in what sticks out a little past its end)
  const below = (x: number, k: number): number => (x <= -0.5 ? 0 : x >= 0.5 ? 1 : shareBelow(x, p[first + k] / span, p[first + 3 + k] / span, p[first + 6 + k] / span));
  const { along, across } = PATTERNS[pattern];
  return along ? 1 - below(0, 1) : across.reduce((sum, [a, b]) => sum + below(b, 0) - below(a, 0), 0);
}

/** The colour (linear) of a face of a piece: by its tone, and what is clear shows the glaze it lies on (`ground`) in its deep faces, the more the less colour it has of its own. */
function faceColour(tp: ToppingDef, a: readonly number[], tone: number, ground: readonly number[], out: [number, number, number]): void {
  const c = toned(a, tone, tp.finish.tones);
  const g = (tp.finish.clear * Math.max(0, 1 - tone) * Math.min(a[0], a[1], a[2])) / Math.max(a[0], a[1], a[2], 1e-3);
  for (let k = 0; k < 3; k++) out[k] = c[k] + (ground[k] - c[k]) * g;
}

/**
 * The colour (linear) a piece of this colour comes to over all its faces, as they are seen from afar, on glaze of the colour `ground`; and
 * with a colour-blind pattern's mark on it (pattern.ts), of the colour `mark`, as much of that as covers what is seen: a half is more than
 * half of a nut from the side, and what lies in the arms of a star is hardly seen. `which` of its colours it is counts where each has a model of its own.
 */
export function tonedMean(tp: ToppingDef, a: readonly number[], ground: readonly number[], mark: readonly number[] = a, pattern = 0, which = 0): [number, number, number] {
  const model = which % modelsOf(tp);
  if (tp.finish.tones === 0 && pattern === 0) return [a[0], a[1], a[2]];
  const p = sprinkleModel(tp, 0, model).getAttribute('position').array as Float32Array;
  const out: [number, number, number] = [0, 0, 0];
  const c: [number, number, number] = [0, 0, 0];
  for (const f of facesSeen(tp, model)) {
    const on = markOn(tp, p, f.first, pattern);
    faceColour(tp, a, f.tone, ground, c);
    for (let k = 0; k < 3; k++) out[k] += f.share * (1 - on) * c[k];
    if (on === 0) continue;
    faceColour(tp, mark, f.tone, ground, c);
    for (let k = 0; k < 3; k++) out[k] += f.share * on * c[k];
  }
  return out;
}

const LUM = [0.2126, 0.7152, 0.0722] as const;
const lumOf = (c: readonly number[]): number => LUM[0] * c[0] + LUM[1] * c[1] + LUM[2] * c[2];

/** How bright a face of a tone is against the mean of the whole piece (tonedMean), over the topping's colours, or for one of them (`only`). */
export function toneShare(tp: ToppingDef, tone: number, only = -1): number {
  const ground = groundOf(tp);
  const c: [number, number, number] = [0, 0, 0];
  let face = 0;
  let piece = 0;
  tp.variants.forEach((v, i) => {
    if (only >= 0 && i !== only) return;
    const a = sugared(linearRgb(v.color));
    faceColour(tp, a, tone, ground, c);
    face += lumOf(c);
    piece += lumOf(tonedMean(tp, a, ground, a, 0, i));
  });
  return face / piece;
}

/** How far the faces of a crumpled leaf lie from their mean brightness besides (as a share of it), as each shows another part of the room, the bright or the dark. */
const LEAF_SPREAD = 0.6;
/** One face in so many of a leaf catches the light: few are bright, and most a little duller than the mean. */
const LEAF_LIT = 0.3;

/** The faces of a painted piece: how bright its dull ones and its bright ones are, their mean being 1, and the share of the bright ones. */
export function paintedFaces(tp: ToppingDef): { dull: number; bright: number; share: number } {
  const metal = tp.finish.metal;
  const spread = Math.sqrt(toneSpread(tp) ** 2 + (metal * LEAF_SPREAD) ** 2);
  const share = 0.5 + (LEAF_LIT - 0.5) * metal;
  return { dull: 1 - spread * Math.sqrt(share / (1 - share)), bright: 1 + spread * Math.sqrt((1 - share) / share), share };
}

/** How far the faces of a piece lie from its mean brightness, as seen from afar (root mean square, a share of it): nothing where all are of one tone. */
function toneSpread(tp: ToppingDef): number {
  if (tp.finish.tones === 0) return 0;
  const ground = groundOf(tp);
  const own = tp.variants.map((v) => sugared(linearRgb(v.color)));
  const c: [number, number, number] = [0, 0, 0];
  let sum = 0;
  let of = 0;
  // (where each colour has a model of its own, each has its own faces, and its own brightness to spread about)
  const models = modelsOf(tp);
  if (models > 1) {
    const each = own.map((a, i) => {
      const lum = facesSeen(tp, i % models).map((f) => {
        faceColour(tp, a, f.tone, ground, c);
        return [f.share, lumOf(c)];
      });
      const mean = lum.reduce((s, [w, l]) => s + w * l, 0);
      return Math.sqrt(lum.reduce((s, [w, l]) => s + w * (l / mean - 1) ** 2, 0));
    });
    return each.reduce((s, x) => s + x, 0) / each.length;
  }
  for (const f of facesSeen(tp, 0)) {
    let t = 0;
    for (const a of own) {
      faceColour(tp, a, f.tone, ground, c);
      t += lumOf(c);
    }
    sum += f.share * t;
    of += f.share * t * t;
  }
  return Math.sqrt(Math.max(of - sum * sum, 0)) / sum;
}

/**
 * The extent of a piece's model along its length (x), metres: the colour-blind patterns are laid out on
 * it (src/render/pattern.ts), as they are on the painted piece's 2 (a + b) beyond the instanced range.
 */
export function patternSpan(tp: ToppingDef): number {
  return tp.shape === 'crystal' || tp.shape === 'block' ? tp.length * 0.8 : tp.length;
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
  const b = p.a === 0 || top >= Math.PI * l * l ? Math.sqrt(top / Math.PI + holeOf(tp) ** 2) : (4 * l - Math.sqrt(16 * l * l - 4 * k * top)) / (2 * k);
  // and as tall as makes the pieces it paints in front hide as much of the ground behind as the model does
  // seen 12 degrees up, about where pieces are painted (donut.ts looks toward the eye for pieces within b of a
  // point, over h cot E): h (1.27 a + 2 b) cot E = hides - top
  const a = p.a === 0 ? 0 : l - b;
  const e = FAR_ELEVATIONS.indexOf(12);
  const side = Math.max(0, o.hides[e] - o.top) * Math.tan((12 * Math.PI) / 180);
  return { a, b, h: side / (1.27 * a + 2 * b) };
}

/** The hole a painted piece shows the ground through, metres across half of it: a ring's, less what its rib and its seeds fill of that. */
export function holeOf(tp: ToppingDef): number {
  return tp.shape === 'ring' ? tp.length * 0.28 : 0;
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
    case 'drop':
    case 'crescent':
      return { a: tp.length / 2 - tp.thickness / 2, b: tp.thickness / 2, h: tp.thickness };
    case 'seed':
      return { a: tp.length * 0.25, b: tp.length * 0.25, h: tp.thickness };
    case 'bean':
      return { a: tp.length * 0.1, b: tp.length * 0.4, h: tp.length * 0.76 };
    case 'corn':
      return { a: 0, b: tp.length / 2, h: tp.length * 0.9 };
    case 'ring':
      return { a: 0, b: tp.length * 0.46, h: tp.thickness };
    case 'scale':
      return { a: tp.length * 0.12, b: tp.length * 0.36, h: tp.thickness };
    case 'slice':
      return { a: tp.length * 0.22, b: tp.length * 0.26, h: tp.thickness };
    case 'block':
      return { a: tp.length * 0.05, b: tp.length * 0.35, h: tp.thickness };
  }
}

/**
 * A piece's shadow on the glaze, as the frosting draws it: the piece's outline from above, `foot` as wide where it stands and `top` less
 * at its top, laid along the glaze away from the lamp. It is (`least` + `slope` times the lamp's slope) times as long as the piece is high:
 * longer than the lamp would make it where that stands nearly overhead, shorter where it stands low, as it is what sets a piece down on
 * the glaze and has to be seen. Its edge is `soft` metres wide at the foot and gets wider by `softer` for every metre up the piece.
 */
export const PIECE_SHADOW = { foot: 0.85, top: 0.1, least: 0.35, slope: 0.5, soft: 0.004, softer: 0.16 } as const;

/**
 * Where a piece touches the glaze it holds off the light from all round, whichever way the lamp stands: `most` of it at its foot, less
 * and less as far out as `reach` times its height and `least` metres more. That dark line is what sets a piece down on the glaze.
 */
export const PIECE_TOUCH = { most: 0.5, reach: 0.75, least: 0.006 } as const;
export const touchReach = (h: number): number => PIECE_TOUCH.least + PIECE_TOUCH.reach * h;
/** ... as much as that where its foot is as dark as most pieces' are (FinishDef.foot), less where light gets under it. */
export const touchMost = (tp: ToppingDef): number => PIECE_TOUCH.most * ((1 - tp.finish.foot) / 0.6);

/**
 * The glaze a piece's touch darkens, as if it were all dark there, square metres: the mean where pieces are too small to draw is
 * exp(-n times this), n as many as EVENLY makes of them. (Its fall from the foot is a square; `TOUCH_SEEN` is fitted to pieces strewn as
 * the grid strews them: tests/rules/shade.test.ts.)
 */
const TOUCH_SEEN = 0.98;
export function touchOf(tp: ToppingDef): number {
  const { a, b, h } = paintedShape(tp);
  const w = touchReach(h);
  return touchMost(tp) * TOUCH_SEEN * (((4 * a + 2 * Math.PI * b) * w) / 3 + (Math.PI * w * w) / 6);
}

/** How much glaze a piece's shadow darkens beyond what the piece covers, by its shape: per metre the shadow is long, in half lengths and radii of the piece, and besides, square metres. */
const SHADES: Record<ToppingDef['shape'], readonly [perMetre: number, rim: number]> = {
  jimmy: [1.24, 1.15e-4],
  quin: [1.73, -4.9e-4],
  bead: [1.89, -1.4e-4],
  star: [1.88, -3.5e-4],
  pearl: [1.58, -0.4e-4],
  nut: [1.54, -0.8e-4],
  curl: [1.2, 0.7e-4],
  crystal: [1.52, 0.65e-4],
  leaf: [1.52, -4.8e-4],
  drop: [1.51, -1.55e-4],
  crescent: [1.17, 1.8e-4],
  scale: [1.54, -3e-4],
  bean: [1.74, -0.35e-4],
  ring: [1.72, -7.15e-4],
  corn: [1.73, -1.65e-4],
  seed: [1.56, -1.2e-4],
  slice: [1.57, -3.6e-4],
  block: [1.93, -2.95e-4],
};

/**
 * What the frosting has to know of a piece's shadow (PIECE_SHADOW): how high the piece is for that, metres; and how much glaze its shadow
 * darkens beyond what the piece itself covers, square metres: per metre the shadow is long, and besides. That gives the mean where pieces
 * are too small to draw. (Fitted to pieces strewn as the grid strews them: tests/rules/shade.test.ts.)
 */
export function shadeOf(tp: ToppingDef): { high: number; perMetre: number; rim: number } {
  const { a, b } = paintedShape(tp);
  const T = tp.thickness;
  let high: number;
  switch (tp.shape) {
    case 'quin':
    case 'star':
    case 'ring':
      high = T + 0.45 * b;
      break;
    case 'leaf':
    case 'curl':
      high = 0.022;
      break;
    default:
      high = T;
  }
  const [perMetre, rim] = SHADES[tp.shape];
  return { high, perMetre: perMetre * (a + b), rim };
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

/**
 * How open a piece lies to the light at a height above the glaze (a share of its thickness): dark underneath, where it
 * meets the glaze (`foot`: FinishDef.foot). In the near field's shader (field.ts) and in the far field's table (seenTable).
 */
const CONTACT_UP = 0.72;
export const CONTACT_GLSL = /* glsl */ `
float contactAt(float z, float foot) { return mix(foot, 1.0, smoothstep(0.0, ${CONTACT_UP.toFixed(4)}, z)); }
`;
export function contactAt(z: number, foot: number): number {
  const t = Math.min(1, Math.max(0, z / CONTACT_UP));
  return foot + (1 - foot) * t * t * (3 - 2 * t);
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
 *
 * `foot`: how much of the light reaches where it meets the glaze (contactAt). `folded`: the model can hide parts of itself (foldsOver).
 * `bright`: how bright a face of a tone is against the piece's mean colour, which counts with the contact shading: past many
 * pieces only what stands highest is seen, and on a chopped nut that is the pale cut.
 */
export function seenTable(geo: BufferGeometry, thickness: number, foot: number, thin: boolean, outline: Outline, elevations: number[], depths: number[], folded = false, bright?: (tone: number) => number): Seen[][] {
  const p = geo.getAttribute('position').array as Float32Array;
  const m = geo.getAttribute('normal').array as Float32Array;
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
    // (what is seen of a face goes by where it is turned; how it is lit goes by its corners' normals, which are rounder)
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let tone = 0;
    for (let k = 0; k < 9; k += 3) {
      const l = Math.hypot(m[i + k], m[i + k + 1], m[i + k + 2]) || 1;
      tone += l / 3;
      sx += m[i + k] / l;
      sy += m[i + k + 1] / l;
      sz += m[i + k + 2] / l;
    }
    const sl = Math.hypot(sx, sy, sz) || 1;
    const cz = contactAt(z / thickness, foot) * (bright ? bright(tone) : 1);
    const above = aboveAt(outline, z);
    for (let d = 0; d < D; d++) clear[d] = Math.exp(-depths[d] * above) * area2;
    for (let k = 0; k < turns; k++) {
      const a = ((k + 0.5) / turns) * Math.PI * 2;
      const hx = Math.cos(a);
      const hy = Math.sin(a);
      const out0 = nx * hx + ny * hy;
      const across0 = Math.abs(-sx * hy + sy * hx) / sl;
      for (let e = 0; e < E; e++) {
        let out = (sx * hx + sy * hy) / sl;
        let up = sz / sl;
        let nd = out0 * ce[e] + nz * se[e];
        if (nd < 0 && thin) {
          out = -out;
          up = -up;
          nd = -nd;
        }
        if (nd <= 0) continue;
        if (folded) nd *= inSight(p, i, hx * ce[e], hy * ce[e], se[e]);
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

/**
 * How much more of the ground the pieces of an untouched donut hide than as many thrown down at random, for each of the grid's places
 * that has one: they stand about evenly, one to a place, and not on each other. (Fitted by strewing them, seen from 2 to 34 degrees up:
 * tests/rules/farlook.test.ts.)
 */
export const EVENLY = 0.42;

/** The elevations, degrees, the far field's look of a piece is kept at (seenTable): closer together low down, where it changes most. */
export const FAR_ELEVATIONS = [2, 6, 12, 24, 45, 90];

/** The mean of how a kind's models are seen: each counts as much as another, its tops and its sides by how much of it they are. */
function meanSeen(of: readonly Seen[][][]): Seen[][] {
  return of[0].map((row, e) => row.map((_, d) => {
    const all = of.map((x) => x[e][d]);
    const tops = all.reduce((s, x) => s + x.top, 0);
    const sides = all.length - tops;
    const top = (f: (x: Seen) => number): number => all.reduce((s, x) => s + x.top * f(x), 0) / Math.max(tops, 1e-9);
    const side = (f: (x: Seen) => number): number => all.reduce((s, x) => s + (1 - x.top) * f(x), 0) / Math.max(sides, 1e-9);
    const [to, tu] = [top((x) => x.topOut), top((x) => x.topUp)];
    const [so, sa, su] = [side((x) => x.sideOut), side((x) => x.sideAcross), side((x) => x.sideUp)];
    const tl = Math.hypot(to, tu) || 1;
    const sl = Math.hypot(so, sa, su) || 1;
    return {
      top: tops / all.length,
      topOut: to / tl, topUp: tops > 0 ? tu / tl : 1,
      sideOut: sides > 0 ? so / sl : 1, sideAcross: sa / sl, sideUp: su / sl,
      topContact: tops > 0 ? top((x) => x.topContact) : 1, sideContact: sides > 0 ? side((x) => x.sideContact) : 1,
      topRho: tops > 0 ? top((x) => x.topRho) : 1, sideRho: sides > 0 ? side((x) => x.sideRho) : 1,
    };
  }));
}

/**
 * What the far field needs of a topping's closest model: its outline and the ground it hides at each of
 * FAR_ELEVATIONS (farOutlineOf), and how it is seen at each of FAR_ELEVATIONS past each of FAR_DEPTHS of pieces
 * in front (seenTable).
 */
export function farLookOf(tp: ToppingDef): Outline & { seen: Seen[][] } {
  const o = farOutlineOf(tp);
  const elev = FAR_ELEVATIONS.map((e) => (Math.min(e, 89.9) * Math.PI) / 180);
  const models = modelsOf(tp);
  if (models > 1) return { ...o, seen: meanSeen(Array.from({ length: models }, (_, i) => seenTable(sprinkleModel(tp, -1, i), tp.thickness, tp.finish.foot, false, ownOutline(tp, i), elev, FAR_DEPTHS, foldsOver(tp.shape), (t) => toneShare(tp, t, i)))) };
  return { ...o, seen: seenTable(sprinkleModel(tp, -1), tp.thickness, tp.finish.foot, isThinShape(tp.shape), o, elev, FAR_DEPTHS, foldsOver(tp.shape), tp.finish.tones > 0 ? (t) => toneShare(tp, t) : undefined) };
}
