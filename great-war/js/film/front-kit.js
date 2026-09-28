// Construction kit for the war-front sets and props (front.js, front-*.js):
// geometry baking and merging, instancing, a stretched-grid terrain with vertex paint,
// the recurring trench materials (sandbags, planks, corrugated iron, wattle, duckboards),
// still water that reflects the sky, and a lighting rig tuned for the front.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { box, lathe, tube, cached } from "./figures.js";
import { M, textTexture } from "./props.js";
import { lightRig } from "./rig.js";
import { rng, clamp, lerp, smoothstep, fbm2, noise2, DEG } from "./util.js";

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// Matrix from position, rotation (radians, "YXZ": yaw, then pitch, then roll) and scale.
export function mat4(p = [0, 0, 0], r = [0, 0, 0], s = 1, out = new THREE.Matrix4()) {
  _e.set(r[1] || 0, r[0] || 0, r[2] || 0, "YXZ");
  _q.setFromEuler(_e);
  if (typeof s === "number") _s.set(s, s, s); else _s.set(s[0], s[1], s[2]);
  return out.compose(_v.set(p[0], p[1], p[2]), _q, _s);
}

// Clone a geometry, bake a transform, optionally give it a flat vertex colour.
export function xf(geo, p, r, s, color) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(mat4(p, r, s));
  if (color != null) paintGeo(g, color);
  return g;
}
export function paintGeo(g, color) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

// Merge non-indexed geometries (position, normal, optional colour, uv when every part has one).
export function mergeGeos(geos, withColor = false) {
  let n = 0;
  const list = [];
  for (let g of geos) { if (!g) continue; if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); list.push(g); n += g.attributes.position.count; }
  const withUV = list.length > 0 && list.every((g) => g.attributes.uv);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = withColor ? new Float32Array(n * 3) : null, uv = withUV ? new Float32Array(n * 2) : null;
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (col) { if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3); }
    if (uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  if (col) out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (uv) out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// Collects static pieces per material and merges each material's pieces into one mesh.
export class Bucket {
  constructor() { this.parts = new Map(); }
  add(mat, geo, p, r, s, color) {
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(xf(geo, p, r, s, color));
    return this;
  }
  addRaw(mat, geo) { if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo); return this; }
  build(group, o = {}) {
    for (const [mat, geos] of this.parts) {
      if (!geos.length) continue;
      const m = new THREE.Mesh(mergeGeos(geos, !!mat.vertexColors), mat);
      m.castShadow = o.cast ?? true; m.receiveShadow = o.receive ?? true;
      group.add(m);
    }
    this.parts.clear();
    return group;
  }
}

// InstancedMesh from items [{p:[x,y,z], r:[yaw,pitch,roll], s, c:colour}].
export function instances(geo, mat, items, o = {}) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const col = new THREE.Color();
  items.forEach((it, i) => {
    im.setMatrixAt(i, it.m || mat4(it.p, it.r || [0, 0, 0], it.s ?? 1, _m));
    if (o.colors !== false && it.c != null) im.setColorAt(i, col.set(it.c));
  });
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = o.cast ?? true; im.receiveShadow = o.receive ?? true;
  im.computeBoundingSphere();
  return im;
}

