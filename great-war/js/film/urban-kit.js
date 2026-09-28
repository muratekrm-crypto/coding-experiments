// Geometry batching for procedural architecture.
// A Batch collects boxes, quads, prisms and arbitrary geometry into one vertex-coloured
// mesh per material role, so a whole street (hundreds of windows, cornices, railings)
// costs a couple of dozen draw calls. Everything is emitted through a transform stack.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { windowAtlas, railingMaterial } from "./urban-tex.js";

// ---------------------------------------------------------------- material roles
// Each role is one ink material with vertex colours (colour comes from the geometry).
const ROLES = {
  plaster: { pattern: "plaster", roughness: 0.92, paint: 0.3, grime: 0.35 },
  ashlar: { pattern: "stone", patScale: 1.0, roughness: 0.9, paint: 0.22, grime: 0.3 },
  rustic: { pattern: "stone", patScale: 0.62, roughness: 0.92, paint: 0.25, grime: 0.45 },
  rubble: { pattern: "stone", patScale: 1.7, roughness: 0.95, paint: 0.4, grime: 0.4 },
  brick: { pattern: "bricks", patScale: 1.0, roughness: 0.92, paint: 0.25, grime: 0.35 },
  boards: { pattern: "planks", patScale: 1.0, roughness: 0.85, paint: 0.35, grime: 0.3, lineW: 0.7 },
  mud: { pattern: "plaster", patScale: 0.7, roughness: 1.0, paint: 0.45, grime: 0.4 },
  trim: { roughness: 0.82, paint: 0.12, lineW: 0.85 },
  stone: { pattern: "plaster", patScale: 2.0, roughness: 0.9, paint: 0.2, grime: 0.25 },
  tile: { pattern: "planks", patScale: 1.25, roughness: 0.8, paint: 0.35, lineW: 0.6 },
  slate: { pattern: "tiles", patScale: 2.6, roughness: 0.7, paint: 0.25, lineW: 0.5 },
  zinc: { roughness: 0.5, metalness: 0.35, paint: 0.2, lineW: 0.6 },
  lead: { roughness: 0.4, metalness: 0.45, paint: 0.15, lineW: 0.7 },
  gilt: { roughness: 0.28, metalness: 0.85, paint: 0.1, lineW: 0.7 },
  glass: { roughness: 0.1, metalness: 0.5, hatch: 0.6, hatchAmt: 0.6, paint: 0.0, lineW: 0.5 },
  wood: { pattern: "planks", patScale: 2.2, roughness: 0.65, paint: 0.2, lineW: 0.6 },
  panel: { pattern: "panels", patScale: 1.9, roughness: 0.6, paint: 0.15, lineW: 0.6 },
  iron: { roughness: 0.42, metalness: 0.6, paint: 0.05, lineW: 0.55 },
  canvas: { roughness: 0.95, paint: 0.15, lineW: 0.7, side: THREE.DoubleSide },
  cobble: { pattern: "stone", patScale: 4.2, roughness: 0.78, paint: 0.3, hatch: 1.2, lineW: 0.5 },
  setts: { pattern: "stone", patScale: 2.6, roughness: 0.8, paint: 0.25, lineW: 0.5 },
  flags: { pattern: "tiles", patScale: 1.1, roughness: 0.85, paint: 0.25, lineW: 0.5 },
  earth: { pattern: "plaster", patScale: 0.5, roughness: 1.0, paint: 0.4, hatch: 0.9 },
  foliage: { roughness: 0.95, paint: 0.4, hatch: 1.4, lineW: 0.6 },
  bark: { roughness: 0.95, paint: 0.2, lineW: 0.6 },
  cloth: { roughness: 0.95, paint: 0.2, lineW: 0.7, side: THREE.DoubleSide },
  paper: { roughness: 0.9, paint: 0.2, lineW: 0.4 },
};
const roleMats = new Map();
export function roleMaterial(role, wet = 0) {
  const key = role + (wet ? ":wet" + wet : "");
  if (roleMats.has(key)) return roleMats.get(key);
  const spec = ROLES[role] || ROLES.plaster;
  const o = { name: "u_" + key, color: 0xffffff, vertexColors: true, ...spec };
  if (wet) { o.roughness = Math.max(0.12, (o.roughness ?? 0.8) * (1 - 0.7 * wet)); o.metalness = Math.max(o.metalness ?? 0, 0.25 * wet); }
  const m = inkMaterial(o);
  roleMats.set(key, m);
  return m;
}
// Emissive roles (lit windows, lamp glass, shop windows at night): unlit, vertex coloured.
const glowMats = new Map();
export function glowRole(intensity = 2) {
  const k = intensity.toFixed(2);
  if (glowMats.has(k)) return glowMats.get(k);
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(intensity, intensity, intensity), vertexColors: true, toneMapped: false, fog: true });
  glowMats.set(k, m);
  return m;
}

