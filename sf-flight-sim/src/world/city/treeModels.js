// Low-poly tree models (near LOD) for SF's signature trees. Each model is built at a typical size
// in metres (height = MODEL_HEIGHT[species]); instances scale it uniformly to their own height.
// Vertex colours: trunk / foliage, with a per-vertex lightness jitter; foliage normals point out
// of each lump (soft, rounded crowns instead of facets).
import * as THREE from 'three';
import { hash01 } from './geom2d.js';

export const SPECIES = Object.freeze({ CYPRESS: 0, PINE: 1, EUCALYPTUS: 2, OAK: 3, STREET: 4, PALM: 5 });
export const SPECIES_COUNT = 6;

/** Foliage colour per species (sRGB) — shared with the impostor shader. */
export const FOLIAGE = [0x2f4a2a, 0x2d4828, 0x5c6a55, 0x4a5a2f, 0x4f6e33, 0x557030];
export const TRUNK = [0x4a3b2e, 0x4d3a2a, 0xa89a88, 0x4b3f32, 0x5a4a3a, 0x7a6a55];
/** Model height (m); crown radius / height; crown centre height / height (impostors use these). */
export const MODEL_HEIGHT = [18, 22, 34, 11, 9, 14];
export const CROWN = [
  { r: 0.42, c: 0.72, aspect: 0.6 }, // cypress: wide, flat-topped
  { r: 0.3, c: 0.72, aspect: 0.95 }, // pine
  { r: 0.2, c: 0.72, aspect: 1.6 }, // eucalyptus: tall, narrow
  { r: 0.55, c: 0.6, aspect: 0.75 }, // oak: broad dome
  { r: 0.34, c: 0.66, aspect: 1.0 }, // street tree
  { r: 0.36, c: 0.92, aspect: 0.55 }, // palm: star of fronds on a tall trunk
];

const tmpColor = new THREE.Color();

