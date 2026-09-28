// Trees, forests, scrub, barbed wire, tents and graves. (Horses and camels: animals.js)
//
// treeGeometry(kind, seed, o) — vertex-coloured merged geometry, ground at y = 0, metres.
//   kinds: pine (spruce / fir, tiered) · fir (narrow fir) · scots (Scots pine) · oak · beech · bare (leafless broadleaf)
//          birch · poplar (Lombardy) · palm (date palm) · olive · cypress · dead (shattered) · stump
//          bush · scrub (maquis clump) · thorn (desert shrub)
//   o.lod: 0 full, 1 far (fewer triangles) · o.snow: snow on branches / crowns
// forest(o) — instanced trees. Options (all optional):
//   n (candidates), kinds [], area [x0, z0, x1, z1], heightAt(x, z), seed, scale, shadows, clear [[x, z, r]...]
//   density(x, z, y) -> 0..1 keep probability · minNy (reject slopes steeper than this ground-normal y)
//   lod { center: [x, z], near: m, far: m } — full detail within `near` of center, simplified to `far` (default 3 × near),
//   silhouettes beyond (default near 140)
//   snow (bool) · tint (colour variation 0..1, default 0.18) · points [{x, z, kind?, s?}] explicit positions
// PROPS.tree { kind, seed, at, face, scale, snow } — snaps to the set's ground when `at` is [x, z].
// barbedWire(path, o) — concertina coils on screw pickets along [[x, z]...]; o.y (base height) or o.heightAt,
//   o.pickets (true), o.apron (straight strands, default true), o.coil (radius 0.45)
// PROPS.wire { path, y } · PROPS.tent { kind: bell | ridge | bedouin | marquee, color, at, face, scale, open }
// PROPS.cross { color, mound, at, face } · PROPS.headstone { at, face, kind: cwgc | ottoman } · PROPS.grave { kind, at, face }
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, box, ellipsoid, merge, cached, tube } from "./figures.js";
import { PROPS, M, mesh, place } from "./props.js";
import { rng, clamp, lerp, DEG, noise1, noise2 } from "./util.js";
import { pathAt } from "./vehicles.js";
import { mergeGeos, smoothNormals } from "./lands-kit.js";
import { vcSafe } from "./terrain.js";

