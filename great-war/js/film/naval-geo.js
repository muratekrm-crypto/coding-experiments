// Geometry core for the ships: a part accumulator that merges everything per material bucket
// (a whole warship becomes a handful of draw calls), primitives, and the lofted hull generator
// (sheer, flare / tumblehome, ram / straight / clipper stems, cruiser / counter sterns,
// raised forecastle and poop decks) with its painted plating texture.
// Ship-local frame: +x toward the bow, +y up (waterline at y = 0), +z to starboard.
import * as THREE from "../vendor/three.module.min.js";
import { textTexture } from "./props.js";
import { rng, clamp, lerp, smoothstep } from "./util.js";

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
const UP = new THREE.Vector3(0, 1, 0);

export function TRS(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(sx, sy, sz));
}

// Merge [geometry, matrix|null] pairs into one indexed geometry (position, normal, uv).
export function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const [g] of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const [g, m] of list) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    if (m) _nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i); if (m) _v.applyMatrix4(m);
      pos[(vo + i) * 3] = _v.x; pos[(vo + i) * 3 + 1] = _v.y; pos[(vo + i) * 3 + 2] = _v.z;
      _n.fromBufferAttribute(N, i); if (m) _n.applyMatrix3(_nm).normalize();
      nor[(vo + i) * 3] = _n.x; nor[(vo + i) * 3 + 1] = _n.y; nor[(vo + i) * 3 + 2] = _n.z;
      if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
    }
    const cnt = g.index ? g.index.count : P.count;
    if (g.index) for (let i = 0; i < cnt; i++) idx[io + i] = g.index.getX(i) + vo;
    else for (let i = 0; i < cnt; i++) idx[io + i] = vo + i;
    if (m && m.determinant() < 0) for (let i = io; i < io + cnt; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    vo += P.count; io += cnt;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// Accumulates geometry per material bucket, plus rigging line segments.
export class Parts {
  constructor() { this.b = new Map(); this.lines = []; }
  add(bucket, geo, m = null) {
    if (!this.b.has(bucket)) this.b.set(bucket, []);
    this.b.get(bucket).push([geo, m]);
    return this;
  }
  box(bucket, x, y0, z, lx, h, wz, rx = 0, ry = 0, rz = 0) { return this.add(bucket, BOX(), TRS(x, y0 + h / 2, z, rx, ry, rz, lx, h, wz)); }
  boxc(bucket, x, y, z, lx, h, wz, rx = 0, ry = 0, rz = 0) { return this.add(bucket, BOX(), TRS(x, y, z, rx, ry, rz, lx, h, wz)); }
  cyl(bucket, x, y0, z, r, h, seg = 12, r2 = null, sx = 1, sz = 1) {
    const g = new THREE.CylinderGeometry(r2 ?? r, r, h, seg, 1, false);
    return this.add(bucket, g, TRS(x, y0 + h / 2, z, 0, 0, 0, sx, 1, sz));
  }
  // cylinder (rod) from a to b
  rod(bucket, a, b, r0, r1 = r0, seg = 8, capped = true) {
    const A = new THREE.Vector3(...a), B2 = new THREE.Vector3(...b);
    const d = B2.clone().sub(A), len = d.length();
    if (len < 1e-4) return this;
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, !capped);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
    const m = new THREE.Matrix4().compose(A.clone().add(B2).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    return this.add(bucket, g, m);
  }
  seg(a, b) { this.lines.push(a[0], a[1], a[2], b[0], b[1], b[2]); return this; }
  poly(pts) { for (let i = 0; i < pts.length - 1; i++) this.seg(pts[i], pts[i + 1]); return this; }
  // sagging line (a catenary-ish curve) for stays and wires
  wire(a, b, sag = 0, n = 6) {
    if (!sag) return this.seg(a, b);
    let prev = a;
    for (let i = 1; i <= n; i++) {
      const u = i / n, s = 4 * u * (1 - u) * sag;
      const p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - s, lerp(a[2], b[2], u)];
      this.seg(prev, p); prev = p;
    }
    return this;
  }
  build() {
    const out = new Map();
    for (const [k, list] of this.b) if (list.length) out.set(k, mergeGeos(list));
    let lines = null;
    if (this.lines.length) {
      lines = new THREE.BufferGeometry();
      lines.setAttribute("position", new THREE.Float32BufferAttribute(this.lines, 3));
      lines.computeBoundingSphere();
    }
    return { geos: out, lines };
  }
}
let _box = null;
function BOX() { return _box || (_box = new THREE.BoxGeometry(1, 1, 1)); }

