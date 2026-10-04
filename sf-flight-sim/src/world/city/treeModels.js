// Low-poly tree species, unit height (scale = tree height in metres), trunk base at the origin.
// Each geometry carries vertex colours (trunk / foliage), smooth "ellipsoid" normals on the crown
// clumps (soft canopies instead of faceted rocks) and a `sway` attribute (0 trunk … 1 crown tips).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SPECIES = Object.freeze({ CYPRESS: 0, EUCALYPTUS: 1, PINE: 2, OAK: 3, STREET: 4, PALM: 5, CONIFER: 6 });
export const SPECIES_COUNT = 7;

/**
 * Typical heights (m) [min, max], colours (sRGB) and the impostor shape:
 * crown = [crown centre y, crown half-width, crown half-height] as fractions of the tree height.
 */
export const SPECIES_INFO = [
  { name: 'monterey-cypress', h: [9, 20], foliage: 0x2f4530, trunk: 0x4a3b2e, crown: [0.66, 0.56, 0.3] },
  { name: 'eucalyptus', h: [20, 38], foliage: 0x5f6f57, trunk: 0xb3a892, crown: [0.72, 0.24, 0.27] },
  { name: 'monterey-pine', h: [14, 28], foliage: 0x2d4030, trunk: 0x4c3a2c, crown: [0.68, 0.36, 0.3] },
  { name: 'coast-live-oak', h: [7, 14], foliage: 0x46532f, trunk: 0x4e4133, crown: [0.6, 0.6, 0.36] },
  { name: 'street-tree', h: [6, 11], foliage: 0x4b6536, trunk: 0x5a4a3a, crown: [0.64, 0.34, 0.33] },
  { name: 'canary-palm', h: [9, 15], foliage: 0x56693a, trunk: 0x7b6a52, crown: [0.9, 0.4, 0.13] },
  { name: 'conifer', h: [18, 40], foliage: 0x23362a, trunk: 0x4a3a2c, crown: [0.55, 0.2, 0.45] },
];

const tmp = new THREE.Color();

/** Adds colour (with a little per-vertex variation) and sway attributes to a non-indexed geometry. */
function finish(g, hex, sway0, sway1) {
  tmp.set(hex); // sRGB hex → linear working colour
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const sway = new Float32Array(n);
  const pos = g.attributes.position.array;
  for (let i = 0; i < n; i++) {
    // keyed on the (rounded) position: coincident corners of neighbouring faces get the same value,
    // so the variation is smooth instead of a faceted per-face patchwork
    const qx = Math.round(pos[3 * i] * 200), qy = Math.round(pos[3 * i + 1] * 200), qz = Math.round(pos[3 * i + 2] * 200);
    const r = Math.abs(Math.sin(qx * 12.9898 + qy * 78.233 + qz * 37.719) * 43758.5453) % 1;
    const v = 0.88 + 0.24 * r;
    col[3 * i] = tmp.r * v;
    col[3 * i + 1] = tmp.g * v;
    col[3 * i + 2] = tmp.b * v;
    sway[i] = sway0 + (sway1 - sway0) * Math.min(1, Math.max(0, pos[3 * i + 1]));
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
  return g;
}

const strip = (g) => {
  const ng = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(ng.attributes)) if (k !== 'position' && k !== 'normal') ng.deleteAttribute(k);
  return ng;
};

function trunk(h, r0, r1, hex) {
  const g = strip(new THREE.CylinderGeometry(r1, r0, h, 5, 1, true));
  g.translate(0, h / 2, 0);
  return finish(g, hex, 0, 0.3);
}

/** Irregular ellipsoid clump with smooth outward normals. */
function blob(x, y, z, sx, sy, sz, hex, detail = 0, rot = 0) {
  const g = strip(new THREE.IcosahedronGeometry(1, detail));
  const p = g.attributes.position;
  const nrm = new Float32Array(p.count * 3);
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < p.count; i++) {
    const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i);
    // deterministic lumps keyed on the unit direction (shared corners stay welded)
    const k = 1 + 0.16 * Math.sin(ux * 7.1 + uy * 5.3 + uz * 3.7 + x * 3.1 + z * 1.7);
    let px = ux * k * sx, py = uy * k * sy, pz = uz * k * sz;
    // ellipsoid normal ∝ (x/sx², y/sy², z/sz²); bias upward a bit (sky-lit canopies)
    let nx = ux / sx, ny = uy / sy + 0.35, nz = uz / sz;
    [px, pz] = [px * c - pz * s, px * s + pz * c];
    [nx, nz] = [nx * c - nz * s, nx * s + nz * c];
    const l = Math.hypot(nx, ny, nz) || 1;
    p.setXYZ(i, px + x, py + y, pz + z);
    nrm[3 * i] = nx / l;
    nrm[3 * i + 1] = ny / l;
    nrm[3 * i + 2] = nz / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return finish(g, hex, 0.6, 1);
}