function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
function mergeColored(parts) {
  let n = 0;
  const list = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
export { colored, mergeColored };

// Light tube through a polyline: one ring per point (for wire, cables and coils).
export function polyTube(pts, radius = 0.01, radial = 3) {
  const pos = [], idx = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    up.set(0, 1, 0); if (Math.abs(T.y) > 0.9) up.set(1, 0, 0);
    N.crossVectors(T, up).normalize(); B.crossVectors(N, T).normalize();
    for (let j = 0; j < radial; j++) {
      const an = (j / radial) * Math.PI * 2, c = Math.cos(an) * radius, s = Math.sin(an) * radius;
      pos.push(pts[i][0] + N.x * c + B.x * s, pts[i][1] + N.y * c + B.y * s, pts[i][2] + N.z * c + B.z * s);
    }
    if (i < pts.length - 1) for (let j = 0; j < radial; j++) {
      const k0 = i * radial + j, k1 = i * radial + ((j + 1) % radial);
      idx.push(k0, k1, k0 + radial, k1, k1 + radial, k0 + radial);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- geometry builders
const V = THREE.Vector3;
// Tapered tube along a Catmull-Rom curve; per-vertex colour from colorAt(u, angle) or a hex.
function limb(pts, r0, r1, radial = 6, segs = 6, color = 0x3a2e26, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)));
  const fr = curve.computeFrenetFrames(segs, false);
  const pos = [], cols = [], idx = [];
  const c = new THREE.Color(), P = new V();
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, P);
    const r = (o.taper ? o.taper(u) : lerp(r0, r1, u)) * (1 + (o.rings ? o.rings(u) : 0));
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const N = fr.normals[i], B = fr.binormals[i];
      const rr = r * (1 + (o.bump ? o.bump(u, a) : 0));
      pos.push(P.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * rr, P.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * rr, P.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * rr);
      c.set(typeof color === "function" ? color(u, a) : color);
      cols.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g.toNonIndexed();
}
// Noise-displaced foliage lump; colour darkens toward the underside, optional snow on top.
function lump(cx, cy, cz, rx, ry, rz, color, r, detail = 1, o = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, v = new V();
  const ox = r() * 60, oz = r() * 60;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise2(v.x * 2.1 + ox, v.y * 2.1 + v.z * 1.4 + oz) * 0.34 + noise2(v.x * 4.3 + oz, v.z * 4.3 + ox) * 0.12;
    v.multiplyScalar(1 + n);
    p.setXYZ(i, cx + v.x * rx, cy + v.y * ry, cz + v.z * rz);
  }
  const ng = g.index ? g.toNonIndexed() : g;
  ng.computeVertexNormals();
  smoothNormals(ng);
  const pp = ng.attributes.position, nn = ng.attributes.normal;
  const cols = new Float32Array(pp.count * 3);
  const base = new THREE.Color(color), snowC = new THREE.Color(0xe8eef4), c = new THREE.Color();
  for (let i = 0; i < pp.count; i++) {
    const up = (pp.getY(i) - cy) / ry;
    c.copy(base).multiplyScalar(0.78 + 0.3 * clamp(up * 0.5 + 0.5));
    if (o.snow && nn.getY(i) > 0.35 + noise2(pp.getX(i) * 3, pp.getZ(i) * 3) * 0.25) c.copy(snowC);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  ng.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  return ng;
}
// Closed, jagged conifer tier: a star-edged cone over a shallow underside.
function tier(y0, y1, R, color, r, radial, o = {}) {
  const pos = [], cols = [];
  const pts = [];
  const ph = r() * 6, spikes = radial / 2;
  for (let j = 0; j < radial; j++) {
    const a = (j / radial) * Math.PI * 2 + ph * 0.1;
    const k = j % 2 === 0 ? 1 : 0.62 + r() * 0.12;
    const rr = R * k * (0.88 + r() * 0.24);
    pts.push([Math.cos(a) * rr, y0 - (k > 0.9 ? R * 0.18 : 0) + (r() - 0.5) * R * 0.08, Math.sin(a) * rr]);
  }
  const top = [0, y1, 0], bot = [0, y0 + (y1 - y0) * 0.22, 0];
  const cTop = new THREE.Color(color).multiplyScalar(1.05), cBot = new THREE.Color(color).multiplyScalar(0.55), snowC = new THREE.Color(0xe6ecf2);
  const push = (p, c) => { pos.push(p[0], p[1], p[2]); cols.push(c.r, c.g, c.b); };
  for (let j = 0; j < radial; j++) {
    const a = pts[j], b = pts[(j + 1) % radial];
    // upper surface (outward, counter-clockwise from outside)
    const snowy = o.snow && r() < 0.85;
    const cA = snowy ? snowC : cTop, cE = snowy ? (j % 2 ? cTop : snowC) : cTop;
    push(top, cA); push(b, cE); push(a, cE);
    // underside
    push(bot, cBot); push(a, cBot); push(b, cBot);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
// Date-palm frond: a V-folded, serrated blade along an arching midrib.
function frond(base, dir, len, droop, width, color, segs, r) {
  const pos = [], cols = [];
  const c = new THREE.Color(color), c2 = new THREE.Color(color).multiplyScalar(0.7);
  const up = new V(0, 1, 0);
  const d = new V(...dir).normalize();
  const side = new V().crossVectors(d, up).normalize();
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = new V(...base).addScaledVector(d, len * u * (1 - 0.18 * u)).add(new V(0, len * (0.35 * u - droop * u * u), 0));
    pts.push(p);
  }
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs, u1 = (i + 1) / segs;
    const w0 = width * Math.pow(Math.sin(Math.PI * Math.min(1, u0 * 1.05 + 0.04)), 0.7) * (i % 2 ? 1 : 0.55);
    const w1 = width * Math.pow(Math.sin(Math.PI * Math.min(1, u1 * 1.05 + 0.04)), 0.7) * (i % 2 ? 0.55 : 1);
    const a = pts[i], b = pts[i + 1];
    for (const sg of [-1, 1]) {
      const fold0 = new V().copy(side).multiplyScalar(sg * w0).add(new V(0, w0 * 0.45, 0));
      const fold1 = new V().copy(side).multiplyScalar(sg * w1).add(new V(0, w1 * 0.45, 0));
      const A = a, B = b, Cc = new V().addVectors(b, fold1), D = new V().addVectors(a, fold0);
      const quad = sg > 0 ? [A, B, Cc, A, Cc, D] : [A, Cc, B, A, D, Cc];
      for (const q of quad) { pos.push(q.x, q.y, q.z); const cc = q === A || q === B ? c2 : c; cols.push(cc.r, cc.g, cc.b); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}

const BARK = { acacia: 0x3e342a, pine: 0x3a2e28, fir: 0x362a24, scots: 0x4a3426, oak: 0x3a3229, beech: 0x6e6a60, bare: 0x3e3830, birch: 0xd2ccbe, poplar: 0x4a4436, palm: 0x5e4e3c, olive: 0x4e473c, cypress: 0x3a2e24, dead: 0x3e3630, stump: 0x3e3630 };
const LEAF = { acacia: 0x5a5e40, pine: 0x223020, fir: 0x1e2c1e, scots: 0x2c3a24, oak: 0x3c4828, beech: 0x44502a, birch: 0x56662e, poplar: 0x46522c, palm: 0x58644a, olive: 0x6a7260, cypress: 0x1c281a, bush: 0x3a4428, scrub: 0x363e24, thorn: 0x6a6a4e };

// Tree geometry (vertex-coloured, merged) per kind
export function treeGeometry(kind = "pine", seed = 1, o = {}) {
  const lod = o.lod ?? 0, snow = !!o.snow;
  return cached(`tree2:${kind}:${seed}:${lod}:${snow ? 1 : 0}`, () => {
    const r = rng(seed * 31 + 7);
    const bark = BARK[kind] ?? 0x3a2e26, leaf = LEAF[kind] ?? 0x3a4a2c;
    const parts = [];
    const rad = lod ? 4 : 6, seg = lod ? 3 : 6, det = lod ? 0 : 1;
    if (lod >= 2) {
      // far silhouettes: a stacked cone (conifers), a lumpy ball (broadleaf), a thin column (poplar, cypress)
      const conifer = ["pine", "fir", "cypress"].includes(kind), tall = ["poplar", "cypress"].includes(kind);
      const h = kind === "palm" ? 11 : conifer ? (kind === "fir" ? 16 : 14) : tall ? 24 : kind === "olive" ? 5 : kind === "acacia" ? 6 : 15;
      if (kind === "palm") {
        parts.push(colored(new THREE.CylinderGeometry(0.2, 0.3, h, 4).translate(0, h / 2, 0), bark));
        const cr = new THREE.IcosahedronGeometry(1, 0); cr.scale(3.8, 1.3, 3.8); cr.translate(0, h, 0); parts.push(colored(cr, leaf));
      } else if (conifer) {
        parts.push(colored(new THREE.CylinderGeometry(0.15, 0.3, h * 0.3, 4).translate(0, h * 0.15, 0), bark));
        const w = kind === "cypress" ? 0.08 : kind === "fir" ? 0.17 : 0.22;
        for (let i = 0; i < 2; i++) {
          const cg = new THREE.ConeGeometry(h * w * (1 - i * 0.35), h * 0.55, 7, 1, false);
          cg.translate(0, h * (0.42 + i * 0.3), 0);
          const cc = colored(cg, leaf);
          if (snow) { const p = cc.attributes.position, c = cc.attributes.color; for (let k = 0; k < p.count; k++) if ((p.getY(k) - h * (0.42 + i * 0.3)) > -h * 0.1) c.setXYZ(k, 0.85, 0.88, 0.92); }
          parts.push(cc);
        }
      } else {
        const trunkH = tall ? h * 0.1 : h * 0.4;
        parts.push(colored(new THREE.CylinderGeometry(0.2, 0.35, trunkH, 4).translate(0, trunkH / 2, 0), bark));
        const cr = new THREE.IcosahedronGeometry(1, 0);
        if (tall) cr.scale(1.8, h * 0.45, 1.8); else if (kind === "acacia") cr.scale(4, 0.9, 4); else cr.scale(h * 0.32, h * 0.3, h * 0.32);
        cr.translate(0, tall ? h * 0.55 : kind === "acacia" ? h * 0.9 : h * 0.68, 0);
        if (kind !== "bare" && kind !== "dead" && kind !== "stump") parts.push(colored(cr, kind === "bare" ? bark : leaf));
      }
      const out = mergeColored(parts);
      out.userData.cached = true;
      return out;
    }
    if (kind === "pine" || kind === "fir") {
      const h = (kind === "fir" ? 14 : 12) + r() * 7;
      const narrow = kind === "fir" ? 0.15 : 0.21;
      parts.push(limb([[0, -0.3, 0], [0, h * 0.5, 0], [(r() - 0.5) * 0.3, h, 0]], h * 0.018, 0.04, rad, 3, bark));
      const tiers = lod ? 5 : 9 + Math.floor(r() * 3);
      const yb = h * (0.16 + r() * 0.08);
      for (let i = 0; i < tiers; i++) {
        const u = i / tiers;
        const y0 = lerp(yb, h * 0.93, u);
        const y1 = y0 + (h - yb) / tiers * 2.1;
        const R = (h * narrow) * Math.pow(1 - u, 0.85) + 0.35;
        parts.push(tier(y0, Math.min(h * 1.02, y1), R, leaf, r, lod ? 10 : 14, { snow }));
      }
    } else if (kind === "scots") {
      const h = 16 + r() * 8;
      const lean = [(r() - 0.5) * 1.2, 0, (r() - 0.5) * 1.2];
      parts.push(limb([[0, -0.3, 0], [lean[0] * 0.3, h * 0.45, lean[2] * 0.3], [lean[0], h * 0.92, lean[2]]], 0.3, 0.1, rad, seg, (u) => (u < 0.45 ? 0x3e3028 : 0x7a4a2e)));
      const n = lod ? 4 : 7 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, d = 1 + r() * 2.2, y = h * (0.72 + r() * 0.24);
        const px = lean[0] + Math.cos(a) * d, pz = lean[2] + Math.sin(a) * d;
        if (!lod) parts.push(limb([[lean[0] * (y / h), y - 1.2, lean[2] * (y / h)], [px, y, pz]], 0.1, 0.05, 4, 2, 0x5a3a26));
        parts.push(lump(px, y + 0.3, pz, 1.7 + r() * 0.8, 0.8 + r() * 0.35, 1.7 + r() * 0.8, leaf, r, det, { snow }));
      }
    } else if (kind === "oak" || kind === "beech" || kind === "bare") {
      const beech = kind === "beech";
      const h = (beech ? 18 : 14) + r() * 6;
      const trunkH = h * (beech ? 0.3 : 0.26);
      const tr0 = beech ? 0.42 : 0.55;
      parts.push(limb([[0, -0.3, 0], [0, trunkH * 0.5, 0], [(r() - 0.5) * 0.5, trunkH, (r() - 0.5) * 0.5]], tr0, tr0 * 0.72, lod ? 5 : 8, seg, bark, { bump: (u, a) => (u < 0.12 ? 0.25 * Math.max(0, Math.sin(a * 5)) * (1 - u / 0.12) : 0) }));
      const limbs = 4 + Math.floor(r() * 2);
      const ends = [];
      for (let i = 0; i < limbs; i++) {
        const a = (i / limbs) * Math.PI * 2 + r() * 0.8;
        const spread = (beech ? 3.2 : 4.8) + r() * 1.8;
        const top = h * (0.72 + r() * 0.2);
        const mid = [Math.cos(a) * spread * 0.45, lerp(trunkH, top, 0.45), Math.sin(a) * spread * 0.45];
        const end = [Math.cos(a) * spread, top, Math.sin(a) * spread];
        parts.push(limb([[0, trunkH - 0.6, 0], mid, end], tr0 * 0.55, 0.08, lod ? 4 : 6, lod ? 2 : 5, bark));
        ends.push({ a, mid, end });
        if (kind === "bare" || !lod) {
          // secondary branches
          const nb = kind === "bare" ? (lod ? 2 : 4) : 2;
          for (let k = 0; k < nb; k++) {
            const u = 0.35 + r() * 0.5;
            const sp = [lerp(mid[0], end[0], u), lerp(mid[1], end[1], u), lerp(mid[2], end[2], u)];
            const b2 = a + (r() - 0.5) * 1.8;
            const len = 2 + r() * 3;
            const e2 = [sp[0] + Math.cos(b2) * len, sp[1] + len * (0.3 + r() * 0.6), sp[2] + Math.sin(b2) * len];
            parts.push(limb([sp, [lerp(sp[0], e2[0], 0.5), lerp(sp[1], e2[1], 0.5) + 0.3, lerp(sp[2], e2[2], 0.5)], e2], 0.09, 0.02, 3, lod ? 1 : 3, bark));
            if (kind === "bare" && !lod) for (let q = 0; q < 3; q++) {
              const b3 = b2 + (r() - 0.5) * 2.2, l3 = 1 + r() * 1.6;
              const e3 = [e2[0] + Math.cos(b3) * l3, e2[1] + l3 * (0.4 + r() * 0.6), e2[2] + Math.sin(b3) * l3];
              const s3 = [lerp(sp[0], e2[0], 0.6 + q * 0.13), lerp(sp[1], e2[1], 0.6 + q * 0.13), lerp(sp[2], e2[2], 0.6 + q * 0.13)];
              parts.push(limb([s3, e3], 0.035, 0.008, 3, 1, bark));
            }
            ends.push({ a: b2, end: e2, small: true });
          }
        }
      }
      if (kind === "bare" && snow) {
        // snow lying along the big limbs
        for (const e of ends) if (!e.small) parts.push(limb([[0, trunkH - 0.3, 0], e.mid, e.end], tr0 * 0.3, 0.05, 3, 3, 0xe6ecf2, { taper: (u) => lerp(tr0 * 0.32, 0.03, u) }).translate(0, 0.12, 0));
      }
      if (kind !== "bare") {
        const nl = lod ? 8 : 15 + Math.floor(r() * 4);
        for (let i = 0; i < nl; i++) {
          const e = ends[i % ends.length];
          const a = e.a + (r() - 0.5) * 1.2;
          const rr = (beech ? 2.4 : 2.8) + r() * 1.3;
          const d = Math.hypot(e.end[0], e.end[2]) * (0.45 + r() * 0.55);
          const y = lerp(trunkH + rr * 0.9, e.end[1] + 0.5, 0.35 + r() * 0.65);
          parts.push(lump(Math.cos(a) * d, y, Math.sin(a) * d, rr, rr * 0.82, rr, leaf, r, det, { snow }));
        }
        // crown centre fill, a deep crown
        parts.push(lump(0, h * 0.72, 0, h * 0.22, h * 0.24, h * 0.22, leaf, r, det, { snow }));
        parts.push(lump(0, h * 0.5, 0, h * 0.2, h * 0.16, h * 0.2, leaf, r, det, { snow }));
      }
    } else if (kind === "birch") {
      const h = 13 + r() * 6;
      const lean = [(r() - 0.5) * 1.4, 0, (r() - 0.5) * 1.4];
      parts.push(limb([[0, -0.3, 0], [lean[0] * 0.4, h * 0.5, lean[2] * 0.4], [lean[0], h, lean[2]]], 0.2, 0.05, rad, lod ? 4 : 10, (u, a) => (noise2(u * 40, a * 1.5) > 0.35 || u < 0.06 ? 0x2a2622 : BARK.birch)));
      const n = lod ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const u = 0.45 + r() * 0.5, a = r() * Math.PI * 2, d = 0.8 + r() * 1.8;
        parts.push(lump(lean[0] * u + Math.cos(a) * d, h * u + 0.8, lean[2] * u + Math.sin(a) * d, 1.3 + r() * 0.6, 1.5 + r() * 0.8, 1.3 + r() * 0.6, leaf, r, det, { snow }));
      }
    } else if (kind === "poplar") {
      const h = 22 + r() * 8;
      parts.push(limb([[0, -0.3, 0], [0, h * 0.5, 0], [(r() - 0.5) * 0.4, h * 0.9, 0]], 0.36, 0.08, rad, seg, bark));
      const n = lod ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const y = lerp(h * 0.14, h * 0.95, u);
        const R = 1.3 + 1.2 * Math.sin(Math.PI * lerp(0.15, 1, u) * 0.85) * (1 - u * 0.55);
        parts.push(lump((r() - 0.5) * 0.4, y, (r() - 0.5) * 0.4, R * (0.9 + r() * 0.25), h / n * 0.95, R * (0.9 + r() * 0.25), leaf, r, det, { snow }));
      }
    } else if (kind === "palm") {
      const h = 9 + r() * 7;
      const bend = [(r() - 0.5) * 2.4, 0, (r() - 0.5) * 2.4];
      const top = [bend[0], h, bend[2]];
      parts.push(limb([[0, -0.3, 0], [bend[0] * 0.15, h * 0.4, bend[2] * 0.15], [bend[0] * 0.55, h * 0.78, bend[2] * 0.55], top], 0.3, 0.22, lod ? 5 : 8, lod ? 4 : 18, BARK.palm,
        { rings: lod ? null : (u) => (Math.floor(u * h * 3.2) % 2 ? 0.07 : -0.03) }));
      // dead fronds skirt
      const nd = lod ? 4 : 8;
      for (let i = 0; i < nd; i++) {
        const a = (i / nd) * Math.PI * 2 + r();
        parts.push(frond([top[0], top[1] - 0.6, top[2]], [Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5], 2.6 + r(), -0.1, 0.35, 0x6a5a40, lod ? 3 : 5, r));
      }
      const nf = lod ? 10 : 20;
      for (let i = 0; i < nf; i++) {
        const a = (i / nf) * Math.PI * 2 * 1.618 * 3 + r() * 0.3;
        const up = lerp(0.9, -0.35, (i % 5) / 4) + (r() - 0.5) * 0.2;
        const dir = [Math.cos(a), up, Math.sin(a)];
        parts.push(frond([top[0], top[1] + 0.2, top[2]], dir, 3.6 + r() * 1.2, 0.55 + (1 - up) * 0.35, 0.55, leaf, lod ? 5 : 10, r));
      }
      if (!lod) for (let i = 0; i < 4; i++) { const a = r() * Math.PI * 2; parts.push(lump(top[0] + Math.cos(a) * 0.55, top[1] - 0.9, top[2] + Math.sin(a) * 0.55, 0.3, 0.55, 0.3, 0x7a5028, r, 0)); }
    } else if (kind === "olive") {
      const h = 4 + r() * 2.5;
      const stems = 2 + Math.floor(r() * 2);
      const tops = [];
      for (let i = 0; i < stems; i++) {
        const a = r() * Math.PI * 2, d = 0.6 + r() * 1.2;
        const t = [Math.cos(a) * d, h * (0.5 + r() * 0.15), Math.sin(a) * d];
        parts.push(limb([[Math.cos(a) * 0.15, -0.3, Math.sin(a) * 0.15], [Math.cos(a + 0.8) * 0.4, h * 0.22, Math.sin(a + 0.8) * 0.4], t], 0.3, 0.12, rad, lod ? 3 : 7, bark, { bump: (u, aa) => 0.28 * noise2(u * 6 + i, aa * 2) }));
        tops.push(t);
      }
      const n = lod ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const t = tops[i % tops.length], a = r() * Math.PI * 2, d = r() * 1.6;
        parts.push(lump(t[0] + Math.cos(a) * d, t[1] + 0.6 + r() * 1.2, t[2] + Math.sin(a) * d, 1.3 + r() * 0.5, 0.85 + r() * 0.3, 1.3 + r() * 0.5, leaf, r, det));
      }
    } else if (kind === "cypress") {
      const h = 11 + r() * 7;
      parts.push(limb([[0, -0.3, 0], [0, h * 0.2, 0]], 0.3, 0.2, rad, 2, bark));
      const n = lod ? 4 : 7;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const R = 1.25 * Math.sin(Math.PI * lerp(0.25, 0.97, u)) * (1 - u * 0.35) + 0.25;
        parts.push(lump((r() - 0.5) * 0.25, lerp(h * 0.15, h * 0.9, u), (r() - 0.5) * 0.25, R, h / n * 0.9, R, leaf, r, det, { snow }));
      }
    } else if (kind === "acacia") {
      // umbrella thorn: a forked trunk under a flat, wide, layered crown
      const h = 5 + r() * 3;
      const lean = (r() - 0.5) * 0.8;
      parts.push(limb([[0, -0.3, 0], [lean * 0.3, h * 0.35, 0], [lean, h * 0.5, 0]], 0.22, 0.14, rad, lod ? 2 : 4, bark));
      const nb = 4;
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * Math.PI * 2 + r() * 0.8, L = 2.2 + r() * 1.8;
        const end = [lean + Math.cos(a) * L, h * (0.85 + r() * 0.15), Math.sin(a) * L];
        parts.push(limb([[lean, h * 0.48, 0], [lean + Math.cos(a) * L * 0.5, h * 0.7, Math.sin(a) * L * 0.5], end], 0.1, 0.04, lod ? 3 : 5, lod ? 2 : 4, bark));
      }
      const nl = lod ? 5 : 10;
      for (let i = 0; i < nl; i++) {
        const a = r() * Math.PI * 2, d = r() * 3.4;
        parts.push(lump(lean + Math.cos(a) * d, h * (0.95 + r() * 0.1), Math.sin(a) * d, 1.6 + r() * 0.9, 0.42 + r() * 0.2, 1.6 + r() * 0.9, leaf, r, det));
      }
    } else if (kind === "dead") {
      const h = 5 + r() * 6;
      const top = [(r() - 0.5) * 0.8, h, (r() - 0.5) * 0.8];
      parts.push(limb([[0, -0.3, 0], [0.15, h * 0.5, 0.1], top], 0.28, 0.11, rad, seg, bark, { bump: (u, a) => (u > 0.93 ? 0.6 * Math.max(0, Math.sin(a * 3)) : 0) }));
      // splintered top
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; parts.push(limb([top, [top[0] + Math.cos(a) * 0.12, top[1] + 0.5 + r() * 0.6, top[2] + Math.sin(a) * 0.12]], 0.05, 0.005, 3, 1, 0x6a5a48)); }
      for (let i = 0; i < 4; i++) {
        const y = h * (0.35 + r() * 0.5), a = r() * Math.PI * 2, L = 0.8 + r() * 2;
        parts.push(limb([[0.1, y, 0], [Math.cos(a) * L * 0.6, y + L * 0.4, Math.sin(a) * L * 0.6], [Math.cos(a) * L, y + L * (0.5 + r() * 0.5), Math.sin(a) * L]], 0.08, 0.015, 4, lod ? 1 : 3, bark));
      }
    } else if (kind === "stump") {
      const h = 0.9 + r() * 1.4;
      parts.push(limb([[0, -0.3, 0], [0.1, h * 0.6, 0.05], [0, h, 0.1]], 0.34, 0.26, rad, 3, bark, { bump: (u, a) => (u > 0.8 ? 0.4 * Math.max(0, Math.sin(a * 4 + seed)) * (u - 0.8) * 5 : 0) }));
    } else if (kind === "bush" || kind === "scrub" || kind === "thorn") {
      const n = lod ? 2 : kind === "thorn" ? 4 : 5;
      const s = kind === "thorn" ? 0.7 : 1;
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2, d = i === 0 ? 0 : 0.5 + r() * 0.5;
        const rr = (i === 0 ? 0.75 : 0.45 + r() * 0.3) * s;
        parts.push(lump(Math.cos(a) * d, rr * 0.75, Math.sin(a) * d, rr, rr * (kind === "thorn" ? 0.55 : 0.8), rr, leaf, r, lod ? 0 : 1, { snow }));
      }
      if (kind === "thorn" && !lod) for (let i = 0; i < 5; i++) { const a = r() * Math.PI * 2; parts.push(limb([[0, 0, 0], [Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.9, 0.85, Math.sin(a) * 0.9]], 0.03, 0.006, 3, 2, 0x4a3e30)); }
    }
    const out = mergeColored(parts);
    out.userData.cached = true;
    return out;
  });
}