// Prism lofted between two outlines ([x,z] loops of equal length, CCW seen from above), flat-shaded.
export function loft(bottom, top, y0, y1, capTop = true, capBottom = false) {
  const pos = [];
  const n = bottom.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += bottom[i][0] * bottom[j][1] - bottom[j][0] * bottom[i][1]; }
  if (area < 0) { bottom = bottom.slice().reverse(); top = top.slice().reverse(); }
  const q = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = [bottom[i][0], y0, bottom[i][1]], b = [bottom[j][0], y0, bottom[j][1]];
    const c = [top[j][0], y1, top[j][1]], d = [top[i][0], y1, top[i][1]];
    q(a, d, c, b);
  }
  if (capTop) { const c = top.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; pos.push(c[0], y1, c[1], top[j][0], y1, top[j][1], top[i][0], y1, top[i][1]); } }
  if (capBottom) { const c = bottom.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; pos.push(c[0], y0, c[1], bottom[i][0], y0, bottom[i][1], bottom[j][0], y0, bottom[j][1]); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// multi-level loft through several outlines [{y, pts}] (flat-shaded), optional top cap
export function loftN(levels, capTop = true) {
  const parts = [];
  for (let i = 0; i < levels.length - 1; i++) parts.push([loft(levels[i].pts, levels[i + 1].pts, levels[i].y, levels[i + 1].y, capTop && i === levels.length - 2), null]);
  return mergeGeos(parts);
}
export function ellipsePts(rx, rz, n = 16, cx = 0, cz = 0) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = -(i / n) * Math.PI * 2; out.push([cx + Math.cos(a) * rx, cz + Math.sin(a) * rz]); }
  return out;
}
// offset x of vertices by k * (y - y0) (raked funnels and masts)
export function shearX(g, k, y0 = 0) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + k * (p.getY(i) - y0));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- hull
// H: { L, B, T, F (freeboard to the main deck amidships), sheerF, sheerA, decks:[{x0,x1,h}],
//      bow:{type:"straight"|"ram"|"clipper"|"plough"|"spoon"|"uboat", rake, ram, forefoot},
//      stern:{type:"cruiser"|"counter"|"transom"|"canoe", over, cut, transom},
//      entry, run, flare, tumble, bilge, camber }
export function hullForm(H) {
  const L = H.L, hl = L / 2, B = H.B, T = H.T, F = H.F;
  const bow = H.bow || {}, stern = H.stern || {};
  const bt = bow.type || "straight", st = stern.type || "cruiser";
  const entry = H.entry ?? 0.35, run = H.run ?? 0.3;
  const steps = H.decks || [];
  const deckEdgeY = (x) => {
    const u = x / hl;
    let y = F + (u > 0 ? (H.sheerF ?? 1.5) * u * u : (H.sheerA ?? 0.6) * u * u);
    for (const s of steps) y += s.h * smoothstep(s.x0 - 0.3, s.x0 + 0.3, x) * (1 - smoothstep(s.x1 - 0.3, s.x1 + 0.3, x));
    return y;
  };
  const Dmax = F + (H.sheerF ?? 1.5) + steps.reduce((m, s) => Math.max(m, s.h), 0);
  const stemX = (y) => {
    let x = hl;
    if (y > 0) {
      const f = y / F;
      if (bt === "clipper") x += (bow.rake ?? 5) * Math.pow(f, 1.5);
      else if (bt === "spoon") x += (bow.rake ?? L * 0.14) * Math.pow(Math.min(f, 1.4), 0.8);
      else if (bt === "ram") x -= (bow.tumble ?? 0.6) * f;
      else if (bt === "uboat") x += (bow.rake ?? 2.5) * f;
      else x += (bow.rake ?? 0.8) * f;
    } else {
      const e = Math.min(1, -y / T);
      if (bt === "ram") x += (bow.ram ?? 3) * Math.exp(-Math.pow((e - (bow.ramY ?? 0.62)) / 0.24, 2)) - (bow.ram ?? 3) * 0.12 * e;
      if (bt === "plough") x += (bow.ram ?? 1.2) * Math.exp(-Math.pow((e - 0.55) / 0.3, 2));
      if (bt === "spoon") x -= (bow.cut ?? L * 0.2) * Math.pow(e, 0.9);
      else if (bt === "uboat") x -= (bow.cut ?? 3) * Math.pow(e, 1.6);
      else { const R = bow.forefoot ?? 0.18; const k = clamp((e - (1 - R)) / R); x -= R * T * 1.2 * (1 - Math.sqrt(Math.max(0, 1 - k * k))); }
    }
    return x;
  };
  const sternX = (y) => {
    let x = -hl;
    if (y > 0) {
      const f = Math.min(1.6, y / F);
      const over = stern.over ?? (st === "counter" ? 4 : st === "transom" ? 0.3 : 1.6);
      x -= over * (st === "counter" ? Math.pow(Math.min(f * 1.6, 1), 0.6) : Math.pow(f, 0.7));
    } else {
      const e = Math.min(1, -y / T);
      x += (stern.cut ?? (st === "canoe" ? L * 0.04 : L * 0.055)) * Math.pow(e, st === "counter" ? 1.1 : 1.6);
    }
    return x;
  };
  const planK = (u) => {
    if (u > 1 - entry) { const t = (u - (1 - entry)) / entry; return Math.pow(Math.max(0, 1 - Math.pow(t, H.entryP ?? 1.7)), H.entryQ ?? 0.85); }
    if (u < run) {
      const t = (run - u) / run;
      const k = Math.pow(Math.max(0, 1 - Math.pow(t, H.runP ?? 2.2)), 1 / (H.runQ ?? 2.0));
      return st === "transom" ? Math.max(k, stern.transom ?? 0.6) : k;
    }
    return 1;
  };
  const secK = (u, y) => {
    if (y >= 0) {
      const f = y / F;
      const fl = (H.flare ?? 0.18) * smoothstep(0.5, 0.97, u) + (H.flareA ?? 0.08) * smoothstep(0.3, 0.0, u)
        - (H.tumble ?? 0) * smoothstep(0.08, 0.3, u) * (1 - smoothstep(0.62, 0.9, u));
      return Math.max(0.05, 1 + fl * f);
    }
    const e = Math.min(1, -y / T);
    const full = Math.pow(planK(u), 0.7);
    const p = lerp(1.3, H.bilge ?? 5, full);
    return Math.pow(Math.max(0, 1 - Math.pow(e, p)), 1 / p);
  };
  const xAt = (u, y) => sternX(y) + u * (stemX(y) - sternX(y));
  const uAtX = (x, y = 0) => clamp((x - sternX(y)) / (stemX(y) - sternX(y)));
  const halfW = (x, y) => { const u = uAtX(x, y); return (B / 2) * planK(u) * secK(u, y); };
  const camber = H.camber ?? B / 60;
  const deckY = (x, z = 0) => { const y = deckEdgeY(x); const hw = Math.max(0.01, halfW(x, y)); return y + camber * (1 - Math.min(1, (z / hw) ** 2)); };
  return { H, L, B, T, F, hl, Dmax, deckEdgeY, stemX, sternX, planK, secK, xAt, uAtX, halfW, deckY, camber };
}