// ------------------------------------------------------------------ terrain
// Axis coordinates: uniform `step` inside [d0, d1], growing by (1 + growth) per row out to [e0, e1].
export function axis(e0, e1, d0, d1, step, growth = 0.08) {
  d0 = clamp(d0, e0, e1); d1 = clamp(d1, e0, e1);
  const mid = [];
  const n = Math.max(1, Math.round((d1 - d0) / step));
  for (let i = 0; i <= n; i++) mid.push(d0 + ((d1 - d0) * i) / n);
  const lo = [], hi = [];
  let s = step, x = d0;
  while (x > e0 + 1e-6) { s *= 1 + growth; x = Math.max(e0, x - s); if (x - e0 < s * 0.35) x = e0; lo.push(x); }
  s = step; x = d1;
  while (x < e1 - 1e-6) { s *= 1 + growth; x = Math.min(e1, x + s); if (e1 - x < s * 0.35) x = e1; hi.push(x); }
  return Float64Array.from([...lo.reverse(), ...mid, ...hi]);
}
function cell(arr, v) {
  let lo = 0, hi = arr.length - 1;
  if (v <= arr[0]) return 0;
  if (v >= arr[hi]) return hi - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m] <= v) lo = m; else hi = m; }
  return lo;
}
// Grid terrain over xs × zs with a height function and vertex paint (x, y, z, nx, ny, nz) -> [r,g,b].
export function gridTerrain(o) {
  const { xs, zs, height } = o;
  const nx = xs.length, nz = zs.length;
  const H = new Float32Array(nx * nz), pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = height(x, z);
    H[k] = y; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (o.skip && o.skip(xs[i], zs[j], xs[i + 1], zs[j + 1])) continue;
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(q < idx.length ? idx.slice(0, q) : idx, 1));
  g.computeVertexNormals();
  if (o.paint) {
    const nor = g.attributes.normal.array, col = new Float32Array(nx * nz * 3);
    for (let k = 0; k < nx * nz; k++) {
      const c = o.paint(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]);
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  }
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, o.material);
  mesh.receiveShadow = true; mesh.castShadow = !!o.castShadow;
  const heightAt = (x, z) => {
    const i = cell(xs, x), j = cell(zs, z);
    const u = clamp((x - xs[i]) / (xs[i + 1] - xs[i])), v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]));
    const ha = H[j * nx + i], hb = H[j * nx + i + 1], hc = H[(j + 1) * nx + i], hd = H[(j + 1) * nx + i + 1];
    return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
  };
  return { mesh, heightAt };
}
// Linear colour helpers for vertex paint (sRGB hex -> linear rgb array)
export function lin(hex) { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; }
export function mix3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

// ------------------------------------------------------------------ period materials
export const FM = {
  earth: (c = 0xffffff) => M("fr-earth" + c, { color: c, vertexColors: true, roughness: 0.95, pattern: "plaster", patScale: 0.9, hatch: 1.1, paint: 0.3 }),
  wallEarth: (c) => M("fr-wall" + c, { color: c, roughness: 0.95, pattern: "plaster", patScale: 1.6, hatch: 1.3, paint: 0.35 }),
  mud: (c = 0x3a3026) => M("fr-mud" + c, { color: c, map: mudTexture(), roughness: 0.55, hatch: 1.2, paint: 0.3 }),
  bag: () => M("fr-bag", { color: 0xffffff, map: hessianTexture(), roughness: 1, hatch: 1.5, paint: 0.35, lineW: 0.75 }),
  plank: (c = 0x5a4632) => M("fr-plank" + c, { color: c, map: boardTexture(), roughness: 0.85, hatch: 1.2, paint: 0.25 }),
  timber: (c = 0x4a3a2a) => M("fr-timber" + c, { color: c, roughness: 0.85, pattern: "planks", patScale: 3, hatch: 1.2, paint: 0.25 }),
  stake: (c = 0x3e3024) => M("fr-stake" + c, { color: c, roughness: 0.9, hatch: 1.2 }),
  iron: (c = 0x5a5650) => M("fr-iron" + c, { color: c, roughness: 0.6, metalness: 0.35, pattern: "planks", patScale: 2.5, hatch: 1.1, paint: 0.4, lineW: 0.6 }),
  rust: () => M("fr-rust", { color: 0x5a3a26, roughness: 0.8, metalness: 0.2, hatch: 1.2, paint: 0.4 }),
  wattle: (c = 0x4a3c2c) => M("fr-wattle" + c, { color: c, roughness: 0.9, hatch: 1.3, lineW: 0.7 }),
  concrete: (c = 0x8a8880) => M("fr-concrete" + c, { color: c, roughness: 0.95, pattern: "planks", patScale: 1.4, hatch: 1.0, paint: 0.3 }),
  steel: (c = 0x3c3e3c) => M("fr-steel" + c, { color: c, roughness: 0.45, metalness: 0.6 }),
  wood: (c = 0x4a3322) => M("fr-wood" + c, { color: c, roughness: 0.6 }),
  cloth: (c) => M("fr-cloth" + c, { color: c, roughness: 1, side: THREE.DoubleSide, hatch: 1.2 }),
  wire: () => M("fr-wire", { color: 0x2a2622, roughness: 0.6, metalness: 0.4, lineW: 0.5 }),
  vc: (key = "vc", o = {}) => M("fr-vc-" + key, { color: 0xffffff, vertexColors: true, roughness: 0.9, hatch: 1.2, ...o }),
};