const vcMat = new Map();
export function vcInk(key, opts = {}) {
  if (!vcMat.has(key)) vcMat.set(key, vcSafe(inkMaterial({ name: "vc" + key, color: 0xffffff, vertexColors: true, roughness: 0.9, ...opts })));
  return vcMat.get(key);
}
const treeMat = () => vcInk("tree2", { pattern: "plaster", patScale: 2.2, hatch: 1.4, lineW: 0.8, paint: 0.3, side: THREE.DoubleSide });

// Scatter trees (instanced) over an area, respecting a height function.
export function forest(o = {}) {
  const g = new THREE.Group();
  const r = rng(o.seed ?? 5);
  const kinds = o.kinds || ["pine"];
  const n = o.n ?? 120;
  const [x0, z0, x1, z1] = o.area || [-60, -60, 60, 60];
  const hf = o.heightAt || (() => 0);
  const lc = o.lod?.center || [0, 0], near = o.lod?.near ?? 140;
  const tintAmt = o.tint ?? 0.18;
  const byKey = new Map();
  const add = (kind, x, z, s) => {
    if (o.clear && o.clear.some((c) => Math.hypot(x - c[0], z - c[1]) < c[2])) return;
    const y = hf(x, z);
    if (o.density && r() > o.density(x, z, y)) return;
    if (o.minNy) { const e = 1.5; const dx = hf(x + e, z) - hf(x - e, z), dz = hf(x, z + e) - hf(x, z - e); if ((2 * e) / Math.hypot(dx, 2 * e, dz) < o.minNy) return; }
    const dd = Math.hypot(x - lc[0], z - lc[1]);
    const lod = dd > (o.lod?.far ?? near * 3) ? 2 : dd > near ? 1 : 0;
    const v = Math.floor(r() * 3);
    const key = kind + "|" + v + "|" + lod;
    if (!byKey.has(key)) byKey.set(key, { kind, v, lod, items: [] });
    byKey.get(key).items.push([x, y, z, r() * Math.PI * 2, s ?? 0.75 + r() * 0.5, r()]);
  };
  if (o.points) for (const p of o.points) add(p.kind || kinds[Math.floor(r() * kinds.length)], p.x, p.z, p.s);
  for (let i = 0; i < n; i++) {
    const kind = kinds[Math.floor(r() * kinds.length)];
    add(kind, lerp(x0, x1, r()), lerp(z0, z1, r()));
  }
  const o3 = new THREE.Object3D(), c = new THREE.Color();
  for (const { kind, v, lod, items } of byKey.values()) {
    const inst = new THREE.InstancedMesh(treeGeometry(kind, 11 + v * 7, { lod, snow: o.snow }), treeMat(), items.length);
    items.forEach(([x, y, z, rot, s, t], i) => {
      o3.position.set(x, y - 0.1, z); o3.rotation.set(0, rot, 0); o3.scale.setScalar(s * (o.scale ?? 1)); o3.updateMatrix(); inst.setMatrixAt(i, o3.matrix);
      const k = 1 + (t - 0.5) * 2 * tintAmt;
      c.setRGB(k * (1 + (t - 0.5) * 0.1), k, k * (1 - (t - 0.5) * 0.12)); inst.setColorAt(i, c);
    });
    inst.castShadow = (o.shadows ?? true) && (lod === 0 || o.farShadows);
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    g.add(inst);
  }
  return g;
}