// Extents of the hull (for the paint texture), shared by all levels of detail.
export function hullBox(form) {
  let xMin = 1e9, xMax = -1e9, yMax = 0;
  for (let i = 0; i <= 200; i++) {
    const u = i / 200, top = form.deckEdgeY(form.xAt(u, form.F));
    for (const y of [-form.T, 0, top * 0.5, top]) { const x = form.xAt(u, y); xMin = Math.min(xMin, x); xMax = Math.max(xMax, x); }
    yMax = Math.max(yMax, top);
  }
  return { xMin: xMin - 0.5, xMax: xMax + 0.5, yMin: -form.T - 0.2, yMax: yMax + 0.6 };
}
const uvOf = (box, x, y, s) => {
  const Lx = box.xMax - box.xMin, Hy = box.yMax - box.yMin;
  const u = s > 0 ? (x - box.xMin) / Lx : (box.xMax - x) / Lx;
  const v = (s > 0 ? 0.5 : 0) + 0.5 * clamp((y - box.yMin) / Hy);
  return [u, v];
};

// Build hull side + deck geometries. lod 0/1/2. Returns { side, deck, transom }.
export function hullGeometry(form, lod = 0, box = hullBox(form)) {
  const { H, T, deckEdgeY, xAt, planK, secK, B, camber } = form;
  const nU = [110, 56, 28][lod], nY = [22, 13, 8][lod];
  // stations: cosine spacing plus extra stations at deck steps
  let us = [];
  for (let i = 0; i <= nU; i++) us.push(0.5 - 0.5 * Math.cos((Math.PI * i) / nU));
  for (const s of H.decks || []) for (const x of [s.x0, s.x1]) {
    const u = form.uAtX(x, form.F);
    if (u > 0.002 && u < 0.998) for (const d of [-0.45, -0.3, 0.3, 0.45]) us.push(form.uAtX(x + d, form.F));
  }
  us = [...new Set(us.map((u) => +u.toFixed(5)))].sort((a, b) => a - b);
  // heights: fractions below and above the waterline
  const below = lod === 0 ? [1, 0.97, 0.9, 0.8, 0.66, 0.5, 0.34, 0.2, 0.09, 0.03, 0] : lod === 1 ? [1, 0.9, 0.72, 0.5, 0.26, 0.08, 0] : [1, 0.75, 0.4, 0.1, 0];
  const above = lod === 0 ? [0.04, 0.1, 0.2, 0.32, 0.45, 0.58, 0.7, 0.8, 0.88, 0.94, 0.98, 1] : lod === 1 ? [0.08, 0.25, 0.45, 0.65, 0.82, 0.94, 1] : [0.3, 0.7, 1];
  const rowsFor = (u) => {
    const x0 = xAt(u, form.F);
    const top = deckEdgeY(x0);
    return [...below.map((e) => -e * T), ...above.map((f) => f * top)];
  };
  const nRows = below.length + above.length;
  const side = { pos: [], uv: [], idx: [] };
  const grid = [];
  for (const u of us) {
    const ys = rowsFor(u);
    const col = [];
    for (let j = 0; j < nRows; j++) {
      const y = ys[j];
      const x = xAt(u, y);
      const z = (B / 2) * planK(u) * secK(u, y);
      col.push([x, y, z]);
    }
    grid.push(col);
  }
  // two sides: s = +1 starboard, -1 port; uv in metres (x, y); port uv flagged by v offset later
  for (const s of [1, -1]) {
    const base = side.pos.length / 3;
    for (let i = 0; i < grid.length; i++) for (let j = 0; j < nRows; j++) {
      const [x, y, z] = grid[i][j];
      side.pos.push(x, y, s * z);
      side.uv.push(...uvOf(box, x, y, s));
    }
    for (let i = 0; i < grid.length - 1; i++) for (let j = 0; j < nRows - 1; j++) {
      const a = base + i * nRows + j, b = a + nRows, c = a + 1, d = b + 1;
      if (s > 0) side.idx.push(a, b, c, b, d, c); else side.idx.push(a, c, b, b, c, d);
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(side.pos, 3));
  sg.setAttribute("uv", new THREE.Float32BufferAttribute(side.uv, 2));
  sg.setIndex(side.idx);
  sg.computeVertexNormals();
  // transom face for transom sterns
  // deck: strips across each station, with camber
  const dk = { pos: [], idx: [] };
  const nZ = lod === 0 ? 8 : lod === 1 ? 4 : 2;
  for (let i = 0; i < grid.length; i++) {
    const [x, y, z] = grid[i][nRows - 1];
    for (let k = 0; k <= nZ; k++) {
      const f = -1 + (2 * k) / nZ;
      dk.pos.push(x, y + camber * (1 - f * f) * Math.min(1, z / (B * 0.25)), f * z);
    }
  }
  for (let i = 0; i < grid.length - 1; i++) for (let k = 0; k < nZ; k++) {
    const a = i * (nZ + 1) + k, b = a + nZ + 1, c = a + 1, d = b + 1;
    dk.idx.push(a, c, b, b, c, d);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.Float32BufferAttribute(dk.pos, 3));
  dg.setIndex(dk.idx);
  dg.computeVertexNormals();
  // transom (flat stern face) when the aft station is wide
  let tg = null;
  if (planK(0) > 0.05) {
    const tp = [];
    const col = grid[0];
    for (let j = 0; j < nRows - 1; j++) {
      const [x0, y0, z0] = col[j], [x1, y1, z1] = col[j + 1];
      tp.push(x0, y0, -z0, x1, y1, z1, x1, y1, -z1, x0, y0, -z0, x0, y0, z0, x1, y1, z1);
    }
    tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3));
    tg.computeVertexNormals();
    const uvs = new Float32Array((tp.length / 3) * 2);
    for (let i = 0; i < tp.length / 3; i++) { const [u, v] = uvOf(box, tp[i * 3] + 0.3, tp[i * 3 + 1], 1); uvs[i * 2] = u; uvs[i * 2 + 1] = v; }
    tg.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  }
  return { side: sg, deck: dg, transom: tg };
}

