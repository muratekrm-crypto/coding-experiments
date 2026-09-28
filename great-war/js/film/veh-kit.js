// Vehicle kit: shared materials, a part builder that merges geometry per material,
// lofted / swept / extruded shapes, wheels, rivets, lettering, travel along paths with
// ground following, world-space smoke and dust trails, headlamp beams and baked drivers.
// Used by veh-cars.js, veh-rail.js, veh-armour.js, veh-air.js and animals.js.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, cached } from "./figures.js";
import { M, textTexture } from "./props.js";
import { bakeFigure } from "./crowd.js";
import { clamp, lerp, DEG, rng, smoothstep } from "./util.js";

// ---------------------------------------------------------------- materials
// All cached through M() so shots share programs. Colours are hex numbers.
export const VM = {
  paint: (c, o = {}) => M("vpaint" + c + JSON.stringify(o), { color: c, roughness: 0.42, metalness: 0.12, rim: 0.6, ...o }),
  gloss: (c, o = {}) => M("vgloss" + c + JSON.stringify(o), { color: c, roughness: 0.22, metalness: 0.28, rim: 0.8, ...o }),
  matte: (c, o = {}) => M("vmatte" + c + JSON.stringify(o), { color: c, roughness: 0.85, rim: 0.4, ...o }),
  brass: () => M("vbrass", { color: 0xa88a48, roughness: 0.28, metalness: 0.85, rim: 0.6, lineW: 0.6 }),
  nickel: () => M("vnickel", { color: 0xa8aaa6, roughness: 0.22, metalness: 0.85, rim: 0.6, lineW: 0.6 }),
  iron: (c = 0x2a2c2e) => M("viron" + c, { color: c, roughness: 0.5, metalness: 0.55, rim: 0.5 }),
  steel: (c = 0x4c5054) => M("vsteel" + c, { color: c, roughness: 0.38, metalness: 0.7, rim: 0.6, lineW: 0.7 }),
  rubber: () => M("vrubber", { color: 0x141312, roughness: 0.8, rim: 0.35 }),
  leather: (c = 0x2a1810) => M("vleather" + c, { color: c, roughness: 0.55, rim: 0.5 }),
  canvas: (c = 0x6a6450) => M("vcanvas" + c, { color: c, roughness: 0.95, hatch: 1.3, rim: 0.4, lineW: 0.8 }),
  wood: (c = 0x5a4028, s = 3) => M("vwood" + c + "_" + s, { color: c, roughness: 0.7, pattern: "planks", patScale: s, rim: 0.4 }),
  teak: (c = 0x6a3e22) => M("vteak" + c, { color: c, roughness: 0.3, metalness: 0.05, pattern: "panels", patScale: 1.25, rim: 0.7 }),
  glass: () => M("vglass", { color: 0x1c2428, roughness: 0.06, metalness: 0.6, rim: 0.9, lineW: 0.5 }),
  dark: () => M("vdark", { color: 0x0a0a0b, roughness: 0.9 }),
  fabric: (c) => M("vfabric" + c, { color: c, roughness: 0.9, hatch: 1.1, rim: 0.5, lineW: 0.7 }),
  rivet: (c) => M("vrivet" + c, { color: c, roughness: 0.4, metalness: 0.5, lineW: 0.3 }),
};
export const lampGlow = (lit, c = 0xfff0c8, k = 7) => (lit ? glowMaterial(c, k) : M("vlampoff", { color: 0x9a9a8e, roughness: 0.05, metalness: 0.6 }));

// ---------------------------------------------------------------- transforms and merging
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function xform(pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
  _e.set((rot[0] || 0) * DEG, (rot[1] || 0) * DEG, (rot[2] || 0) * DEG, rot[3] || "XYZ");
  _q.setFromEuler(_e);
  if (typeof scl === "number") _s.set(scl, scl, scl); else _s.set(scl[0], scl[1], scl[2]);
  return new THREE.Matrix4().compose(_p.set(pos[0], pos[1], pos[2]), _q, _s);
}
const MIRROR_X = new THREE.Matrix4().makeScale(-1, 1, 1);

