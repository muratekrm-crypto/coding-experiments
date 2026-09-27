// Geometry kit for the procedural landmarks: accumulates primitives per material key and merges
// them into one mesh per key (draw calls = number of materials used).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createFacadeMaterial } from '../city/material.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Material palette (sRGB hex). `glow` = emissive strength at night (floodlighting). */
export const PALETTE = {
  ggOrange: { color: 0xc0362c, roughness: 0.55, metalness: 0.2, glow: 0.12 },
  ggDark: { color: 0x7e2a22, roughness: 0.7, metalness: 0.2, glow: 0.08 },
  steel: { color: 0x8c969c, roughness: 0.5, metalness: 0.35, glow: 0.02 },
  steelDark: { color: 0x5b6368, roughness: 0.6, metalness: 0.3, glow: 0.0 },
  white: { color: 0xe9e9e4, roughness: 0.45, metalness: 0.1, glow: 0.2 },
  concrete: { color: 0xb3ada1, roughness: 0.95, metalness: 0, glow: 0.04 },
  concreteDark: { color: 0x7f7b73, roughness: 0.95, metalness: 0, glow: 0.0 },
  asphalt: { color: 0x3c3d3f, roughness: 0.9, metalness: 0, glow: 0.0 },
  stone: { color: 0xdcd4c3, roughness: 0.85, metalness: 0, glow: 0.16 },
  ochre: { color: 0xd2aa84, roughness: 0.85, metalness: 0, glow: 0.16 },
  terracotta: { color: 0xb86f4c, roughness: 0.8, metalness: 0, glow: 0.14 },
  roof: { color: 0x6b6d6e, roughness: 0.8, metalness: 0.1, glow: 0 },
  sutroRed: { color: 0xc23a2e, roughness: 0.6, metalness: 0.2, glow: 0.05 },
  sutroWhite: { color: 0xe6e4de, roughness: 0.6, metalness: 0.2, glow: 0.05 },
  grass: { color: 0x3f7f35, roughness: 0.95, metalness: 0, glow: 0.25 },
  dirt: { color: 0xa66a45, roughness: 0.95, metalness: 0, glow: 0.2 },
  seats: { color: 0x2c4a3c, roughness: 0.8, metalness: 0, glow: 0.1 },
  black: { color: 0x1c1c1c, roughness: 0.6, metalness: 0.3, glow: 0 },
  crown: { color: 0xe4e9ec, roughness: 0.35, metalness: 0.2, glow: 0.9 },
  clock: { color: 0xf3ecd8, roughness: 0.6, metalness: 0, glow: 1.6 },
  lantern: { color: 0xfff4d0, roughness: 0.3, metalness: 0, glow: 2.5 },
  brick: { color: 0x9a5b45, roughness: 0.9, metalness: 0, glow: 0.05 },
};

/** Create the landmark materials (one per palette key + the smooth facade material). */
export function createLandmarkMaterials() {
  const mats = {};
  for (const [k, p] of Object.entries(PALETTE)) {
    const m = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.roughness, metalness: p.metalness });
    m.userData.glow = p.glow;
    m.name = `lm-${k}`;
    mats[k] = m;
  }
  mats.facade = createFacadeMaterial({ flat: false });
  mats.facade.userData.glow = 0;
  return mats;
}