// ---------------------------------------------------------------- colours
const colCache = new Map();
export function col(hex) {
  if (hex && hex.isColor) return hex;
  let c = colCache.get(hex);
  if (!c) { c = new THREE.Color(hex); colCache.set(hex, c); }
  return c;
}
// shade a hex colour by factor f (1 = same), returns a linear THREE.Color
export function shade(hex, f) { return col(hex).clone().multiplyScalar(f); }
export function mix(a, b, t) { return col(a).clone().lerp(col(b), t); }

// ---------------------------------------------------------------- batch
const FACES = [
  // normal, u (right), v (up) — u × v = n
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
export const SKIP = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32 };
const _m4 = new THREE.Matrix4();

class Bucket {
  constructor(uv, ao) { this.p = []; this.n = []; this.c = []; this.i = []; this.uv = uv ? [] : null; this.nv = 0; this.ao = ao; }
}

export class Batch {
  constructor() {
    this.buckets = new Map();
    this.m = new THREE.Matrix4();
    this.nm = new THREE.Matrix3();
    this.stack = [];
    this.tris = 0;
    // baked occlusion: faces looking down (soffits, undersides) and surfaces recessed behind the
    // current facade plane (reveals, doorways) are darkened in the vertex colours
    this.aoDown = 0.5;
    this.grow = 0; // grow boxes in x/y by this much (closes T-junction cracks between wall pieces)
    this.aoRecess = 0.45;
    this.facadeInv = null;
  }
  bucket(key, uv = false) {
    let b = this.buckets.get(key);
    if (!b) { b = new Bucket(uv || key.startsWith("uv:"), !(key.startsWith("glow") || key.startsWith("uv:") || key === "glass")); this.buckets.set(key, b); }
    return b;
  }
  // mark the current transform as a facade plane (z = 0, facing +z) for recess occlusion
  setFacade(on = true) { this.facadeInv = on ? this.m.clone().invert().elements : null; return this; }
  // -------- transform stack
  save() { this.stack.push(this.m.clone()); return this; }
  restore() { this.m.copy(this.stack.pop()); this.nm.getNormalMatrix(this.m); return this; }
  translate(x, y, z) { this.m.multiply(_m4.makeTranslation(x, y, z)); this.nm.getNormalMatrix(this.m); return this; }
  rotateY(a) { if (a) { this.m.multiply(_m4.makeRotationY(a)); this.nm.getNormalMatrix(this.m); } return this; }
  rotateX(a) { if (a) { this.m.multiply(_m4.makeRotationX(a)); this.nm.getNormalMatrix(this.m); } return this; }
  rotateZ(a) { if (a) { this.m.multiply(_m4.makeRotationZ(a)); this.nm.getNormalMatrix(this.m); } return this; }
  scale(x, y, z) { this.m.multiply(_m4.makeScale(x, y, z)); this.nm.getNormalMatrix(this.m); return this; }
  apply(mat4) { this.m.multiply(mat4); this.nm.getNormalMatrix(this.m); return this; }
  // world position of a local point under the current transform
  point(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }

