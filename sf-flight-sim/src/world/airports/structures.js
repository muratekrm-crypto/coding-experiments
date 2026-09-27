// Airport 3D structures: SFO control tower, approach-light piers over the bay, apron high masts,
// PAPI housings, jet bridges (all merged into ONE vertex-coloured mesh), tower cab glass,
// animated windsocks (instanced) and generic parked airliners at the gates (instanced).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dirFromHeading } from '../../core/geo.js';

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Give a geometry a constant vertex colour and strip it to position/normal/color (non-indexed). */
function colored(geo, rgb) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color(rgb[0], rgb[1], rgb[2]);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Axis-aligned box geometry placed/rotated in world space. */
function box(w, h, d, x, y, z, rotY = 0, rgb = [0.6, 0.6, 0.6]) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(rotY);
  g.translate(x, y, z);
  return colored(g, rgb);
}

/** Box spanning from p0 to p1 (horizontal segment) with given width/height, bottom at y. */
function beam(x0, z0, x1, z1, y, width, height, rgb) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const g = new THREE.BoxGeometry(width, height, len);
  g.rotateY(Math.atan2(x1 - x0, z1 - z0));
  g.translate((x0 + x1) / 2, y + height / 2, (z0 + z1) / 2);
  return colored(g, rgb);
}

// ------------------------------------------------------------------------------------------------
// SFO Air Traffic Control Tower (2016): slender twisting "torch" shaft, flared top, glass cab.
// ------------------------------------------------------------------------------------------------
export const TOWER_HEIGHT = 67.4; // 221 ft to the top of the cab roof

function buildTower(x, z, h0) {
  const parts = [];
  const seg = 40;
  const rings = 26;
  const shaftTop = 50;
  // shaft with twisting elliptical section and a dark glazed slot running up one side
  const pos = [];
  const col = [];
  const idx = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const y = h0 + t * shaftTop;
    const rx = 4.4 + 2.6 * t ** 1.8;
    const rz = 3.6 + 2.0 * t ** 1.8;
    const tw = t * 0.75;
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const lz = Math.sin(a) * rz;
      pos.push(x + lx * Math.cos(tw) - lz * Math.sin(tw), y, z + lx * Math.sin(tw) + lz * Math.cos(tw));
      const slot = Math.abs(Math.sin(a) - 1) < 0.045 || Math.abs(Math.sin(a) + 1) < 0.02;
      const c = slot ? [0.1, 0.13, 0.17] : [0.86, 0.86, 0.84];
      col.push(...c);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < seg; s++) {
      const a = r * (seg + 1) + s;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  let shaft = new THREE.BufferGeometry();
  shaft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shaft.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  shaft.setIndex(idx);
  shaft.computeVertexNormals();
  shaft = shaft.toNonIndexed();
  parts.push(shaft);
  // flare / equipment floors / cab base
  const lathe = (profile, rgb, segs = 24) => {
    const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
    g.translate(x, h0, z);
    return colored(g, rgb);
  };
  parts.push(lathe([[6.9, shaftTop], [8.2, shaftTop + 2.5], [8.9, shaftTop + 5.5], [8.9, shaftTop + 5.6]], [0.82, 0.82, 0.8]));
  parts.push(lathe([[8.9, shaftTop + 5.6], [9.0, shaftTop + 8.2]], [0.2, 0.22, 0.25])); // window band
  parts.push(lathe([[9.0, shaftTop + 8.2], [9.6, shaftTop + 8.6], [9.6, shaftTop + 8.9]], [0.75, 0.75, 0.74]));
  // roof with overhang + mechanical penthouse
  const roofY = shaftTop + 15.6;
  parts.push(lathe([[0.01, roofY + 1.0], [10.6, roofY + 0.4], [10.6, roofY], [9.8, roofY - 0.2]], [0.32, 0.33, 0.35], 12));
  parts.push(lathe([[3.5, roofY + 0.5], [3.5, roofY + 2.0], [0.01, roofY + 2.05]], [0.7, 0.7, 0.7], 8));
  // antennas
  parts.push(box(0.25, 5.5, 0.25, x, h0 + roofY + 4.5, z, 0, [0.85, 0.85, 0.85]));
  parts.push(box(0.12, 3.0, 0.12, x + 2.4, h0 + roofY + 3.2, z + 1.0, 0, [0.85, 0.85, 0.85]));
  parts.push(box(0.12, 2.4, 0.12, x - 2.2, h0 + roofY + 3.0, z - 1.3, 0, [0.85, 0.85, 0.85]));
  // glass cab (separate material)
  const cab = new THREE.CylinderGeometry(9.9, 9.0, roofY - (shaftTop + 8.9), 12, 1, true);
  cab.translate(x, h0 + (roofY + shaftTop + 8.9) / 2, z);
  return {
    opaque: parts,
    glass: cab,
    top: [x, h0 + roofY + 7.3, z],
    beacon: [x + 3.0, h0 + roofY + 2.6, z - 2.0],
    radius: 10.6,
    height: roofY + 7,
  };
}