PROPS.tree = (p, ctx) => {
  const m2 = new THREE.Mesh(treeGeometry(p.kind || "oak", p.seed ?? 3, { snow: p.snow }), treeMat());
  m2.castShadow = m2.receiveShadow = true;
  const g = new THREE.Group(); g.add(m2);
  place(g, p);
  if (p.at && p.at.length === 2 && ctx?.groundY) g.position.y = ctx.groundY(p.at[0], p.at[1]) - 0.1;
  return { object: g, focus: [0, 4, 0] };
};

// ---------------------------------------------------------------- barbed wire
// Concertina coils on screw pickets along a path, with an apron of straight strands.
export function barbedWire(path, o = {}) {
  const g = new THREE.Group();
  const wireM = M("wire", { color: 0x2a2826, roughness: 0.6, metalness: 0.4, lineW: 0.6 });
  const postM = M("wirepost", { color: 0x2e2a26, roughness: 0.7, metalness: 0.3 });
  const y0 = (x, z) => (o.heightAt ? o.heightAt(x, z) : (o.y ?? 0));
  const R = o.coil ?? 0.45;
  const coilGeos = [], postGeos = [], strandGeos = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const nx = (bx - ax) / len, nz = (bz - az) / len;
    const px = -nz, pz = nx;
    const pts = [];
    const turns = Math.floor(len * 2.2);
    const steps = turns * 10;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const a = u * turns * Math.PI * 2;
      const along = u * len + Math.sin(a) * 0.08;
      const sag = 1 - 0.18 * Math.abs(Math.sin(u * Math.PI * Math.max(1, len / 2.6)));
      const s = Math.sin(a) * R * sag, c = Math.cos(a) * R * sag;
      const x = ax + nx * along + px * s, z = az + nz * along + pz * s;
      pts.push([x, y0(x, z) + R * sag + c + noise1(k * 0.3) * 0.04, z]);
    }
    coilGeos.push(polyTube(pts, 0.012, 3));
    for (let d = 0; d <= len; d += 3) {
      const x = ax + nx * d, z = az + nz * d;
      for (const side of [-1, 1]) {
        if (o.pickets === false) continue;
        const qx = x + px * side * R * 1.1, qz = z + pz * side * R * 1.1;
        const pg = new THREE.CylinderGeometry(0.018, 0.022, 1.3, 5);
        pg.rotateZ(noise1(d + side) * 0.12); pg.rotateX(noise1(d * 1.7 + side) * 0.12);
        pg.translate(qx, y0(qx, qz) + 0.55, qz);
        postGeos.push(pg);
        // pig-tail eye
        const eye = new THREE.TorusGeometry(0.035, 0.008, 4, 8); eye.translate(qx, y0(qx, qz) + 1.15, qz); postGeos.push(eye);
      }
    }
    if (o.apron !== false) for (const side of [-1, 1]) for (const hh of [0.3, 0.75, 1.1]) {
      const q0x = ax + px * side * R * 1.1, q0z = az + pz * side * R * 1.1, q1x = bx + px * side * R * 1.1, q1z = bz + pz * side * R * 1.1;
      const sp = [];
      for (let k = 0; k <= 8; k++) { const u = k / 8; const x = lerp(q0x, q1x, u), z = lerp(q0z, q1z, u); sp.push([x, y0(x, z) + hh - Math.sin(u * Math.PI * Math.max(1, Math.round(len / 3))) * 0.05, z]); }
      strandGeos.push(polyTube(sp, 0.006, 3));
    }
  }
  if (coilGeos.length) { const m = new THREE.Mesh(mergeGeos(coilGeos), wireM); m.castShadow = true; g.add(m); }
  if (postGeos.length) { const m = new THREE.Mesh(mergeGeos(postGeos), postM); m.castShadow = true; g.add(m); }
  if (strandGeos.length) { const m = new THREE.Mesh(mergeGeos(strandGeos), wireM); g.add(m); }
  return g;
}
PROPS.wire = (p, ctx) => ({ object: barbedWire(p.path || [[-5, 0], [5, 0]], { ...p, heightAt: p.y == null && ctx?.groundY ? ctx.groundY : null }) });