  // -------- low level
  vert(b, x, y, z, nx, ny, nz, c, u = 0, v = 0) {
    const e = this.m.elements, m = this.nm.elements;
    const px = e[0] * x + e[4] * y + e[8] * z + e[12], py = e[1] * x + e[5] * y + e[9] * z + e[13], pz = e[2] * x + e[6] * y + e[10] * z + e[14];
    b.p.push(px, py, pz);
    let X = m[0] * nx + m[3] * ny + m[6] * nz, Y = m[1] * nx + m[4] * ny + m[7] * nz, Z = m[2] * nx + m[5] * ny + m[8] * nz;
    const l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
    X /= l; Y /= l; Z /= l;
    b.n.push(X, Y, Z);
    let f = 1;
    if (b.ao) {
      if (Y < -0.5) f *= 1 - (1 - this.aoDown) * Math.min(1, (-Y - 0.5) * 3);
      const fi = this.facadeInv;
      if (fi) {
        const zf = fi[2] * px + fi[6] * py + fi[10] * pz + fi[14];
        if (zf < -0.01 && zf > -1.2) { const u = Math.min(1, -zf / 0.4); f *= 1 - this.aoRecess * u * u * (3 - 2 * u); }
      }
    }
    b.c.push(c.r * f, c.g * f, c.b * f);
    if (b.uv) b.uv.push(u, v);
    return b.nv++;
  }
  // quad from centre and two half-axis vectors (u right, v up); front face = u × v
  face(key, cx, cy, cz, ux, uy, uz, vx, vy, vz, color, uvRect) {
    const b = this.bucket(key);
    const c = col(color);
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    const [u0, v0, u1, v1] = uvRect || [0, 0, 1, 1];
    const a = this.vert(b, cx - ux - vx, cy - uy - vy, cz - uz - vz, nx, ny, nz, c, u0, v0);
    this.vert(b, cx + ux - vx, cy + uy - vy, cz + uz - vz, nx, ny, nz, c, u1, v0);
    this.vert(b, cx + ux + vx, cy + uy + vy, cz + uz + vz, nx, ny, nz, c, u1, v1);
    this.vert(b, cx - ux + vx, cy - uy + vy, cz - uz + vz, nx, ny, nz, c, u0, v1);
    b.i.push(a, a + 1, a + 2, a, a + 2, a + 3);
    this.tris += 2;
  }
  // arbitrary planar quad a,b,c,d (counter-clockwise seen from the front)
  quad(key, a, b2, c2, d, color, uvs) {
    const b = this.bucket(key);
    const c = col(color);
    const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    const q = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const i0 = this.vert(b, a[0], a[1], a[2], nx, ny, nz, c, q[0][0], q[0][1]);
    this.vert(b, b2[0], b2[1], b2[2], nx, ny, nz, c, q[1][0], q[1][1]);
    this.vert(b, c2[0], c2[1], c2[2], nx, ny, nz, c, q[2][0], q[2][1]);
    this.vert(b, d[0], d[1], d[2], nx, ny, nz, c, q[3][0], q[3][1]);
    b.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    this.tris += 2;
  }
  tri(key, a, b2, c2, color) {
    const b = this.bucket(key);
    const c = col(color);
    const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2];
    const vx = c2[0] - a[0], vy = c2[1] - a[1], vz = c2[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    const i0 = this.vert(b, a[0], a[1], a[2], nx, ny, nz, c);
    this.vert(b, b2[0], b2[1], b2[2], nx, ny, nz, c);
    this.vert(b, c2[0], c2[1], c2[2], nx, ny, nz, c);
    b.i.push(i0, i0 + 1, i0 + 2);
    this.tris += 1;
  }
  // axis-aligned box (in the current frame) centred at (cx,cy,cz); skip = bitmask of SKIP faces
  box(key, cx, cy, cz, w, h, d, color, skip = 0) {
    if (w <= 0 || h <= 0 || d <= 0) return;
    if (this.grow) { w += this.grow * 2; h += this.grow * 2; }
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const half = [hw, hh, hd];
    for (let f = 0; f < 6; f++) {
      if (skip & (1 << f)) continue;
      const [n, u, v] = FACES[f];
      // face centre = c + n * half; u,v scaled by the half extents along their axes
      const su = Math.abs(u[0]) * hw + Math.abs(u[1]) * hh + Math.abs(u[2]) * hd;
      const sv = Math.abs(v[0]) * hw + Math.abs(v[1]) * hh + Math.abs(v[2]) * hd;
      const sn = Math.abs(n[0]) * half[0] + Math.abs(n[1]) * half[1] + Math.abs(n[2]) * half[2];
      this.face(key, cx + n[0] * sn, cy + n[1] * sn, cz + n[2] * sn, u[0] * su, u[1] * su, u[2] * su, v[0] * sv, v[1] * sv, v[2] * sv, color);
    }
  }
  // box between two y levels / x ranges etc. (min/max corners)
  boxMM(key, x0, y0, z0, x1, y1, z1, color, skip = 0) {
    this.box(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), color, skip);
  }
  // oriented box: centre + rotation about Z (in the XY plane of the current frame), e.g. pediment rakes
  boxRotZ(key, cx, cy, cz, w, h, d, angle, color, skip = 0) {
    this.save(); this.translate(cx, cy, cz); this.rotateZ(angle); this.box(key, 0, 0, 0, w, h, d, color, skip); this.restore();
  }
  boxRotY(key, cx, cy, cz, w, h, d, angle, color, skip = 0) {
    this.save(); this.translate(cx, cy, cz); this.rotateY(angle); this.box(key, 0, 0, 0, w, h, d, color, skip); this.restore();
  }
  // a beam between two points with a square cross-section s (for trusses, rafters, poles)
  beam(key, a, b2, s, color, s2) {
    const dx = b2[0] - a[0], dy = b2[1] - a[1], dz = b2[2] - a[2];
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-5) return;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    this.save();
    this.apply(_m4.compose(new THREE.Vector3((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2), q, new THREE.Vector3(1, 1, 1)));
    this.box(key, 0, 0, 0, s, len, s2 ?? s, color, 0);
    this.restore();
  }
  // Prism: a closed 2D profile [[a,b],...] in a plane, extruded along the local X axis from x0 to x1.
  // profile coordinates are (y, z). caps: 0 none, 1 start, 2 end, 3 both.
  // Open profiles must run clockwise in the (y right, z up) plane, i.e. from the wall outward, over
  // the top and back (their outer side faces away from the wall).
  prismX(key, profile, x0, x1, color, caps = 3, closed = true) {
    const n = profile.length;
    const c = color;
    const segs = closed ? n : n - 1;
    let area = 0;
    for (let i = 0; i < n; i++) { const [ya, za] = profile[i], [yb, zb] = profile[(i + 1) % n]; area += ya * zb - yb * za; }
    const flip = closed && area > 0;
    for (let i = 0; i < segs; i++) {
      const [y0, z0] = profile[i], [y1, z1] = profile[(i + 1) % n];
      if (flip) this.quad(key, [x1, y0, z0], [x0, y0, z0], [x0, y1, z1], [x1, y1, z1], c);
      else this.quad(key, [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], [x0, y0, z0], c);
    }
    if (caps) {
      const pts = profile.map(([y, z]) => new THREE.Vector2(z, y));
      let tris;
      try { tris = THREE.ShapeUtils.triangulateShape(pts, []); } catch (e) { tris = []; }
      for (const [a, b2, d] of tris) {
        const A = profile[a], B = profile[b2], D = profile[d];
        // start cap faces -x, end cap faces +x
        if (caps & 1) this.triFacing(key, [x0, A[0], A[1]], [x0, B[0], B[1]], [x0, D[0], D[1]], [-1, 0, 0], c);
        if (caps & 2) this.triFacing(key, [x1, A[0], A[1]], [x1, B[0], B[1]], [x1, D[0], D[1]], [1, 0, 0], c);
      }
    }
  }
  // triangle forced to face a given local direction
  triFacing(key, a, b2, c2, dir, color) {
    const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2];
    const vx = c2[0] - a[0], vy = c2[1] - a[1], vz = c2[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) this.tri(key, a, c2, b2, color); else this.tri(key, a, b2, c2, color);
  }
  // quad forced to face a direction
  quadFacing(key, a, b2, c2, d, dir, color) {
    const ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * dir[0] + ny * dir[1] + nz * dir[2] < 0) this.quad(key, a, d, c2, b2, color); else this.quad(key, a, b2, c2, d, color);
  }
  // arched (or square-headed) pane with atlas uvs: width ow, straight part sh, rise; bottom centre at (cx, y0, z)
  archPane(key, cx, y0, z, ow, sh, rise, color, uv = [0, 0, 1, 1], seg = 8) {
    const b = this.bucket(key);
    const c = col(color);
    const H = sh + rise;
    const R = rise > 0 ? (rise * rise + (ow / 2) * (ow / 2)) / (2 * rise) : 0;
    const cy = sh + rise - R;
    const pts = [[-ow / 2, 0], [ow / 2, 0], [ow / 2, sh]];
    if (rise > 0) { const a0 = Math.atan2(sh - cy, ow / 2), a1 = Math.atan2(sh - cy, -ow / 2); for (let i = 1; i < seg; i++) { const a = a0 + (a1 - a0) * (i / seg); pts.push([Math.cos(a) * R, cy + Math.sin(a) * R]); } }
    pts.push([-ow / 2, sh]);
    const map = (x, y) => [uv[0] + ((x + ow / 2) / ow) * (uv[2] - uv[0]), uv[1] + (y / H) * (uv[3] - uv[1])];
    const i0 = b.nv;
    for (const [x, y] of pts) { const [u, v] = map(x, y); this.vert(b, cx + x, y0 + y, z, 0, 0, 1, c, u, v); }
    for (let i = 1; i < pts.length - 1; i++) b.i.push(i0, i0 + i, i0 + i + 1);
    this.tris += pts.length - 2;
  }
  // arbitrary BufferGeometry under the current transform (uses its normals; uv kept if the bucket has uv)
  geom(key, g, color, extra) {
    const b = this.bucket(key);
    const c = col(color);
    if (extra) { this.save(); this.apply(extra); }
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const base = b.nv;
    for (let i = 0; i < P.count; i++) this.vert(b, P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i), c, U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    if (g.index) { const I = g.index.array; for (let i = 0; i < I.length; i++) b.i.push(base + I[i]); this.tris += I.length / 3; }
    else { for (let i = 0; i < P.count; i++) b.i.push(base + i); this.tris += P.count / 3; }
    if (extra) this.restore();
  }
  // cylinder / cone (y axis) centred at (x, y, z) with height h
  cyl(key, x, y, z, r0, r1, h, seg, color, open = false) {
    this.geom(key, cylGeo(r0, r1, h, seg, open), color, _m4.clone().makeTranslation(x, y, z));
  }
  // lathe (profile [[r, y], ...]) at x,y,z
  lathe(key, profile, seg, x, y, z, color) {
    this.geom(key, latheGeo(profile, seg), color, _m4.clone().makeTranslation(x, y, z));
  }

  // one bucket as a BufferGeometry (position, normal, color[, uv], index) — for instancing
  toGeometry(key) {
    const b = this.buckets.get(key);
    const geo = new THREE.BufferGeometry();
    if (!b) return geo;
    geo.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3));
    if (b.uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
    geo.setIndex(b.nv > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1));
    geo.computeBoundingSphere();
    geo.userData.cached = true;
    return geo;
  }
  // -------- output
  // roles: { key: material } overrides; keys starting with "glow:<intensity>" become emissive;
  // keys "uv:<name>" must be given a material in `mats`.
  build(opts = {}) {
    const g = new THREE.Group();
    for (const [key, b] of this.buckets) {
      if (!b.nv) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(b.p, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(b.n, 3));
      geo.setAttribute("color", new THREE.Float32BufferAttribute(b.c, 3));
      if (b.uv) geo.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
      geo.setIndex(b.nv > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1));
      geo.computeBoundingSphere();
      let mat, glow = false;
      const std = key === "uv:win" ? windowAtlas().dayMat : key === "uv:winlit" ? windowAtlas().litMat : key === "uv:rail" ? railingMaterial() : null;
      if (std) { mat = std; glow = !!mat.isMeshBasicMaterial; }
      else if (opts.mats && opts.mats[key]) { mat = opts.mats[key]; glow = !!mat.isMeshBasicMaterial; }
      else if (key.startsWith("glow:")) { mat = glowRole(parseFloat(key.slice(5)) || 2); glow = true; }
      else { const [role, wet] = key.split("|"); mat = roleMaterial(role, opts.wet && WET_ROLES.has(role) ? opts.wet : (wet ? parseFloat(wet) : 0)); }
      const m = new THREE.Mesh(geo, mat);
      m.name = key;
      if (glow || key.startsWith("glow")) { m.layers.set(1); m.castShadow = false; m.receiveShadow = false; }
      else { m.castShadow = key.startsWith("uv:") ? false : (opts.castShadow ?? true); m.receiveShadow = true; }
      g.add(m);
    }
    g.userData.tris = this.tris;
    return g;
  }
}
const WET_ROLES = new Set(["cobble", "setts", "flags", "stone", "earth", "ashlar", "rustic"]);