// Merge [{geo, matrix}] into one non-indexed geometry (position, normal, optional color).
export function mergeList(list, withColor = false) {
  let n = 0;
  const prep = [];
  for (const it of list) {
    const g = it.geo.index ? it.geo.toNonIndexed() : it.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    prep.push({ g, m: it.matrix, c: it.color });
    n += g.attributes.position.count;
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = withColor ? new Float32Array(n * 3) : null;
  const nm = new THREE.Matrix3(), v = new THREE.Vector3(), cc = new THREE.Color();
  let o = 0;
  for (const { g, m, c } of prep) {
    const P = g.attributes.position, N = g.attributes.normal;
    nm.getNormalMatrix(m);
    const flip = m.determinant() < 0;
    const start = o;
    if (withColor) cc.set(c ?? 0xffffff);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      pos[o * 3] = v.x; pos[o * 3 + 1] = v.y; pos[o * 3 + 2] = v.z;
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      nor[o * 3] = v.x; nor[o * 3 + 1] = v.y; nor[o * 3 + 2] = v.z;
      if (col) { col[o * 3] = cc.r; col[o * 3 + 1] = cc.g; col[o * 3 + 2] = cc.b; }
      o++;
    }
    if (flip) for (let t = start; t + 2 < o; t += 3) for (const arr of [pos, nor, col]) {
      if (!arr) continue;
      for (let k = 0; k < 3; k++) { const a = (t + 1) * 3 + k, b = (t + 2) * 3 + k; const tmp = arr[a]; arr[a] = arr[b]; arr[b] = tmp; }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

// Collects parts per material and merges them into as few meshes as possible.
export class Parts {
  constructor() { this.byMat = new Map(); }
  add(mat, geo, pos, rot, scl) { return this.addM(mat, geo, xform(pos, rot, scl)); }
  addM(mat, geo, matrix) {
    let L = this.byMat.get(mat);
    if (!L) this.byMat.set(mat, (L = []));
    L.push({ geo, matrix });
    return this;
  }
  // the part and its mirror image across the centre line (x → -x)
  pair(mat, geo, pos, rot, scl) {
    const m = xform(pos, rot, scl);
    this.addM(mat, geo, m);
    return this.addM(mat, geo, MIRROR_X.clone().multiply(m));
  }
  // add everything from another Parts under a transform
  merge(other, matrix = new THREE.Matrix4()) {
    for (const [mat, L] of other.byMat) for (const it of L) this.addM(mat, it.geo, matrix.clone().multiply(it.matrix));
    return this;
  }
  geos() { const out = []; for (const [mat, L] of this.byMat) out.push([mat, mergeList(L)]); return out; }
}
// Build (or fetch from cache) the merged meshes of a Parts recipe into a Group.
export function built(key, recipe, o = {}) {
  const list = key ? cached("vk:" + key, () => { const g = recipe().geos(); for (const [, geo] of g) geo.userData.cached = true; return g; }) : recipe().geos();
  const g = new THREE.Group();
  for (const [mat, geo] of list) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = o.shadow ?? true; m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- shapes
export const G = {
  box: (w, h, d, r = 0) => box(w, h, d, r),
  cyl: (r0, r1, h, seg = 16, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open),
  // cylinder lying along X / Z
  cylX: (r, len, seg = 16) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateZ(Math.PI / 2); return g; },
  cylZ: (r, len, seg = 16, r1 = r) => { const g = new THREE.CylinderGeometry(r1, r, len, seg); g.rotateX(Math.PI / 2); return g; },
  sphere: (r, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs),
  dome: (r, ws = 10) => new THREE.SphereGeometry(r, ws, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: (R, r, rs = 8, ts = 28, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, rs, ts, arc),
  lathe: (prof, seg = 20) => lathe(prof, seg),
};

// Side profile (points [z, y]) extruded across X, centred: slab of width w.
export function sideSlab(pts, w, o = {}) {
  const key = o.key;
  const make = () => {
    const s = new THREE.Shape();
    pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
    const bev = o.bevel ?? 0;
    const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: o.curve ?? 8 });
    g.translate(0, 0, -(w - bev * 2) / 2);
    g.rotateY(-Math.PI / 2);
    return g;
  };
  return key ? cached("slab:" + key, make) : make();
}
// Plan-view shape (points [x, z]) extruded up by h from y = 0.
export function planSlab(pts, h, o = {}) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const bev = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(s, { depth: h - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bev, 0);
  return g;
}
// Face-on shape (points [x, y]) extruded along Z by d, centred.
export function faceSlab(pts, d, o = {}) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  if (o.holes) for (const h of o.holes) { const p = new THREE.Path(); h.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); s.holes.push(p); }
  const bev = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: o.curve ?? 10 });
  g.translate(0, 0, -(d - bev * 2) / 2);
  return g;
}