class ModelBuilder {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.idx = [];
  }
  get n() {
    return this.pos.length / 3;
  }
  v(x, y, z, nx, ny, nz, c) {
    this.pos.push(x, y, z);
    const l = Math.hypot(nx, ny, nz) || 1;
    this.nrm.push(nx / l, ny / l, nz / l);
    this.col.push(c.r, c.g, c.b);
    return this.n - 1;
  }
  /** vertical prism (trunk) with `sides` sides from y0 to y1, radius r0 → r1 */
  trunk(x, z, y0, y1, r0, r1, sides, color, lean = [0, 0]) {
    tmpColor.set(color); // Color.set() already converts sRGB hex to linear (ColorManagement)
    const c = tmpColor.clone();
    const base = this.n;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const cx = Math.cos(a);
      const sz = Math.sin(a);
      this.v(x + cx * r0, y0, z + sz * r0, cx, 0.2, sz, c);
      this.v(x + lean[0] + cx * r1, y1, z + lean[1] + sz * r1, cx, 0.2, sz, c);
    }
    for (let k = 0; k < sides; k++) {
      const a = base + 2 * k;
      const b = base + 2 * ((k + 1) % sides);
      this.idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  /** lumpy ellipsoid made from an icosahedron (20 faces) */
  lump(x, y, z, rx, ry, rz, color, seed, flatTop = 0) {
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const p = ico.attributes.position;
    // icosahedron from three is non-indexed: merge by position to share vertices
    const map = new Map();
    const verts = [];
    const tri = [];
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
      let id = map.get(key);
      if (id === undefined) {
        id = verts.length;
        map.set(key, id);
        verts.push([p.getX(i), p.getY(i), p.getZ(i)]);
      }
      tri.push(id);
    }
    ico.dispose();
    const base = this.n;
    tmpColor.set(color); // Color.set() already converts sRGB hex to linear (ColorManagement)
    for (let k = 0; k < verts.length; k++) {
      const [ux, uy, uz] = verts[k];
      const j = 0.78 + 0.44 * hash01(seed * 31 + k, 5);
      let yy = uy * ry * j;
      if (flatTop && uy > 0.3) yy = Math.min(yy, ry * (0.35 + 0.1 * hash01(seed + k, 9)));
      const c = tmpColor.clone().multiplyScalar(0.8 + 0.4 * hash01(seed * 7 + k, 3) + 0.15 * uy);
      // outward lump normal, strongly biased upwards: a canopy is lit like a dome (sky + sun from
      // above, light scattered through the leaves), never like a rock with a black underside
      const nl = Math.hypot(ux / rx, uy / ry, uz / rz) || 1;
      this.v(x + ux * rx * j, y + yy, z + uz * rz * j, ux / rx / nl, uy / ry / nl + 1.1, uz / rz / nl, c);
    }
    for (let t = 0; t < tri.length; t += 3) this.idx.push(base + tri[t], base + tri[t + 1], base + tri[t + 2]);
  }
  /** a palm frond: an arched, double-faced strip from the crown outwards */
  frond(x, y, z, ang, len, droop, width, color, seed) {
    tmpColor.set(color); // Color.set() already converts sRGB hex to linear (ColorManagement)
    const c = tmpColor.clone().multiplyScalar(0.85 + 0.3 * hash01(seed, 4));
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const px = -dz;
    const pz = dx;
    const segs = 3;
    const base = this.n;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const r = len * t;
      const h = y + len * 0.35 * t - droop * t * t;
      const w = width * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) * 0.5;
      const ny = 1;
      this.v(x + dx * r + px * w, h, z + dz * r + pz * w, -dx * 0.3, ny, -dz * 0.3, c);
      this.v(x + dx * r - px * w, h, z + dz * r - pz * w, -dx * 0.3, ny, -dz * 0.3, c);
    }
    for (let s = 0; s < segs; s++) {
      const a = base + 2 * s;
      // both faces (the model material is single-sided)
      this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Builds the near-LOD geometry of a species (real-world metres, base at y = 0). */
export function buildSpeciesGeometry(species) {
  const m = new ModelBuilder();
  const f = FOLIAGE[species];
  const t = TRUNK[species];
  switch (species) {
    case SPECIES.CYPRESS: {
      // wind-swept Monterey cypress: short thick trunk, wide flat-topped layered crown
      m.trunk(0, 0, 0, 9, 0.7, 0.45, 5, t, [0.8, 0.2]);
      m.lump(0.6, 11.5, 0.2, 7.2, 3.8, 6.2, f, 11, 1);
      m.lump(-3.4, 13.4, -1.5, 4.6, 3.0, 4.2, f, 12, 1);
      m.lump(3.2, 14.2, 1.8, 4.2, 2.6, 3.8, f, 13, 1);
      break;
    }
    case SPECIES.PINE: {
      m.trunk(0, 0, 0, 13, 0.55, 0.3, 5, t);
      m.lump(0, 14, 0, 5.8, 4.2, 5.4, f, 21);
      m.lump(1.2, 18.4, -0.6, 4.0, 3.2, 3.8, f, 22);
      break;
    }
    case SPECIES.EUCALYPTUS: {
      // tall straight pale trunk, sparse clumpy crown
      m.trunk(0, 0, 0, 24, 0.55, 0.28, 5, t, [0.6, -0.3]);
      m.lump(0.5, 22.5, -0.2, 4.2, 5.2, 4.0, f, 31);
      m.lump(-1.8, 27.5, 0.9, 3.4, 4.2, 3.2, f, 32);
      m.lump(1.5, 30.2, -0.8, 2.8, 3.4, 2.6, f, 33);
      break;
    }
    case SPECIES.OAK: {
      m.trunk(0, 0, 0, 4.2, 0.5, 0.35, 5, t);
      m.lump(0, 6.6, 0, 6.0, 3.6, 5.6, f, 41);
      m.lump(-2.2, 8.2, 1.4, 3.8, 2.6, 3.6, f, 42);
      break;
    }
    case SPECIES.STREET: {
      m.trunk(0, 0, 0, 3.6, 0.22, 0.16, 4, t);
      m.lump(0, 6.0, 0, 3.1, 3.0, 3.0, f, 51);
      break;
    }
    case SPECIES.PALM: {
      // Canary Island date palm: thick straight trunk, crown of arched fronds
      m.trunk(0, 0, 0, 11.5, 0.5, 0.42, 6, t);
      m.lump(0, 11.8, 0, 1.0, 0.9, 1.0, 0x5d6a2c, 61);
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * Math.PI * 2 + 0.3 * hash01(k, 1);
        m.frond(0, 12.1, 0, a, 5.2 + hash01(k, 2), 3.2 + 1.5 * hash01(k, 3), 1.1, f, k);
      }
      break;
    }
    default:
      m.lump(0, 5, 0, 3, 3, 3, f, 1);
  }
  return m.build();
}
