// Shared geometry helpers for the airport module (Agent F).
// Ground-plane rectangle/quad builders + a small triangle-soup accumulator used to merge
// many small paint/pavement pieces into a handful of draw calls.

import * as THREE from 'three';

/** Pilot's-left direction of travel (dx,dz) -> {x,z} (unit if input is unit). */
export function leftOf(dx, dz) { return { x: dz, z: -dx }; }
/** Pilot's-right direction of travel (dx,dz) -> {x,z}. */
export function rightOf(dx, dz) { return { x: -dz, z: dx }; }

export function add2(a, b, s = 1) { return { x: a.x + b.x * s, z: a.z + b.z * s }; }
export function len2(dx, dz) { return Math.hypot(dx, dz); }

/** Accumulates a triangle soup (position/normal/uv/color) for one merged BufferGeometry. */
export class Mesh2 {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.col = []; this.idx = []; }
  get vcount() { return this.pos.length / 3; }
  vert(x, y, z, nx, ny, nz, u, v, r = 1, g = 1, b = 1) {
    this.pos.push(x, y, z); this.nrm.push(nx, ny, nz); this.uv.push(u, v); this.col.push(r, g, b);
    return this.vcount - 1;
  }
  tri(a, b, c) { this.idx.push(a, b, c); }
  /** Adds a quad from 4 corners wound CCW as seen from above (p0..p3 arrays [x,y,z]). */
  quad(p0, p1, p2, p3, { color = [1, 1, 1], uv = [[0, 0], [1, 0], [1, 1], [0, 1]], normal = [0, 1, 0] } = {}) {
    const n = normal;
    const a = this.vert(p0[0], p0[1], p0[2], n[0], n[1], n[2], uv[0][0], uv[0][1], ...color);
    const b = this.vert(p1[0], p1[1], p1[2], n[0], n[1], n[2], uv[1][0], uv[1][1], ...color);
    const c = this.vert(p2[0], p2[1], p2[2], n[0], n[1], n[2], uv[2][0], uv[2][1], ...color);
    const d = this.vert(p3[0], p3[1], p3[2], n[0], n[1], n[2], uv[3][0], uv[3][1], ...color);
    this.tri(a, b, c); this.tri(a, c, d);
  }
  /** Adds a flat triangle fan for an arbitrary (already CCW-from-above) polygon of [x,z] pairs. */
  fanXZ(poly, y, color = [1, 1, 1]) {
    if (poly.length < 3) return;
    const base = this.vcount;
    for (const [x, z] of poly) this.vert(x, y, z, 0, 1, 0, x * 0.1, z * 0.1, ...color);
    for (let i = 1; i < poly.length - 1; i++) this.tri(base, base + i, base + i + 1);
  }
  isEmpty() { return this.idx.length === 0; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/**
 * A rectangle on the ground: center (cx,cz), forward unit dir (fx,fz) is the LENGTH axis,
 * leftOf(dir) is the WIDTH axis. Returns 4 corners [back-right, fwd-right, fwd-left, back-left]
 * wound so Mesh2.quad() produces an upward (+Y) normal.
 */
export function rectCorners(cx, cz, fx, fz, length, width, y) {
  const l = leftOf(fx, fz);
  const hl = length / 2, hw = width / 2;
  const p = (s, w) => [cx + fx * s * hl + l.x * w * hw, y, cz + fz * s * hl + l.z * w * hw];
  return [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)];
}

export function addRect(mesh, cx, cz, fx, fz, length, width, y, color) {
  const c = rectCorners(cx, cz, fx, fz, length, width, y);
  mesh.quad(c[0], c[1], c[2], c[3], { color });
}

/**
 * A "reading" quad for glyph decals: up (fx,fz) is the character's up direction (away from an
 * approaching viewer), right = rightOf(up) is the reading-left-to-right direction. Correct winding
 * (+Y normal) AND correct (non-mirrored) uv mapping — do not reuse rectCorners for text.
 */
export function addGlyphQuad(mesh, cx, cz, fx, fz, h, w, y, uvRect) {
  const r = rightOf(fx, fz);
  const hh = h / 2, hw = w / 2;
  const p = (su, sr) => [cx + fx * su * hh + r.x * sr * hw, y, cz + fz * su * hh + r.z * sr * hw];
  const bl = p(-1, -1), br = p(-1, 1), tr = p(1, 1), tl = p(1, -1);
  const { u0, v0, u1, v1 } = uvRect;
  mesh.quad(bl, br, tr, tl, { uv: [[u0, v1], [u1, v1], [u1, v0], [u0, v0]] });
}

/** 2D polygon (CW or CCW) for a runway/taxiway-segment rectangle, for world.addSurface / pointInPolygon. */
export function rectPoly2D(ax, az, bx, bz, width) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
  const fx = dx / len, fz = dz / len;
  const l = leftOf(fx, fz); const hw = width / 2;
  return [
    [ax + l.x * hw, az + l.z * hw], [bx + l.x * hw, bz + l.z * hw],
    [bx - l.x * hw, bz - l.z * hw], [ax - l.x * hw, az - l.z * hw],
  ];
}

/** Triangulate a simple (possibly concave) [x,z] polygon into a flat Mesh2 patch at height y. */
export function addPolygon(mesh, poly, y, color = [1, 1, 1], uvScale = 0.05) {
  if (poly.length < 3) return;
  let area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += (poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]);
  const ccw = area > 0; // shoelace w/ (x,z): positive => CCW seen from +Y looking down with x-right,z-down
  const contour = (ccw ? poly : poly.slice().reverse()).map(([x, z]) => new THREE.Vector2(x, z));
  let faces;
  try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch { faces = null; }
  const base = mesh.vcount;
  for (const p of contour) mesh.vert(p.x, y, p.y, 0, 1, 0, p.x * uvScale, p.y * uvScale, ...color);
  if (faces && faces.length) {
    for (const f of faces) mesh.tri(base + f[0], base + f[1], base + f[2]);
  } else { // fan fallback (fine for convex-ish shapes)
    for (let i = 1; i < contour.length - 1; i++) mesh.tri(base, base + i, base + i + 1);
  }
}

export function distToSegment2D(px, pz, ax, az, bx, bz) {
  const abx = bx - ax, abz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz || 1)));
  const cx = ax + abx * t, cz = az + abz * t;
  return Math.hypot(px - cx, pz - cz);
}