function cone(y, r, h, hex, seg = 6) {
  const g = strip(new THREE.ConeGeometry(r, h, seg, 1, false));
  g.translate(0, y + h / 2, 0);
  return finish(g, hex, 0.5, 1);
}

function frond(angle, hex) {
  // a drooping blade: 3 quads, flat (double-sided material)
  const pts = [];
  const L = 0.42;
  const segs = 3;
  const w = 0.06;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const xy = (t) => [t * L, -0.25 * t * t * L * 2.2];
    const [x0, y0] = xy(t0);
    const [x1, y1] = xy(t1);
    const w0 = w * (1 - t0 * 0.7);
    const w1 = w * (1 - t1 * 0.7);
    pts.push(x0, y0, -w0, x1, y1, -w1, x1, y1, w1, x0, y0, -w0, x1, y1, w1, x0, y0, w0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.rotateZ(0.35);
  g.rotateY(angle);
  g.translate(0, 0.92, 0);
  g.computeVertexNormals();
  return finish(g, hex, 0.8, 1);
}

/** Builds the unit-height geometry for every species (index = SPECIES value). */
export function createTreeGeometries() {
  const I = SPECIES_INFO;
  const out = [];
  // cypress: wind-sculpted, flat-topped layered crown
  out[0] = mergeGeometries([
    trunk(0.55, 0.05, 0.035, I[0].trunk),
    blob(0, 0.58, 0, 0.44, 0.15, 0.36, I[0].foliage, 0, 0.3),
    blob(0.22, 0.74, 0.05, 0.36, 0.13, 0.3, I[0].foliage, 0, 1.1),
    blob(-0.18, 0.8, -0.08, 0.32, 0.12, 0.28, I[0].foliage, 0, 2.2),
    blob(0.05, 0.9, 0.02, 0.26, 0.1, 0.22, I[0].foliage, 0, 0.7),
  ]);
  // eucalyptus: tall pale trunk, open crown of hanging clumps
  out[1] = mergeGeometries([
    trunk(0.75, 0.03, 0.018, I[1].trunk),
    blob(0, 0.8, 0, 0.17, 0.19, 0.17, I[1].foliage),
    blob(0.11, 0.64, 0.06, 0.13, 0.15, 0.12, I[1].foliage),
    blob(-0.1, 0.68, -0.06, 0.12, 0.16, 0.12, I[1].foliage),
    blob(0.03, 0.93, -0.03, 0.11, 0.08, 0.11, I[1].foliage),
  ]);
  // monterey pine: dark irregular dome
  out[2] = mergeGeometries([
    trunk(0.55, 0.04, 0.028, I[2].trunk),
    blob(0, 0.7, 0, 0.36, 0.25, 0.34, I[2].foliage, 0, 0.4),
    blob(0.16, 0.58, -0.08, 0.22, 0.14, 0.2, I[2].foliage, 0, 1.4),
  ]);
  // coast live oak: short trunk, broad dome
  out[3] = mergeGeometries([trunk(0.35, 0.07, 0.05, I[3].trunk), blob(0, 0.6, 0, 0.6, 0.36, 0.56, I[3].foliage, 1, 0.2)]);
  // street tree: slim trunk, round crown
  out[4] = mergeGeometries([trunk(0.42, 0.035, 0.025, I[4].trunk), blob(0, 0.66, 0, 0.33, 0.33, 0.33, I[4].foliage, 1, 0.9)]);
  // canary island date palm: thick trunk, crown of drooping fronds
  const fronds = [];
  for (let k = 0; k < 9; k++) fronds.push(frond((k / 9) * Math.PI * 2 + 0.2, I[5].foliage));
  const palmTrunk = strip(new THREE.CylinderGeometry(0.06, 0.075, 0.92, 6, 1, true));
  palmTrunk.translate(0, 0.46, 0);
  out[5] = mergeGeometries([finish(palmTrunk, I[5].trunk, 0, 0.4), ...fronds, blob(0, 0.93, 0, 0.09, 0.07, 0.09, I[5].foliage)]);
  // conifer (redwood / fir): stacked cones
  out[6] = mergeGeometries([trunk(0.3, 0.03, 0.02, I[6].trunk), cone(0.12, 0.2, 0.5, I[6].foliage), cone(0.42, 0.15, 0.4, I[6].foliage), cone(0.7, 0.09, 0.3, I[6].foliage)]);
  for (const g of out) g.computeBoundingSphere();
  return out;
}

/** Triangles per species model (for budgets / stats). */
export function treeTriangleCounts(geoms) {
  return geoms.map((g) => (g.index ? g.index.count : g.attributes.position.count) / 3);
}
