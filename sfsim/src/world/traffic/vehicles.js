// I — procedural low-poly vehicle geometries (local frame: +X right, +Y up, −Z forward; metres; y = 0 on the
// road / waterline). Flat-shaded, vertex colours (white parts are tinted by the per-instance colour).
import * as THREE from 'three';

export class GeoBuilder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  /** Convex planar polygon (array of [x,y,z]), oriented so its normal points along `out` ([x,y,z]). */
  face(vs, col, out) {
    const a = vs[0], b = vs[1], c = vs[2];
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (out && nx * out[0] + ny * out[1] + nz * out[2] < 0) { vs = vs.slice().reverse(); nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let i = 1; i < vs.length - 1; i++) {
      for (const v of [vs[0], vs[i], vs[i + 1]]) { this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); }
    }
    return this;
  }
  box(x0, y0, z0, x1, y1, z1, col, skipBottom = true) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    const F = (vs, o) => this.face(vs, typeof col === 'function' ? col(o) : col, o);
    F([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
    F([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
    F([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0]);
    if (!skipBottom) F([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
    F([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
    F([[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1]);
    void cx; void cy; void cz;
    return this;
  }
  /** Prism: side profile [[z,y],...] (convex, any winding) extruded across x ∈ [x0,x1]. colEdge(i) colours edge i→i+1. */
  prismX(profile, x0, x1, colEdge, colCap) {
    const n = profile.length;
    let cz = 0, cy = 0; for (const [z, y] of profile) { cz += z / n; cy += y / n; }
    for (let i = 0; i < n; i++) {
      const [za, ya] = profile[i], [zb, yb] = profile[(i + 1) % n];
      const mz = (za + zb) / 2 - cz, my = (ya + yb) / 2 - cy;
      // outward = perpendicular of the edge, pointing away from the centroid
      let oz = -(yb - ya), oy = zb - za; if (oz * mz + oy * my < 0) { oz = -oz; oy = -oy; }
      this.face([[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], colEdge(i), [0, oy, oz]);
    }
    if (colCap) {
      this.face(profile.map(([z, y]) => [x1, y, z]), colCap, [1, 0, 0]);
      this.face(profile.map(([z, y]) => [x0, y, z]), colCap, [-1, 0, 0]);
    }
    return this;
  }
  /** Prism: plan outline [[x,z],...] (convex) extruded over y ∈ [y0,y1]. */
  prismY(outline, y0, y1, colSide, colTop, colBottom) {
    const n = outline.length; let cx = 0, cz = 0; for (const [x, z] of outline) { cx += x / n; cz += z / n; }
    for (let i = 0; i < n; i++) {
      const [xa, za] = outline[i], [xb, zb] = outline[(i + 1) % n];
      let ox = zb - za, oz = -(xb - xa); if (ox * ((xa + xb) / 2 - cx) + oz * ((za + zb) / 2 - cz) < 0) { ox = -ox; oz = -oz; }
      this.face([[xa, y0, za], [xb, y0, zb], [xb, y1, zb], [xa, y1, za]], typeof colSide === 'function' ? colSide(i) : colSide, [ox, 0, oz]);
    }
    if (colTop) this.face(outline.map(([x, z]) => [x, y1, z]), colTop, [0, 1, 0]);
    if (colBottom) this.face(outline.map(([x, z]) => [x, y0, z]), colBottom, [0, -1, 0]);
    return this;
  }
  /** Double-sided triangle (sails). */
  tri2(a, b, c, col) {
    this.face([a, b, c], col, null);
    this.face([a, c, b], col, null);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}

const WHITE = [1, 1, 1], GLASS = [0.035, 0.04, 0.05], TYRE = [0.025, 0.025, 0.025], DARK = [0.06, 0.06, 0.06];

/** Sedan-like car, 4.6 × 1.82 × 1.45 m (instances scale it into hatchbacks, SUVs, vans). */
export function carGeometry() {
  const g = new GeoBuilder();
  const body = [[-2.3, 0.32], [-2.3, 0.7], [-1.45, 0.9], [1.75, 0.95], [2.3, 0.82], [2.3, 0.32]];
  g.prismX(body, -0.91, 0.91, (i) => (i === 5 ? DARK : WHITE), WHITE);
  const cab = [[-1.4, 0.88], [-0.45, 1.42], [0.95, 1.44], [1.7, 0.92]];
  g.prismX(cab, -0.78, 0.78, (i) => (i === 1 ? WHITE : GLASS), GLASS);
  for (const z of [-1.38, 1.42]) for (const s of [-1, 1]) g.box(s * 0.7, 0, z - 0.32, s * 0.93, 0.64, z + 0.32, TYRE);
  return g.build();
}
export const CAR_LAMPS = [
  { p: [-0.62, 0.66, -2.36], color: [6.5, 6.0, 5.2], size: 0.42, minPx: 1.5, floor: 0.08, exp: 3, dir: [0, 0, -1] },
  { p: [0.62, 0.66, -2.36], color: [6.5, 6.0, 5.2], size: 0.42, minPx: 1.5, floor: 0.08, exp: 3, dir: [0, 0, -1] },
  { p: [-0.66, 0.8, 2.36], color: [2.6, 0.12, 0.05], size: 0.32, minPx: 1.3, floor: 0.25, exp: 2, dir: [0, 0, 1] },
  { p: [0.66, 0.8, 2.36], color: [2.6, 0.12, 0.05], size: 0.32, minPx: 1.3, floor: 0.25, exp: 2, dir: [0, 0, 1] },
];

/** Box truck / bus, 12 m × 2.5 m (instances stretch it into buses and semis). */
export function heavyGeometry() {
  const g = new GeoBuilder();
  const cab = [[-6.0, 0.55], [-6.0, 2.0], [-5.7, 3.05], [-3.6, 3.05], [-3.6, 0.55]];
  g.prismX(cab, -1.25, 1.25, (i) => (i === 1 ? GLASS : WHITE), WHITE);
  g.box(-1.27, 0.95, -3.45, 1.27, 3.9, 6.0, (o) => (o[2] < 0 ? DARK : WHITE));
  g.box(-1.3, 0.55, -3.6, 1.3, 1.0, 6.0, DARK);
  for (const z of [-4.9, 2.6, 4.7]) for (const s of [-1, 1]) g.box(s * 0.95, 0, z - 0.5, s * 1.28, 1.0, z + 0.5, TYRE);
  return g.build();
}
export const HEAVY_LAMPS = [
  { p: [-0.95, 1.0, -6.08], color: [7, 6.5, 5.6], size: 0.5, minPx: 1.6, floor: 0.08, exp: 3, dir: [0, 0, -1] },
  { p: [0.95, 1.0, -6.08], color: [7, 6.5, 5.6], size: 0.5, minPx: 1.6, floor: 0.08, exp: 3, dir: [0, 0, -1] },
  { p: [-1.1, 1.2, 6.08], color: [2.8, 0.12, 0.05], size: 0.4, minPx: 1.3, floor: 0.25, exp: 2, dir: [0, 0, 1] },
  { p: [1.1, 1.2, 6.08], color: [2.8, 0.12, 0.05], size: 0.4, minPx: 1.3, floor: 0.25, exp: 2, dir: [0, 0, 1] },
  { p: [0, 3.95, 6.0], color: [1.2, 0.3, 0.05], size: 0.3, minPx: 0, floor: 0.3, exp: 1, dir: [0, 0, 1] },
];

// ------------------------------------------------------------------------------------------------ boats
const HULL_WHITE = [0.85, 0.86, 0.87], HULL_DARK = [0.05, 0.06, 0.08], ANTIFOUL = [0.35, 0.05, 0.04], DECK = [0.45, 0.43, 0.4];

function hullOutline(L, B, bowFrac = 0.28, sternFrac = 0.92) {
  // plan outline (x, z), bow at −Z: pointed bow, transom stern
  const h = L / 2, pts = [];
  pts.push([0, -h]);
  for (const t of [0.25, 0.55, 0.85]) pts.push([(B / 2) * Math.sin((t * Math.PI) / 2) ** 0.6, -h + bowFrac * L * t]);
  pts.push([B / 2, -h + bowFrac * L], [B / 2, h * sternFrac], [B * 0.42, h]);
  const right = pts.slice(1), left = right.map(([x, z]) => [-x, z]).reverse();
  return [pts[0], ...right, ...left];
}
/** Split a convex-ish symmetric outline into convex quads for prismY (bow fan + body). */
function hullPrism(g, L, B, y0, y1, colSide, colTop) {
  const o = hullOutline(L, B);
  // o = [bow, r1, r2, r3, r4(bowEnd), r5(stern side), r6(transom), l6, l5, l4, l3, l2, l1]
  const n = o.length;
  // outline is convex (monotone widening) → one prism
  g.prismY(o, y0, y1, colSide, colTop, null);
  void n;
}

/** Container ship ~ 300 m (instances scale 0.7–1.0). Stacks of containers in random colours. */
export function containerShipGeometry(seed = 1) {
  const g = new GeoBuilder();
  const L = 300, B = 42;
  hullPrism(g, L, B, -8, 0.5, ANTIFOUL);
  hullPrism(g, L * 0.995, B * 0.99, 0.5, 14, HULL_DARK, DECK);
  // superstructure aft
  g.box(-15, 14, 95, 15, 36, 115, (o) => (o[1] > 0 ? [0.8, 0.8, 0.8] : [0.88, 0.88, 0.86]));
  g.box(-21, 33, 97, 21, 35.5, 104, [0.85, 0.85, 0.84]);           // bridge wings
  g.box(-17.5, 33, 96.5, 17.5, 34.5, 97.2, GLASS);                  // bridge windows band (front face)
  g.box(-3, 36, 108, 3, 44, 113, [0.12, 0.12, 0.12]);               // funnel
  // containers: bays of 12.5 m, rows across, tiers
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const COLS = [[0.55, 0.08, 0.05], [0.07, 0.18, 0.4], [0.75, 0.72, 0.68], [0.1, 0.3, 0.12], [0.6, 0.35, 0.06], [0.35, 0.35, 0.37], [0.5, 0.05, 0.25], [0.08, 0.35, 0.45], [0.7, 0.55, 0.1]];
  for (let bz = -128; bz < 88; bz += 13.2) {
    if (bz > 80) break;
    const width = bz < -110 ? 26 : 38, tiers = 3 + Math.floor(rnd() * 4);
    for (let x = -width / 2; x < width / 2 - 0.1; x += 2.5 * 3) {
      const h = 2.6 * (1 + Math.floor(rnd() * tiers));
      const col = COLS[Math.floor(rnd() * COLS.length)];
      g.box(x, 14, bz, x + 7.4, 14 + h, bz + 12.2, col);
    }
  }
  return g.build();
}

/** Tug ~ 30 m. */
export function tugGeometry() {
  const g = new GeoBuilder();
  hullPrism(g, 30, 11, -3, 0.4, HULL_DARK);
  hullPrism(g, 29.8, 10.9, 0.4, 3, [0.55, 0.07, 0.05], DECK);
  g.box(-3.5, 3, -6, 3.5, 7, 4, (o) => (o[2] < 0 ? GLASS : HULL_WHITE));
  g.box(-2.8, 7, -5, 2.8, 9.5, 0, (o) => (o[1] > 0 ? HULL_WHITE : GLASS));
  g.box(-0.6, 9.5, -2, 0.6, 13, -1.4, DARK);
  return g.build();
}

/** Bay ferry (catamaran) ~ 42 m: two hulls, two-deck white/blue superstructure with window bands. */
export function ferryGeometry() {
  const g = new GeoBuilder();
  for (const x of [-4.2, 4.2]) hullPrism(g, 42, 3.4, -1.8, 1.4, HULL_WHITE);
  g.prismY(hullOutline(41, 11.5), 1.4, 2.6, [0.1, 0.22, 0.45], DECK, HULL_WHITE);
  g.prismY(hullOutline(34, 11), 2.6, 3.4, HULL_WHITE, null, null);
  g.prismY(hullOutline(34, 11), 3.4, 4.9, GLASS, HULL_WHITE, null);
  g.prismY(hullOutline(22, 9.5), 4.9, 5.7, HULL_WHITE, null, null);
  g.prismY(hullOutline(22, 9.5), 5.7, 6.9, GLASS, HULL_WHITE, null);
  g.box(-2.5, 6.9, -6, 2.5, 8.2, -2, (o) => (o[2] < 0 ? GLASS : HULL_WHITE));   // wheelhouse
  g.box(-0.2, 8.2, -4.5, 0.2, 11, -4.1, DARK);                                  // mast
  return g.build();
}

/** Sailboat ~ 11 m: hull, mast, mainsail, jib (sails double-sided). */
export function sailboatGeometry() {
  const g = new GeoBuilder();
  hullPrism(g, 11, 3.6, -0.5, 0.9, HULL_WHITE, [0.7, 0.66, 0.58]);
  g.box(-1.1, 0.9, 0.2, 1.1, 1.5, 3.0, HULL_WHITE);                        // cabin
  g.box(-0.08, 0.9, -0.95, 0.08, 15.5, -0.8, [0.7, 0.7, 0.72]);            // mast
  const SAIL = [0.95, 0.95, 0.93];
  g.tri2([0, 15.2, -0.8], [0, 1.9, -0.8], [0, 1.9, 4.6], SAIL);            // mainsail (boom aft)
  g.tri2([0, 14.2, -0.95], [0, 1.2, -0.95], [0, 1.2, -5.2], SAIL);         // jib to the bow
  return g.build();
}

/** Excursion / small motor boat ~ 14 m (Alcatraz ferry sized up by instance scale, fishing boats). */
export function motorboatGeometry() {
  const g = new GeoBuilder();
  hullPrism(g, 14, 4.2, -0.9, 1.1, HULL_WHITE, DECK);
  g.box(-1.6, 1.1, -2.5, 1.6, 3.0, 2.5, (o) => (o[1] > 0 ? HULL_WHITE : o[2] < 0 ? GLASS : HULL_WHITE));
  return g.build();
}