// ------------------------------------------------------------------------------------------------
// Generic airliner (vertex coloured). Body frame: nose → -Z, up +Y, right wing +X; origin on the
// ground under the fuselage centre. Narrow-body size (≈38 m long, 35 m span).
// ------------------------------------------------------------------------------------------------
function prism(pts, rgb) {
  // pts: 8 corners [x,y,z]: 0-3 top (LE root, TE root, TE tip, LE tip), 4-7 bottom (same order)
  const faces = [
    [0, 1, 2, 3],
    [7, 6, 5, 4],
    [0, 3, 7, 4],
    [1, 5, 6, 2],
    [0, 4, 5, 1],
    [3, 2, 6, 7],
  ];
  const pos = [];
  for (const [a, b, c, d] of faces) pos.push(...pts[a], ...pts[b], ...pts[c], ...pts[a], ...pts[c], ...pts[d]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return colored(g, rgb);
}

function surfacePanel(side, rootX, tipX, rootLE, rootChord, tipLE, tipChord, rootY, tipY, tRoot, tTip, rgb) {
  const s = side;
  const P = (xx, yy, zz) => [xx * s, yy, zz];
  const pts = [
    P(rootX, rootY + tRoot / 2, rootLE),
    P(rootX, rootY + tRoot / 2 * 0.6, rootLE + rootChord),
    P(tipX, tipY + tTip / 2 * 0.6, tipLE + tipChord),
    P(tipX, tipY + tTip / 2, tipLE),
    P(rootX, rootY - tRoot / 2, rootLE),
    P(rootX, rootY - tRoot / 2 * 0.6, rootLE + rootChord),
    P(tipX, tipY - tTip / 2 * 0.6, tipLE + tipChord),
    P(tipX, tipY - tTip / 2, tipLE),
  ];
  if (s < 0) {
    // mirror flips winding: swap order to keep outward normals
    const sw = [3, 2, 1, 0, 7, 6, 5, 4].map((i) => pts[i]);
    return prism(sw, rgb);
  }
  return prism(pts, rgb);
}

export function buildAirlinerGeometry() {
  const parts = [];
  const R = 1.95;
  const yc = 3.05;
  const white = [0.93, 0.94, 0.96];
  const belly = [0.72, 0.76, 0.83];
  const blue = [0.1, 0.22, 0.55];
  const grey = [0.7, 0.72, 0.75];
  const dark = [0.06, 0.07, 0.09];
  // fuselage (lathe-like tube along z with nose/tail shaping)
  const zs = [-19, -18.6, -18, -17.2, -16.2, -15, -13.5, -11, 0, 8, 10.5, 13, 15, 17, 18.3, 19];
  const radial = 16;
  const pos = [];
  const col = [];
  const idx = [];
  zs.forEach((z, i) => {
    let r = R;
    let dy = 0;
    if (z < -13.5) {
      const t = (z + 13.5) / -5.5; // 0 at -13.5 → 1 at nose
      r = R * Math.sqrt(Math.max(0, 1 - t ** 2.2)) + (i === 0 ? 0.05 : 0);
      dy = -0.35 * t;
    } else if (z > 8) {
      const t = (z - 8) / 11;
      r = R * (1 - 0.82 * t ** 1.3);
      dy = 1.25 * t ** 1.5;
    }
    for (let s = 0; s <= radial; s++) {
      const a = (s / radial) * Math.PI * 2;
      const cy = Math.cos(a);
      pos.push(Math.sin(a) * r, yc + dy + cy * r * 1.03, z);
      const c = cy < -0.35 ? belly : white;
      col.push(...c);
    }
  });
  for (let i = 0; i < zs.length - 1; i++) {
    for (let s = 0; s < radial; s++) {
      const a = i * (radial + 1) + s;
      const b = a + radial + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  let fus = new THREE.BufferGeometry();
  fus.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fus.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  fus.setIndex(idx);
  fus.computeVertexNormals();
  parts.push(fus.toNonIndexed());
  // window bands + cockpit windows
  for (const s of [-1, 1]) {
    parts.push(box(0.05, 0.32, 24, s * (R * 1.0 + 0.01), yc + 0.45, -1.2, 0, dark));
    parts.push(box(0.05, 0.45, 1.6, s * 1.2, yc + 0.55, -16.9, s * 0.45, dark));
  }
  parts.push(box(1.7, 0.1, 0.9, 0, yc + 1.25, -15.9, 0, dark));
  // wings, stabilizers, fin
  for (const s of [-1, 1]) {
    parts.push(surfacePanel(s, 1.6, 17.2, -3.2, 7.2, 5.3, 1.6, yc - 1.25, yc - 0.1, 0.55, 0.14, grey));
    parts.push(surfacePanel(s, 0.6, 6.6, 12.8, 4.0, 16.2, 1.5, yc + 1.05, yc + 1.35, 0.25, 0.1, grey));
    // winglet
    parts.push(box(0.12, 1.8, 1.2, s * 17.2, yc + 0.8, 5.9, 0, blue));
    // engines + pylons
    const eng = new THREE.CylinderGeometry(0.98, 0.85, 4.2, 14, 1, false);
    eng.rotateX(Math.PI / 2);
    eng.translate(s * 5.7, yc - 2.0, -4.6);
    parts.push(colored(eng, [0.82, 0.83, 0.86]));
    parts.push(box(1.7, 0.05, 0.05, s * 5.7, yc - 2.0, -6.72, 0, dark));
    const fan = new THREE.CircleGeometry(0.9, 14);
    fan.rotateY(Math.PI);
    fan.translate(s * 5.7, yc - 2.0, -6.71);
    parts.push(colored(fan, dark));
    parts.push(box(0.35, 1.0, 2.6, s * 5.7, yc - 1.25, -3.6, 0, grey));
  }
  // vertical fin (both sides mirrored thickness)
  const fin = [
    [0.18, yc + 1.4, 11.5],
    [0.12, yc + 1.4, 18.5],
    [0.05, yc + 8.8, 19.4],
    [0.07, yc + 8.8, 16.6],
    [-0.18, yc + 1.4, 11.5],
    [-0.12, yc + 1.4, 18.5],
    [-0.05, yc + 8.8, 19.4],
    [-0.07, yc + 8.8, 16.6],
  ];
  // order for prism(): top=+x side, bottom=-x side
  parts.push(prism([fin[0], fin[3], fin[2], fin[1], fin[4], fin[7], fin[6], fin[5]], blue));
  // landing gear (legs + wheels)
  parts.push(box(0.25, yc - 1.3, 0.25, 0, (yc - 1.3) / 2 + 0.3, -15.2, 0, grey));
  parts.push(box(0.5, 0.75, 0.75, 0, 0.38, -15.2, 0, dark));
  for (const s of [-1, 1]) {
    parts.push(box(0.3, yc - 1.1, 0.3, s * 2.9, (yc - 1.1) / 2 + 0.4, 1.6, 0, grey));
    parts.push(box(0.9, 1.1, 1.2, s * 2.9, 0.55, 1.6, 0, dark));
  }
  const g = mergeGeometries(parts, false);
  g.computeBoundingSphere();
  return g;
}

export const AIRCRAFT_SIZES = {
  regional: { scale: 0.8, length: 30.4, span: 27.5, height: 9.5 },
  narrow: { scale: 1.0, length: 38, span: 34.4, height: 12 },
  wide: { scale: 1.65, length: 62.7, span: 56.8, height: 19.5 },
};

// ------------------------------------------------------------------------------------------------
// Windsocks (instanced, bent + fluttering in the vertex shader)
// ------------------------------------------------------------------------------------------------
const SOCK_LEN = 4.6;
const POLE_H = 6.5;

function buildSockGeometry() {
  const parts = [];
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const x0 = (SOCK_LEN * i) / bands;
    const x1 = (SOCK_LEN * (i + 1)) / bands;
    const r0 = 0.5 - 0.27 * (i / bands);
    const r1 = 0.5 - 0.27 * ((i + 1) / bands);
    const g = new THREE.CylinderGeometry(r1, r0, x1 - x0, 14, 2, true);
    g.rotateZ(-Math.PI / 2); // axis along +X, top (r1) at +X
    g.translate((x0 + x1) / 2, 0, 0);
    parts.push(colored(g, i % 2 ? [0.95, 0.95, 0.93] : [1.0, 0.33, 0.05]));
  }
  const ring = new THREE.TorusGeometry(0.5, 0.04, 6, 16);
  ring.rotateY(Math.PI / 2);
  parts.push(colored(ring, [0.2, 0.2, 0.2]));
  return mergeGeometries(parts, false);
}

function createSockMaterial(shared) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.time;
    shader.uniforms.uDroop = shared.sockDroop;
    shader.uniforms.uWind = shared.sockWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uDroop;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  float t = clamp(transformed.x / ${SOCK_LEN.toFixed(2)}, 0.0, 1.0);
  #ifdef USE_INSTANCING
    float seed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11;
  #else
    float seed = 0.0;
  #endif
  float phi = uDroop * (0.55 + 0.45 * t);
  float psi = sin(uTime * (5.0 + 3.0 * uWind) + t * 5.0 + seed) * (0.03 + 0.1 * uWind) * t;
  vec3 p = transformed;
  // collapse the sock a little when the wind is light
  p.yz *= mix(0.55, 1.0, uWind) + (1.0 - mix(0.55, 1.0, uWind)) * (1.0 - t);
  float c = cos(phi), s = sin(phi);
  p = vec3(p.x * c + p.y * s, -p.x * s + p.y * c, p.z);
  float c2 = cos(psi), s2 = sin(psi);
  p = vec3(p.x * c2 - p.z * s2, p.y, p.x * s2 + p.z * c2);
  transformed = p;
}`,
      );
  };
  mat.customProgramCacheKey = () => 'sfsim-windsock';
  return mat;
}

// ------------------------------------------------------------------------------------------------
// Obstacles (spatial grid)
// ------------------------------------------------------------------------------------------------
export class ObstacleGrid {
  constructor(cell = 100) {
    this.cell = cell;
    this.map = new Map();
    this.items = [];
  }

  _key(i, j) {
    return i * 100003 + j;
  }

  /** item: { name, x, z, radius (broadphase), test(x,y,z,r) -> bool } */
  add(item) {
    this.items.push(item);
    const c = this.cell;
    for (let i = Math.floor((item.x - item.radius) / c); i <= Math.floor((item.x + item.radius) / c); i++) {
      for (let j = Math.floor((item.z - item.radius) / c); j <= Math.floor((item.z + item.radius) / c); j++) {
        const k = this._key(i, j);
        if (!this.map.has(k)) this.map.set(k, []);
        this.map.get(k).push(item);
      }
    }
  }

  test(x, y, z, r) {
    const list = this.map.get(this._key(Math.floor(x / this.cell), Math.floor(z / this.cell)));
    if (!list) return null;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      const dx = x - it.x;
      const dz = z - it.z;
      const rr = it.radius + r;
      if (dx * dx + dz * dz > rr * rr) continue;
      if (it.test(x, y, z, r)) return it.hit;
    }
    return null;
  }
}

/** Oriented box obstacle (center cx/cz, heading deg, half extents, y range). */
function orientedBox(name, cx, cz, headingDeg, hl, hw, y0, y1) {
  const f = dirFromHeading(headingDeg);
  return {
    name,
    hit: { name },
    x: cx,
    z: cz,
    radius: Math.hypot(hl, hw),
    test(x, y, z, r) {
      if (y + r < y0 || y - r > y1) return false;
      const dx = x - cx;
      const dz = z - cz;
      const a = dx * f.x + dz * f.z;
      const b = -dx * f.z + dz * f.x;
      const ea = Math.max(Math.abs(a) - hl, 0);
      const eb = Math.max(Math.abs(b) - hw, 0);
      return ea * ea + eb * eb <= r * r;
    },
  };
}

/**
 * Build all structures.
 * @returns {{ group, update(dt, ctx), obstacles: ObstacleGrid, beacon:[x,y,z], towerTop:[x,y,z], counts }}
 */
export function buildStructures({ data, runways, surfaces, shared, tower: towerPos }) {
  const group = new THREE.Group();
  group.name = 'airport-structures';
  const opaque = [];
  const obstacles = new ObstacleGrid(100);
  const sfo = data.SFO;

  // --- tower ------------------------------------------------------------------------------------
  const tw = buildTower(towerPos.x, towerPos.z, sfo.elevation - 0.1);
  opaque.push(...tw.opaque);
  obstacles.add({
    name: 'SFO control tower',
    hit: { name: 'SFO control tower' },
    x: towerPos.x,
    z: towerPos.z,
    radius: tw.radius,
    test: (x, y, z, r) => y - r < sfo.elevation + tw.height && Math.hypot(x - towerPos.x, z - towerPos.z) < (y > sfo.elevation + 50 ? tw.radius : 7) + r,
  });

  // --- approach light piers (catwalk + pile bents every 12 m) + light stands -----------------------
  const pierRgb = [0.42, 0.4, 0.37];
  for (const [name, ap] of Object.entries(data)) {
    const deck = ap.elevation + 0.4;
    for (const line of ap.piers) {
      for (let i = 0; i + 3 < line.length; i += 2) {
        const [x0, z0, x1, z1] = [line[i], line[i + 1], line[i + 2], line[i + 3]];
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.5) continue;
        opaque.push(beam(x0, z0, x1, z1, deck, 1.8, 0.45, pierRgb));
        const nx = -(z1 - z0) / len;
        const nz = (x1 - x0) / len;
        const bents = Math.max(1, Math.round(len / 12));
        for (let k = 0; k <= bents; k++) {
          const px = x0 + ((x1 - x0) * k) / bents;
          const pz = z0 + ((z1 - z0) * k) / bents;
          for (const s of [-0.7, 0.7]) opaque.push(box(0.35, deck + 6, 0.35, px + nx * s, (deck - 6) / 2, pz + nz * s, 0, [0.3, 0.29, 0.27]));
        }
        obstacles.add({
          name: `${name} approach light pier`,
          hit: { name: `${name} approach light pier` },
          x: (x0 + x1) / 2,
          z: (z0 + z1) / 2,
          radius: len / 2 + 5,
          test(x, y, z, r) {
            if (y - r > deck + 2) return false;
            const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / (len * len)));
            // catwalk + the light bars on stanchions beside it
            return Math.hypot(x - (x0 + (x1 - x0) * t), z - (z0 + (z1 - z0) * t)) < 4 + r;
          },
        });
      }
    }
  }
  // ALS barrette stands (only where the ground isn't paved: on the piers / grass)
  for (const r of runways) {
    if (!r.als) continue;
    const surf = surfaces[r.airport];
    const o = { x: -r.dir.x, z: -r.dir.z };
    // ALSF-2: a station every 100 ft to 2,400 ft; MALSR: every 200 ft (barrettes + RAIL flashers)
    const step = r.als === 'ALSF-2' ? 1 : 2;
    for (let k = step; k <= 24; k += step) {
      const d = k * 30.48;
      const x = r.threshold.x + o.x * d;
      const z = r.threshold.z + o.z * d;
      if (surf.sample(x, z)) continue;
      const rot = Math.atan2(r.dir.x, r.dir.z);
      opaque.push(box(4.6, 0.14, 0.14, x, r.elevation + 1.05, z, rot, [0.25, 0.25, 0.25]));
      opaque.push(box(0.16, 1.1, 0.16, x, r.elevation + 0.5, z, rot, [0.25, 0.25, 0.25]));
    }
  }

  // --- PAPI housings ------------------------------------------------------------------------------
  for (const r of runways) {
    if (!r.papi) continue;
    const left = { x: r.dir.z, z: -r.dir.x };
    for (let i = 0; i < 4; i++) {
      const off = (3 - i) * 9;
      opaque.push(box(1.4, 0.7, 0.9, r.papi.x + left.x * off, r.elevation + 0.45, r.papi.z + left.z * off, Math.atan2(r.dir.x, r.dir.z), [0.9, 0.9, 0.88]));
    }
  }

  // --- apron high masts ----------------------------------------------------------------------------
  for (const ap of Object.values(data)) {
    for (let i = 0; i < ap.masts.length; i += 2) {
      const mx = ap.masts[i];
      const mz = ap.masts[i + 1];
      const pole = new THREE.CylinderGeometry(0.22, 0.4, 26, 6);
      pole.translate(mx, ap.elevation + 13, mz);
      opaque.push(colored(pole, [0.62, 0.63, 0.64]));
      const head = new THREE.CylinderGeometry(1.6, 1.6, 0.6, 8);
      head.translate(mx, ap.elevation + 26.8, mz);
      opaque.push(colored(head, [0.35, 0.36, 0.38]));
      obstacles.add({
        name: 'apron light mast',
        hit: { name: 'apron light mast' },
        x: mx,
        z: mz,
        radius: 2,
        test: (x, y, z, r) => y - r < ap.elevation + 27 && Math.hypot(x - mx, z - mz) < 0.6 + r,
      });
    }
  }

  // --- parked airliners + jet bridges ---------------------------------------------------------------
  const stands = sfo.gates.filter((g) => g.occupied);
  const planeGeo = buildAirlinerGeometry();
  const planeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.0 });
  const planes = new THREE.InstancedMesh(planeGeo, planeMat, Math.max(1, stands.length));
  planes.name = 'parked-airliners';
  planes.castShadow = true;
  planes.receiveShadow = true;
  stands.forEach((g, i) => {
    const sz = AIRCRAFT_SIZES[g.type];
    tmpQ.setFromAxisAngle(UP, (-g.heading * Math.PI) / 180);
    tmpS.setScalar(sz.scale);
    tmpP.set(g.x, sfo.elevation, g.z);
    tmpM.compose(tmpP, tmpQ, tmpS);
    planes.setMatrixAt(i, tmpM);
    obstacles.add(orientedBox(`parked ${g.type} airliner`, g.x, g.z, g.heading, sz.length / 2, 2.2 * sz.scale, sfo.elevation, sfo.elevation + sz.height));
    obstacles.add(orientedBox(`parked ${g.type} airliner`, g.x, g.z, g.heading, 3.5 * sz.scale, sz.span / 2, sfo.elevation + 1.2 * sz.scale, sfo.elevation + 4 * sz.scale));
    // jet bridge from the terminal gate to the forward left door
    if (g.gx !== undefined && g.type !== 'regional') {
      const f = dirFromHeading(g.heading);
      const L = { x: f.z, z: -f.x }; // left of the aircraft: left = (f.z, -f.x)
      const noseDist = sz.length / 2;
      const doorX = g.x + f.x * (noseDist - 5.5 * sz.scale) + L.x * (2.4 * sz.scale + 1.2);
      const doorZ = g.z + f.z * (noseDist - 5.5 * sz.scale) + L.z * (2.4 * sz.scale + 1.2);
      const blen = Math.hypot(doorX - g.gx, doorZ - g.gz);
      if (blen > 4 && blen < 45) {
        const sill = sfo.elevation + (g.type === 'wide' ? 4.6 : 3.1);
        opaque.push(beam(g.gx, g.gz, doorX, doorZ, sill, 2.8, 2.9, [0.78, 0.78, 0.76]));
        // support leg (rotunda end)
        const lx = g.gx + (doorX - g.gx) * 0.72;
        const lz = g.gz + (doorZ - g.gz) * 0.72;
        opaque.push(box(0.6, sill - sfo.elevation, 1.8, lx, (sill + sfo.elevation) / 2, lz, Math.atan2(doorX - g.gx, doorZ - g.gz), [0.35, 0.35, 0.36]));
        opaque.push(box(3.6, 3.3, 3.6, g.gx, sill + 1.4, g.gz, Math.atan2(doorX - g.gx, doorZ - g.gz), [0.72, 0.72, 0.7]));
      }
    }
  });
  planes.instanceMatrix.needsUpdate = true;
  planes.computeBoundingSphere();

  // --- windsocks: near each runway end's touchdown zone, off the pavement ---------------------------
  const sockSites = [];
  const sockEnds = { SFO: ['28R', '28L', '1R', '10L', '19L'], OAK: ['30', '12'] };
  for (const r of runways) {
    if (!sockEnds[r.airport]?.includes(r.id)) continue;
    const surf = surfaces[r.airport];
    const left = { x: r.dir.z, z: -r.dir.x };
    let site = null;
    for (const off of [55, 70, 90, 45, 120, -55, -75]) {
      for (const along of [260, 330, 200, 400]) {
        const x = r.threshold.x + r.dir.x * along + left.x * (r.widthM / 2 + Math.abs(off)) * Math.sign(off);
        const z = r.threshold.z + r.dir.z * along + left.z * (r.widthM / 2 + Math.abs(off)) * Math.sign(off);
        let clear = true;
        for (let a = 0; a < 6 && clear; a++) {
          const ang = (a / 6) * Math.PI * 2;
          if (surf.sample(x + Math.cos(ang) * 12, z + Math.sin(ang) * 12)) clear = false;
        }
        if (clear) {
          site = { x, z, y: r.elevation };
          break;
        }
      }
      if (site) break;
    }
    if (site) sockSites.push(site);
  }
  for (const s of sockSites) {
    const pole = new THREE.CylinderGeometry(0.07, 0.1, POLE_H, 6);
    pole.translate(s.x, s.y + POLE_H / 2, s.z);
    opaque.push(colored(pole, [0.85, 0.85, 0.85]));
    // small lit ring at the base (the triangle/segmented circle is omitted)
    opaque.push(box(1.2, 0.3, 1.2, s.x, s.y + 0.15, s.z, 0, [0.9, 0.9, 0.9]));
  }
  const socks = new THREE.InstancedMesh(buildSockGeometry(), createSockMaterial(shared), Math.max(1, sockSites.length));
  socks.name = 'windsocks';
  socks.castShadow = true;
  socks.count = sockSites.length;
  socks.frustumCulled = false;

  // --- merged opaque mesh + tower glass ------------------------------------------------------------
  const merged = mergeGeometries(opaque, false);
  merged.computeBoundingSphere();
  const structMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  const structs = new THREE.Mesh(merged, structMat);
  structs.name = 'airport-structures-merged';
  structs.castShadow = true;
  structs.receiveShadow = true;

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1d3440,
    roughness: 0.08,
    metalness: 0.85,
    emissive: new THREE.Color(0x3a6a70),
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });
  const glass = new THREE.Mesh(tw.glass, glassMat);
  glass.name = 'tower-cab-glass';

  group.add(structs, glass, planes, socks);

  let lastWindKey = '';
  return {
    group,
    obstacles,
    beacon: tw.beacon,
    towerTop: tw.top,
    /** controller eye position inside the cab (for a 'tower' camera) */
    towerCab: { x: towerPos.x, y: sfo.elevation + 50 + 12.5, z: towerPos.z },
    sockSites,
    planeCount: stands.length,
    update(dt, ctx) {
      const night = shared.night.value;
      glassMat.emissiveIntensity = 0.15 + night * 1.4;
      const wind = ctx.settings?.wind ?? { speedKt: 0, fromDeg: 0 };
      const key = `${wind.speedKt}|${wind.fromDeg}`;
      const s = Math.max(0, Math.min(1, (wind.speedKt ?? 0) / 15));
      shared.sockWind.value = s;
      shared.sockDroop.value = ((1 - s) ** 1.3) * 1.35 + 0.04;
      if (key !== lastWindKey) {
        lastWindKey = key;
        // the sock streams DOWNWIND: +X local → heading fromDeg + 180
        const yaw = ((90 - (wind.fromDeg + 180)) * Math.PI) / 180;
        tmpQ.setFromAxisAngle(UP, yaw);
        tmpS.setScalar(1);
        sockSites.forEach((site, i) => {
          tmpP.set(site.x, site.y + POLE_H - 0.1, site.z);
          tmpM.compose(tmpP, tmpQ, tmpS);
          socks.setMatrixAt(i, tmpM);
        });
        socks.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