// ------------------------------------------------------------------ geometry library (cached)
// Sandbag: a filled hessian bag, 0.5 x 0.14 x 0.27 m, pinched ends, tied ear at +x.
export function sandbagGeo(lod = 0, v = 0) {
  return cached("fk:bag" + lod + ":" + v, () => {
    const g = lod ? new THREE.BoxGeometry(1, 1, 1, 2, 1, 2) : new THREE.BoxGeometry(1, 1, 1, 6, 2, 3);
    const p = g.attributes.position;
    const ph = v * 1.7 + 0.3;
    for (let i = 0; i < p.count; i++) {
      let u = p.getX(i) * 2, vv = p.getY(i) * 2, w = p.getZ(i) * 2;
      // soft cross-section (superellipse, exponent 3)
      const r = Math.pow(Math.pow(Math.abs(vv), 3) + Math.pow(Math.abs(w), 3), 1 / 3) || 1;
      const k = Math.max(Math.abs(vv), Math.abs(w)) / r;
      vv *= k; w *= k;
      // gathered ends: the tied mouth at +x is pinched into a short flat ear
      const end = Math.pow(Math.abs(u), 5);
      const pinch = 1 - end * (u > 0 ? 0.5 : 0.25);
      const flat = u > 0.8 ? lerp(1, 0.5, (u - 0.8) / 0.2) : 1;
      const x = u * 0.25 + (u > 0.9 ? (u - 0.9) * 0.35 : 0);
      // lumps of the fill, different in each variant
      const lump = 1 + 0.07 * Math.sin(u * 3.1 + ph) * Math.cos(w * 2.3 + ph * 2) + 0.04 * Math.sin(u * 7 + w * 3 + ph * 3);
      let y = vv * 0.062 * pinch * flat * lump;
      const z = w * 0.135 * pinch * (1 + 0.06 * (1 - vv * vv)) * (1 + 0.03 * Math.sin(u * 4 + ph));
      if (y < 0) y *= 0.8;
      y += 0.008 * Math.sin(u * 2.2 + ph) * (1 - Math.abs(w));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  });
}
// Plank 1 x 0.2 x 0.032 (scaled per instance); board for revetment and duckboards.
export const plankGeo = () => cached("fk:plank", () => new THREE.BoxGeometry(1, 0.2, 0.032));
export const beamGeo = () => cached("fk:beam", () => new THREE.BoxGeometry(1, 1, 1));
export const stakeGeo = () => cached("fk:stake", () => { const g = new THREE.CylinderGeometry(0.035, 0.045, 1, 6); g.translate(0, 0.5, 0); return g; });
// Corrugated iron sheet: long axis along object X (1.83 m), corrugation across y (0.66 m).
export function corrugatedGeo() {
  return cached("fk:corr", () => {
    const L = 1.83, W = 0.66, cols = 3, rows = 30, amp = 0.018, pitch = 0.076;
    const g = new THREE.PlaneGeometry(L, W, cols, rows);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      p.setZ(i, amp * Math.sin((y / pitch) * Math.PI * 2) + 0.03 * Math.sin((x / L) * Math.PI) );
    }
    g.computeVertexNormals();
    return g;
  });
}
// Wattle hurdle: stakes with woven withies, 2 m wide, 1.3 m high, origin bottom-centre, facing +Z.
export function hurdleGeo(v = 0) {
  return cached("fk:hurdle" + v, () => {
    const r = rng(31 + v * 7);
    const W = 2.0, Hh = 1.3, nS = 6, rows = 13;
    const parts = [];
    const sx = (i) => -W / 2 + (i * W) / (nS - 1);
    for (let i = 0; i < nS; i++) {
      const s = new THREE.CylinderGeometry(0.028, 0.034, Hh + 0.15, 5); s.translate(sx(i) + (r() - 0.5) * 0.04, (Hh + 0.15) / 2 - 0.05, 0);
      parts.push(s);
    }
    for (let k = 0; k < rows; k++) {
      const y = 0.06 + (k * (Hh - 0.1)) / (rows - 1);
      const pts = [];
      const ph = k % 2 ? 1 : -1;
      for (let i = 0; i <= (nS - 1) * 2; i++) {
        const x = -W / 2 - 0.05 + (i * (W + 0.1)) / ((nS - 1) * 2);
        const z = (i % 2 === 0 ? ph * (i / 2 % 2 ? 1 : -1) : 0) * 0.03;
        pts.push([x, y + (r() - 0.5) * 0.02, z]);
      }
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
      parts.push(new THREE.TubeGeometry(curve, 22, 0.015 + r() * 0.006, 3, false));
    }
    return mergeGeos(parts);
  });
}
// Duckboard (trench board): 1.83 m along X, 0.56 m wide, slats on two runners; origin at the bottom centre.
export function duckboardGeo(broken = 0) {
  return cached("fk:duck" + broken, () => {
    const parts = [];
    for (const z of [-0.2, 0.2]) { const b = new THREE.BoxGeometry(1.83, 0.07, 0.065); b.translate(0, 0.035, z); parts.push(b); }
    const n = 13;
    for (let i = 0; i < n; i++) {
      if (broken && (i === 4 || i === 9)) continue;
      const s = new THREE.BoxGeometry(0.075, 0.024, 0.56); s.translate(-0.84 + (i * 1.68) / (n - 1), 0.082, 0); parts.push(s);
    }
    return mergeGeos(parts);
  });
}
// Iron screw picket (long or short) with three eyes; origin at ground level.
export function picketGeo(long = true) {
  return cached("fk:picket" + long, () => {
    const Hh = long ? 1.45 : 0.6;
    const parts = [];
    const s = new THREE.CylinderGeometry(0.014, 0.014, Hh, 5); s.translate(0, Hh / 2, 0); parts.push(s);
    for (let k = 0; k < (long ? 3 : 1); k++) { const t = new THREE.TorusGeometry(0.03, 0.007, 3, 6); t.translate(0.03, Hh - 0.05 - k * 0.42, 0); parts.push(t); }
    return mergeGeos(parts);
  });
}
// Shattered tree trunk with splintered top and stub branches; origin at the base. Vertex coloured.
export function shatteredTreeGeo(v = 0) {
  return cached("fk:tree" + v, () => {
    const r = rng(101 + v * 13);
    const Hh = 3.5 + r() * 7;
    const bark = 0x2e2620, wood = 0x8a7a62;
    const parts = [];
    const lean = [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5];
    const pts = [[0, 0, 0], [lean[0] * 0.3, Hh * 0.35, lean[1] * 0.3], [lean[0] * 0.7, Hh * 0.7, lean[1] * 0.7], [lean[0], Hh, lean[1]]];
    const R = 0.13 + r() * 0.12;
    parts.push(paintGeo(tube(pts, R, 7, false, (u) => 1.15 - u * 0.5), bark));
    // splinters at the broken top
    const top = pts[3];
    const nsp = 3 + Math.floor(r() * 3);
    for (let i = 0; i < nsp; i++) {
      const a = (i / nsp) * Math.PI * 2 + r();
      const h = 0.4 + r() * 1.1;
      const c = new THREE.ConeGeometry(R * 0.35, h, 3);
      c.translate(0, h / 2, 0);
      c.rotateZ((r() - 0.5) * 0.5); c.rotateX((r() - 0.5) * 0.4);
      c.translate(top[0] + Math.cos(a) * R * 0.35, top[1] - 0.1, top[2] + Math.sin(a) * R * 0.35);
      parts.push(paintGeo(c.toNonIndexed(), i % 2 ? wood : bark));
    }
    // stub branches, broken
    const nb = Math.floor(r() * 4);
    for (let i = 0; i < nb; i++) {
      const y = Hh * (0.4 + r() * 0.5), a = r() * Math.PI * 2, L = 0.5 + r() * 1.6;
      const b = [[lean[0] * y / Hh, y, lean[1] * y / Hh], [lean[0] * y / Hh + Math.cos(a) * L * 0.6, y + L * 0.35, lean[1] * y / Hh + Math.sin(a) * L * 0.6], [lean[0] * y / Hh + Math.cos(a) * L, y + L * 0.8, lean[1] * y / Hh + Math.sin(a) * L]];
      parts.push(paintGeo(tube(b, R * 0.3, 4, false, (u) => 1 - u * 0.7), bark));
    }
    return mergeGeos(parts, true);
  });
}
// Irregular clod / stone
export function clodGeo(v = 0) {
  return cached("fk:clod" + v, () => {
    const r = rng(7 + v * 17);
    const g = new THREE.IcosahedronGeometry(1, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.7 + r() * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.6, p.getZ(i) * k); }
    g.computeVertexNormals();
    return g;
  });
}

