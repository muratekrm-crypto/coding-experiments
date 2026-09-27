// Shared helpers for the living-world traffic systems (road vehicles, boats, AI aircraft):
// seeded RNG, procedural coloured-geometry builders, heading->quaternion, spatial grid
// queries against the baked `engine.data.*.grid`, and a water-safe route relaxer for boats.

import * as THREE from 'three';

// ------------------------------------------------------------------ small math
export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); }

/** Deterministic, fast PRNG (mulberry32). Returns a function () -> [0,1). */
export function makeRng(seed) {
  let a = seed >>> 0 || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an index from `weights` (array of numbers) using rng() in [0,1). */
export function weightedIndex(rng, weights) {
  let total = 0;
  for (const w of weights) total += w;
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; }
  return weights.length - 1;
}

/** World-space "right hand side" unit vector (x,z) when facing direction (dx,dz). */
export function rightOf(dx, dz, out) {
  const len = Math.hypot(dx, dz) || 1;
  out.x = -dz / len; out.z = dx / len;
  return out;
}

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const _qy = new THREE.Quaternion(), _qx = new THREE.Quaternion(), _qz = new THREE.Quaternion();
const DEG = Math.PI / 180;

/**
 * Build the world orientation quaternion for a body whose local forward is -Z, right +X, up +Y,
 * from a true heading (deg, 0 = north/-Z, 90 = east/+X), pitch (deg, + nose up) and roll
 * (deg, + right wing/side down). Matches the engine-wide heading convention (geo.js).
 */
export function setHeadingPitchRoll(quat, headingDeg, pitchDeg = 0, rollDeg = 0) {
  _qy.setFromAxisAngle(AY, -headingDeg * DEG);
  _qx.setFromAxisAngle(AX, pitchDeg * DEG);
  _qz.setFromAxisAngle(AZ, -rollDeg * DEG);
  quat.copy(_qy).multiply(_qx).multiply(_qz);
  return quat;
}

// ------------------------------------------------------------------ procedural coloured geometry
function paint(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
export const paintGeometry = paint;

/** A single flat (optionally double-sided via material.side) triangle, e.g. a sail. */
export function flatTriangle(a, b, c, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2));
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  return paint(g, color);
}

/** A flat (double-sided) quad a-b-c-d in order, e.g. a wing or tail surface. */
export function flatQuad(a, b, c, d, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...d]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return paint(g, color);
}

export function coloredBox(w, h, d, color, cx = 0, cy = 0, cz = 0, ry = 0) {
  const g = new THREE.BoxGeometry(Math.max(w, 1e-3), Math.max(h, 1e-3), Math.max(d, 1e-3));
  if (ry) g.rotateY(ry);
  g.translate(cx, cy, cz);
  return paint(g, color);
}

/** axis: 'x' | 'y' | 'z' — the cylinder's axis in local space (default three.js axis is 'y'). */
export function coloredCylinder(rTop, rBottom, height, radial, color, cx = 0, cy = 0, cz = 0, axis = 'y') {
  const g = new THREE.CylinderGeometry(rTop, rBottom, height, radial, 1);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(cx, cy, cz);
  return paint(g, color);
}

export function coloredCone(radius, height, radial, color, cx = 0, cy = 0, cz = 0, axis = 'y') {
  const g = new THREE.ConeGeometry(radius, height, radial, 1);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  else if (axis === 'z') g.rotateX(Math.PI / 2);
  g.translate(cx, cy, cz);
  return paint(g, color);
}

export function coloredSphere(radius, wSeg, hSeg, color, cx = 0, cy = 0, cz = 0, sy = 1) {
  const g = new THREE.SphereGeometry(radius, wSeg, hSeg);
  g.scale(1, sy, 1);
  g.translate(cx, cy, cz);
  return paint(g, color);
}

// ------------------------------------------------------------------ spatial grid (engine.data.*.grid)
/** Call cb(itemIndex) for every entry of a baked CSR grid whose cell overlaps the given bbox. */
export function forEachInGrid(grid, minX, minZ, maxX, maxZ, cb) {
  if (!grid) return;
  const { cellSize, cols, rows, minX: gx0, minZ: gz0, start, items } = grid;
  const cx0 = clamp(Math.floor((minX - gx0) / cellSize), 0, cols - 1);
  const cx1 = clamp(Math.floor((maxX - gx0) / cellSize), 0, cols - 1);
  const cz0 = clamp(Math.floor((minZ - gz0) / cellSize), 0, rows - 1);
  const cz1 = clamp(Math.floor((maxZ - gz0) / cellSize), 0, rows - 1);
  for (let cz = cz0; cz <= cz1; cz++) {
    const rowBase = cz * cols;
    for (let cx = cx0; cx <= cx1; cx++) {
      const idx = rowBase + cx;
      const s = start[idx], e = start[idx + 1];
      for (let k = s; k < e; k++) cb(items[k]);
    }
  }
}

// ------------------------------------------------------------------ water-safe route builder
/**
 * Straight line p0->p1 relaxed away from land using the coastline SDF (+land/-water), so the
 * result is a smooth polyline usable as a boat/ship route between two shore points, without any
 * hand-authored waypoints. Endpoints are kept fixed.
 */
export function buildWaterRoute(sampleSdf, p0, p1, { segments = 28, margin = 45, iterations = 6 } = {}) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    pts.push({ x: lerp(p0.x, p1.x, t), z: lerp(p0.z, p1.z, t) });
  }
  if (typeof sampleSdf === 'function') {
    const e = 35;
    for (let iter = 0; iter < iterations; iter++) {
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const s = sampleSdf(p.x, p.z);
        if (s > -margin) {
          const gx = sampleSdf(p.x + e, p.z) - sampleSdf(p.x - e, p.z);
          const gz = sampleSdf(p.x, p.z + e) - sampleSdf(p.x, p.z - e);
          const glen = Math.hypot(gx, gz) || 1;
          const push = Math.min(180, (s + margin) + 25);
          p.x -= (gx / glen) * push;
          p.z -= (gz / glen) * push;
        }
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      const copy = pts.map((p) => ({ x: p.x, z: p.z }));
      for (let i = 1; i < pts.length - 1; i++) {
        pts[i].x = copy[i - 1].x * 0.25 + copy[i].x * 0.5 + copy[i + 1].x * 0.25;
        pts[i].z = copy[i - 1].z * 0.25 + copy[i].z * 0.5 + copy[i + 1].z * 0.25;
      }
    }
  }
  return pts;
}

/** Cumulative arc length (xz plane) of a polyline of {x,z} points. */
export function arcLengthOf(pts) {
  const cum = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  return { points: pts, cum, total: cum[cum.length - 1] || 0 };
}

/** Sample a {x,z,tx,tz} point at arc length `s` along `pts`/`cum` (clamped), searching from hint segment `seg`. */
export function sampleArcLength(pts, cum, s, seg, out) {
  const n = pts.length;
  s = clamp(s, 0, cum[n - 1]);
  let i = clamp(seg, 0, n - 2);
  while (i < n - 2 && cum[i + 1] < s) i++;
  while (i > 0 && cum[i] > s) i--;
  const segLen = cum[i + 1] - cum[i] || 1e-6;
  const t = (s - cum[i]) / segLen;
  const a = pts[i], b = pts[i + 1];
  out.x = lerp(a.x, b.x, t);
  out.z = lerp(a.z, b.z, t);
  const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  out.tx = (b.x - a.x) / tl;
  out.tz = (b.z - a.z) / tl;
  out.seg = i;
  return out;
}