function clean(g) {
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'color' && name !== 'binfo') g.deleteAttribute(name);
  }
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/** Matrix placing a unit-ish primitive along a→b (local +Y = a→b). */
function alongMatrix(a, b, sx, sz, lateralHint) {
  _y.subVectors(b, a);
  const len = _y.length();
  _y.divideScalar(len || 1);
  if (lateralHint) _x.copy(lateralHint).addScaledVector(_y, -lateralHint.dot(_y)).normalize();
  else {
    _x.crossVectors(_y, Math.abs(_y.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
  }
  _z.crossVectors(_x, _y).normalize();
  _m.makeBasis(_x, _y, _z);
  _m.scale(_s.set(sx, len, sz));
  _m.setPosition(_v.addVectors(a, b).multiplyScalar(0.5));
  return _m;
}

// unit box template (24 verts with face normals, 36 indices) for the fast box path
const UB = new THREE.BoxGeometry(1, 1, 1);
const UB_POS = UB.attributes.position.array;
const UB_NOR = UB.attributes.normal.array;
const UB_IDX = UB.index.array;
const _nm = new THREE.Matrix3();
const _e = new THREE.Vector3();

export class Kit {
  constructor() {
    this.parts = new Map();
    this.boxes = new Map(); // key -> { pos: number[], nor: number[], idx: number[] }
    this.tris = 0;
  }

  /** Append the unit box transformed by `m` straight into the per-key arrays (no allocations). */
  _appendBox(key, m) {
    let acc = this.boxes.get(key);
    if (!acc) this.boxes.set(key, (acc = { pos: [], nor: [], idx: [] }));
    const base = acc.pos.length / 3;
    const e = m.elements;
    _nm.getNormalMatrix(m);
    const n = _nm.elements;
    for (let i = 0; i < 24; i++) {
      const x = UB_POS[i * 3];
      const y = UB_POS[i * 3 + 1];
      const z = UB_POS[i * 3 + 2];
      acc.pos.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const nx = UB_NOR[i * 3];
      const ny = UB_NOR[i * 3 + 1];
      const nz = UB_NOR[i * 3 + 2];
      _e.set(n[0] * nx + n[3] * ny + n[6] * nz, n[1] * nx + n[4] * ny + n[7] * nz, n[2] * nx + n[5] * ny + n[8] * nz).normalize();
      acc.nor.push(_e.x, _e.y, _e.z);
    }
    const flip = m.determinant() < 0;
    for (let i = 0; i < 36; i += 3) {
      if (flip) acc.idx.push(base + UB_IDX[i], base + UB_IDX[i + 2], base + UB_IDX[i + 1]);
      else acc.idx.push(base + UB_IDX[i], base + UB_IDX[i + 1], base + UB_IDX[i + 2]);
    }
    this.tris += 12;
  }

  add(key, geo, matrix) {
    const g = clean(geo);
    if (matrix) g.applyMatrix4(matrix);
    if (!this.parts.has(key)) this.parts.set(key, []);
    this.parts.get(key).push(g);
    this.tris += g.index.count / 3;
    return g;
  }

  /** Axis-aligned box (optionally yawed about +Y) centred at (x, y, z). */
  box(key, x, y, z, sx, sy, sz, yaw = 0) {
    _q.setFromAxisAngle(UP, yaw);
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    this._appendBox(key, _m);
  }

  /** Box whose local axes are given (x: width dir, y: up dir, z: depth dir), centre c. */
  basisBox(key, c, xAxis, yAxis, zAxis, sx, sy, sz) {
    // keep the basis right-handed (a mirrored box would have inverted, back-face-culled faces)
    _z.copy(zAxis);
    if (_v.crossVectors(xAxis, yAxis).dot(_z) < 0) _z.negate();
    _m.makeBasis(xAxis, yAxis, _z);
    _m.scale(_s.set(sx, sy, sz));
    _m.setPosition(c);
    this._appendBox(key, _m);
  }

  /** Box stretched from a to b with cross-section w x d (lateralHint orients the w side). */
  beam(key, a, b, w, d, lateralHint) {
    this._appendBox(key, alongMatrix(a, b, w, d, lateralHint));
  }

  /** Cylinder / cone from a to b (r0 at a, r1 at b). */
  cyl(key, a, b, r0, r1 = r0, seg = 8) {
    return this.add(key, new THREE.CylinderGeometry(r1, r0, 1, seg, 1, false), alongMatrix(a, b, 1, 1));
  }

  /** Vertical prism from ring [[x, z]...] between y0 and y1 (flat side normals, capped top). */
  prism(key, ring, y0, y1, { top = true } = {}) {
    const n = ring.length;
    const pos = [];
    const nor = [];
    const idx = [];
    // orientation: make signed area negative (outward = (-dz, dx))
    let a2 = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) a2 += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    const r = a2 > 0 ? [...ring].reverse() : ring;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = r[i];
      const [x1, z1] = r[(i + 1) % n];
      let nx = -(z1 - z0);
      let nz = x1 - x0;
      const l = Math.hypot(nx, nz) || 1;
      nx /= l;
      nz /= l;
      const b = pos.length / 3;
      pos.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0);
      for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    if (top) {
      const b = pos.length / 3;
      const contour = r.map(([x, z]) => new THREE.Vector2(x, z));
      for (const [x, z] of r) {
        pos.push(x, y1, z);
        nor.push(0, 1, 0);
      }
      const faces = THREE.ShapeUtils.triangulateShape(contour, []);
      for (const [p, q, s] of faces) {
        const cr = (r[q][0] - r[p][0]) * (r[s][1] - r[p][1]) - (r[q][1] - r[p][1]) * (r[s][0] - r[p][0]);
        if (cr > 0) idx.push(b + p, b + s, b + q);
        else idx.push(b + p, b + q, b + s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return this.add(key, g);
  }

  /**
   * Loft through horizontal sections [{y, ring:[[x,z]...]}] (all rings same length, same start
   * vertex); smooth normals around, optional flat top cap.
   */
  loft(key, sections, { cap = true } = {}) {
    const n = sections[0].ring.length;
    const pos = [];
    const idx = [];
    for (const s of sections) for (const [x, z] of s.ring) pos.push(x, s.y, z);
    const m = sections.length;
    // decide winding once from the first ring
    let a2 = 0;
    const r0 = sections[0].ring;
    for (let i = 0, j = n - 1; i < n; j = i++) a2 += r0[j][0] * r0[i][1] - r0[i][0] * r0[j][1];
    const flip = a2 > 0;
    for (let j = 0; j < m - 1; j++) {
      for (let i = 0; i < n; i++) {
        const i1 = (i + 1) % n;
        const a = j * n + i;
        const b = j * n + i1;
        const c = (j + 1) * n + i1;
        const d = (j + 1) * n + i;
        if (!flip) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(key, g);
    if (cap) {
      const top = sections[m - 1];
      this.prism(key, top.ring, top.y - 0.01, top.y, { top: true });
    }
    return g;
  }

  /** Tube through points (cables); radial segments `seg`. */
  tube(key, points, radius, seg = 6) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const g = new THREE.TubeGeometry(curve, Math.max(2, points.length * 2), radius, seg, false);
    return this.add(key, g);
  }

  /** Merge everything into one Mesh per material key. */
  build(materials, { castShadow = true, receiveShadow = true, name = 'landmark' } = {}) {
    const group = new THREE.Group();
    group.name = name;
    for (const [key, acc] of this.boxes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(acc.nor, 3));
      g.setIndex(acc.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(acc.idx, 1) : new THREE.Uint16BufferAttribute(acc.idx, 1));
      if (!this.parts.has(key)) this.parts.set(key, []);
      this.parts.get(key).push(g);
    }
    this.boxes.clear();
    for (const [key, list] of this.parts) {
      const mat = materials[key];
      if (!mat) {
        console.warn('[landmarks] no material', key);
        continue;
      }
      // all parts of a key must share attribute sets
      const hasColor = list.some((g) => g.attributes.color);
      if (hasColor) {
        for (const g of list) {
          if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
          if (!g.attributes.binfo) g.setAttribute('binfo', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4));
        }
      }
      const merged = mergeGeometries(list, false);
      if (!merged) {
        console.warn('[landmarks] merge failed for', key);
        continue;
      }
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${name}-${key}`;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      for (const g of list) g.dispose();
    }
    this.parts.clear();
    return group;
  }
}

/** Attach constant facade attributes (tint + window info) to a geometry for the facade material. */
export function facadeAttrs(geo, tintHex, style, seed, floorH, colW) {
  const c = new THREE.Color(tintHex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  const inf = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
    inf[i * 4] = style;
    inf[i * 4 + 1] = seed;
    inf[i * 4 + 2] = Math.round(floorH * 10);
    inf[i * 4 + 3] = Math.round(colW * 10);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('binfo', new THREE.Float32BufferAttribute(inf, 4));
  return geo;
}