// Loft through rings of 3D points (same count per ring). closed: rings are loops.
// caps: close the first / last ring with fans. Rings ordered CCW seen from the front (+Z end)
// and running from back to front give outward faces.
export function loft(rings, o = {}) {
  const closed = o.closed ?? true;
  const n = rings[0].length, m = rings.length;
  const pos = [], idx = [];
  for (const ring of rings) for (const p of ring) pos.push(p[0], p[1], p[2]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < segs; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = (i + 1) * n + ((j + 1) % n), d = (i + 1) * n + j;
    if (o.flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!o.caps) return g;
  const parts = [g];
  const cap = (ring, front) => {
    const cx = ring.reduce((s, p) => s + p[0], 0) / n, cy = ring.reduce((s, p) => s + p[1], 0) / n, cz = ring.reduce((s, p) => s + p[2], 0) / n;
    const P = [cx, cy, cz];
    for (const p of ring) P.push(p[0], p[1], p[2]);
    const I = [];
    for (let j = 0; j < n; j++) { const a = 1 + j, b = 1 + ((j + 1) % n); if (front !== !!o.flip) I.push(0, a, b); else I.push(0, b, a); }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    cg.setIndex(I);
    cg.computeVertexNormals();
    parts.push(cg);
  };
  if (o.caps === true || o.caps === "start") cap(rings[0], false);
  if (o.caps === true || o.caps === "end") cap(rings[m - 1], true);
  return mergeList(parts.map((geo) => ({ geo, matrix: new THREE.Matrix4() })));
}
// Rounded-rectangle / superellipse cross-section at height cy: returns n points (CCW from front).
export function section(w, h, o = {}) {
  const n = o.n ?? 24, e = o.exp ?? 4, cx = o.cx ?? 0, cy = o.cy ?? 0, z = o.z ?? 0;
  const top = o.top ?? 1, bot = o.bot ?? 1; // width factors of the top / bottom (tumblehome)
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / e), y = Math.sign(s) * Math.pow(Math.abs(s), 2 / e);
    const k = y > 0 ? lerp(1, top, y) : lerp(1, bot, -y);
    pts.push([cx + (x * w * k) / 2, cy + (y * h) / 2, z]);
  }
  return pts;
}
// Sweep a 2D cross-section (points [u, v]) along a 3D path: u across (path-left), v up.
export function sweep(shape, path, o = {}) {
  const up = new THREE.Vector3(...(o.up || [0, 1, 0]));
  const rings = [];
  const P = path.map((p) => new THREE.Vector3(...p));
  for (let i = 0; i < P.length; i++) {
    const t = P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
    const side = new THREE.Vector3().crossVectors(up, t).normalize();
    const nrm = new THREE.Vector3().crossVectors(t, side).normalize();
    const sc = o.scale ? o.scale(i / (P.length - 1)) : 1;
    rings.push(shape.map(([u, v]) => { const q = P[i].clone().addScaledVector(side, u * sc).addScaledVector(nrm, v * sc); return [q.x, q.y, q.z]; }));
  }
  return loft(rings, { closed: o.closed ?? true, caps: o.caps, flip: o.flip });
}
// Points on an arc in the (z, y) plane around centre (cz, cy), angles in degrees (0 = +z, 90 = up).
export function arcZY(cz, cy, r, a0, a1, n = 12, x = 0) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * DEG; out.push([x, cy + Math.sin(a) * r, cz + Math.cos(a) * r]); }
  return out;
}

// Small domed rivet heads along a segment a→b (world-local points), facing direction nrm.
export function rivetRow(parts, mat, a, b, n, nrm = [1, 0, 0], r = 0.018) {
  const geo = cached("rivetdome" + r, () => { const g = new THREE.SphereGeometry(r, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2); return g; });
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...nrm).normalize());
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)), q, new THREE.Vector3(1, 1, 1));
    parts.addM(mat, geo, m);
  }
}