// ---------------------------------------------------------------- hull paint (canvas texture)
// T: { key, form, ppm, xMin, xMax, yMin, yMax (from hullBox), hull (colour), boot, bottom, bootLo, bootHi, strake,
//      belt:[x0,x1,y0,y1], ports:[{y|dy, x0, x1, every, r, lit}], casemates:[{x,y,w,h}], hawse:[{x,y}],
//      rust (0..1), name, markings:"usa", lights }
// Returns { map, emissive? } laid out for the uvs of hullGeometry (starboard top half, port bottom half).
export function hullTexture(T) {
  const Lx = T.xMax - T.xMin, Hy = T.yMax - T.yMin;
  const ppm = Math.min(T.ppm ?? 12, 4096 / Lx);
  const W = Math.ceil(Lx * ppm), Hs = Math.ceil(Hy * ppm);
  const H = Hs * 2;
  const col = (x, s) => (s > 0 ? (x - T.xMin) * ppm : (T.xMax - x) * ppm);
  const row = (y, s) => (s > 0 ? Hs - (y - T.yMin) * ppm : H - (y - T.yMin) * ppm);
  const hex = (c) => "#" + new THREE.Color(c).getHexString();
  const draw = (g, lit) => {
    const r = rng(T.seed ?? 11);
    g.fillStyle = lit ? "#000" : hex(T.hull ?? 0x7c8084);
    g.fillRect(0, 0, W, H);
    for (const s of [1, -1]) {
      const rs = rng((T.seed ?? 11) + (s > 0 ? 0 : 5));
      const yTop = (x) => T.form.deckEdgeY(x);
      if (!lit) {
        // bottom and boot-top
        g.fillStyle = hex(T.bottom ?? 0x3a2622);
        g.fillRect(0, row(T.bootLo ?? -0.5, s), W, (T.bootLo ?? -0.5) - T.yMin + 2 / ppm > 0 ? ((T.bootLo ?? -0.5) - T.yMin) * ppm + 2 : 0);
        g.fillStyle = hex(T.boot ?? 0x161616);
        g.fillRect(0, row(T.bootHi ?? 0.6, s), W, ((T.bootHi ?? 0.6) - (T.bootLo ?? -0.5)) * ppm);
        // scum just above the boot-top
        const gr = g.createLinearGradient(0, row((T.bootHi ?? 0.6) + 1.2, s), 0, row(T.bootHi ?? 0.6, s));
        gr.addColorStop(0, "rgba(40,36,24,0)"); gr.addColorStop(1, "rgba(40,36,24,0.28)");
        g.fillStyle = gr; g.fillRect(0, row((T.bootHi ?? 0.6) + 1.2, s), W, 1.2 * ppm);
        // armour belt
        if (T.belt) {
          const [x0, x1, y0, y1] = T.belt;
          g.fillStyle = "rgba(0,0,0,0.07)";
          const c0 = Math.min(col(x0, s), col(x1, s)), c1 = Math.max(col(x0, s), col(x1, s));
          g.fillRect(c0, row(y1, s), c1 - c0, (y1 - y0) * ppm);
          g.strokeStyle = "rgba(10,10,12,0.45)"; g.lineWidth = Math.max(1, ppm * 0.05);
          for (let x = x0; x <= x1; x += 4.6) { const c = col(x, s); g.beginPath(); g.moveTo(c, row(y1, s)); g.lineTo(c, row(y0, s)); g.stroke(); }
          g.beginPath(); g.moveTo(c0, row(y1, s)); g.lineTo(c1, row(y1, s)); g.moveTo(c0, row((y0 + y1) / 2, s)); g.lineTo(c1, row((y0 + y1) / 2, s)); g.stroke();
        }
        // plating: strakes and staggered butts
        const sh = T.strake ?? 1.45;
        g.lineWidth = Math.max(1, ppm * 0.03);
        for (let y = T.bootHi ?? 0.6, k = 0; y < T.yMax; y += sh, k++) {
          g.strokeStyle = "rgba(12,14,16,0.32)";
          g.beginPath(); g.moveTo(0, row(y, s)); g.lineTo(W, row(y, s)); g.stroke();
          g.strokeStyle = "rgba(255,255,255,0.07)";
          g.beginPath(); g.moveTo(0, row(y, s) + Math.max(1, ppm * 0.05)); g.lineTo(W, row(y, s) + Math.max(1, ppm * 0.05)); g.stroke();
          const off = (k % 2) * 3.4 + rs() * 0.8;
          g.strokeStyle = "rgba(12,14,16,0.25)";
          for (let x = T.xMin + off; x < T.xMax; x += 6.8) { const c = col(x, s); g.beginPath(); g.moveTo(c, row(y, s)); g.lineTo(c, row(Math.min(y + sh, T.yMax), s)); g.stroke(); }
          // rivet rows along the seams (visible close up)
          if (ppm >= 14) {
            g.fillStyle = "rgba(0,0,0,0.22)";
            const step = 0.28;
            for (let x = T.xMin; x < T.xMax; x += step) g.fillRect(col(x, s), row(y + 0.09, s), Math.max(1, ppm * 0.03), Math.max(1, ppm * 0.03));
          }
        }
        // sheer strake / rubbing strake just under the deck edge
        g.strokeStyle = "rgba(10,10,12,0.55)"; g.lineWidth = Math.max(1, ppm * 0.08);
        g.beginPath();
        for (let x = T.xMin; x <= T.xMax; x += 1) { const c = col(x, s), rr = row(yTop(x) - 0.35, s); if (x === T.xMin) g.moveTo(c, rr); else g.lineTo(c, rr); }
        g.stroke();
        // rust and grime streaks below scuppers
        const nStreak = Math.round((T.rust ?? 0.3) * Lx * 0.9);
        for (let i = 0; i < nStreak; i++) {
          const x = T.xMin + rs() * Lx, y0 = yTop(x) - 0.2 - rs() * 2.5, len = 0.8 + rs() * 4.5 * (T.rust ?? 0.3) * 2;
          const c = col(x, s), w = Math.max(1, ppm * (0.05 + rs() * 0.12));
          const gg = g.createLinearGradient(0, row(y0, s), 0, row(y0 - len, s));
          const a = 0.12 + rs() * 0.3 * (T.rust ?? 0.3);
          const tone = rs() < 0.6 ? `rgba(90,52,28,${a})` : `rgba(20,18,16,${a})`;
          gg.addColorStop(0, tone); gg.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gg; g.fillRect(c - w / 2, row(y0, s), w, len * ppm);
        }
        // casemate ports
        for (const cm of T.casemates || []) {
          const c = col(cm.x, s);
          g.fillStyle = "#0b0c0d";
          g.fillRect(c - (cm.w * ppm) / 2, row(cm.y + cm.h / 2, s), cm.w * ppm, cm.h * ppm);
          g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = Math.max(1, ppm * 0.08);
          g.strokeRect(c - (cm.w * ppm) / 2 - ppm * 0.25, row(cm.y + cm.h / 2 + 0.25, s), (cm.w + 0.5) * ppm, (cm.h + 0.5) * ppm);
        }
        // hawse pipes with rust runs
        for (const hw of T.hawse || []) {
          const c = col(hw.x, s), rr = row(hw.y, s);
          const gg = g.createLinearGradient(0, rr, 0, rr + 5 * ppm);
          gg.addColorStop(0, "rgba(96,52,26,0.55)"); gg.addColorStop(1, "rgba(96,52,26,0)");
          g.fillStyle = gg; g.fillRect(c - 0.5 * ppm, rr, 1.0 * ppm, 5 * ppm);
          g.fillStyle = "#0a0a0a"; g.beginPath(); g.ellipse(c, rr, 0.55 * ppm, 0.42 * ppm, 0, 0, Math.PI * 2); g.fill();
        }
        // draught marks at bow and stern
        if (ppm >= 10 && T.form.L > 60) {
          g.fillStyle = "rgba(230,226,214,0.75)"; g.font = `bold ${Math.round(ppm * 0.3)}px serif`; g.textAlign = "center";
          for (const x of [T.form.stemX(0) - 1.2, T.form.sternX(0) + 1.8]) for (let k = -3; k <= 2; k++) g.fillText(["XXVI", "XXVIII", "XXX", "XXXII", "XXXIV", "XXXVI"][k + 3], col(x, s), row(k * 0.61 - 0.15, s));
        }
      }
      // portholes (lit ones go to the emissive map)
      for (const pr of T.ports || []) {
        const every = pr.every ?? 3, rad = (pr.r ?? 0.2) * ppm;
        for (let x = pr.x0; x <= pr.x1; x += every) {
          if (pr.gaps && pr.gaps.some(([a, b]) => x > a && x < b)) continue;
          const y = pr.dy != null ? yTop(x) - pr.dy : pr.y;
          if (y > yTop(x) - 0.3 || y < (T.bootHi ?? 0.6) + 0.5) continue;
          const c = col(x, s), rr = row(y, s);
          if (lit) {
            if (pr.lit === false || r() > (pr.litFrac ?? 0.55)) continue;
            g.fillStyle = "#ffcf8a"; g.beginPath(); g.arc(c, rr, rad * 0.9, 0, Math.PI * 2); g.fill();
          } else {
            g.fillStyle = "rgba(210,200,170,0.35)"; g.beginPath(); g.arc(c, rr, rad * 1.35, 0, Math.PI * 2); g.fill();
            g.fillStyle = "#0c0d0f"; g.beginPath(); g.arc(c, rr, rad, 0, Math.PI * 2); g.fill();
            if (rad > 2) { g.strokeStyle = "rgba(0,0,0,0.5)"; g.lineWidth = Math.max(1, rad * 0.25); g.beginPath(); g.arc(c, rr - rad * 0.4, rad * 1.7, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
          }
        }
      }
      if (!lit) {
        // name and neutrality markings
        if (T.markings === "usa") {
          const fx = [0.18, -0.12].map((f) => f * T.form.L);
          for (const x of fx) {
            const c = col(x, s), fw = 11 * ppm, fh = 6.2 * ppm, top = row(T.form.deckEdgeY(x) - 1.3, s);
            for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#e6e2d8" : "#9c1c20"; g.fillRect(c - fw / 2, top + (i * fh) / 13, fw, fh / 13 + 1); }
            g.fillStyle = "#1c2a5a"; g.fillRect(c - fw / 2, top, fw * 0.4, fh * 0.54);
          }
          g.fillStyle = "#e6e2d8"; g.font = `bold ${Math.round(2.2 * ppm)}px sans-serif`; g.textAlign = "center";
          g.fillText(T.name ? T.name.toUpperCase() : "AMERICAN", col(0.03 * T.form.L, s), row(T.form.deckEdgeY(0) - 3.4, s));
        } else if (T.name) {
          g.fillStyle = T.nameColor ?? "#e6e2d8"; g.font = `bold ${Math.round((T.nameSize ?? 1.0) * ppm)}px serif`; g.textAlign = "center";
          const xb = T.form.stemX(T.form.F) - 0.14 * T.form.L;
          g.fillText(T.name.toUpperCase(), col(xb, s), row(T.form.deckEdgeY(xb) - 1.2, s));
        }
        // overall grime
        for (let i = 0; i < Lx * 1.5; i++) {
          const x = T.xMin + rs() * Lx, y = T.yMin + rs() * Hy;
          g.fillStyle = `rgba(${rs() < 0.5 ? "0,0,0" : "255,255,255"},${0.02 + rs() * 0.04})`;
          g.fillRect(col(x, s) - ppm, row(y, s) - ppm * 0.5, ppm * (1 + rs() * 5), ppm * (0.3 + rs()));
        }
      }
    }
  };
  const map = textTexture(T.key + ":map", (g) => draw(g, false), W, H);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  let emissive = null;
  if (T.lights) { emissive = textTexture(T.key + ":lit", (g) => draw(g, true), W, H); emissive.wrapS = emissive.wrapT = THREE.ClampToEdgeWrapping; }
  return { map, emissive, Lx, Hy, ppm, W, H };
}