// ---------------------------------------------------------------- cached primitive geometries
const geoCache = new Map();
export function kcached(key, fn) {
  if (!geoCache.has(key)) { const g = fn(); g.userData.cached = true; geoCache.set(key, g); }
  return geoCache.get(key);
}
export function cylGeo(r0, r1, h, seg = 8, open = false) {
  return kcached(`cyl${r0}|${r1}|${h}|${seg}|${open}`, () => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open));
}
export function latheGeo(profile, seg = 12) {
  return kcached("lathe" + seg + JSON.stringify(profile), () => {
    let pr = profile;
    if (pr[0][1] > pr[pr.length - 1][1]) pr = pr.slice().reverse();
    const g = new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y)), seg);
    g.computeVertexNormals();
    return g;
  });
}
export function sphereGeo(r, ws = 16, hs = 10, thetaLen = Math.PI) {
  return kcached(`sph${r}|${ws}|${hs}|${thetaLen}`, () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, thetaLen));
}
// Wall panel of width w and height h with an arched opening (semicircular or segmental head)
// of width ow, springing at height sh, rise `rise`; thickness t (z from 0 to -t). Front faces +z.
export function archFillGeo(w, h, ow, sh, rise, t, seg = 10) {
  return kcached(`arch${w}|${h}|${ow}|${sh}|${rise}|${t}|${seg}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, sh); s.lineTo(-ow / 2, sh);
    // arc from left springing to right springing
    const R = (rise * rise + (ow / 2) * (ow / 2)) / (2 * rise);
    const cy = sh + rise - R;
    const a0 = Math.atan2(sh - cy, -ow / 2), a1 = Math.atan2(sh - cy, ow / 2);
    for (let i = 1; i <= seg; i++) { const a = a0 + (a1 - a0) * (i / seg); s.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R); }
    s.lineTo(w / 2, sh); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, sh);
    const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -t);
    g.computeVertexNormals();
    return g;
  });
}
// A thin arch ring (voussoirs / archivolt) following the same arc, projecting `p` from the wall, band width bw
export function archRingGeo(ow, rise, bw, p, seg = 12) {
  return kcached(`ring${ow}|${rise}|${bw}|${p}|${seg}`, () => {
    const R = (rise * rise + (ow / 2) * (ow / 2)) / (2 * rise);
    const cy = rise - R;
    const a0 = Math.atan2(-cy, -ow / 2), a1 = Math.atan2(-cy, ow / 2);
    const s = new THREE.Shape();
    for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * (i / seg); const x = Math.cos(a) * (R + bw), y = cy + Math.sin(a) * (R + bw); if (i === 0) s.moveTo(x, y); else s.lineTo(x, y); }
    for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * (i / seg); s.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R); }
    const g = new THREE.ExtrudeGeometry(s, { depth: p, bevelEnabled: false, curveSegments: 1 });
    g.computeVertexNormals();
    return g;
  });
}
// Filled arch-headed opening shape (for glass / doors): width ow, straight height sh, rise; flat in z=0 facing +z
export function archPaneGeo(ow, sh, rise, seg = 10) {
  return kcached(`apane${ow}|${sh}|${rise}|${seg}`, () => {
    const s = new THREE.Shape();
    const R = (rise * rise + (ow / 2) * (ow / 2)) / (2 * rise);
    const cy = sh + rise - R;
    s.moveTo(-ow / 2, 0); s.lineTo(ow / 2, 0); s.lineTo(ow / 2, sh);
    const a0 = Math.atan2(sh - cy, ow / 2), a1 = Math.atan2(sh - cy, -ow / 2);
    for (let i = 1; i <= seg; i++) { const a = a0 + (a1 - a0) * (i / seg); s.lineTo(Math.cos(a) * R, cy + Math.sin(a) * R); }
    s.lineTo(-ow / 2, 0);
    const g = new THREE.ShapeGeometry(s, 1);
    g.computeVertexNormals();
    return g;
  });
}
// Onion dome / bulb profile helper: returns lathe points for a bulb of radius r and height h
export function onionProfile(r, h) {
  return [[0.001, h], [r * 0.08, h * 0.97], [r * 0.3, h * 0.86], [r * 0.7, h * 0.66], [r * 0.98, h * 0.46], [r, h * 0.36], [r * 0.9, h * 0.2], [r * 0.7, h * 0.08], [r * 0.62, 0]];
}
export function domeProfile(r, h, seg = 8) {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI / 2; pts.push([Math.cos(a) * r + 0.0005, Math.sin(a) * h]); }
  return pts;
}

// ---------------------------------------------------------------- instancing helper
// Many copies of one geometry with per-instance transforms and colours (trees, lamp posts, chimney pots).
export function instanced(geo, mat, items, o = {}) {
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
  const o3 = new THREE.Object3D();
  items.forEach((it, i) => {
    o3.position.set(it[0], it[1], it[2]);
    o3.rotation.set(0, it[3] || 0, 0);
    const s = it[4] ?? 1;
    if (Array.isArray(s)) o3.scale.set(s[0], s[1], s[2]); else o3.scale.setScalar(s);
    o3.updateMatrix();
    inst.setMatrixAt(i, o3.matrix);
    if (it[5] != null) inst.setColorAt(i, col(it[5]));
  });
  inst.count = items.length;
  inst.castShadow = o.castShadow ?? true;
  inst.receiveShadow = true;
  return inst;
}