// ---------------------------------------------------------------- wheels
// Wheel geometry, axle along X, centred on the hub. Returns {tyre, rim, spokes, hub} merged geos.
// kind: "wood" (artillery, car), "wire", "steel" (cast spokes, lorries), "disc", "cart" (wagon)
// tyre: "pneu" (pneumatic), "solid" (solid rubber), "iron" (cart / gun wheel)
export function wheelGeo(o = {}) {
  const key = "wheel:" + JSON.stringify(o);
  return cached(key, () => {
    const R = o.r ?? 0.45, W = o.w ?? 0.12, kind = o.kind ?? "wood", tyre = o.tyre ?? "pneu";
    const spokes = o.spokes ?? (kind === "wire" ? 32 : kind === "steel" ? 8 : kind === "cart" ? 12 : 12);
    const tyreT = o.tyreT ?? (tyre === "pneu" ? W * 0.55 : tyre === "solid" ? 0.07 : 0.018);
    const rimR = R - tyreT * (tyre === "pneu" ? 1.7 : 1);
    const felloe = o.felloe ?? (kind === "cart" ? 0.07 : kind === "wood" ? 0.045 : 0.025);
    const hubR = o.hub ?? (kind === "cart" ? 0.12 : 0.09);
    const out = {};
    const ringProfile = (r0, r1, w0, w1, bevel = 0.01) => { // radius r0→r1, widths; lathe around Y then turn to X
      const p = [[r0, -w0 / 2], [r1 - bevel, -w1 / 2], [r1, -w1 / 2 + bevel], [r1, w1 / 2 - bevel], [r1 - bevel, w1 / 2], [r0, w0 / 2], [r0, -w0 / 2]];
      const g = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 36);
      g.rotateZ(Math.PI / 2);
      return g;
    };
    if (tyre === "pneu") {
      const t = new THREE.TorusGeometry(R - tyreT, tyreT, 8, 40);
      t.scale(1, 1, W / (tyreT * 2));
      t.rotateY(Math.PI / 2);
      out.tyre = t;
    } else if (tyre === "solid") out.tyre = ringProfile(R - tyreT, R, W, W, 0.015);
    else out.tyre = ringProfile(R - tyreT, R, W, W, 0.004);
    const parts = [];
    const rimW = tyre === "pneu" ? W * 0.8 : W * 0.9;
    parts.push({ geo: ringProfile(rimR - felloe, rimR, rimW, rimW, 0.006), matrix: new THREE.Matrix4() });
    out.rim = mergeList(parts);
    const sp = [];
    if (kind === "disc") {
      const d = lathe([[hubR, -0.02], [rimR * 0.6, 0.0], [rimR - felloe * 0.5, 0.03], [rimR - felloe * 0.5, 0.036], [rimR * 0.6, 0.006], [hubR, -0.014]], 32);
      d.rotateZ(Math.PI / 2);
      sp.push({ geo: d, matrix: new THREE.Matrix4() });
    } else if (kind === "wire") {
      const L = rimR - felloe - hubR * 0.6;
      const g = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4);
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2, side = i % 2 ? 1 : -1;
        const x0 = side * W * 0.45, r0 = hubR * 0.6, r1 = rimR - felloe;
        const p0 = new THREE.Vector3(x0, Math.cos(a + side * 0.2) * r0, Math.sin(a + side * 0.2) * r0), p1 = new THREE.Vector3(0, Math.cos(a) * r1, Math.sin(a) * r1);
        const dir = p1.clone().sub(p0), len = dir.length();
        const m = new THREE.Matrix4().compose(p0.clone().add(p1).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, len, 1));
        sp.push({ geo: g, matrix: m });
      }
      void L;
    } else {
      // wooden / cast spokes: tapered, elliptical, slightly dished
      const r0 = hubR * 0.85, r1 = rimR - felloe * 0.6;
      const tw0 = kind === "steel" ? 0.07 : kind === "cart" ? 0.07 : 0.05, tw1 = kind === "steel" ? 0.045 : kind === "cart" ? 0.05 : 0.034;
      const td = kind === "steel" ? 0.035 : kind === "cart" ? 0.05 : 0.04;
      const sg = lathe([[tw0 / 2, 0], [tw0 / 2 * 0.95, 0.15], [tw1 / 2, 1]], 8);
      sg.scale(td / tw0, 1, 1); // flattened across the axle
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const dish = o.dish ?? (kind === "cart" ? 0.06 : 0.015);
        const p0 = new THREE.Vector3(-dish, Math.cos(a) * r0, Math.sin(a) * r0), p1 = new THREE.Vector3(0, Math.cos(a) * r1, Math.sin(a) * r1);
        const dir = p1.clone().sub(p0), len = dir.length();
        const m = new THREE.Matrix4().compose(p0, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), new THREE.Vector3(1, len, 1));
        sp.push({ geo: sg, matrix: m });
      }
    }
    out.spokes = mergeList(sp);
    // hub: nave / hub cap
    const hw = kind === "cart" ? W * 2.6 : W * 1.25;
    const hub = kind === "cart"
      ? lathe([[0.0, -hw / 2 - 0.02], [hubR * 0.55, -hw / 2 - 0.02], [hubR * 0.75, -hw / 2], [hubR, -hw * 0.15], [hubR * 1.05, 0], [hubR, hw * 0.15], [hubR * 0.75, hw / 2], [hubR * 0.55, hw / 2 + 0.02], [0, hw / 2 + 0.02]], 16)
      : lathe([[0.0, -hw / 2 - 0.03], [hubR * 0.45, -hw / 2 - 0.03], [hubR * 0.6, -hw / 2], [hubR, -hw * 0.2], [hubR * 1.1, 0], [hubR, hw * 0.2], [hubR * 0.6, hw / 2], [hubR * 0.45, hw / 2 + 0.03], [0, hw / 2 + 0.03]], 16);
    hub.rotateZ(Math.PI / 2);
    out.hub = hub;
    for (const k in out) out[k].userData.cached = true;
    return out;
  });
}
// A wheel as a rotating Group. mats: {tyre, rim, spokes, hub} (Materials).
export function wheel(o, mats) {
  const geos = wheelGeo(o);
  const g = new THREE.Group();
  for (const k of ["tyre", "rim", "spokes", "hub"]) {
    const m = new THREE.Mesh(geos[k], mats[k] || mats.rim);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------- lettering
// Canvas label: text on a plain ground. Returns a MeshBasic-free ink material with the map.
export function labelMat(text, o = {}) {
  const key = "label:" + text + JSON.stringify(o);
  const tex = textTexture(key, (c, W, H) => {
    if (o.bg) { c.fillStyle = o.bg; c.fillRect(0, 0, W, H); } else c.clearRect(0, 0, W, H);
    if (o.border) { c.strokeStyle = o.border; c.lineWidth = H * 0.06; c.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); }
    c.fillStyle = o.color || "#d8cfb8";
    c.font = `${o.weight || 600} ${Math.round(H * (o.size ?? 0.62))}px ${o.font || "'IM Fell English', Georgia, serif"}`;
    c.textAlign = "center"; c.textBaseline = "middle";
    if (o.spacing) c.letterSpacing = o.spacing + "px";
    c.fillText(text, W / 2, H / 2 + H * 0.04);
  }, o.w ?? 1024, o.h ?? 128);
  return inkMaterial({ name: key, color: 0xffffff, map: tex, roughness: o.roughness ?? 0.6, transparent: !o.bg, hatch: 0.6, rim: 0.3, lineW: 0.3 });
}
export function labelPlane(text, w, h, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), labelMat(text, { ...o, w: o.tw ?? 1024, h: o.th ?? Math.max(32, Math.round((1024 * h) / w)) }));
  m.castShadow = false; m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- travel along a path