// ---------------------------------------------------------------- tents
PROPS.tent = (p, ctx) => {
  const g = new THREE.Group();
  const kind = p.kind || "bell";
  const color = p.color ?? (kind === "bedouin" ? 0x2a2420 : 0xb4a888);
  const c = M("tent" + color, { color, roughness: 1, side: THREE.DoubleSide, hatch: 1.2, lineW: 0.8 });
  const rope = M("tentrope", { color: 0x8a7a60, roughness: 0.9 });
  const pole = M("tentpole", { color: 0x4a3a2a, roughness: 0.8 });
  if (kind === "bell") {
    // British bell tent: a conical canvas on a central pole, a low vertical wall at the base
    const R = 2.0, H = 3.0;
    const prof = [[0.05, H], [0.25, H - 0.2], [R * 0.55, H * 0.55], [R * 0.93, 0.5], [R, 0.5], [R, 0.0]];
    const tg = lathe(prof.map(([x, y]) => [x, y]).reverse(), 20);
    // sag between the guy-rope pegs
    const pos = tg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const a = Math.atan2(v.z, v.x); const k = v.y > 0.5 && v.y < H - 0.3 ? 1 - 0.05 * Math.abs(Math.cos(a * 5)) : 1; pos.setXYZ(i, v.x * k, v.y, v.z * k); }
    tg.computeVertexNormals();
    g.add(mesh(tg, c));
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), pole, [0, H + 0.2, 0]));
    if (p.open !== false) g.add(mesh(new THREE.PlaneGeometry(0.7, 1.4), M("tentdark", { color: 0x141210 }), [0, 0.7, R + 0.02]));
    const lines = [];
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; lines.push(polyTube([[Math.cos(a) * R * 0.75, H * 0.62, Math.sin(a) * R * 0.75], [Math.cos(a) * (R + 1.6), 0.02, Math.sin(a) * (R + 1.6)]], 0.008, 3)); }
    g.add(mesh(mergeGeos(lines), rope));
  } else if (kind === "ridge" || kind === "marquee") {
    const L = kind === "marquee" ? 8 : 3.2, W = kind === "marquee" ? 5 : 2.4, H = kind === "marquee" ? 3.4 : 2.0, wall = kind === "marquee" ? 1.6 : 0.3;
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, wall); s.lineTo(0, H); s.lineTo(-W / 2, wall); s.lineTo(-W / 2, 0);
    const eg = new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
    eg.translate(0, 0, -L / 2);
    g.add(mesh(eg, c));
    g.add(mesh(new THREE.PlaneGeometry(0.8, Math.min(1.7, H * 0.8)), M("tentdark", { color: 0x141210 }), [0, Math.min(1.7, H * 0.8) / 2, L / 2 + 0.02]));
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), pole, [0, H + 0.15, L / 2]));
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), pole, [0, H + 0.15, -L / 2]));
  } else if (kind === "bedouin") {
    // black goat-hair tent: low, wide, a ridged roof on rows of poles, open front
    const L = 9, W = 5, H = 2.1;
    const geo = new THREE.PlaneGeometry(L, W, 12, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const ridge = Math.abs(Math.sin((x / L) * Math.PI * 3)) ;
      pos.setXYZ(i, x, H - Math.abs(y) / W * 1.4 + ridge * 0.25 - 0.25, y);
    }
    geo.computeVertexNormals();
    g.add(mesh(geo, c));
    const back = new THREE.PlaneGeometry(L, 1.4); back.translate(0, 0.7, -W / 2);
    g.add(mesh(back, c));
    const poles = [];
    for (let i = 0; i < 4; i++) { const pg = new THREE.CylinderGeometry(0.035, 0.04, H + 0.2, 5); pg.translate(-L / 2 + (i + 0.5) * (L / 4), (H + 0.2) / 2, 0); poles.push(pg); }
    g.add(mesh(mergeGeos(poles), pole));
  }
  place(g, p);
  if (p.at && p.at.length === 2 && ctx?.groundY) g.position.y = ctx.groundY(p.at[0], p.at[1]);
  return { object: g };
};