// ------------------------------------------------------------------ drawn surface textures
// Procedural canvas textures that keep detail in the light (the ink shading flattens sunlit
// relief): strata, pebbles and pick marks in trench walls, boot-churned mud, hessian bags.
function strokes(g, r, n, w, h, col, len, wid, ang, jit = 0.4) {
  g.strokeStyle = col; g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, a = ang + (r() - 0.5) * jit, l = len * (0.5 + r());
    g.lineWidth = wid * (0.5 + r());
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
}
export function earthTexture(kind = "clay") {
  const tex = textTexture("fk-earth:" + kind, (g, w, h) => {
    const r = rng(kind.length * 31 + 7);
    const chalk = kind === "chalk", gal = kind === "gallipoli";
    g.fillStyle = "#b8b0a0"; g.fillRect(0, 0, w, h);
    // soil strata: wavering horizontal bands
    for (let k = 0; k < 14; k++) {
      const y0 = r() * h, th = 6 + r() * 26, dark = r() < 0.55;
      g.fillStyle = dark ? `rgba(40,30,20,${0.06 + r() * 0.1})` : `rgba(255,248,230,${0.05 + r() * 0.08})`;
      g.beginPath(); g.moveTo(0, y0);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y0 + Math.sin(x * 0.02 + k) * 6 + (r() - 0.5) * 6);
      for (let x = w; x >= 0; x -= 32) g.lineTo(x, y0 + th + Math.sin(x * 0.02 + k) * 6 + (r() - 0.5) * 6);
      g.fill();
    }
    // blotches
    for (let i = 0; i < 60; i++) {
      const x = r() * w, y = r() * h, rad = 10 + r() * 50;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.5 ? "40,30,22" : "250,240,220";
      gr.addColorStop(0, `rgba(${c},${0.08 + r() * 0.08})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // pick and shovel marks: short slanted strokes in rows
    strokes(g, r, chalk ? 160 : 110, w, h, "rgba(30,22,14,0.35)", 16, 2.2, 1.2, 0.5);
    strokes(g, r, 60, w, h, "rgba(255,250,235,0.25)", 14, 1.6, 1.2, 0.5);
    // cracks
    g.strokeStyle = "rgba(20,14,10,0.5)";
    for (let i = 0; i < 18; i++) {
      let x = r() * w, y = r() * h; g.lineWidth = 0.8 + r() * 1.2; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 30; y += 6 + r() * 16; g.lineTo(x, y); }
      g.stroke();
    }
    // pebbles / flints: light stones with a dark underside
    const np = gal ? 520 : chalk ? 180 : 220;
    for (let i = 0; i < np; i++) {
      const x = r() * w, y = r() * h, rx = 1.5 + r() * r() * (gal ? 9 : 6), ry = rx * (0.5 + r() * 0.4);
      g.fillStyle = chalk ? "rgba(30,28,30,0.75)" : "rgba(30,22,16,0.55)";
      g.beginPath(); g.ellipse(x, y + ry * 0.5, rx, ry, r() * 0.6, 0, Math.PI * 2); g.fill();
      if (!chalk) { g.fillStyle = `rgba(240,232,214,${0.5 + r() * 0.4})`; g.beginPath(); g.ellipse(x, y, rx * 0.9, ry * 0.8, r() * 0.6, 0, Math.PI * 2); g.fill(); }
    }
    // roots
    if (!chalk) { g.strokeStyle = "rgba(25,18,12,0.45)"; for (let i = 0; i < 8; i++) { let x = r() * w, y = r() * h * 0.4; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 20; y += 8 + r() * 10; g.lineTo(x, y); } g.stroke(); } }
  }, 512, 512);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
export function mudTexture(kind = "mud") {
  const tex = textTexture("fk-mud:" + kind, (g, w, h) => {
    const r = rng(kind.length * 17 + 3);
    g.fillStyle = "#a8a092"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, rad = 8 + r() * 44;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const c = r() < 0.6 ? "30,24,16" : "240,232,215";
      gr.addColorStop(0, `rgba(${c},${0.1 + r() * 0.12})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // boot prints: paired ovals with a dark heel
    for (let i = 0; i < 70; i++) {
      const x = r() * w, y = r() * h, a = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.5;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = "rgba(25,18,12,0.35)"; g.beginPath(); g.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(25,18,12,0.45)"; g.beginPath(); g.ellipse(-12, 0, 5, 5, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(240,230,210,0.3)"; g.lineWidth = 1.2; g.beginPath(); g.ellipse(1, -1, 13, 6, 0, Math.PI, Math.PI * 2); g.stroke();
      g.restore();
    }
    strokes(g, r, 120, w, h, "rgba(20,15,10,0.3)", 22, 1.5, 0, 0.6);
    strokes(g, r, 60, w, h, "rgba(245,238,220,0.28)", 16, 1.4, 0, 0.6);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "20,14,8" : "235,228,210"},${0.3 + r() * 0.3})`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, Math.PI * 2); g.fill(); }
  }, 512, 512);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
export function boardTexture() {
  const tex = textTexture("fk-board", (g, w, h) => {
    const r = rng(41);
    g.fillStyle = "#c4beb2"; g.fillRect(0, 0, w, h);
    // grain: long wavy lines along the board
    for (let i = 0; i < 70; i++) {
      const y0 = r() * h, a = 0.5 + r() * 2, ph = r() * 6;
      g.strokeStyle = `rgba(${r() < 0.7 ? "50,36,22" : "250,240,220"},${0.12 + r() * 0.2})`; g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath(); g.moveTo(0, y0);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.012 + ph) * a + Math.sin(x * 0.05 + ph) * a * 0.3);
      g.stroke();
    }
    // knots
    for (let i = 0; i < 5; i++) {
      const x = r() * w, y = r() * h, rx = 5 + r() * 9, ry = rx * 0.55;
      g.fillStyle = "rgba(40,26,14,0.55)"; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(40,26,14,0.35)"; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, rx * 2, ry * 1.8, 0, 0, Math.PI * 2); g.stroke();
    }
    // mud splash and water stain toward one edge, darker ends, nail heads
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, "rgba(40,30,20,0.45)"); gr.addColorStop(0.45, "rgba(40,30,20,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (const x0 of [0, w - 40]) { const ge = g.createLinearGradient(x0, 0, x0 + 40, 0); const a = x0 === 0; ge.addColorStop(a ? 0 : 1, "rgba(30,20,12,0.5)"); ge.addColorStop(a ? 1 : 0, "rgba(30,20,12,0)"); g.fillStyle = ge; g.fillRect(x0, 0, 40, h); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,30,20,${0.1 + r() * 0.25})`; g.beginPath(); g.arc(r() * w, h * (0.5 + r() * 0.5), 2 + r() * 8, 0, Math.PI * 2); g.fill(); }
    for (const x of [18, w - 18]) for (const y of [h * 0.3, h * 0.7]) { g.fillStyle = "rgba(20,16,14,0.85)"; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill(); }
  }, 512, 128);
  return tex;
}
export function hessianTexture() {
  const tex = textTexture("fk-hessian", (g, w, h) => {
    const r = rng(77);
    g.fillStyle = "#c8c0ae"; g.fillRect(0, 0, w, h);
    // coarse weave hint: faint rows and columns
    for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(40,30,20,${0.04 + r() * 0.05})`; g.fillRect(0, y, w, 1.5); }
    for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(40,30,20,${0.03 + r() * 0.04})`; g.fillRect(x, 0, 1.5, h); }
    // stains and mud
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, rad = 10 + r() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(50,38,24,${0.15 + r() * 0.2})`); gr.addColorStop(1, "rgba(50,38,24,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // seams near the edges, creases
    g.strokeStyle = "rgba(30,22,14,0.55)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, h * 0.08); g.lineTo(w, h * 0.1); g.stroke();
    g.beginPath(); g.moveTo(w * 0.92, 0); g.lineTo(w * 0.9, h); g.stroke();
    strokes(g, r, 22, w, h, "rgba(30,22,14,0.35)", 30, 1.5, 0.3, 1.2);
    // a faded stencil on some faces
    g.fillStyle = "rgba(30,24,18,0.3)"; g.font = "700 38px 'Special Elite', monospace"; g.fillText("W↑D", w * 0.28, h * 0.62);
  }, 256, 256);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ------------------------------------------------------------------ period signboard
export function signTexture(text, o = {}) {
  return textTexture("fsign:" + text + (o.bg || ""), (g, w, h) => {
    const r = rng(text.length * 7 + 3);
    g.fillStyle = o.bg || "#5a4a36"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "20,14,8" : "120,100,70"},${0.08 + r() * 0.1})`; g.fillRect(0, r() * h, w, 1 + r() * 3); }
    g.fillStyle = o.ink || "#e8e0cc";
    g.font = `700 ${o.size || 64}px 'Special Elite', 'Courier New', monospace`;
    g.textAlign = "center"; g.textBaseline = "middle";
    const lines = String(text).split("\n");
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (o.size || 64) * 1.1));
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,45,30,${r() * 0.35})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 3); }
  }, 512, 160);
}