// Rounds the path's corners (radius p.round), eases speed in/out (p.accel m/s²), follows the
// set's ground (ctx.groundY) for 2D paths and pitches / rolls to the slope under the footprint.
// Returns state(t) → { x, y, z, heading, pitch, roll, dist, v, moving, bank }.
export function travel(p, ctx, o = {}) {
  const gY = (p.ground ?? o.ground ?? true) && ctx && ctx.groundY ? ctx.groundY : null;
  const baseY = p.y ?? o.baseY ?? 0;
  const halfL = (o.length ?? 4) / 2, halfW = (o.width ?? 1.6) / 2;
  const tilt = p.tilt || [0, 0];
  const sampleGround = (x, z, h) => {
    if (!gY) return { y: baseY, pitch: 0, roll: 0 };
    const fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    if (o.tracked) {
      // long tracked hull: rest on the highest ground under each half
      let front = -1e9, back = -1e9;
      for (let k = 1; k <= 4; k++) { const u = (k / 4) * halfL; front = Math.max(front, gY(x + fx * u, z + fz * u)); back = Math.max(back, gY(x - fx * u, z - fz * u)); }
      const c = gY(x, z);
      const yl = gY(x + lx * halfW, z + lz * halfW), yr = gY(x - lx * halfW, z - lz * halfW);
      return { y: Math.max((front + back) / 2, c) + baseY, pitch: Math.atan2(front - back, halfL * 1.2), roll: Math.atan2(yl - yr, halfW * 2) * 0.6 };
    }
    const yf = gY(x + fx * halfL, z + fz * halfL), yb = gY(x - fx * halfL, z - fz * halfL);
    const yl = gY(x + lx * halfW, z + lz * halfW), yr = gY(x - lx * halfW, z - lz * halfW);
    return { y: (yf + yb + yl + yr) / 4 + baseY, pitch: Math.atan2(yf - yb, halfL * 2), roll: Math.atan2(yl - yr, halfW * 2) };
  };
  const raw = p.path;
  if (!raw || raw.length < 2) {
    const at = p.at || [0, 0];
    const x = at[0], z = at.length > 2 ? at[2] : at[1];
    const h = (p.face ?? 0) * DEG + (p.headingOffset ?? 0);
    const gs = at.length > 2 ? { y: at[1], pitch: 0, roll: 0 } : sampleGround(x, z, h);
    const st = { x, y: gs.y, z, heading: h, pitch: gs.pitch + tilt[0] * DEG, roll: gs.roll + (tilt[1] ?? 0) * DEG, dist: 0, v: 0, moving: false, bank: 0, climb: 0 };
    return () => st;
  }
  const is3 = raw[0].length === 3;
  let P = raw.map((q) => (q.length === 2 ? [q[0], baseY, q[1]] : q.slice()));
  const R = p.round ?? o.round ?? 0;
  if (R > 0 && P.length > 2) {
    const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const l1 = Math.hypot(b[0] - a[0], b[2] - a[2]), l2 = Math.hypot(c[0] - b[0], c[2] - b[2]);
      const cut = Math.min(R, l1 * 0.45, l2 * 0.45);
      const p0 = [lerp(b[0], a[0], cut / l1), lerp(b[1], a[1], cut / l1), lerp(b[2], a[2], cut / l1)];
      const p2 = [lerp(b[0], c[0], cut / l2), lerp(b[1], c[1], cut / l2), lerp(b[2], c[2], cut / l2)];
      for (let k = 0; k <= 8; k++) { const u = k / 8, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u; out.push([w0 * p0[0] + w1 * b[0] + w2 * p2[0], w0 * p0[1] + w1 * b[1] + w2 * p2[1], w0 * p0[2] + w1 * b[2] + w2 * p2[2]]); }
    }
    out.push(P[P.length - 1]);
    P = out;
  }
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  const L = cum[cum.length - 1] || 1e-6;
  const v = p.speed ?? o.speed ?? 5, a = p.accel ?? o.accel ?? 0, t0 = p.start ?? 0, loop = !!p.loop;
  const dOff = p.offset ?? 0; // distance offset along the path (formations); extrapolates past both ends
  const at = (d) => {
    if (!loop && d < 0) { const A = P[0], B = P[1], l = Math.max(1e-6, cum[1]); return [A[0] + ((A[0] - B[0]) * -d) / l, A[1], A[2] + ((A[2] - B[2]) * -d) / l]; }
    if (!loop && dOff > 0 && d > L) { const n = P.length, A = P[n - 1], B = P[n - 2], l = Math.max(1e-6, L - cum[n - 2]); return [A[0] + ((A[0] - B[0]) * (d - L)) / l, A[1], A[2] + ((A[2] - B[2]) * (d - L)) / l]; }
    if (loop) d = ((d % L) + L) % L; else d = clamp(d, 0, L);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const k = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
    const A = P[i - 1], B = P[i];
    return [lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k)];
  };
  const distAt = (t, ext) => {
    const tt = t - t0;
    if (tt <= 0) return ext && !a ? [v * tt, v] : [0, 0];
    if (!a) { const d = v * tt; return loop ? [d, v] : d >= L ? [L, 0] : [d, v]; }
    const ta = v / a, da = 0.5 * a * ta * ta;
    if (loop) return tt < ta ? [0.5 * a * tt * tt, a * tt] : [da + v * (tt - ta), v];
    if (2 * da > L) {
      const tp = Math.sqrt(L / a);
      if (tt < tp) return [0.5 * a * tt * tt, a * tt];
      const u = tt - tp;
      return u < tp ? [L / 2 + a * tp * u - 0.5 * a * u * u, a * (tp - u)] : [L, 0];
    }
    const tc = (L - 2 * da) / v;
    if (tt < ta) return [0.5 * a * tt * tt, a * tt];
    if (tt < ta + tc) return [da + v * (tt - ta), v];
    const u = tt - ta - tc;
    return u < ta ? [da + v * tc + v * u - 0.5 * a * u * u, v - a * u] : [L, 0];
  };
  const eps = Math.max(0.4, Math.min(3, halfL * 0.5));
  const headingAt = (d) => {
    const p0 = at(loop ? d - eps : Math.max(0, Math.min(d - eps, L - 2 * eps))), p1 = at(loop ? d + eps : Math.min(L, Math.max(d + eps, 2 * eps)));
    return [Math.atan2(p1[0] - p0[0], p1[2] - p0[2]), (p1[1] - p0[1]) / Math.max(1e-4, Math.hypot(p1[0] - p0[0], p1[2] - p0[2]))];
  };
  // ext: extrapolate backwards before the start (for trails emitted before the shot began)
  return (t, ext) => {
    const [d0, vel] = distAt(t, ext);
    const d = d0 + dOff;
    const q = at(d);
    const [h0, slope] = headingAt(d);
    const h = h0 + (p.headingOffset ?? 0);
    let y = q[1], pitch = 0, roll = 0;
    if (!is3 && gY) { const gs = sampleGround(q[0], q[2], h); y = gs.y; pitch = gs.pitch; roll = gs.roll; }
    // turn rate → bank (aircraft) from heading change ahead
    const look = Math.max(2, vel * 0.8);
    const [h2] = headingAt(d + look);
    let dh = h2 - h0; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    return { x: q[0], y, z: q[2], heading: h, pitch: pitch + tilt[0] * DEG, roll: roll + (tilt[1] ?? 0) * DEG, dist: d, v: vel, moving: vel > 0.01, bank: dh / look, climb: Math.atan(slope), length: L };
  };
}
// Apply a travel state to an object (yaw, then pitch about local X, then roll).
export function applyState(obj, s) {
  obj.position.set(s.x, s.y, s.z);
  obj.rotation.set(-s.pitch, s.heading, s.roll, "YXZ");
}
// World position of a local point [x, y, z] on an object in travel state s.
const _st = new THREE.Object3D();
export function stateToWorld(s, local, scale = 1) {
  applyState(_st, s);
  _st.scale.setScalar(scale);
  _st.updateMatrix();
  const v = new THREE.Vector3(local[0], local[1], local[2]).applyMatrix4(_st.matrix);
  return [v.x, v.y, v.z];
}