// ---------------------------------------------------------------- graves
PROPS.cross = (p, ctx) => {
  const g = new THREE.Group();
  const w = M("crosswood", { color: p.color ?? 0x8a7a60, roughness: 0.9, pattern: "planks", patScale: 6 });
  g.add(mesh(box(0.08, 1.1, 0.06, 0.005), w, [0, 0.55, 0]));
  g.add(mesh(box(0.5, 0.08, 0.06, 0.005), w, [0, 0.85, 0]));
  if (p.mound !== false) {
    const mg = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); mg.scale(0.55, 0.22, 1.05);
    g.add(mesh(mg, M("gravemound", { color: 0x5a4c3a, roughness: 1, pattern: "plaster" }), [0, -0.02, -1.0]));
  }
  place(g, p);
  if (p.at && p.at.length === 2 && ctx?.groundY) g.position.y = ctx.groundY(p.at[0], p.at[1]);
  return { object: g };
};

PROPS.headstone = (p, ctx) => {
  const g = new THREE.Group();
  const s = M("headstone", { color: 0xb8b4a8, roughness: 0.9, pattern: "plaster" });
  if (p.kind === "ottoman") {
    // şahide: a slender stone post crowned with a carved turban
    g.add(mesh(box(0.2, 1.1, 0.1, 0.01), s, [0, 0.55, 0]));
    g.add(mesh(lathe([[0.0, 0], [0.09, 0.02], [0.13, 0.1], [0.12, 0.2], [0.05, 0.26], [0, 0.27]], 14), s, [0, 1.1, 0]));
  } else {
    const shape = lathe([[0, 0], [0.06, 0], [0.06, 1.0], [0.0, 1.12]], 8, 1, 0.25);
    g.add(mesh(shape, s));
  }
  place(g, p);
  if (p.at && p.at.length === 2 && ctx?.groundY) g.position.y = ctx.groundY(p.at[0], p.at[1]);
  return { object: g };
};
PROPS.grave = (p, ctx) => (p.kind === "ottoman" || p.kind === "cwgc" ? PROPS.headstone(p, ctx) : PROPS.cross(p, ctx));