// ------------------------------------------------------------------ still water (puddles, flooded craters)
// Flat water that mirrors the sky gradient, dark and muddy when seen from above, with ripples,
// a posterised moon/sun glint and rain rings. Fogged like the rest of the scene.
export function stillWaterMaterial(o = {}) {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uHorizon: { value: new THREE.Color(o.horizon ?? 0x8a8e92) }, uZenith: { value: new THREE.Color(o.zenith ?? 0x3a4250) },
    uMud: { value: new THREE.Color(o.mud ?? 0x1e1a14) }, uSun: { value: new THREE.Vector3(...(o.sunDir || [0.3, 0.3, -1])).normalize() },
    uSunCol: { value: new THREE.Color(o.sunColor ?? 0xffe8c8) }, uGlint: { value: o.glint ?? 1 }, uRain: { value: o.rain ?? 0 }, uGain: { value: o.gain ?? 1 },
    uScum: { value: o.scum ?? 0.25 },
  }]);
  const m = new THREE.ShaderMaterial({
    uniforms: u, fog: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime, uGlint, uRain, uGain, uScum; uniform vec3 uHorizon, uZenith, uMud, uSun, uSunCol;
      varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        vec2 q = vW.xz;
        vec3 N = vec3(0.0, 1.0, 0.0);
        N.xz += (vec2(n(q * 1.7 + uTime * 0.15), n(q.yx * 1.9 - uTime * 0.12)) - 0.5) * 0.06;
        // rain rings
        if (uRain > 0.0) {
          vec2 c = floor(q * 2.2); vec2 f = fract(q * 2.2) - 0.5;
          float ph = fract(uTime * 1.3 + h(c) * 7.0);
          float d = length(f + (vec2(h(c + 3.1), h(c + 7.7)) - 0.5) * 0.5);
          float ring = smoothstep(0.05, 0.0, abs(d - ph * 0.45)) * (1.0 - ph);
          N.xz += normalize(f + 1e-3) * ring * 0.35 * uRain;
        }
        N = normalize(N);
        vec3 R = reflect(-V, N);
        float el = clamp(R.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uZenith, pow(el, 0.55));
        float fres = 0.22 + 0.78 * pow(1.0 - max(dot(N, V), 0.0), 3.0);
        float scum = smoothstep(0.55, 0.8, n(q * 0.6 + 11.0)) * uScum;
        vec3 col = mix(uMud, sky, fres * (1.0 - scum));
        // posterise into ink bands
        float l = dot(col, vec3(0.3, 0.6, 0.1));
        col *= 0.85 + 0.3 * step(0.5, fract(l * 5.0 + n(q * 0.8) * 0.4));
        // hard glint streaks of the sun / moon
        float sp = pow(max(dot(R, uSun), 0.0), 90.0);
        float streak = smoothstep(0.3, 0.45, sp + (n(q * vec2(0.4, 3.0) + uTime * 0.3) - 0.5) * 0.25);
        col += uSunCol * streak * uGlint;
        gl_FragColor = vec4(col * uGain, 1.0);
        #include <fog_fragment>
      }`,
  });
  m.userData.water = true;
  return m;
}

// ------------------------------------------------------------------ lighting for the front
// Wraps the shared rig with a balance that keeps earth brown-grey (not red) at dawn and dusk,
// a readable moonlit night and a thick, pale fog. Returns the rig (sun, hemi, sky, fog, grade...).
export function frontRig(group, s, o = {}) {
  const rig = lightRig(group, s, o);
  const time = s.time || "day", weather = s.weather || "clear";
  const overcast = ["overcast", "rain", "snow", "fog", "storm"].includes(weather);
  const sun = rig.sun, hemi = rig.hemi;
  if (time === "dusk") {
    // a golden, not red, low sun: the dusk grade already warms highlights and cools shadows
    sun.color.set(overcast ? 0xd8d0c0 : 0xffdca8); sun.intensity = overcast ? 1.5 : 2.9;
    hemi.color.set(0x86949a); hemi.groundColor.set(0x3e3a32); hemi.intensity = overcast ? 1.0 : 0.75;
    if (!overcast) { const u = rig.sky.material.uniforms; u.uMid.value.set(0xa08a6a); u.uTop.value.set(0x1e2a36); u.uBot.value.set(0x2a2822); u.uSunCol.value.set(0xffc27a); u.uCloudCol.value.set(0x383430); }
  } else if (time === "dawn") {
    sun.color.set(overcast ? 0xd0ccc8 : 0xffd2b4); sun.intensity = overcast ? 1.5 : 2.8;
    hemi.color.set(0x98a4bc); hemi.groundColor.set(0x3a342c); hemi.intensity = overcast ? 1.0 : 0.8;
    if (!overcast) { const u = rig.sky.material.uniforms; u.uMid.value.set(0xb8a898); u.uTop.value.set(0x2a3a58); u.uSunAmt.value = 1.1; }
  } else if (time === "night") {
    sun.color.set(0x9cb2e6); sun.intensity = s.moon ?? (s.snow || weather === "snow" ? 2.4 : 1.7);
    hemi.color.set(0x3a4a70); hemi.groundColor.set(0x0c0c10); hemi.intensity = 0.45;
  } else if (overcast) {
    hemi.intensity = 1.05;
  }
  // fog colour matched to the sky's horizon so the land melts into it
  const sky = rig.sky.material.uniforms;
  const fogC = rig.fog.color;
  if (weather === "fog") {
    const base = time === "night" ? 0x1e2634 : time === "dawn" ? 0xa4a6aa : time === "dusk" ? 0x7e7676 : 0xacaeae;
    fogC.set(base);
    rig.fog.density = s.fogDensity ?? (time === "night" ? 0.055 : 0.055);
    sky.uMid.value.set(base); sky.uBot.value.set(base); sky.uTop.value.lerp(new THREE.Color(base), 0.6);
    sky.uCloud.value = 0.3;
    // fog scatters the light: a faint sun, a strong even sky
    sun.intensity *= 0.3; hemi.intensity *= 1.7;
    hemi.color.set(time === "night" ? 0x3a4a68 : 0xb4b8c0); hemi.groundColor.set(time === "night" ? 0x10121a : 0x6a6660);
  } else if (time === "night") {
    fogC.set(0x10161f);
  } else if (overcast && weather !== "rain" && weather !== "snow" && weather !== "storm") {
    rig.fog.density = s.fogDensity ?? 0.008;
  } else if (time === "dawn" || time === "dusk") {
    fogC.copy(sky.uMid.value).lerp(new THREE.Color(time === "dawn" ? 0x7a7a80 : 0x5a4e4e), 0.5);
  }
  // supply our own sky fill at the ratio the shot needs, so the director does not add its
  // own coloured fill (its dusk fill is mauve): fill = ratio x key, with our neutral colours
  const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const ratio = s.fill ?? o.fill ?? (weather === "fog" ? 0.55 : time === "night" ? 0.26 : time === "dawn" || time === "dusk" ? 0.4 : overcast ? 0.42 : 0.3);
  const keyE = sun.intensity * lum(sun.color);
  const hemiL = (lum(hemi.color) + lum(hemi.groundColor)) / 2;
  hemi.intensity = Math.max(hemi.intensity, (ratio * 1.04 * keyE) / Math.max(hemiL, 1e-3));
  rig.fillRatio = ratio;
  rig.fogColor = fogC.toArray();
  rig.fogDensity = rig.fog.density;
  rig.skyHorizon = sky.uMid.value.clone();
  rig.skyZenith = sky.uTop.value.clone();
  return rig;
}
export function finishFront(group, rig, extra = {}) {
  const { gradeOverride, fx, ...rest } = extra;
  return {
    group, fog: rig.fog, grade: rig.grade, rimDir: rig.rimDir, rimColor: rig.rimColor, rimAmt: 0.7,
    ...rest,
    gradeOverride: { fogColor: rig.fogColor, fogDensity: rig.fogDensity, ...(gradeOverride || {}) },
    fx: [...rig.fx, ...(fx || [])],
  };
}
// Quad a-b-c-d ([x,y,z] each) whose front face looks along dir [x,y,z].
export function quadFacing(pa, pb, pc, pd, dir) {
  const e1 = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], e2 = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const flip = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] < 0;
  const v = flip ? [...pa, ...pc, ...pb, ...pa, ...pd, ...pc] : [...pa, ...pb, ...pc, ...pa, ...pc, ...pd];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