// ---------------------------------------------------------------- world-space smoke / dust trails
// Particle i is (re)born every `life` seconds at a fixed phase; its origin is where the emitter
// was at its birth time, so plumes trail behind moving vehicles. Pure function of t.
const TRAIL_VERT = /* glsl */ `
attribute vec4 seed; attribute vec2 age;
uniform float uLife, uRise, uSpread, uSize0, uSize1, uScale, uGrow;
uniform vec3 uWind;
varying float vAge; varying float vRand; varying float vFog;
uniform float uFogDensity;
void main() {
  float a = age.x;
  vAge = clamp(a / uLife, 0.0, 1.0);
  vRand = seed.w;
  vec3 p = position + (seed.xyz - 0.5) * uSpread * (0.25 + vAge * uGrow);
  p.y += uRise * a * (0.6 + 0.8 * seed.w) * (1.0 - 0.35 * vAge);
  p += uWind * a;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float vis = age.y;
  gl_PointSize = mix(uSize0, uSize1, sqrt(vAge)) * (0.7 + 0.6 * seed.w) * uScale / max(-mv.z, 0.5) * vis;
  float fd = uFogDensity * (-mv.z);
  vFog = 1.0 - exp(-fd * fd);
}`;
const TRAIL_FRAG = /* glsl */ `
uniform vec3 uCol0, uCol1, uFogColor; uniform float uOpacity, uAdditive;
varying float vAge; varying float vRand; varying float vFog;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  float nz = n(c * 4.0 + vRand * 17.0) * 0.6 + n(c * 9.0 - vRand * 7.0) * 0.4;
  float a = smoothstep(1.0, 0.3, d + (nz - 0.5) * 0.8);
  a *= uOpacity * (1.0 - smoothstep(0.5, 1.0, vAge)) * smoothstep(0.0, 0.06, vAge);
  if (a < 0.01) discard;
  float band = step(0.47, nz + (1.0 - d) * 0.35);
  vec3 col = mix(uCol0, uCol1, smoothstep(0.0, 0.7, vAge)) * mix(0.72, 1.08, band);
  col = mix(col, uFogColor, vFog * 0.85);
  gl_FragColor = uAdditive > 0.5 ? vec4(col * a, a) : vec4(col, a);
}`;
export class Trail {
  constructor(o = {}) {
    this.o = { n: 40, life: 5, rise: 1.2, spread: 1.2, grow: 1, size0: 60, size1: 300, wind: [0.4, 0, 0.1], color0: 0x2a2826, color1: 0x7a7672, opacity: 0.7, additive: false, seed: 3, ...o };
    const n = this.o.n;
    const r = rng(this.o.seed);
    const seeds = new Float32Array(n * 4);
    this.phase = new Float32Array(n);
    for (let i = 0; i < n; i++) { seeds[i * 4] = r(); seeds[i * 4 + 1] = r(); seeds[i * 4 + 2] = r(); seeds[i * 4 + 3] = r(); this.phase[i] = (i + r() * 0.7) / n; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
    geo.setAttribute("age", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    this.geo = geo;
    const oo = this.o;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, transparent: true, depthWrite: false,
      blending: oo.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uLife: { value: oo.life }, uRise: { value: oo.rise }, uSpread: { value: oo.spread }, uGrow: { value: oo.grow }, uSize0: { value: oo.size0 }, uSize1: { value: oo.size1 },
        uScale: { value: 1 }, uWind: { value: new THREE.Vector3(...oo.wind) }, uCol0: { value: new THREE.Color(oo.color0) }, uCol1: { value: new THREE.Color(oo.color1) },
        uOpacity: { value: oo.opacity }, uAdditive: { value: oo.additive ? 1 : 0 }, uFogColor: { value: new THREE.Color(0x888888) }, uFogDensity: { value: 0 },
      },
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.layers.set(1);
    this.points.renderOrder = 3;
    this.points.matrixAutoUpdate = false;
  }
  // emit(tb) → [x, y, z] world position at birth time tb, or null when not emitting;
  // rate(tb) → 0..1 fraction of particles alive (optional)
  update(t, ctx, emit, rate) {
    const o = this.o, n = o.n, L = o.life;
    const pos = this.geo.attributes.position.array, age = this.geo.attributes.age.array;
    for (let i = 0; i < n; i++) {
      const ph = this.phase[i] * L;
      const k = Math.floor((t - ph) / L);
      const tb = ph + k * L;
      const a = t - tb;
      const q = emit(tb);
      const keep = q && (!rate || this.phase[i] < rate(tb));
      if (!keep) { age[i * 2 + 1] = 0; continue; }
      pos[i * 3] = q[0]; pos[i * 3 + 1] = q[1]; pos[i * 3 + 2] = q[2];
      age[i * 2] = a; age[i * 2 + 1] = 1;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.age.needsUpdate = true;
    this.mat.uniforms.uScale.value = (ctx?.viewH || 540) / 540;
    const fog = ctx?.set?.fog;
    if (fog) { this.mat.uniforms.uFogColor.value.copy(fog.color); this.mat.uniforms.uFogDensity.value = fog.density ?? 0; }
  }
}

// ---------------------------------------------------------------- headlamp beam
// Additive cone along +Z from the lamp; fades with length and toward the rim. Layer 1.
export function beamCone(len = 14, r0 = 0.12, r1 = 2.4, color = 0xfff0d0, strength = 0.35) {
  const geo = cached(`beam${len}|${r0}|${r1}`, () => { const g = new THREE.CylinderGeometry(r1, r0, len, 20, 6, true); g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2); g.userData.cached = true; return g; });
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uLen: { value: len } },
    vertexShader: `varying float vZ; varying vec3 vN; varying vec3 vV; void main(){ vZ = position.z; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength, uLen; varying float vZ; varying vec3 vN; varying vec3 vV;
      void main(){ float along = 1.0 - clamp(vZ / uLen, 0.0, 1.0); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float a = uStrength * along * along * edge; gl_FragColor = vec4(uColor * a, a); }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.layers.set(1);
  m.renderOrder = 4;
  m.castShadow = false;
  return m;
}
// Lamps: glowing lens discs (+ optional beams and one spot light) at local positions facing +Z.
export function lamps(list, o = {}) {
  const g = new THREE.Group();
  const lit = !!o.lit;
  const lens = lampGlow(lit, o.color ?? 0xfff2d0, o.glow ?? 8);
  for (const L of list) {
    const d = new THREE.Mesh(cached("lampdisc" + (L.r ?? 0.1), () => new THREE.CircleGeometry(L.r ?? 0.1, 16)), L.red ? lampGlow(lit, 0xff3020, 6) : lens);
    d.position.set(...L.at);
    if (L.back) d.rotation.y = Math.PI;
    if (lit) d.layers.set(1);
    g.add(d);
    if (lit && o.beams !== false && !L.red && !L.noBeam) {
      const b = beamCone(o.beamLen ?? 16, (L.r ?? 0.1) * 0.9, o.beamR ?? 2.2, o.color ?? 0xfff0d0, o.beamAmt ?? 0.3);
      b.position.set(...L.at);
      b.rotation.x = (o.beamDown ?? 4) * DEG;
      g.add(b);
    }
  }
  if (lit && o.light !== false && list.length) {
    const front = list.filter((L) => !L.red && !L.back);
    if (front.length) {
      const c = front.reduce((s, L) => [s[0] + L.at[0] / front.length, s[1] + L.at[1] / front.length, s[2] + L.at[2] / front.length], [0, 0, 0]);
      const sl = new THREE.SpotLight(o.color ?? 0xfff0d0, o.power ?? 40, o.range ?? 40, 0.5, 0.6, 1.4);
      sl.position.set(...c);
      sl.target.position.set(c[0], c[1] - 1.2, c[2] + 10);
      g.add(sl, sl.target);
    }
  }
  return g;
}

// ---------------------------------------------------------------- baked people (drivers, crews)
// A posed period figure baked to one vertex-coloured mesh (see crowd.js). look: Figure spec.
// lod: "mid" (default: sculpted body lod 3, ~24k triangles), "far" (body lod 4, coarse head, ~7k) or "hero".
const FIG_LOD = { hero: { lod: 1, face: 1 }, mid: { lod: 3, face: 2 }, far: { lod: 4, face: 5 } };
export function bakedFigure(look, pose = "sit_car", lod = "mid") {
  const L = FIG_LOD[lod] || FIG_LOD.mid;
  const geo = bakeFigure({ ...look, lod: L.lod, drawnFace: lod === "hero" ? undefined : false, face: { ...(look.face || {}), lod: L.face } }, pose);
  const m = new THREE.Mesh(geo, M("vfigure", { color: 0xffffff, vertexColors: true, roughness: 0.85, rim: 1, lineW: 0.5 }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export const CREW = {
  chauffeur: { coat: "#1e1e22", skirt: "jacket", hat: "peaked", hatColor: "#1a1a1c", mustache: "full", gloves: "#2a2420" },
  officer: { coat: "#5f6358", skirt: "tunic", belt: true, hat: "peaked", hatColor: "#5f6358", mustache: "full" },
  french: { coat: "#6f8194", skirt: "greatcoat", belt: true, hat: "adrian", mustache: "full" },
  british: { coat: "#6f6446", skirt: "tunic", belt: true, hat: "peaked", hatColor: "#6f6446", mustache: "toothbrush" },
  german: { coat: "#5f6358", skirt: "tunic", belt: true, hat: "stahlhelm", mustache: "none" },
  coachman: { coat: "#1c1c20", skirt: "greatcoat", hat: "top", mustache: "walrus", gloves: "#d8d4c8" },
  peasant: { coat: "#4a3a2a", skirt: "jacket", hat: "flatcap", beard: "short", mustache: "full" },
  cabby: { coat: "#2a2824", skirt: "greatcoat", hat: "bowler", mustache: "walrus" },
  pilot: { coat: "#3b2a1e", skirt: "jacket", hat: "pilot", mustache: "none" },
};

// ---------------------------------------------------------------- misc helpers
export function tagCached(obj) { obj.traverse((o) => { if (o.geometry) o.geometry.userData.cached = true; }); return obj; }
export function shadowless(obj) { obj.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return obj; }
// Smooth periodic noise from a seed (pure function of t) for idle shake.
export function jitter(t, seed = 0, f = 9) { return Math.sin(t * f + seed * 3.1) * 0.6 + Math.sin(t * f * 1.93 + seed * 1.7) * 0.4; }
export { smoothstep, clamp, lerp, DEG, rng };
