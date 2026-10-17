// Props: furniture, documents, lamps and the small things that dress a room.
// Each factory returns { object, update?(t, ctx), focus?, seatParent?, light? }.
// Static parts of every prop are merged per material with Kit (one draw call per material);
// animated parts carry userData.dynamic so a room can bake the rest into its own merged meshes.
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial, glowMaterial } from "./ink.js";
import { lathe, tube, box, ellipsoid, merge, cached } from "./figures.js";
import { clamp, lerp, ease, smoothstep, DEG, noise1, rng, catmull } from "./util.js";
import { rugTex, portraitTex, paintingTex, wallMapTex, iconTex, calligraphyTex, stencilTex, canvasTex, blackboardTex } from "./rooms-tex.js";

const mats = new Map();
export function M(key, opts) {
  if (!mats.has(key)) mats.set(key, inkMaterial({ name: key, ...opts }));
  return mats.get(key);
}
export const MAT = {
  wood: () => M("pwood", { color: 0x4a2f1c, roughness: 0.45, pattern: "planks", patScale: 2.2 }),
  darkwood: () => M("pdwood", { color: 0x2c1b10, roughness: 0.4 }),
  brass: () => M("pbrass", { color: 0xa88a48, roughness: 0.3, metalness: 0.45, lineW: 0.6 }),
  iron: () => M("piron", { color: 0x3a3c3f, roughness: 0.45, metalness: 0.7 }),
  steel: () => M("psteel", { color: 0x5b6064, roughness: 0.35, metalness: 0.75 }),
  paper: () => M("ppaper", { color: 0xe7e0cc, roughness: 0.9, hatch: 0.5, lineW: 0.5 }),
  cloth: (c) => M("pcloth" + c, { color: c, roughness: 0.95 }),
  paint: (c, r = 0.7) => M("ppaint" + c + r, { color: c, roughness: r }),
  leather: (c = 0x3a2215) => M("pleather" + c, { color: c, roughness: 0.55 }),
  stone: (c = 0x77736a) => M("pstone" + c, { color: c, roughness: 0.9, pattern: "stone" }),
  glass: () => M("pglass", { color: 0x223038, roughness: 0.1, metalness: 0.2 }),
  // furniture woods and finishes
  walnut: () => M("pwalnut", { color: 0x4a2e1c, roughness: 0.38 }),
  mahogany: () => M("pmahog", { color: 0x4e2216, roughness: 0.32 }),
  oak: () => M("poak", { color: 0x6a4a2c, roughness: 0.5, pattern: "planks", patScale: 3.2 }),
  pine: () => M("ppine", { color: 0x7a5e3c, roughness: 0.7, pattern: "planks", patScale: 3 }),
  ebony: () => M("pebony", { color: 0x171210, roughness: 0.3 }),
  gilt: () => M("pgilt", { color: 0xb89a54, roughness: 0.35, metalness: 0.35, lineW: 0.6 }),
  whitegilt: () => M("pwhitegilt", { color: 0xd8d0bc, roughness: 0.5 }),
  marble: (c = 0xd6d0c4) => M("pmarble" + c, { color: c, roughness: 0.18, hatch: 0.6 }),
  baize: (c = 0x21402a) => M("pbaize" + c, { color: c, roughness: 1.0 }),
  velvet: (c = 0x5a1418) => M("pvelvet" + c, { color: c, roughness: 0.95, lineW: 0.8 }),
  enamel: (c = 0xd8d4c8) => M("penamel" + c, { color: c, roughness: 0.25 }),
  black: () => M("pblack", { color: 0x121212, roughness: 0.25, metalness: 0.3 }),
  nickel: () => M("pnickel", { color: 0x9a9c9c, roughness: 0.2, metalness: 0.9, lineW: 0.6 }),
  porcelain: () => M("pporc", { color: 0xe0dcd2, roughness: 0.2, lineW: 0.6 }),
  linen: () => M("plinen", { color: 0xd8d2c2, roughness: 0.95, lineW: 0.6 }),
  blanket: (c = 0x5a5448) => M("pblanket" + c, { color: c, roughness: 1.0, lineW: 0.7 }),
  wax: () => M("wax", { color: 0xe4dcc4 }),
  bakelite: () => M("bakelite", { color: 0x121212, roughness: 0.2 }),
  copper: () => M("pcopper", { color: 0x8a4a2a, roughness: 0.3, metalness: 0.8, lineW: 0.6 }),
  canvas: (c = 0x7a7058) => M("pcanvas" + c, { color: c, roughness: 1.0 }),
};
const at3 = (p, y = 0) => (p.at ? [p.at[0], p.at.length > 2 ? p.at[1] : y, p.at.length > 2 ? p.at[2] : p.at[1]] : [0, y, 0]);
function place(obj, p, y = 0) {
  const [x, yy, z] = at3(p, y);
  obj.position.set(x, yy, z);
  obj.rotation.y = (p.face ?? 0) * DEG;
  if (p.scale) obj.scale.setScalar(p.scale);
  return obj;
}
function mesh(g, m, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const o = new THREE.Mesh(g, m);
  o.position.set(...pos); o.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
  o.castShadow = true; o.receiveShadow = true;
  return o;
}
export { mesh, place, at3 };

// ---------------------------------------------------------------- Kit: static geometry merged per material
// const k = new Kit(); k.box(w, h, d, mat, [x, y, z], [rx, ry, rz]); k.add(geo, mat, pos, rot, scale);
// k.push(pos, rot) / k.pop() nest local frames; k.bake(obj, root) moves an object's static meshes in;
// k.build(group) appends one Mesh per material (and layer) to group. A material whose
// userData.worldUV = metres (or [mu, mv]) gets planar UVs from world position (tiling textures).
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
function compose(pos, rot, scl, out = new THREE.Matrix4()) {
  _p.set(pos ? pos[0] : 0, pos ? pos[1] : 0, pos ? pos[2] : 0);
  _e.set(rot ? rot[0] * DEG : 0, rot ? rot[1] * DEG : 0, rot ? rot[2] * DEG : 0);
  _q.setFromEuler(_e);
  if (scl == null) _s.set(1, 1, 1); else if (typeof scl === "number") _s.set(scl, scl, scl); else _s.set(scl[0], scl[1], scl[2]);
  return out.compose(_p, _q, _s);
}
const flatCache = new WeakMap();
function flatGeo(g) {
  let f = flatCache.get(g);
  if (!f) { f = g.index ? g.toNonIndexed() : g; if (!f.attributes.normal) f.computeVertexNormals(); flatCache.set(g, f); }
  return f;
}
export class Kit {
  constructor() { this.b = new Map(); this.st = [new THREE.Matrix4()]; }
  get m() { return this.st[this.st.length - 1]; }
  push(pos, rot, scl) { this.st.push(this.m.clone().multiply(compose(pos, rot, scl))); return this; }
  pop() { if (this.st.length > 1) this.st.pop(); return this; }
  at(pos, rot, fn) { this.push(pos, rot); fn(this); this.pop(); return this; }
  add(geo, mat, pos, rot, scl, opts) { this.addMatrix(geo, mat, this.m.clone().multiply(compose(pos, rot, scl)), opts); return this; }
  addMatrix(geo, mat, matrix, opts = {}) {
    const layer = opts.layer ?? 0, cast = opts.cast ?? true;
    const key = mat.uuid + "|" + layer + "|" + (cast ? 1 : 0);
    let b = this.b.get(key);
    if (!b) this.b.set(key, (b = { mat, layer, cast, parts: [] }));
    b.parts.push([flatGeo(geo), matrix]);
    return this;
  }
  box(w, h, d, mat, pos, rot, opts) { return this.add(UNIT_BOX, mat, pos, rot, [w, h, d], opts); }
  // box standing on y0 (bottom face), centred in x/z
  slab(w, h, d, mat, x, y0, z, rot, opts) { return this.add(UNIT_BOX, mat, [x, y0 + h / 2, z], rot, [w, h, d], opts); }
  // a rectangular frame (four bars) in the local XY plane, centred at pos, bar width b, depth dz
  frame(w, h, b, dz, mat, pos = [0, 0, 0], rot) {
    this.push(pos, rot);
    this.box(w, b, dz, mat, [0, h / 2 - b / 2, 0]); this.box(w, b, dz, mat, [0, -h / 2 + b / 2, 0]);
    this.box(b, h - 2 * b, dz, mat, [-w / 2 + b / 2, 0, 0]); this.box(b, h - 2 * b, dz, mat, [w / 2 - b / 2, 0, 0]);
    return this.pop();
  }
  bake(obj, root) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    obj.updateMatrixWorld(true);
    const rm = [];
    obj.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.isShaderMaterial) return;
      for (let a = o; a && a !== obj.parent; a = a.parent) if (a.userData.dynamic) return;
      this.addMatrix(o.geometry, o.material, inv.clone().multiply(o.matrixWorld), { layer: o.layers.mask === 2 ? 1 : 0, cast: o.castShadow });
      rm.push(o);
    });
    for (const o of rm) o.parent.remove(o);
    return this;
  }
  get size() { return this.b.size; }
  build(group = new THREE.Group()) {
    const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const b of this.b.values()) {
      let count = 0;
      for (const [g] of b.parts) count += g.attributes.position.count;
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
      const wuv = b.mat.userData && b.mat.userData.worldUV;
      const su = wuv ? (Array.isArray(wuv) ? wuv[0] : wuv) : 1, sv = wuv ? (Array.isArray(wuv) ? wuv[1] : wuv) : 1;
      const hasUV = !!wuv || b.parts.some(([g]) => g.attributes.uv);
      const uv = hasUV ? new Float32Array(count * 2) : null;
      let o = 0;
      for (const [g, m] of b.parts) {
        const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
        nm.getNormalMatrix(m);
        const flip = m.determinant() < 0;
        const c = P.count;
        for (let i = 0; i < c; i++) {
          let si = i;
          if (flip) { const r = i % 3; si = r === 1 ? i + 1 : r === 2 ? i - 1 : i; }
          v.fromBufferAttribute(P, si).applyMatrix4(m);
          n.fromBufferAttribute(N, si).applyMatrix3(nm).normalize();
          const k = o + i;
          pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z;
          nor[k * 3] = n.x; nor[k * 3 + 1] = n.y; nor[k * 3 + 2] = n.z;
          if (uv) {
            if (wuv) {
              const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
              if (ay >= ax && ay >= az) { uv[k * 2] = v.x / su; uv[k * 2 + 1] = -v.z / sv; }
              else if (ax > az) { uv[k * 2] = v.z / su; uv[k * 2 + 1] = v.y / sv; }
              else { uv[k * 2] = v.x / su; uv[k * 2 + 1] = v.y / sv; }
            } else if (U) { uv[k * 2] = U.getX(si); uv[k * 2 + 1] = U.getY(si); }
          }
        }
        o += c;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      if (uv) geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      const me = new THREE.Mesh(geo, b.mat);
      me.castShadow = b.cast; me.receiveShadow = true;
      if (b.layer) me.layers.set(b.layer);
      group.add(me);
    }
    this.b.clear();
    return group;
  }
}
// textured ink material (canvas maps), cached by key; worldUV in metres for tiling maps
export function texMat(key, tex, opts = {}) {
  const k = "tex:" + key;
  if (!mats.has(k)) {
    const m = inkMaterial({ name: k, color: 0xffffff, map: tex, roughness: 0.8, ...opts });
    if (opts.worldUV) m.userData.worldUV = opts.worldUV;
    mats.set(k, m);
  }
  return mats.get(k);
}

// ---------------------------------------------------------------- canvas textures (documents, maps)
const texCache = new Map();
export function textTexture(key, draw, w = 1024, h = 1400) {
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d", { willReadFrequently: true });
  draw(g, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  texCache.set(key, tex);
  return tex;
}
function paperBase(g, w, h, tint = [233, 224, 200], seed = 3) {
  const r = rng(seed);
  g.fillStyle = `rgb(${tint[0]},${tint[1]},${tint[2]})`;
  g.fillRect(0, 0, w, h);
  // fibres and foxing
  for (let i = 0; i < 2600; i++) {
    const a = r() * 0.05;
    g.fillStyle = `rgba(90,70,40,${a})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  for (let i = 0; i < 14; i++) {
    const x = r() * w, y = r() * h, rad = 20 + r() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(120,90,40,0.10)"); gr.addColorStop(1, "rgba(120,90,40,0)");
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const edge = g.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, "rgba(80,60,30,0.12)"); edge.addColorStop(0.1, "rgba(0,0,0,0)"); edge.addColorStop(0.9, "rgba(0,0,0,0)"); edge.addColorStop(1, "rgba(80,60,30,0.14)");
  g.fillStyle = edge; g.fillRect(0, 0, w, h);
}
function wrapLines(g, text, maxW) {
  const out = [];
  for (const para of String(text).split("\n")) {
    const words = para.split(" ");
    let line = "";
    for (const wd of words) {
      const test = line ? line + " " + wd : wd;
      if (g.measureText(test).width > maxW && line) { out.push(line); line = wd; } else line = test;
    }
    out.push(line);
  }
  return out;
}
// Document page: header, body lines, optional signature and seal. Returns {tex, lineCount}.
export function documentTexture(doc) {
  const key = "doc:" + JSON.stringify(doc);
  return textTexture(key, (g, w, h) => {
    paperBase(g, w, h, doc.tint || [233, 224, 200], doc.seed || 5);
    const ink = doc.ink || "#1d1a16";
    g.fillStyle = ink;
    let y = 120;
    const face = doc.font === "type" ? "'Special Elite', 'Courier New', monospace" : "'IM Fell English', 'Georgia', serif";
    if (doc.letterhead) {
      g.font = `600 30px ${face}`; g.textAlign = "center";
      g.fillText(doc.letterhead, w / 2, y); y += 26;
      g.fillRect(w * 0.2, y, w * 0.6, 2); y += 60;
    }
    if (doc.title) {
      g.font = `700 44px ${face}`; g.textAlign = "center";
      for (const l of wrapLines(g, doc.title, w * 0.8)) { g.fillText(l, w / 2, y); y += 54; }
      y += 30;
    }
    g.textAlign = "left";
    g.font = `400 ${doc.size || 30}px ${face}`;
    const lh = (doc.size || 30) * 1.45;
    for (const l of wrapLines(g, doc.body || "", w - 200)) { g.fillText(l, 100, y); y += lh; if (y > h - 260) break; }
    if (doc.signature) {
      g.font = `400 58px 'Pinyon Script', 'Brush Script MT', cursive`;
      g.fillText(doc.signature, w * 0.52, Math.min(h - 150, y + 110));
    }
    if (doc.seal) {
      const sx = w * 0.22, sy = Math.min(h - 170, y + 110);
      g.fillStyle = doc.sealColor || "#7a1a14";
      g.beginPath(); g.arc(sx, sy, 62, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(255,230,200,0.35)"; g.lineWidth = 3;
      g.beginPath(); g.arc(sx, sy, 48, 0, Math.PI * 2); g.stroke();
    }
  }, 1024, 1400);
}
// generic filled page (no legible text needed): typed or handwritten lines
function pageTex(seed = 1, kind = "type") {
  return textTexture("page:" + kind + seed, (g, w, h) => {
    paperBase(g, w, h, [228, 220, 196], seed);
    const r = rng(seed + 9);
    g.fillStyle = "rgba(30,26,22,0.8)";
    let y = 30;
    if (kind === "form") { g.strokeStyle = "rgba(60,40,30,0.7)"; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24); for (let yy = 50; yy < h - 20; yy += 26) { g.beginPath(); g.moveTo(16, yy); g.lineTo(w - 16, yy); g.stroke(); } }
    while (y < h - 30) {
      const lw = (0.5 + r() * 0.45) * (w - 40);
      if (kind === "hand") { g.fillRect(20, y, lw, 2.5); for (let x = 20; x < 20 + lw; x += 8) g.fillRect(x, y - 3 * r(), 1.5, 4); }
      else g.fillRect(20, y, lw, 4);
      y += kind === "hand" ? 14 : 12;
      if (r() < 0.12) y += 10;
    }
  }, 128, 176);
}

// ---------------------------------------------------------------- shared shapes
const legTurned = (h, r = 0.028) => cached(`legT${h}|${r}`, () => lathe([[r * 0.8, 0], [r, 0.03], [r * 0.7, 0.07], [r * 1.25, 0.12], [r * 0.75, 0.2], [r * 0.9, h * 0.62], [r * 1.1, h - 0.1], [r * 1.3, h - 0.06], [r * 1.3, h]], 10));
const legTaper = (h, r0 = 0.03, r1 = 0.018) => cached(`legP${h}|${r0}|${r1}`, () => lathe([[r1, 0], [r1 * 1.2, 0.02], [r1, 0.035], [r0, h]], 8));
const cabriole = (h, s = 1) => cached(`cabr${h}|${s}`, () => tube([[0, 0.0, 0.035 * s], [0, 0.05, 0.0], [0, h * 0.35, -0.03 * s], [0, h * 0.75, 0.0], [0, h, 0.02 * s]], 0.026 * s, 8, false, (u) => 0.55 + u * 0.75));
const cylG = (r0, r1, h, seg = 12, open = false) => cached(`cyl${r0}|${r1}|${h}|${seg}|${open}`, () => new THREE.CylinderGeometry(r1, r0, h, seg, 1, open));
const sphG = (r, ws = 10, hs = 8) => cached(`sph${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
const torG = (R, r, rs = 6, ts = 24, arc = Math.PI * 2) => cached(`tor${R}|${r}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(R, r, rs, ts, arc));
function knob(k, x, y, z, rot) { k.add(sphG(0.011, 8, 6), MAT.brass(), [x, y, z], rot); }
function pull(k, x, y, z) { k.box(0.07, 0.012, 0.012, MAT.brass(), [x, y, z]); k.box(0.012, 0.012, 0.02, MAT.brass(), [x - 0.03, y, z - 0.008]); k.box(0.012, 0.012, 0.02, MAT.brass(), [x + 0.03, y, z - 0.008]); }
// raised panel on a face lying in local XY at z (facing +z)
function panelXY(k, w, h, mat, x, y, z, rim = 0.03, depth = 0.012) {
  k.box(w, h, depth, mat, [x, y, z + depth / 2]);
  k.frame(w, h, rim, depth * 1.8, mat, [x, y, z + depth * 0.9]);
}
function finish(k, p, y = 0, extra) {
  const g = k.build();
  if (extra) for (const e of extra) g.add(e);
  return place(g, p, y);
}

// ---------------------------------------------------------------- furniture
export const PROPS = {};

// Desk. { kind: "pedestal" (default) | "partners" | "bureau" (gilded bureau plat on cabriole legs) |
//   "writing" (writing table) | "roll" (roll-top) | "plain" | "trestle", w, d, h, gilt, gallery,
//   wood: "walnut" | "mahogany" | "oak" | "dark", top: leather colour }. The sitter is on the -Z side.
PROPS.desk = (p) => {
  const k = new Kit();
  const kind = p.kind || "pedestal";
  const w = p.w ?? (kind === "bureau" ? 1.9 : kind === "writing" ? 1.2 : 1.75), d = p.d ?? (kind === "writing" ? 0.7 : 0.9), h = p.h ?? 0.78;
  const wood = { walnut: MAT.walnut, mahogany: MAT.mahogany, oak: MAT.oak, dark: MAT.darkwood, pine: MAT.pine, ebony: MAT.ebony }[p.wood || (kind === "bureau" ? "ebony" : kind === "trestle" ? "pine" : "walnut")]();
  const gilt = p.gilt ?? kind === "bureau";
  const trim = gilt ? MAT.gilt() : wood;
  const leather = MAT.leather(p.top ?? 0x243422);
  const tt = 0.04;
  k.box(w, tt, d, wood, [0, h - tt / 2, 0]);
  k.box(w + 0.025, 0.018, d + 0.025, trim, [0, h - tt - 0.006, 0]);
  if (kind !== "trestle" && kind !== "plain") k.box(w - 0.12, 0.004, d - 0.12, leather, [0, h + 0.002, 0]);
  if (kind === "pedestal" || kind === "partners" || kind === "roll") {
    const pw = 0.46, pd = d - 0.07, ph = h - tt - 0.03;
    for (const sx of [-1, 1]) {
      const cx = sx * (w / 2 - pw / 2 - 0.02);
      k.box(pw + 0.03, 0.08, pd + 0.03, wood, [cx, 0.04, 0]);
      k.box(pw, ph - 0.08, pd, wood, [cx, 0.08 + (ph - 0.08) / 2, 0]);
      k.box(pw + 0.012, 0.03, pd + 0.012, wood, [cx, ph - 0.015, 0]);
      // drawers on the sitter's side (-z); on partners desks both sides
      const nd = 3, dh = (ph - 0.12) / nd;
      for (const sz of kind === "partners" ? [-1, 1] : [-1]) for (let i = 0; i < nd; i++) {
        const y = 0.1 + dh * (i + 0.5);
        k.box(pw - 0.05, dh - 0.022, 0.014, wood, [cx, y, sz * (pd / 2 + 0.007)]);
        pull(k, cx, y + dh * 0.12, sz * (pd / 2 + 0.018));
      }
      // panelled faces
      if (kind !== "partners") panelXY(k, pw - 0.08, ph - 0.2, wood, cx, 0.1 + (ph - 0.12) / 2, pd / 2, 0.035);
      for (const s2 of [-1, 1]) {
        k.push([cx + s2 * pw / 2, 0, 0], [0, s2 * 90, 0]);
        panelXY(k, pd - 0.1, ph - 0.2, wood, 0, 0.1 + (ph - 0.12) / 2, 0, 0.035);
        k.pop();
      }
    }
    const kw = w - 2 * (0.46 + 0.02);
    k.box(kw, 0.1, d - 0.08, wood, [0, h - tt - 0.05, 0]);
    k.box(kw - 0.06, 0.07, 0.012, wood, [0, h - tt - 0.05, -(d - 0.08) / 2 - 0.006]);
    pull(k, 0, h - tt - 0.05, -(d - 0.08) / 2 - 0.016);
    if (kind !== "partners") panelXY(k, kw, h - 0.3, wood, 0, (h - 0.25) / 2 + 0.06, (d - 0.08) / 2 - 0.03, 0.04);
    if (kind === "roll") {
      // tambour hood with pigeonholes
      const hd = d * 0.55, hh = 0.42, zb = -d / 2 + hd / 2;
      for (const sx of [-1, 1]) k.box(0.03, hh, hd, wood, [sx * (w / 2 - 0.015), h + hh / 2, zb]);
      k.box(w, 0.03, hd, wood, [0, h + hh, zb]);
      k.box(w, hh, 0.02, wood, [0, h + hh / 2, -d / 2 + 0.01]);
      k.add(cached("rollhood" + w, () => new THREE.CylinderGeometry(hh * 0.9, hh * 0.9, w - 0.06, 20, 1, true, 0, Math.PI / 2)), wood, [0, h + 0.02, zb - hd / 2 + 0.02], [0, 0, 90]);
      for (let i = 0; i < 6; i++) k.box(0.012, hh * 0.6, hd * 0.8, wood, [-w / 2 + 0.1 + i * (w - 0.2) / 5, h + hh * 0.3, zb]);
      for (let j = 0; j < 2; j++) k.box(w - 0.08, 0.012, hd * 0.8, wood, [0, h + 0.12 + j * 0.13, zb]);
    }
  } else if (kind === "bureau" || kind === "writing") {
    // apron with drawers and four legs (cabriole for the bureau plat)
    const ah = 0.13;
    k.box(w - 0.06, ah, d - 0.06, wood, [0, h - tt - ah / 2, 0]);
    for (const sz of [-1, 1]) for (const x of [-w * 0.3, 0, w * 0.3]) {
      k.box(w * 0.26, ah - 0.035, 0.012, wood, [x, h - tt - ah / 2, sz * ((d - 0.06) / 2 + 0.006)]);
      if (gilt) k.frame(w * 0.26, ah - 0.035, 0.012, 0.008, trim, [x, h - tt - ah / 2, sz * ((d - 0.06) / 2 + 0.012)]);
      pull(k, x, h - tt - ah / 2, sz * ((d - 0.06) / 2 + 0.02));
    }
    const lh = h - tt - 0.02;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = sx * (w / 2 - 0.08), z = sz * (d / 2 - 0.08);
      if (kind === "bureau") {
        k.add(cabriole(lh, 1.2), wood, [x, 0, z], [0, Math.atan2(sx, sz) / DEG, 0]);
        k.add(sphG(0.03, 8, 6), trim, [x + sx * 0.012, 0.03, z + sz * 0.012]);
        k.box(0.08, 0.1, 0.03, trim, [x, lh - 0.06, z + sz * 0.03], [0, 0, 0]);
      } else k.add(legTaper(lh, 0.028, 0.017), wood, [x, 0, z]);
    }
    if (gilt) { k.box(w + 0.03, 0.012, 0.012, trim, [0, h - 0.006, d / 2 + 0.012]); k.box(w + 0.03, 0.012, 0.012, trim, [0, h - 0.006, -d / 2 - 0.012]); }
    if (kind === "bureau" && p.cartonnier !== false) {
      // a cartonnier (file cabinet) standing on the far end: silhouette of the Kaiser's desk
      const cw = 0.55, ch = 0.5, cx = w / 2 - cw / 2 - 0.05, cz = -d / 2 + 0.2;
      k.box(cw, ch, 0.34, wood, [cx, h + ch / 2, cz]);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { k.box(cw / 2 - 0.03, ch / 3 - 0.03, 0.01, MAT.leather(0x3a2a18), [cx - cw / 4 + j * cw / 2, h + 0.08 + i * ch / 3, cz + 0.175]); knob(k, cx - cw / 4 + j * cw / 2, h + 0.08 + i * ch / 3, cz + 0.185); }
      k.box(cw + 0.04, 0.04, 0.38, trim, [cx, h + ch + 0.02, cz]);
      k.add(sphG(0.05, 10, 8), trim, [cx, h + ch + 0.09, cz]);
    }
  } else {
    // plain table-desk / trestle
    const lh = h - tt;
    if (kind === "trestle") for (const sx of [-1, 1]) {
      k.box(0.06, lh, 0.06, wood, [sx * (w / 2 - 0.2), lh / 2, -d / 2 + 0.12], [0, 0, sx * 8]);
      k.box(0.06, lh, 0.06, wood, [sx * (w / 2 - 0.2), lh / 2, d / 2 - 0.12], [0, 0, sx * 8]);
      k.box(0.05, 0.05, d - 0.1, wood, [sx * (w / 2 - 0.2), lh * 0.3, 0]);
    }
    else for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.add(legTurned(lh, 0.025), wood, [sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)]);
    if (kind === "plain") k.box(w - 0.1, 0.1, d - 0.1, wood, [0, h - tt - 0.05, 0]);
  }
  if (p.gallery) {
    for (const sx of [-1, 1]) k.box(0.008, 0.05, d * 0.4, MAT.brass(), [sx * (w / 2 - 0.02), h + 0.025, -d / 2 + d * 0.2]);
    k.box(w - 0.04, 0.05, 0.008, MAT.brass(), [0, h + 0.025, -d / 2 + 0.01]);
  }
  return { object: finish(k, p), focus: [0, h, 0], top: h };
};

// Table. { kind: "plain" | "long" (conference) | "round" | "oval" | "side" | "console" | "kitchen" |
//   "cafe" (marble top, cast-iron foot) | "trestle", w, d, h, cloth: colour (green baize etc.), drop }
PROPS.table = (p) => {
  const k = new Kit();
  const kind = p.kind || "plain";
  const w = p.w ?? (kind === "long" ? 5.2 : kind === "round" || kind === "cafe" ? 0.9 : kind === "side" ? 0.6 : kind === "console" ? 1.3 : 2.4);
  const d = p.d ?? (kind === "long" ? 1.4 : kind === "round" || kind === "cafe" ? w : kind === "side" ? 0.45 : kind === "console" ? 0.45 : 1.1);
  const h = p.h ?? (kind === "cafe" ? 0.74 : kind === "console" ? 0.86 : 0.76);
  const wood = p.wood === "oak" ? MAT.oak() : p.wood === "pine" ? MAT.pine() : kind === "kitchen" || kind === "trestle" ? MAT.pine() : kind === "console" ? MAT.gilt() : MAT.walnut();
  const round = kind === "round" || kind === "cafe" || kind === "oval";
  const clothM = p.cloth ? MAT.baize(p.cloth) : null;
  const topM = kind === "cafe" ? MAT.marble(0xd0cabe) : kind === "console" ? MAT.marble(0x5a4a44) : clothM || wood;
  if (round) {
    const g = cached("rtop" + w + "|" + d, () => { const c = new THREE.CylinderGeometry(w / 2, w / 2, 0.04, 36); c.scale(1, 1, d / w); return c; });
    k.add(g, topM, [0, h - 0.02, 0]);
    if (clothM) k.add(cached("rcloth" + w + "|" + d + (p.drop ?? 0.25), () => { const c = new THREE.CylinderGeometry(w / 2 + 0.015, w / 2 + 0.05, p.drop ?? 0.25, 36, 1, true); c.scale(1, 1, d / w); return c; }), clothM, [0, h - (p.drop ?? 0.25) / 2, 0]);
    if (kind === "cafe") {
      k.add(cylG(0.03, 0.02, h - 0.04, 10), MAT.iron(), [0, (h - 0.04) / 2, 0]);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; k.box(0.3, 0.03, 0.04, MAT.iron(), [Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.15], [0, -a / DEG, 0]); }
    } else {
      k.add(lathe([[0.06, 0], [0.05, 0.1], [0.07, 0.2], [0.045, h * 0.5], [0.06, h - 0.1], [0.12, h - 0.04]], 16), wood, [0, 0, 0]);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.add(cabriole(0.2, 1.4), wood, [Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14], [0, 90 - a / DEG, -60]); }
    }
    return { object: finish(k, p), focus: [0, h, 0], top: h };
  }
  const tt = 0.045;
  k.box(w, tt, d, topM, [0, h - tt / 2, 0]);
  if (clothM) {
    const drop = p.drop ?? 0.2;
    k.box(w + 0.03, drop, 0.012, clothM, [0, h - drop / 2, d / 2 + 0.008]);
    k.box(w + 0.03, drop, 0.012, clothM, [0, h - drop / 2, -d / 2 - 0.008]);
    k.box(0.012, drop, d + 0.03, clothM, [w / 2 + 0.008, h - drop / 2, 0]);
    k.box(0.012, drop, d + 0.03, clothM, [-w / 2 - 0.008, h - drop / 2, 0]);
  }
  const ah = kind === "console" ? 0.16 : 0.1;
  k.box(w - 0.1, ah, d - 0.1, wood, [0, h - tt - ah / 2, 0]);
  const lh = h - tt;
  const legs = [];
  const nx = kind === "long" ? Math.max(2, Math.round(w / 1.6) + 1) : 2;
  for (let i = 0; i < nx; i++) {
    const x = -w / 2 + 0.1 + (i * (w - 0.2)) / (nx - 1);
    for (const sz of [-1, 1]) legs.push([x, sz * (d / 2 - 0.1)]);
  }
  for (const [x, z] of legs) {
    if (kind === "console") k.add(cabriole(lh, 1.1), wood, [x, 0, z], [0, z > 0 ? 0 : 180, 0]);
    else if (kind === "trestle") k.box(0.06, lh, 0.06, wood, [x, lh / 2, z]);
    else if (kind === "kitchen") k.box(0.055, lh, 0.055, wood, [x, lh / 2, z]);
    else k.add(legTurned(lh, kind === "side" ? 0.018 : 0.03), wood, [x, 0, z]);
  }
  if (kind === "side" || kind === "kitchen") k.box(w - 0.14, 0.02, d - 0.14, wood, [0, 0.14, 0]);
  return { object: finish(k, p), focus: [0, h, 0], top: h };
};

// Chair. { kind: "dining" (default) | "office" (swivel) | "bentwood" (Thonet No. 14) | "fauteuil" (gilt) |
//   "kitchen" (rush seat) | "camp" (folding) | "stool" | "armless", color (seat), wood }
PROPS.chair = (p) => {
  const k = new Kit();
  const kind = p.kind || "dining";
  const wood = p.wood === "oak" ? MAT.oak() : p.wood === "dark" ? MAT.darkwood() : kind === "fauteuil" ? (p.gilt === false ? MAT.whitegilt() : MAT.gilt()) : kind === "kitchen" ? MAT.pine() : kind === "bentwood" ? MAT.ebony() : kind === "office" ? MAT.oak() : MAT.walnut();
  const seat = p.color != null ? MAT.velvet(p.color) : kind === "fauteuil" ? MAT.velvet(0x6a2a22) : MAT.leather(0x4a1d18);
  const sh = 0.46;
  if (kind === "bentwood") {
    const bw = MAT.ebony();
    k.add(cylG(0.2, 0.2, 0.035, 20), MAT.canvas(0x8a7a54), [0, sh, 0]);
    k.add(torG(0.2, 0.018, 6, 24), bw, [0, sh - 0.01, 0], [90, 0, 0]);
    k.add(torG(0.16, 0.01, 6, 20), bw, [0, 0.2, 0], [90, 0, 0]);
    for (const [x, z] of [[-0.14, 0.14], [0.14, 0.14]]) k.add(legTaper(sh, 0.018, 0.014), bw, [x, 0, z], [x > 0 ? -2 : 2, 0, x > 0 ? 5 : -5]);
    // back legs curve up into the loop
    for (const sx of [-1, 1]) k.add(tube([[sx * 0.13, 0, -0.2], [sx * 0.14, sh, -0.17], [sx * 0.15, 0.7, -0.24], [sx * 0.12, 0.88, -0.28], [0, 0.93, -0.3]], 0.016, 6), bw, [0, 0, 0]);
    k.add(tube([[-0.12, sh + 0.08, -0.2], [-0.13, 0.66, -0.24], [0, 0.72, -0.26], [0.13, 0.66, -0.24], [0.12, sh + 0.08, -0.2]], 0.012, 6), bw, [0, 0, 0]);
    return { object: finish(k, p) };
  }
  if (kind === "office") {
    k.add(cylG(0.025, 0.03, 0.3, 10), MAT.iron(), [0, 0.22, 0]);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; k.box(0.32, 0.035, 0.045, MAT.oak(), [Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16], [0, -a / DEG, -10]); k.add(sphG(0.025), MAT.iron(), [Math.cos(a) * 0.3, 0.025, Math.sin(a) * 0.3]); }
    k.add(cached("saddle", () => { const g = new THREE.CylinderGeometry(0.24, 0.23, 0.05, 24); g.scale(1, 1, 0.9); return g; }), wood, [0, sh, 0]);
    // curved back rail running round into the arms, on spindles (arc from 166 deg to 374 deg in XZ)
    k.add(torG(0.24, 0.022, 6, 24, Math.PI * 1.15), wood, [0, 0.74, 0], [90, 0, 166.5]);
    for (let i = 0; i < 11; i++) { const a = Math.PI * (0.94 + (i / 10) * 1.12); k.add(cylG(0.008, 0.008, 0.26, 6), wood, [Math.cos(a) * 0.235, sh + 0.14, Math.sin(a) * 0.235]); }
    return { object: finish(k, p) };
  }
  if (kind === "stool") {
    k.add(cylG(0.17, 0.17, 0.04, 18), wood, [0, 0.46, 0]);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; k.add(legTaper(0.45, 0.02, 0.016), wood, [Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13], [Math.sin(a) * -6, 0, Math.cos(a) * 6]); }
    k.add(torG(0.14, 0.01, 5, 18), wood, [0, 0.17, 0], [90, 0, 0]);
    return { object: finish(k, p) };
  }
  if (kind === "camp") {
    const cv = MAT.canvas(p.color ?? 0x6a5e44);
    for (const sx of [-1, 1]) {
      k.box(0.03, 0.62, 0.03, wood, [sx * 0.22, 0.31, 0], [45, 0, 0]);
      k.box(0.03, 0.62, 0.03, wood, [sx * 0.24, 0.31, 0], [-45, 0, 0]);
      k.box(0.03, 0.55, 0.03, wood, [sx * 0.24, 0.72, -0.22], [-8, 0, 0]);
    }
    k.box(0.46, 0.02, 0.4, cv, [0, 0.44, 0]);
    k.box(0.46, 0.28, 0.02, cv, [0, 0.82, -0.25], [-8, 0, 0]);
    return { object: finish(k, p) };
  }
  // dining / fauteuil / kitchen / armless
  const legs = kind === "fauteuil" ? (x, z) => k.add(cabriole(sh - 0.05, 1.0), wood, [x, 0, z], [0, z > 0 ? 0 : 180, 0])
    : kind === "kitchen" ? (x, z) => k.add(legTaper(sh - 0.04, 0.02, 0.018), wood, [x, 0, z])
    : (x, z) => k.add(legTurned(sh - 0.05, 0.022), wood, [x, 0, z]);
  const sw = kind === "fauteuil" ? 0.6 : 0.46, sd = kind === "fauteuil" ? 0.52 : 0.44;
  legs(-sw / 2 + 0.04, sd / 2 - 0.04); legs(sw / 2 - 0.04, sd / 2 - 0.04);
  // rear legs: straight to the seat then raked back posts
  for (const sx of [-1, 1]) {
    const x = sx * (sw / 2 - 0.04);
    k.box(0.035, sh - 0.04, 0.035, wood, [x, (sh - 0.04) / 2, -sd / 2 + 0.04]);
    k.box(0.034, 0.5, 0.034, wood, [x, sh + 0.22, -sd / 2 + 0.0], [-9, 0, 0]);
  }
  k.box(sw, 0.06, sd, wood, [0, sh - 0.06, 0]);
  if (kind === "kitchen") k.box(sw - 0.04, 0.03, sd - 0.04, MAT.canvas(0x9a8a5a), [0, sh - 0.02, 0]);
  else k.add(box(sw - 0.02, 0.06, sd - 0.02, 0.02), seat, [0, sh - 0.01, 0.005]);
  k.box(sw - 0.04, 0.02, 0.02, wood, [0, 0.14, 0]);
  for (const sx of [-1, 1]) k.box(0.02, 0.02, sd - 0.06, wood, [sx * (sw / 2 - 0.04), 0.14, 0]);
  const by = sh + 0.42;
  if (kind === "fauteuil") {
    // cartouche-shaped upholstered back in a gilt frame, padded arms
    k.add(box(sw - 0.1, 0.44, 0.05, 0.02), seat, [0, sh + 0.28, -sd / 2 - 0.02], [-9, 0, 0]);
    k.add(box(sw - 0.04, 0.5, 0.035, 0.012), wood, [0, sh + 0.28, -sd / 2 - 0.045], [-9, 0, 0]);
    k.add(sphG(0.035, 8, 6), wood, [0, sh + 0.55, -sd / 2 - 0.08]);
    for (const sx of [-1, 1]) {
      k.box(0.04, 0.03, sd * 0.75, wood, [sx * (sw / 2 - 0.02), sh + 0.21, -0.02]);
      k.add(box(0.06, 0.03, sd * 0.4, 0.012), seat, [sx * (sw / 2 - 0.02), sh + 0.235, -0.04]);
      k.add(tube([[sx * (sw / 2 - 0.02), sh - 0.03, sd / 2 - 0.05], [sx * (sw / 2 - 0.01), sh + 0.1, sd / 2 - 0.1], [sx * (sw / 2 - 0.02), sh + 0.2, sd / 2 - 0.08]], 0.018, 6), wood, [0, 0, 0]);
    }
  } else if (kind === "kitchen") {
    for (let i = 0; i < 3; i++) k.box(sw - 0.06, 0.05, 0.02, wood, [0, sh + 0.2 + i * 0.15, -sd / 2 - 0.02 - i * 0.02], [-9, 0, 0]);
  } else {
    k.add(box(sw - 0.02, 0.075, 0.035, 0.012), wood, [0, by, -sd / 2 - 0.035], [-9, 0, 0]);
    k.box(sw - 0.06, 0.035, 0.025, wood, [0, sh + 0.12, -sd / 2 - 0.0], [-9, 0, 0]);
    if (kind === "armless" || p.splat === false) k.add(box(sw - 0.1, 0.24, 0.03, 0.01), seat, [0, sh + 0.26, -sd / 2 - 0.02], [-9, 0, 0]);
    else k.add(cached("splat", () => { const s = new THREE.Shape(); s.moveTo(-0.05, 0); s.bezierCurveTo(-0.12, 0.08, -0.02, 0.14, -0.07, 0.26); s.lineTo(0.07, 0.26); s.bezierCurveTo(0.02, 0.14, 0.12, 0.08, 0.05, 0); s.lineTo(-0.05, 0); const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }); g.translate(0, 0, -0.01); return g; }), wood, [0, sh + 0.12, -sd / 2 - 0.02], [-9, 0, 0]);
  }
  return { object: finish(k, p) };
};

// Upholstered armchair. { kind: "club" (default) | "wing" | "bergere" (gilt frame), color }
PROPS.armchair = (p) => {
  const k = new Kit();
  const kind = p.kind || "club";
  const c = kind === "bergere" ? MAT.velvet(p.color ?? 0x5a2a22) : MAT.leather(p.color ?? 0x3a1a14);
  const wood = kind === "bergere" ? MAT.gilt() : MAT.walnut();
  for (const [x, z] of [[-0.32, 0.3], [0.32, 0.3], [-0.32, -0.3], [0.32, -0.3]]) k.add(legTurned(0.14, 0.022), wood, [x, 0, z]);
  k.add(box(0.84, 0.28, 0.8, 0.05), c, [0, 0.28, 0]);
  k.add(box(0.62, 0.12, 0.62, 0.05), c, [0, 0.46, 0.06]);
  k.add(box(0.84, 0.62, 0.2, 0.07), c, [0, 0.66, -0.3], [-6, 0, 0]);
  for (const sx of [-1, 1]) {
    k.add(box(0.16, 0.34, 0.78, 0.06), c, [sx * 0.34, 0.54, 0.0]);
    k.add(cylG(0.09, 0.09, 0.78, 14), c, [sx * 0.36, 0.7, 0], [90, 0, 0]);
    if (kind === "wing") k.add(box(0.1, 0.5, 0.34, 0.05), c, [sx * 0.38, 0.95, -0.24], [0, sx * 12, 0]);
  }
  if (kind === "wing") k.add(box(0.8, 0.3, 0.2, 0.08), c, [0, 1.05, -0.32], [-6, 0, 0]);
  return { object: finish(k, p), focus: [0, 0.6, 0] };
};

// Sofa. { kind: "chesterfield" (default) | "settee" (gilt, canapé) | "divan" (low Ottoman divan with cushions), w, color }
PROPS.sofa = (p) => {
  const k = new Kit();
  const kind = p.kind || "chesterfield";
  const w = p.w ?? (kind === "divan" ? 2.4 : 1.9);
  if (kind === "divan") {
    const cloth = MAT.velvet(p.color ?? 0x6a2a22);
    k.add(box(w, 0.32, 0.8, 0.03), MAT.cloth(0x3a2a20), [0, 0.16, 0]);
    k.add(box(w - 0.02, 0.1, 0.76, 0.04), cloth, [0, 0.37, 0.01]);
    for (let i = 0; i < Math.round(w / 0.6); i++) k.add(box(0.5, 0.42, 0.18, 0.08), cloth, [-w / 2 + 0.32 + i * 0.6, 0.6, -0.3], [-12, 0, 0]);
    return { object: finish(k, p) };
  }
  const c = kind === "settee" ? MAT.velvet(p.color ?? 0x5a2a22) : MAT.leather(p.color ?? 0x3a1a14);
  const wood = kind === "settee" ? MAT.gilt() : MAT.walnut();
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [0.3, -0.3]) k.add(kind === "settee" ? cabriole(0.2, 0.8) : legTurned(0.12, 0.022), wood, [x, 0, z]);
  k.add(box(w, 0.28, 0.82, 0.05), c, [0, 0.26, 0]);
  for (let i = 0; i < 3; i++) k.add(box((w - 0.36) / 3 - 0.02, 0.12, 0.62, 0.05), c, [-w / 2 + 0.18 + ((i + 0.5) * (w - 0.36)) / 3, 0.44, 0.07]);
  k.add(box(w, kind === "settee" ? 0.5 : 0.46, 0.2, 0.07), c, [0, 0.66, -0.31], [-5, 0, 0]);
  for (const sx of [-1, 1]) { k.add(box(0.18, 0.3, 0.8, 0.06), c, [sx * (w / 2 - 0.09), 0.52, 0]); k.add(cylG(0.1, 0.1, 0.8, 14), c, [sx * (w / 2 - 0.08), 0.66, 0], [90, 0, 0]); }
  if (kind === "settee") k.add(box(w + 0.02, 0.05, 0.05, 0.02), wood, [0, 0.9, -0.36]);
  return { object: finish(k, p), focus: [0, 0.6, 0] };
};

// Bench. { kind: "plain" (with back, default) | "form" (no back) | "pew" | "padded" (parliament bench), w, color }
PROPS.bench = (p) => {
  const k = new Kit();
  const kind = p.kind || "plain";
  const w = p.w ?? 3;
  const wood = kind === "form" ? MAT.pine() : MAT.walnut();
  k.box(w, 0.06, 0.4, wood, [0, 0.45, 0]);
  const legsX = [];
  for (let x = -w / 2 + 0.1; x <= w / 2 - 0.09; x += Math.max(0.6, (w - 0.2) / Math.max(1, Math.round((w - 0.2) / 1.4)))) legsX.push(x);
  for (const x of legsX) k.box(0.05, 0.45, 0.36, wood, [x, 0.22, 0]);
  if (kind !== "form") {
    const bh = kind === "pew" ? 0.95 : 0.55;
    k.box(w, bh, 0.05, wood, [0, 0.45 + bh / 2, -0.2], [-5, 0, 0]);
    k.box(w + 0.04, 0.05, 0.08, wood, [0, 0.45 + bh, -0.22]);
    if (kind === "pew") for (const sx of [-1, 1]) k.box(0.06, 0.95, 0.5, wood, [sx * w / 2, 0.47, -0.02]);
  }
  if (kind === "padded") { k.add(box(w - 0.04, 0.07, 0.38, 0.02), MAT.leather(p.color ?? 0x4a1a14), [0, 0.5, 0]); k.add(box(w - 0.04, 0.3, 0.06, 0.02), MAT.leather(p.color ?? 0x4a1a14), [0, 0.8, -0.18], [-5, 0, 0]); }
  return { object: finish(k, p) };
};

// Bookcase with real books. { w, h, d, seed, glazed, base (closed cupboard below), wood, gilt }
const BOOK_COLS = [0x5a1c16, 0x243a2c, 0x2a2a44, 0x6a4e2a, 0x2c201a, 0x4a3a2a, 0x3a1a1a, 0x7a6a4a];
function books(k, x0, x1, y, depth, maxH, r, z = 0) {
  let x = x0;
  while (x < x1 - 0.03) {
    if (r() < 0.06) { x += 0.04 + r() * 0.1; continue; }
    const bw = 0.022 + r() * 0.045, bh = maxH * (0.62 + r() * 0.36), bd = depth * (0.75 + r() * 0.22);
    const mat = M("book" + BOOK_COLS[Math.floor(r() * BOOK_COLS.length)], { color: BOOK_COLS[Math.floor(r() * BOOK_COLS.length)], roughness: 0.7, lineW: 0.45 });
    if (r() < 0.07 && x + bh < x1) {
      // a small stack lying flat
      let yy = y;
      for (let i = 0; i < 2 + Math.floor(r() * 3); i++) { const th = 0.03 + r() * 0.03; k.box(bh, th, bd, mat, [x + bh / 2, yy + th / 2, z]); yy += th; }
      x += bh + 0.01;
      continue;
    }
    const lean = x + bw > x1 - 0.06 && r() < 0.5 ? 8 : 0;
    k.box(bw, bh, bd, mat, [x + bw / 2, y + bh / 2, z], [0, 0, lean]);
    if (r() < 0.35) k.box(bw * 0.9, 0.012, 0.004, MAT.gilt(), [x + bw / 2, y + bh * 0.82, z + bd / 2 + 0.002]);
    x += bw + 0.002;
  }
}
PROPS.bookcase = (p) => {
  const k = new Kit();
  const w = p.w ?? 1.6, h = p.h ?? 2.6, d = p.d ?? 0.42;
  const wood = p.wood === "oak" ? MAT.oak() : p.wood === "mahogany" ? MAT.mahogany() : MAT.walnut();
  const r = rng(p.seed ?? 11);
  const t = 0.035, base = p.base ?? h > 1.8, bh = base ? 0.85 : 0.1;
  k.box(w + 0.04, 0.1, d + 0.04, wood, [0, 0.05, 0]);
  for (const sx of [-1, 1]) k.box(t, h - 0.1, d, wood, [sx * (w / 2 - t / 2), 0.1 + (h - 0.1) / 2, 0]);
  k.box(w, h - 0.1, 0.02, wood, [0, 0.1 + (h - 0.1) / 2, -d / 2 + 0.01]);
  // cornice
  k.box(w + 0.06, 0.07, d + 0.05, wood, [0, h - 0.035, 0.012]);
  k.box(w + 0.1, 0.04, d + 0.08, p.gilt ? MAT.gilt() : wood, [0, h + 0.02, 0.02]);
  k.box(w - 2 * t, 0.12, 0.025, wood, [0, h - 0.13, d / 2 - 0.02]);
  if (base) {
    k.box(w - 2 * t, bh - 0.1, d - 0.02, wood, [0, 0.1 + (bh - 0.1) / 2, 0]);
    k.box(w + 0.03, 0.04, d + 0.05, wood, [0, bh + 0.02, 0.02]);
    const nd = w > 1.1 ? 2 : 1;
    for (let i = 0; i < nd; i++) {
      const dw = (w - 2 * t) / nd;
      panelXY(k, dw - 0.03, bh - 0.18, wood, -w / 2 + t + dw * (i + 0.5), 0.1 + (bh - 0.1) / 2, d / 2 - 0.01, 0.04);
      knob(k, -w / 2 + t + dw * (i + 0.5) + (i ? -1 : 1) * (dw / 2 - 0.06), 0.1 + (bh - 0.1) / 2, d / 2 + 0.02);
    }
  }
  const top = h - 0.2, y0 = bh + 0.04;
  const n = Math.max(2, Math.round((top - y0) / 0.34));
  const sh = (top - y0) / n;
  for (let i = 0; i <= n; i++) k.box(w - 2 * t, 0.025, d - 0.04, wood, [0, y0 + i * sh, 0.0]);
  for (let i = 0; i < n; i++) books(k, -w / 2 + t + 0.01, w / 2 - t - 0.01, y0 + i * sh + 0.0125, d - 0.1, sh - 0.05, r, -0.02);
  if (p.glazed) {
    const nd = w > 1.1 ? 2 : 1, dw = (w - 2 * t) / nd;
    for (let i = 0; i < nd; i++) {
      const cx = -w / 2 + t + dw * (i + 0.5), cy = y0 + (top - y0) / 2;
      k.frame(dw - 0.01, top - y0 + 0.02, 0.04, 0.025, wood, [cx, cy, d / 2 - 0.01]);
      for (let j = 1; j < 3; j++) k.box(0.014, top - y0, 0.014, wood, [cx - dw / 2 + (j * dw) / 3, cy, d / 2 - 0.01]);
      for (let j = 1; j < n; j++) k.box(dw - 0.04, 0.014, 0.014, wood, [cx, y0 + j * sh + 0.02, d / 2 - 0.01]);
    }
  }
  return { object: finish(k, p) };
};

// Cabinets. { kind: "filing" | "pigeonholes" | "safe" | "sideboard" | "vitrine" | "wardrobe" | "dresser" (kitchen
//   dresser with plates) | "cartonnier", w, h, d, open (safe door open) }
PROPS.cabinet = (p) => {
  const k = new Kit();
  const kind = p.kind || "filing";
  const extras = [];
  if (kind === "filing") {
    const w = p.w ?? 1.0, h = p.h ?? 1.3, d = p.d ?? 0.6, wood = MAT.oak();
    k.box(w, h, d, wood, [0, h / 2, 0]);
    k.box(w + 0.04, 0.04, d + 0.04, wood, [0, h + 0.02, 0]);
    const cols = Math.max(1, Math.round(w / 0.42)), rows = Math.max(2, Math.round((h - 0.1) / 0.3));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = -w / 2 + (i + 0.5) * (w / cols), y = 0.08 + (j + 0.5) * ((h - 0.1) / rows);
      k.box(w / cols - 0.03, (h - 0.1) / rows - 0.03, 0.015, wood, [x, y, d / 2 + 0.007]);
      k.box(0.08, 0.035, 0.006, MAT.brass(), [x, y + 0.06, d / 2 + 0.017]);
      k.box(0.07, 0.012, 0.02, MAT.brass(), [x, y - 0.02, d / 2 + 0.022]);
    }
    return { object: finish(k, p) };
  }
  if (kind === "pigeonholes") {
    const w = p.w ?? 1.4, h = p.h ?? 1.0, d = p.d ?? 0.35, wood = MAT.oak(), r = rng(p.seed ?? 4);
    k.box(w, h, 0.02, wood, [0, h / 2, -d / 2]);
    const cols = Math.round(w / 0.2), rows = Math.round(h / 0.16);
    for (let i = 0; i <= cols; i++) k.box(0.015, h, d, wood, [-w / 2 + (i * w) / cols, h / 2, 0]);
    for (let j = 0; j <= rows; j++) k.box(w, 0.015, d, wood, [0, (j * h) / rows, 0]);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (r() < 0.75) {
      const x = -w / 2 + (i + 0.5) * (w / cols), y = (j * h) / rows + 0.01;
      const th = 0.02 + r() * 0.08;
      k.box(w / cols - 0.04, th, d * 0.8, MAT.paper(), [x, y + th / 2, 0.02], [0, (r() - 0.5) * 8, 0]);
      if (r() < 0.3) k.box(w / cols - 0.06, 0.1, 0.004, MAT.paper(), [x, y + 0.06, d / 2 - 0.02], [(r() - 0.5) * 30, 0, 0]);
    }
    return { object: place(k.build(), p, p.y ?? 0) };
  }
  if (kind === "safe") {
    const w = p.w ?? 0.75, h = p.h ?? 1.2, d = p.d ?? 0.7, iron = M("safegreen", { color: 0x2a3a30, roughness: 0.35, metalness: 0.5 });
    k.add(box(w, h, d, 0.03), iron, [0, h / 2 + 0.06, 0]);
    k.box(w + 0.04, 0.06, d + 0.04, MAT.iron(), [0, 0.03, 0]);
    const open = clamp(p.open ?? 0);
    k.push([-w / 2 + 0.04, 0, d / 2], [0, -open * 100, 0]);
    k.add(box(w - 0.06, h - 0.08, 0.06, 0.02), iron, [w / 2 - 0.04, h / 2 + 0.06, 0.03]);
    k.frame(w - 0.14, h - 0.18, 0.02, 0.01, MAT.gilt(), [w / 2 - 0.04, h / 2 + 0.06, 0.065]);
    k.add(cylG(0.07, 0.07, 0.03, 20), MAT.nickel(), [w / 2 - 0.04, h / 2 + 0.2, 0.075], [90, 0, 0]);
    k.box(0.16, 0.025, 0.03, MAT.nickel(), [w / 2 - 0.04, h / 2 - 0.05, 0.08]);
    k.pop();
    return { object: finish(k, p), focus: [0, h * 0.6, d / 2] };
  }
  if (kind === "sideboard" || kind === "dresser") {
    const w = p.w ?? 1.8, h = p.h ?? 0.95, d = p.d ?? 0.55, wood = kind === "dresser" ? MAT.pine() : MAT.mahogany();
    k.box(w, h - 0.1, d, wood, [0, 0.1 + (h - 0.1) / 2, 0]);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.box(0.06, 0.1, 0.06, wood, [sx * (w / 2 - 0.05), 0.05, sz * (d / 2 - 0.05)]);
    k.box(w + 0.05, 0.035, d + 0.04, kind === "dresser" ? wood : MAT.marble(0x4a3a36), [0, h + 0.017, 0.01]);
    const nd = Math.round(w / 0.6);
    for (let i = 0; i < nd; i++) {
      const x = -w / 2 + (i + 0.5) * (w / nd);
      k.box(w / nd - 0.03, 0.14, 0.014, wood, [x, h - 0.1, d / 2 + 0.007]); pull(k, x, h - 0.1, d / 2 + 0.018);
      panelXY(k, w / nd - 0.05, h - 0.38, wood, x, 0.1 + (h - 0.3) / 2, d / 2, 0.035);
    }
    if (kind === "dresser") {
      const uh = 1.0;
      for (const sx of [-1, 1]) k.box(0.03, uh, 0.28, wood, [sx * (w / 2 - 0.015), h + uh / 2, -d / 2 + 0.14]);
      k.box(w, uh, 0.02, wood, [0, h + uh / 2, -d / 2 + 0.01]);
      k.box(w + 0.06, 0.05, 0.34, wood, [0, h + uh, -d / 2 + 0.16]);
      const r = rng(p.seed ?? 2);
      for (let j = 0; j < 3; j++) {
        const y = h + 0.05 + j * 0.32;
        k.box(w - 0.06, 0.02, 0.26, wood, [0, y, -d / 2 + 0.14]);
        for (let x = -w / 2 + 0.16; x < w / 2 - 0.1; x += 0.24) {
          const c = r() < 0.5 ? MAT.porcelain() : MAT.enamel(0x2a3a5a);
          k.add(cylG(0.1, 0.1, 0.012, 18), c, [x, y + 0.11, -d / 2 + 0.06], [80, 0, 0]);
        }
      }
    }
    return { object: finish(k, p) };
  }
  if (kind === "vitrine") {
    const w = p.w ?? 0.9, h = p.h ?? 1.9, d = p.d ?? 0.42, wood = MAT.mahogany(), r = rng(p.seed ?? 3);
    k.box(w, 0.12, d, wood, [0, 0.06, 0]);
    k.box(w + 0.04, 0.06, d + 0.04, wood, [0, h - 0.03, 0]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.035, h - 0.18, 0.035, wood, [sx * (w / 2 - 0.018), 0.06 + h / 2 - 0.06, sz * (d / 2 - 0.018)]);
    k.box(w, h - 0.18, 0.01, wood, [0, h / 2, -d / 2 + 0.005]);
    for (let j = 1; j < 4; j++) {
      const y = 0.12 + j * (h - 0.2) / 4;
      k.box(w - 0.04, 0.01, d - 0.04, MAT.glass(), [0, y, 0]);
      for (let i = 0; i < 4; i++) k.add(lathe([[0.02, 0], [0.04, 0.03], [0.03, 0.09], [0.015, 0.12]], 10), r() < 0.5 ? MAT.porcelain() : MAT.gilt(), [-w / 2 + 0.14 + i * (w - 0.28) / 3, y + 0.005, -0.02]);
    }
    return { object: finish(k, p) };
  }
  // wardrobe / press
  const w = p.w ?? 1.3, h = p.h ?? 2.2, d = p.d ?? 0.6, wood = MAT.walnut();
  k.box(w, h - 0.1, d, wood, [0, 0.1 + (h - 0.1) / 2, 0]);
  k.box(w + 0.08, 0.1, d + 0.06, wood, [0, h + 0.03, 0.02]);
  k.box(w + 0.04, 0.1, d + 0.03, wood, [0, 0.05, 0.01]);
  for (const sx of [-1, 1]) { panelXY(k, w / 2 - 0.08, h - 0.4, wood, sx * w / 4, h / 2 + 0.05, d / 2, 0.05); knob(k, sx * 0.05, h / 2, d / 2 + 0.02); }
  return { object: finish(k, p) };
};

// Rug on the floor. { kind: "persian" | "tabriz" | "blue" | "green" | "kilim" | "prayer", w, d, seed }
PROPS.rug = (p) => {
  const k = new Kit();
  const w = p.w ?? 2.6, d = p.d ?? 3.6;
  const tex = rugTex(p.kind || "persian", p.seed ?? 1);
  const mat = texMat("rug" + (p.kind || "persian") + (p.seed ?? 1), tex, { roughness: 1, hatch: 0.8, lineW: 0.3 });
  const g = cached("rugplane" + w + "|" + d, () => { const pg = new THREE.PlaneGeometry(w, d); pg.rotateX(-Math.PI / 2); return pg; });
  k.add(g, mat, [0, 0.009, 0]);
  k.box(w, 0.008, d, MAT.cloth(0x2a1c14), [0, 0.004, 0]);
  if (p.fringe !== false) for (const sz of [-1, 1]) k.box(w - 0.04, 0.004, 0.07, MAT.linen(), [0, 0.003, sz * (d / 2 + 0.035)]);
  const o = k.build();
  o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  return { object: place(o, p) };
};

// ---------------------------------------------------------------- lighting fixtures
function flame(g, x, y, z, s = 1, color = 0xffc070, power = 14) {
  if (g.userData.unlit) return null;
  const f = mesh(cached("flame" + s, () => ellipsoid(0.008 * s, 0.022 * s, 0.008 * s, 8, 6)), glowMaterial(color, power), [x, y, z]);
  f.castShadow = false; f.layers.set(1); f.userData.dynamic = true;
  g.add(f);
  return f;
}
// Desk lamp. { kind: "green" (default: cased-glass cone shade) | "banker" | "student" (oil student lamp) |
//   "gooseneck", shade, color, power, range, shadow, flicker }. A spot throws the pool; a weak point light spills.
PROPS.lamp = (p) => {
  const k = new Kit();
  const g = new THREE.Group();
  const kind = p.kind || "green";
  const shadeC = p.shade ?? 0x1d4a2c;
  const shadeM = M("lampshade" + shadeC, { color: shadeC, side: THREE.DoubleSide, roughness: 0.25, lineW: 0.6 });
  const col = p.color ?? 0xffd49a;
  let bulbY = 0.345, dir = [0, -1, 0];
  if (kind === "banker") {
    k.add(lathe([[0.1, 0], [0.1, 0.015], [0.07, 0.03], [0.02, 0.05]], 20, 1.5, 1), MAT.brass(), [0, 0, 0]);
    k.add(cylG(0.012, 0.012, 0.3, 8), MAT.brass(), [0, 0.2, -0.04]);
    k.add(cached("bankshade", () => new THREE.CylinderGeometry(0.085, 0.085, 0.36, 20, 1, true, Math.PI * 0.5, Math.PI)), shadeM, [0, 0.37, 0], [0, 0, 90]);
    for (const sx of [-1, 1]) k.add(cached("bankcap", () => new THREE.CircleGeometry(0.085, 16, 0, Math.PI)), shadeM, [sx * 0.18, 0.37, 0], [0, sx * 90, 90]);
    bulbY = 0.35;
  } else if (kind === "student") {
    k.add(lathe([[0.08, 0], [0.08, 0.02], [0.03, 0.05], [0.02, 0.3]], 16), MAT.brass(), [0, 0, 0]);
    k.add(lathe([[0.05, 0.3], [0.06, 0.34], [0.05, 0.37], [0.02, 0.38]], 14), MAT.brass(), [0, 0, 0]);
    k.add(lathe([[0.025, 0.38], [0.03, 0.43], [0.02, 0.52]], 12), M("chimney", { color: 0xd8d0b0, roughness: 0.1 }), [0, 0, 0]);
    k.add(cylG(0.16, 0.07, 0.12, 22, true), M("opal", { color: 0xe8e2d0, side: THREE.DoubleSide, roughness: 0.3 }), [0, 0.47, 0]);
    bulbY = 0.42;
  } else {
    k.add(lathe([[0.095, 0], [0.095, 0.012], [0.08, 0.02], [0.05, 0.035], [0.02, 0.05]], 20), MAT.brass(), [0, 0, 0]);
    k.add(lathe([[0.012, 0.05], [0.012, 0.28], [0.02, 0.3], [0.012, 0.32]], 10), MAT.brass(), [0, 0, 0]);
    k.add(cylG(0.15, 0.055, 0.14, 24, true), shadeM, [0, 0.37, 0]);
    k.add(torG(0.15, 0.006, 5, 24), MAT.brass(), [0, 0.3, 0], [90, 0, 0]);
    k.add(cylG(0.058, 0.058, 0.03, 16), MAT.brass(), [0, 0.445, 0]);
  }
  const power = p.power ?? 3.2;
  const lit = p.lit ?? power > 0.001;
  if (!lit) {
    k.add(sphG(0.03, 12, 8), MAT.porcelain(), [0, bulbY, 0]);
    return { object: place(k.build(g), p), focus: [0, 0.35, 0] };
  }
  const bulb = mesh(sphG(0.03, 12, 8), glowMaterial(col, 9), [0, bulbY, 0]);
  bulb.castShadow = false; bulb.layers.set(1);
  g.add(bulb);
  // inside of the shade glows where the bulb lights it
  if (kind === "green" || !kind) { const inner = mesh(cylG(0.143, 0.05, 0.12, 20, true), glowMaterial(0xfff0d0, 0.9, { side: THREE.BackSide }), [0, 0.372, 0]); inner.castShadow = false; inner.layers.set(1); g.add(inner); }
  k.build(g);
  const spot = new THREE.SpotLight(col, power * 1.6, p.range ?? 7, kind === "banker" ? 1.0 : 1.12, 0.55, 1.6);
  spot.position.set(0, bulbY, 0);
  spot.target.position.set(dir[0], bulbY - 1, dir[2] + (kind === "banker" ? 0.25 : 0));
  if (p.shadow) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.002; spot.shadow.radius = 3; spot.shadow.camera.near = 0.05; }
  const spill = new THREE.PointLight(col, power * 0.45, (p.range ?? 7) * 0.8, 1.7);
  spill.position.set(0, bulbY + 0.06, 0);
  g.add(spot, spot.target, spill);
  const fl = p.flicker ?? 0.03;
  return {
    object: place(g, p), focus: [0, 0.35, 0], light: spot,
    update(t) { const f = 1 + fl * (Math.sin(t * 13.1) * 0.5 + Math.sin(t * 7.3) * 0.5); spot.intensity = power * 1.6 * f; spill.intensity = power * 0.45 * f; },
  };
};

// Oil lamp. { kind: "table" (default: brass font, glass chimney) | "shaded" (with opal globe) | "hurricane"
//   (storm lantern) | "hanging" (ceiling lamp on chains, y = hook height), power, range, shadow, flicker }
PROPS.oillamp = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "table";
  const chim = M("chimney", { color: 0xd8d0b0, roughness: 0.1 });
  let fy = 0.16;
  if (kind === "hurricane") {
    k.add(lathe([[0.075, 0], [0.075, 0.05], [0.05, 0.07], [0.03, 0.08]], 14), M("lanternred", { color: 0x5a1a14, roughness: 0.4, metalness: 0.4 }), [0, 0, 0]);
    k.add(lathe([[0.035, 0.08], [0.06, 0.13], [0.06, 0.19], [0.035, 0.24]], 14), chim, [0, 0, 0]);
    k.add(lathe([[0.06, 0.24], [0.07, 0.26], [0.03, 0.3], [0.015, 0.32]], 14), M("lanternred", {}), [0, 0, 0]);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; k.add(cylG(0.004, 0.004, 0.2, 4), MAT.iron(), [Math.cos(a) * 0.065, 0.16, Math.sin(a) * 0.065]); }
    k.add(torG(0.07, 0.004, 4, 16, Math.PI), MAT.iron(), [0, 0.32, 0], [0, 0, 0]);
    fy = 0.15;
  } else if (kind === "hanging") {
    const top = p.drop ?? 0.9;
    k.add(cylG(0.004, 0.004, top, 4), MAT.brass(), [0, top / 2 + 0.3, 0]);
    k.add(lathe([[0.02, 0], [0.09, 0.03], [0.1, 0.08], [0.05, 0.12], [0.02, 0.14]], 18), MAT.brass(), [0, 0.04, 0]);
    k.add(lathe([[0.03, 0.18], [0.05, 0.22], [0.035, 0.32]], 12), chim, [0, 0, 0]);
    k.add(cylG(0.3, 0.12, 0.12, 28, true), M("enamelshade", { color: 0xe0dcd0, side: THREE.DoubleSide, roughness: 0.3 }), [0, 0.26, 0]);
    k.add(torG(0.3, 0.008, 5, 28), MAT.brass(), [0, 0.2, 0], [90, 0, 0]);
    fy = 0.2;
  } else {
    k.add(lathe([[0.07, 0], [0.075, 0.015], [0.03, 0.04], [0.025, 0.08], [0.06, 0.1], [0.075, 0.14], [0.06, 0.17], [0.03, 0.18]], 18), kind === "shaded" ? MAT.brass() : MAT.brass(), [0, 0, 0]);
    k.add(lathe([[0.02, 0.18], [0.045, 0.22], [0.048, 0.27], [0.025, 0.33], [0.022, 0.38]], 14), chim, [0, 0, 0]);
    if (kind === "shaded") k.add(sphG(0.11, 18, 12), M("opal", { color: 0xe8e2d0, side: THREE.DoubleSide, roughness: 0.3 }), [0, 0.3, 0]);
    fy = 0.23;
  }
  k.build(g);
  const power = p.power ?? (kind === "hanging" ? 4 : 2.4);
  if (!(p.lit ?? power > 0.001)) {
    const obj = place(g, p, p.y ?? 0);
    if (kind === "hanging") obj.position.y = p.y ?? 2.2;
    return { object: obj, focus: [0, fy, 0] };
  }
  const glow = mesh(sphG(kind === "hanging" ? 0.03 : 0.02, 10, 8), glowMaterial(0xffb060, 12), [0, fy, 0]);
  glow.castShadow = false; glow.layers.set(1); g.add(glow);
  if (kind === "shaded") { const sh = mesh(sphG(0.108, 16, 12), glowMaterial(0xffd8a0, 1.3), [0, 0.3, 0]); sh.castShadow = false; sh.layers.set(1); g.add(sh); }
  const light = new THREE.PointLight(0xffc488, power, p.range ?? (kind === "hanging" ? 9 : 6), 1.7);
  light.position.set(0, fy + 0.04, 0);
  g.add(light);
  let spot = null;
  if (p.shadow && kind !== "hanging") {
    // shadows from a single wide spot (a point-light shadow would cost six passes)
    spot = new THREE.SpotLight(0xffc488, power * 0.9, p.range ?? 6, 1.25, 0.8, 1.7);
    spot.position.set(0, fy + 0.06, 0); spot.target.position.set(0, fy - 1, 0.05);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.002; spot.shadow.camera.near = 0.05;
    g.add(spot, spot.target);
    light.intensity = power * 0.55;
  }
  if (kind === "hanging") {
    spot = new THREE.SpotLight(0xffc488, power * 1.5, (p.range ?? 9) * 1.2, 1.2, 0.65, 1.5);
    spot.position.set(0, fy, 0); spot.target.position.set(0, fy - 1, 0);
    if (p.shadow) { light.castShadow = false; spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.002; spot.shadow.camera.near = 0.1; }
    g.add(spot, spot.target);
    light.intensity = power * 0.7;
  }
  const baseY = kind === "hanging" ? (p.y ?? 2.2) : undefined;
  const obj = place(g, p, p.y ?? 0);
  if (baseY != null) obj.position.y = baseY;
  const lp = light.intensity, sp = spot ? spot.intensity : 0, fl = p.flicker ?? 0.08;
  return {
    object: obj, focus: [0, fy, 0], light: spot || light,
    update(t) {
      const f = 1 + fl * noise1(t * 9 + 3);
      light.intensity = lp * f; if (spot) spot.intensity = sp * f;
      if (p.swing) obj.rotation.z = Math.sin(t * (p.swingRate ?? 1.1)) * p.swing * DEG;
    },
  };
};

// Candles. { n, power, y, kind: "sticks" (brass candlesticks, default) | "candelabra" | "bottle" | "bare" | "tin" }
PROPS.candles = (p) => {
  const g = new THREE.Group();
  const lit = p.lit ?? (p.power ?? 1.6) > 0.001;
  if (!lit) g.userData.unlit = true;
  const k = new Kit();
  const kind = p.kind || "sticks";
  const n = p.n ?? (kind === "candelabra" ? 5 : kind === "bottle" ? 1 : 3);
  const flames = [];
  const r = rng(p.seed ?? 3);
  let top = 0.3;
  if (kind === "candelabra") {
    k.add(lathe([[0.09, 0], [0.09, 0.02], [0.03, 0.05], [0.02, 0.3], [0.035, 0.34], [0.015, 0.36]], 16), MAT.brass(), [0, 0, 0]);
    const arms = n - 1;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2, R = 0.16;
      k.add(tube([[0, 0.3, 0], [Math.cos(a) * R * 0.6, 0.28, Math.sin(a) * R * 0.6], [Math.cos(a) * R, 0.36, Math.sin(a) * R]], 0.008, 5), MAT.brass(), [0, 0, 0]);
      k.add(cylG(0.02, 0.03, 0.03, 10), MAT.brass(), [Math.cos(a) * R, 0.375, Math.sin(a) * R]);
      k.add(cylG(0.012, 0.013, 0.16, 8), MAT.wax(), [Math.cos(a) * R, 0.47, Math.sin(a) * R]);
      flames.push(flame(g, Math.cos(a) * R, 0.565, Math.sin(a) * R));
    }
    k.add(cylG(0.012, 0.013, 0.18, 8), MAT.wax(), [0, 0.45, 0]);
    flames.push(flame(g, 0, 0.555, 0));
    top = 0.55;
  } else {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (kind === "bare" ? 0.06 : 0.14), cz = (r() - 0.5) * 0.06;
      const ch = 0.12 + r() * 0.12;
      let base = 0;
      if (kind === "sticks") { k.add(lathe([[0.05, 0], [0.05, 0.012], [0.015, 0.03], [0.012, 0.16], [0.028, 0.17], [0.02, 0.19]], 12), MAT.brass(), [x, 0, cz]); base = 0.19; }
      else if (kind === "bottle") { k.add(lathe([[0.035, 0], [0.036, 0.18], [0.015, 0.24], [0.014, 0.29]], 12), M("bottlegreen", { color: 0x1a2a1a, roughness: 0.15 }), [x, 0, cz]); base = 0.29; for (let j = 0; j < 4; j++) k.add(sphG(0.008, 5, 4), MAT.wax(), [x + Math.cos(j) * 0.016, 0.26 - j * 0.02, cz + Math.sin(j) * 0.016], [0, 0, 0], [1, 2.2, 1]); }
      else if (kind === "tin") { k.add(cylG(0.04, 0.04, 0.02, 12), MAT.iron(), [x, 0.01, cz]); base = 0.02; }
      k.add(cylG(0.012, 0.014, ch, 8), MAT.wax(), [x, base + ch / 2, cz]);
      flames.push(flame(g, x, base + ch + 0.02, cz));
      top = Math.max(top, base + ch + 0.03);
    }
  }
  k.build(g);
  const power = p.power ?? 1.6;
  if (!lit) return { object: place(g, p, p.y ?? 0), focus: [0, top, 0] };
  const light = new THREE.PointLight(0xffc080, power, p.range ?? 5, 1.8);
  light.position.set(0, top + 0.05, 0); g.add(light);
  if (p.shadow) {
    const sp = new THREE.SpotLight(0xffc080, power * 0.8, p.range ?? 5, 1.3, 0.9, 1.8);
    sp.position.set(0, top + 0.06, 0); sp.target.position.set(0, top - 1, 0);
    sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.002; sp.shadow.camera.near = 0.05;
    g.add(sp, sp.target);
  }
  return {
    object: place(g, p, p.y ?? 0), light, focus: [0, top, 0],
    update(t) { light.intensity = power * (1 + 0.12 * noise1(t * 11)); flames.forEach((f, i) => f && f.scale.set(1, 1 + 0.25 * noise1(t * 14 + i * 3.1), 1)); },
  };
};

// Chandelier. { kind: "crystal" (default) | "gasolier" (brass arms, glass tulips) | "ring" (mosque lamp ring on
//   chains) | "wagon" (iron cartwheel with candles), arms, r, glow, power, range, y (height of the body), drop }
PROPS.chandelier = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "crystal";
  const arms = p.arms ?? (kind === "ring" ? 24 : kind === "gasolier" ? 6 : 8), r = p.r ?? (kind === "ring" ? 1.6 : 0.6);
  const bulbs = [];
  const lit = p.lit ?? (p.power ?? 8) > 0.001;
  const bulbM = lit ? glowMaterial(kind === "ring" ? 0xffb060 : 0xffd29a, p.glow ?? 3.5) : M("unlitbulb", { color: 0xc8c4b4, roughness: 0.2, lineW: 0.4 });
  const addBulb = (x, y, z, s = 1) => { const b = mesh(cached("chb" + s, () => ellipsoid(0.02 * s, 0.045 * s, 0.02 * s, 8, 6)), bulbM, [x, y, z]); b.castShadow = false; if (lit) b.layers.set(1); g.add(b); bulbs.push(b); };
  const drop = p.drop ?? 1.2;
  if (kind === "ring") {
    // iron hoop with small glass oil lamps (kandil), hung on chains from far above
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; k.add(tube([[Math.cos(a) * r, 0, Math.sin(a) * r], [Math.cos(a) * r * 0.2, drop * 0.5, Math.sin(a) * r * 0.2], [0, drop, 0]], 0.008, 4), MAT.iron(), [0, 0, 0]); }
    k.add(cylG(0.01, 0.01, 6, 4), MAT.iron(), [0, drop + 3, 0]);
    k.add(torG(r, 0.025, 6, 48), MAT.iron(), [0, 0, 0], [90, 0, 0]);
    k.add(torG(r * 0.55, 0.02, 6, 36), MAT.iron(), [0, -0.05, 0], [90, 0, 0]);
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      for (const rr of [r, r * 0.55]) {
        if (rr < r && i % 2) continue;
        k.add(lathe([[0.0, -0.1], [0.035, -0.07], [0.04, -0.02], [0.03, 0.0]], 8), M("kandilglass", { color: 0x5a6a5a, roughness: 0.1 }), [Math.cos(a) * rr, rr < r ? -0.05 : 0, Math.sin(a) * rr]);
        addBulb(Math.cos(a) * rr, (rr < r ? -0.05 : 0) - 0.045, Math.sin(a) * rr, 0.7);
      }
    }
  } else if (kind === "wagon") {
    k.add(torG(r, 0.03, 6, 32), MAT.iron(), [0, 0, 0], [90, 0, 0]);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; k.add(tube([[Math.cos(a) * r, 0, Math.sin(a) * r], [0, drop, 0]], 0.006, 4), MAT.iron(), [0, 0, 0]); }
    for (let i = 0; i < arms; i++) { const a = (i / arms) * Math.PI * 2; k.add(cylG(0.014, 0.014, 0.14, 8), MAT.wax(), [Math.cos(a) * r, 0.1, Math.sin(a) * r]); addBulb(Math.cos(a) * r, 0.2, Math.sin(a) * r, 0.6); }
  } else if (kind === "gasolier") {
    k.add(cylG(0.012, 0.012, drop, 6), MAT.brass(), [0, drop / 2, 0]);
    k.add(lathe([[0, -0.25], [0.06, -0.2], [0.09, -0.05], [0.05, 0.08], [0, 0.1]], 16), MAT.brass(), [0, 0, 0]);
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      k.add(tube([[0, -0.05, 0], [Math.cos(a) * r * 0.6, -0.12, Math.sin(a) * r * 0.6], [Math.cos(a) * r, 0.0, Math.sin(a) * r]], 0.011, 5), MAT.brass(), [0, 0, 0]);
      k.add(cylG(0.035, 0.07, 0.1, 14, true), M("tulip", { color: 0xd8d0b8, side: THREE.DoubleSide, roughness: 0.3 }), [Math.cos(a) * r, 0.07, Math.sin(a) * r]);
      addBulb(Math.cos(a) * r, 0.05, Math.sin(a) * r, 0.9);
    }
  } else {
    // crystal: brass stem, two tiers of arms with candle bulbs, festoons of drops
    k.add(cylG(0.01, 0.01, drop, 6), MAT.brass(), [0, drop / 2, 0]);
    k.add(lathe([[0, -0.4], [0.06, -0.36], [0.1, -0.2], [0.14, -0.08], [0.08, 0.05], [0.05, 0.2], [0, 0.24]], 18), MAT.gilt(), [0, 0, 0]);
    const cry = M("crystal", { color: 0xd9dde0, roughness: 0.05, metalness: 0.3, lineW: 0.4 });
    for (const [tier, R, n2, yy] of [[0, r, arms, -0.05], [1, r * 0.55, Math.max(4, Math.round(arms / 2)), 0.18]]) {
      for (let i = 0; i < n2; i++) {
        const a = (i / n2) * Math.PI * 2 + tier * 0.3;
        k.add(tube([[0, yy - 0.12, 0], [Math.cos(a) * R * 0.5, yy - 0.18, Math.sin(a) * R * 0.5], [Math.cos(a) * R, yy - 0.04, Math.sin(a) * R]], 0.01, 5), MAT.gilt(), [0, 0, 0]);
        k.add(cylG(0.03, 0.02, 0.03, 10), MAT.gilt(), [Math.cos(a) * R, yy - 0.03, Math.sin(a) * R]);
        k.add(cylG(0.01, 0.01, 0.07, 6), MAT.wax(), [Math.cos(a) * R, yy + 0.02, Math.sin(a) * R]);
        addBulb(Math.cos(a) * R, yy + 0.09, Math.sin(a) * R, 0.8);
        for (let j = 0; j < 3; j++) k.add(cached("drop", () => ellipsoid(0.012, 0.03, 0.012, 6, 4)), cry, [Math.cos(a + 0.2) * R * (0.65 + j * 0.1), yy - 0.2 - j * 0.07, Math.sin(a + 0.2) * R * (0.65 + j * 0.1)]);
      }
      k.add(torG(R * 0.8, 0.006, 4, 32), cry, [0, yy - 0.16, 0], [90, 0, 0]);
    }
    for (let j = 0; j < 6; j++) k.add(cached("drop", () => ellipsoid(0.012, 0.03, 0.012, 6, 4)), cry, [0, -0.45 - j * 0.05, 0]);
  }
  k.build(g);
  let light = null;
  if (lit) { light = new THREE.PointLight(0xffd2a0, p.power ?? 8, p.range ?? 16, 1.4); light.position.set(0, -0.2, 0); g.add(light); }
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 3.4, z);
  return { object: g, light, focus: [0, 0, 0] };
};

// Hanging lamp over a table. { kind: "enamel" (green enamel cone) | "opal" (white glass dish) | "oil" (brass font
//   and white shade), y (height of the shade), drop (cord length), power, range, shadow, swing }
PROPS.pendant = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "enamel";
  if (kind === "oil") return PROPS.oillamp({ ...p, kind: "hanging" });
  const drop = p.drop ?? 1.2;
  k.add(cylG(0.005, 0.005, drop, 4), MAT.black(), [0, drop / 2 + 0.1, 0]);
  const shade = kind === "opal" ? M("opalshade", { color: 0xe6e0d0, side: THREE.DoubleSide, roughness: 0.3 }) : M("enamelgreen", { color: 0x1d3a26, side: THREE.DoubleSide, roughness: 0.25 });
  k.add(cylG(kind === "opal" ? 0.28 : 0.24, 0.05, kind === "opal" ? 0.1 : 0.2, 28, true), shade, [0, 0.0, 0]);
  k.add(cylG(0.05, 0.05, 0.06, 12), MAT.brass(), [0, 0.12, 0]);
  const power = p.power ?? 6;
  const lit = p.lit ?? power > 0.001;
  if (!lit) {
    k.add(sphG(0.04, 10, 8), MAT.porcelain(), [0, -0.02, 0]);
    k.build(g);
    const [x0, , z0] = at3(p);
    g.position.set(x0, p.y ?? 2.0, z0);
    return { object: g, focus: [0, 0, 0] };
  }
  if (kind !== "opal") { const inner = mesh(cylG(0.23, 0.045, 0.18, 24, true), glowMaterial(0xfff0d8, 1.2, { side: THREE.BackSide }), [0, 0.0, 0]); inner.castShadow = false; inner.layers.set(1); g.add(inner); }
  else { const inner = mesh(cylG(0.27, 0.045, 0.09, 24, true), glowMaterial(0xffe8c8, 1.6, { side: THREE.DoubleSide }), [0, 0.0, 0]); inner.castShadow = false; inner.layers.set(1); g.add(inner); }
  const bulb = mesh(sphG(0.04, 10, 8), glowMaterial(0xffd8a0, 10), [0, -0.02, 0]);
  bulb.castShadow = false; bulb.layers.set(1); g.add(bulb);
  k.build(g);
  const spot = new THREE.SpotLight(p.color ?? 0xffd6a4, power * 1.4, p.range ?? 8, p.cone ?? 1.1, 0.6, 1.5);
  spot.position.set(0, -0.02, 0); spot.target.position.set(0, -1, 0);
  if (p.shadow) { spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.002; spot.shadow.camera.near = 0.1; }
  const spill = new THREE.PointLight(p.color ?? 0xffd6a4, power * 0.5, (p.range ?? 8) * 0.8, 1.7);
  spill.position.set(0, 0.2, 0);
  g.add(spot, spot.target, spill);
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.0, z);
  return {
    object: g, light: spot, focus: [0, 0, 0],
    update(t) { if (p.swing) { g.rotation.z = Math.sin(t * 1.3) * p.swing * DEG; g.rotation.x = Math.sin(t * 0.9 + 1) * p.swing * 0.5 * DEG; } spot.intensity = power * 1.4 * (1 + (p.flicker ?? 0) * noise1(t * 9)); },
  };
};

// Wall sconce. { at: [x, y, z] or [x, z] with y, face, kind: "candle" | "shade" | "gas", power, range }
PROPS.sconce = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "shade";
  k.add(cylG(0.05, 0.05, 0.02, 14), MAT.gilt(), [0, 0, 0.01], [90, 0, 0]);
  k.add(tube([[0, 0, 0.01], [0, -0.06, 0.1], [0, 0.02, 0.18]], 0.01, 5), MAT.gilt(), [0, 0, 0]);
  k.add(cylG(0.025, 0.02, 0.03, 10), MAT.gilt(), [0, 0.03, 0.18]);
  if (kind === "shade") k.add(cylG(0.08, 0.04, 0.1, 16, true), M("sconceshade", { color: 0xc8b890, side: THREE.DoubleSide, roughness: 0.6 }), [0, 0.12, 0.18]);
  else if (kind === "gas") k.add(cylG(0.035, 0.07, 0.09, 14, true), M("tulip", { color: 0xd8d0b8, side: THREE.DoubleSide, roughness: 0.3 }), [0, 0.1, 0.18]);
  else k.add(cylG(0.01, 0.01, 0.1, 6), MAT.wax(), [0, 0.09, 0.18]);
  const lit = p.lit ?? (p.power ?? 1.2) > 0.001;
  if (!lit) {
    k.build(g);
    const [x0, y0, z0] = at3(p, p.y ?? 2.0);
    g.position.set(x0, p.y ?? y0, z0); g.rotation.y = (p.face ?? 0) * DEG;
    return { object: g };
  }
  k.build(g);
  const b = mesh(sphG(kind === "candle" ? 0.012 : 0.028, 8, 6), glowMaterial(0xffc890, kind === "shade" ? 5 : 9), [0, kind === "candle" ? 0.16 : 0.1, 0.18]);
  b.castShadow = false; b.layers.set(1); g.add(b);
  if (kind === "shade") { const s = mesh(cylG(0.078, 0.039, 0.098, 16, true), glowMaterial(0xffd8a0, 1.4, { side: THREE.DoubleSide }), [0, 0.12, 0.18]); s.castShadow = false; s.layers.set(1); g.add(s); }
  let light = null;
  if (p.light !== false) { light = new THREE.PointLight(0xffcc90, p.power ?? 1.2, p.range ?? 3.5, 2); light.position.set(0, 0.12, 0.22); g.add(light); }
  const [x, yy, z] = at3(p, p.y ?? 2.0);
  g.position.set(x, p.y ?? yy, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g, light };
};

// ---------------------------------------------------------------- decor
// Terrestrial globe on a tripod stand with a meridian ring. { at, face, scale }
PROPS.globe = (p) => {
  const k = new Kit();
  const tex = canvasTex("globe", 512, 256, (c, W, H) => {
    c.fillStyle = "#a89a70"; c.fillRect(0, 0, W, H);
    const r = rng(8);
    c.fillStyle = "#c8b888";
    for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(r() * W, H * (0.2 + r() * 0.6), 30 + r() * 70, 20 + r() * 50, r() * 3, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = "rgba(60,40,20,0.5)"; c.lineWidth = 1;
    for (let x = 0; x < W; x += W / 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += H / 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  });
  const gl = new THREE.Mesh(sphG(0.28, 28, 18), texMat("globe", tex, { roughness: 0.4, hatch: 0.6 }));
  gl.position.set(0, 1.02, 0); gl.rotation.z = 23 * DEG; gl.castShadow = gl.receiveShadow = true;
  k.add(torG(0.305, 0.012, 6, 36, Math.PI * 1.25), MAT.brass(), [0, 1.02, 0], [0, 90, 23 + 112]);
  k.add(torG(0.32, 0.02, 6, 40), MAT.walnut(), [0, 1.0, 0], [90, 0, 0]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; k.add(tube([[Math.cos(a) * 0.3, 0.98, Math.sin(a) * 0.3], [Math.cos(a) * 0.26, 0.6, Math.sin(a) * 0.26], [Math.cos(a) * 0.3, 0.0, Math.sin(a) * 0.3]], 0.02, 6), MAT.walnut(), [0, 0, 0]); }
  k.add(lathe([[0.05, 0.3], [0.03, 0.45], [0.05, 0.7]], 10), MAT.walnut(), [0, 0, 0]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; k.box(0.3, 0.02, 0.03, MAT.walnut(), [Math.cos(a) * 0.15, 0.32, Math.sin(a) * 0.15], [0, -a / DEG, 0]); }
  const g = k.build(); g.add(gl);
  return { object: place(g, p), focus: [0, 1.0, 0] };
};

function giltFrame(k, w, h, bw, mat, z = 0) {
  k.frame(w + 2 * bw, h + 2 * bw, bw, 0.05, mat, [0, 0, z + 0.025]);
  k.frame(w + 2 * bw + 0.03, h + 2 * bw + 0.03, 0.03, 0.035, mat, [0, 0, z + 0.017]);
  k.frame(w + 0.02, h + 0.02, 0.02, 0.07, mat, [0, 0, z + 0.035]);
}
// Portrait in a gilt frame. { w, h, seed, kind: "civil" | "uniform" | "sultan" | "cleric" | "lady", y, face, frame }
PROPS.portrait = (p) => {
  const k = new Kit();
  const w = p.w ?? 0.9, h = p.h ?? 1.2;
  const fm = p.frame === "black" ? MAT.ebony() : MAT.gilt();
  giltFrame(k, w, h, Math.max(0.07, w * 0.09), fm);
  const tex = portraitTex(p.seed ?? 1, p.kind || (p.seed ?? 1) % 3 === 0 ? p.kind || "uniform" : p.kind || "civil");
  k.add(cached("pplane" + w + "|" + h, () => new THREE.PlaneGeometry(w, h)), texMat("portrait" + (p.seed ?? 1) + (p.kind || ""), tex, { roughness: 0.5, hatch: 0.6 }), [0, 0, 0.012]);
  const g = k.build();
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.4, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};
// Framed painting (landscape). { w, h, seed, y, face }
PROPS.painting = (p) => {
  const k = new Kit();
  const w = p.w ?? 1.1, h = p.h ?? 0.75;
  giltFrame(k, w, h, 0.07, MAT.gilt());
  k.add(cached("pplane" + w + "|" + h, () => new THREE.PlaneGeometry(w, h)), texMat("painting" + (p.seed ?? 1), paintingTex(p.seed ?? 1), { roughness: 0.5, hatch: 0.6 }), [0, 0, 0.012]);
  const g = k.build();
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.0, z); g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};
// Mirror in a gilt frame. { w, h, y, face, arched }
PROPS.mirror = (p) => {
  const k = new Kit();
  const w = p.w ?? 1.0, h = p.h ?? 1.4;
  giltFrame(k, w, h, 0.08, MAT.gilt());
  k.add(cached("pplane" + w + "|" + h, () => new THREE.PlaneGeometry(w, h)), M("mirrorglass", { color: 0x5a6468, roughness: 0.04, metalness: 0.95, hatch: 0.3 }), [0, 0, 0.01]);
  if (p.crest !== false) { k.add(sphG(0.07, 10, 8), MAT.gilt(), [0, h / 2 + 0.16, 0.03], [0, 0, 0], [1.6, 1, 0.5]); }
  const g = k.build();
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.0, z); g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};
// Pinned staff map / chart on a wall or board. { w, h, kind: map kind (see wallMapTex), seed, y, face, board, easel }
PROPS.staffmap = (p) => {
  const k = new Kit();
  const w = p.w ?? 1.6, h = p.h ?? w * 0.75;
  const tex = wallMapTex(p.kind || "generic", p.seed ?? 3);
  if (p.board !== false) k.box(w + 0.1, h + 0.1, 0.025, MAT.pine(), [0, 0, -0.012]);
  k.add(cached("pplane" + w + "|" + h, () => new THREE.PlaneGeometry(w, h)), texMat("wmap" + (p.kind || "generic") + (p.seed ?? 3), tex, { roughness: 0.9, hatch: 0.5, lineW: 0.4 }), [0, 0, 0.003]);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.add(sphG(0.012, 6, 4), MAT.brass(), [sx * (w / 2 - 0.02), sy * (h / 2 - 0.02), 0.008]);
  if (p.easel) {
    for (const sx of [-1, 1]) k.box(0.045, 2.0, 0.045, MAT.pine(), [sx * w * 0.35, -h / 2 + 0.3, -0.05], [8, 0, sx * -6]);
    k.box(0.045, 1.9, 0.045, MAT.pine(), [0, -h / 2 + 0.3, -0.4], [-22, 0, 0]);
    k.box(w * 0.9, 0.05, 0.08, MAT.pine(), [0, -h / 2 - 0.03, 0.02]);
  }
  const g = k.build();
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? (p.easel ? 1.5 : 1.9), z); g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g, focus: [0, 0, 0.05] };
};

PROPS.flag = (p) => {
  // cloth flag on a pole, waving via vertex animation in update(); stand: true for an indoor floor stand
  const g = new THREE.Group();
  const fw = p.w ?? 1.4, fh = p.h ?? 0.9;
  const pole = mesh(new THREE.CylinderGeometry(0.018, 0.02, p.pole ?? 2.6, 8), MAT.darkwood(), [0, (p.pole ?? 2.6) / 2, 0]);
  g.add(pole);
  g.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), MAT.brass(), [0, p.pole ?? 2.6, 0]));
  if (p.stand) { g.add(mesh(lathe([[0.2, 0], [0.2, 0.03], [0.08, 0.08], [0.04, 0.2]], 16), MAT.brass(), [0, 0, 0])); }
  const geo = new THREE.PlaneGeometry(fw, fh, 24, 12);
  geo.translate(fw / 2, 0, 0);
  const tex = flagTexture(p.flag || "plain", p.colors);
  const cloth = new THREE.Mesh(geo, inkMaterial({ color: 0xffffff, map: tex, side: THREE.DoubleSide, roughness: 0.9, hatch: 0.8 }));
  cloth.position.set(0.02, (p.pole ?? 2.6) - fh / 2 - 0.05, 0);
  cloth.castShadow = true;
  cloth.userData.dynamic = true;
  g.add(cloth);
  const base = geo.attributes.position.array.slice();
  const wind = p.wind ?? 1;
  const hang = p.hang ?? (p.stand ? 1 : 0);
  return {
    object: place(g, p),
    update(t) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        const k = x / fw;
        if (hang) {
          // indoor: the cloth hangs down in folds from the pole top
          pos.setX(i, x * (1 - hang * 0.75) + Math.sin(y * 9 + x * 3) * 0.02 * hang);
          pos.setZ(i, Math.sin(x * 14 + 0.3) * 0.05 * k * hang + Math.sin(t * 0.7 + x * 3) * 0.01);
          pos.setY(i, y - k * k * 0.25 * hang);
        } else {
          pos.setZ(i, (Math.sin(x * 3.2 - t * 3.1 * wind) * 0.09 + Math.sin(x * 5.7 - t * 4.3 * wind + y * 2) * 0.04) * k * wind);
          pos.setY(i, y - k * k * 0.08 * (1.2 - wind));
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
};

// simple period flags drawn on canvas
export function flagTexture(kind, colors) {
  return textTexture("flag:" + kind + JSON.stringify(colors || []), (g, w, h) => {
    const band = (cs, vertical) => cs.forEach((c, i) => { g.fillStyle = c; if (vertical) g.fillRect((i * w) / cs.length, 0, w / cs.length + 1, h); else g.fillRect(0, (i * h) / cs.length, w, h / cs.length + 1); });
    switch (kind) {
      case "ottoman": {
        g.fillStyle = "#b3141e"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#f4efe6";
        g.beginPath(); g.arc(w * 0.44, h * 0.5, h * 0.25, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#b3141e";
        g.beginPath(); g.arc(w * 0.47, h * 0.5, h * 0.2, 0, Math.PI * 2); g.fill();
        star(g, w * 0.6, h * 0.5, h * 0.11, "#f4efe6", -Math.PI / 2 + 0.3);
        break;
      }
      case "germany": band(["#141414", "#f4f1ea", "#c3161c"]); break;
      case "austria": band(["#b3141e", "#f4f1ea", "#b3141e"]); break;
      case "russia": band(["#f4f1ea", "#1b3a8a", "#c3161c"]); break;
      case "france": band(["#1b3a8a", "#f4f1ea", "#c3161c"], true); break;
      case "italy": band(["#1a7a3a", "#f4f1ea", "#c3161c"], true); break;
      case "serbia": band(["#c3161c", "#1b3a8a", "#f4f1ea"]); break;
      case "belgium": band(["#141414", "#e8c21a", "#c3161c"], true); break;
      case "bulgaria": band(["#f4f1ea", "#1a7a3a", "#c3161c"]); break;
      case "red": g.fillStyle = "#b3141e"; g.fillRect(0, 0, w, h); break;
      case "white": g.fillStyle = "#ece8de"; g.fillRect(0, 0, w, h); break;
      case "uk": {
        g.fillStyle = "#1b2f6b"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#f4f1ea"; g.lineWidth = h * 0.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
        g.strokeStyle = "#c3161c"; g.lineWidth = h * 0.07; g.stroke();
        g.fillStyle = "#f4f1ea"; g.fillRect(0, h * 0.36, w, h * 0.28); g.fillRect(w * 0.42, 0, w * 0.16, h);
        g.fillStyle = "#c3161c"; g.fillRect(0, h * 0.42, w, h * 0.16); g.fillRect(w * 0.46, 0, w * 0.08, h);
        break;
      }
      case "usa": {
        for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f4f1ea" : "#b3141e"; g.fillRect(0, (i * h) / 13, w, h / 13 + 1); }
        g.fillStyle = "#1b2f6b"; g.fillRect(0, 0, w * 0.4, h * 0.54);
        g.fillStyle = "#f4f1ea";
        for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { g.beginPath(); g.arc(w * 0.03 + c * w * 0.048, h * 0.05 + r * h * 0.085, h * 0.012, 0, Math.PI * 2); g.fill(); }
        break;
      }
      case "hejaz": {
        band(["#141414", "#1a7a3a", "#f4f1ea"]);
        g.fillStyle = "#c3161c"; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.33, h / 2); g.lineTo(0, h); g.fill();
        break;
      }
      default: band(colors || ["#6a6a6a"]);
    }
    // cloth shading streaks
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + (i % 3) * 0.02})`; g.fillRect((i / 18) * w, 0, w / 36, h); }
  }, 512, 340);
}
function star(g, cx, cy, r, color, rot = -Math.PI / 2) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5; const rr = i % 2 ? r * 0.42 : r; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

// A sheet of paper with text on a surface; optional reveal animation (typing / writing).
// A sheet of paper lying on a surface (or upright), with its text drawn on it.
// Options: doc: { letterhead, title, body ("\n" for new paragraphs), signature, seal (true: wax seal),
//   font: "type" (typewriter) | default (engraved serif), tint: [r, g, b] paper colour (0–255 each,
//   e.g. [226, 216, 190]), ink: "#hex", seed }
//   — plain strings, not {en, tr}: write the text in the document's original language (or English)
//   and give the translation as a caption subtitle. at [x, z] | [x, y, z], y (default 0.79 = desk top),
//   face (deg), w (sheet width, 0.21 m), upright (true: stands in its XY plane, e.g. held or pinned),
//   reveal: { t, d } (the text uncovers top to bottom from t over d seconds, as if typed or written).
PROPS.document = (p) => {
  const doc = p.doc || { title: p.title, body: p.text || "", signature: p.signature, seal: p.seal, font: p.font, letterhead: p.letterhead };
  const tex = documentTexture(doc);
  const w = p.w ?? 0.21, h = w * 1.366;
  const geo = new THREE.PlaneGeometry(w, h);
  const matl = inkMaterial({ color: 0xffffff, map: tex, roughness: 0.9, hatch: 0.35, hatchAmt: 0.5, lineW: 0.4 });
  const sheet = new THREE.Mesh(geo, matl);
  sheet.rotation.x = -Math.PI / 2;
  // a sheet lying a few millimetres above a desk top picks up shadow-map acne from the desk itself
  // (diagonal dark bands); paper on a desk reads better without received shadows
  sheet.receiveShadow = false;
  const g = new THREE.Group();
  g.add(sheet);
  g.position.set(...at3(p, p.y ?? 0.79));
  g.rotation.y = (p.face ?? 0) * DEG;
  if (p.upright) { sheet.rotation.x = 0; }
  // reveal mask: a paper-coloured cover sliding down
  let cover = null;
  if (p.reveal) {
    // the cover is the same sheet of paper without the text (identical tint, fibres and foxing), so
    // the reveal line is the only thing that shows
    const blank = documentTexture({ tint: doc.tint, seed: doc.seed }).clone();
    blank.needsUpdate = true;
    cover = new THREE.Mesh(new THREE.PlaneGeometry(w, h), inkMaterial({ color: 0xffffff, map: blank, roughness: 0.9, hatch: 0.35, hatchAmt: 0.5, lineW: 0 }));
    cover.userData.tex = blank;
    // the cover lies in the sheet's own plane (flat on the desk, or upright with the sheet)
    if (p.upright) cover.position.z = 0.0006;
    else { cover.rotation.x = -Math.PI / 2; cover.position.y = 0.0006; }
    g.add(cover);
    g.userData.dynamic = true;
  }
  return {
    object: g, focus: [0, 0, 0],
    update(t) {
      if (!cover) return;
      const r = p.reveal;
      const u = clamp((t - (r.t ?? 0)) / (r.d ?? 4));
      // the covered part runs from the reveal line (moving down the text block, 7%–93% of the page)
      // to the foot of the page; its texture window is the matching lower part of the blank sheet
      const top = h * (0.07 + 0.86 * u), k = Math.max(0.0001, (h - top) / h);
      cover.scale.set(1, k, 1);
      if (p.upright) cover.position.y = -top / 2; else cover.position.z = top / 2;
      cover.userData.tex.repeat.set(1, k);
      cover.visible = u < 0.999;
    },
  };
};

// Loose papers, files and dispatch boxes on a surface. { n, spread, kind: "loose" | "stack" | "files" | "telegrams", y, seed }
PROPS.papers = (p) => {
  const k = new Kit();
  const r = rng(p.seed ?? 7);
  const kind = p.kind || "loose";
  const n = p.n ?? (kind === "stack" ? 1 : kind === "files" ? 4 : 7);
  const sp = p.spread ?? 0.5;
  for (let i = 0; i < n; i++) {
    const x = (r() - 0.5) * sp, z = (r() - 0.5) * sp * 0.6, a = (r() - 0.5) * 40;
    if (kind === "stack" || (kind === "loose" && r() < 0.25)) {
      const hh = kind === "stack" ? 0.03 + r() * 0.06 : 0.008 + r() * 0.02;
      k.box(0.21, hh, 0.29, M("paperedge", { color: 0xc8bea0, roughness: 1, lineW: 0.4 }), [x, hh / 2, z], [0, a * 0.2, 0]);
      const pg = texMat("pagetype" + (i % 3), pageTex(i % 3 + 1, "type"), { roughness: 0.9, hatch: 0.35, lineW: 0.3 });
      k.add(cached("sheettype", () => { const g = new THREE.PlaneGeometry(0.21, 0.29); g.rotateX(-Math.PI / 2); return g; }), pg, [x, hh + 0.001, z], [0, a * 0.2 + (r() - 0.5) * 6, 0]);
    } else if (kind === "files") {
      const hh = 0.015 + r() * 0.04;
      k.box(0.25, hh, 0.33, M("filebuff" + (i % 3), { color: [0x8a7a54, 0x5a4a34, 0x6a2a22][i % 3], roughness: 0.8, lineW: 0.5 }), [x, i * 0.035 + hh / 2, z], [0, a * 0.3, 0]);
      k.box(0.012, 0.003, 0.34, M("ribbon", { color: 0x8a1a14, roughness: 0.6 }), [x, i * 0.035 + hh + 0.001, z], [0, a * 0.3, 0]);
    } else {
      const pg = texMat("page" + (kind === "telegrams" ? "form" : i % 2 ? "hand" : "type") + (i % 3), pageTex(i % 3 + 1, kind === "telegrams" ? "form" : i % 2 ? "hand" : "type"), { roughness: 0.9, hatch: 0.35, lineW: 0.3 });
      k.add(cached("sheet" + kind, () => { const g = new THREE.PlaneGeometry(0.21, kind === "telegrams" ? 0.15 : 0.29); g.rotateX(-Math.PI / 2); return g; }), pg, [x, 0.002 + i * 0.0007, z], [0, a, 0]);
    }
  }
  const o = k.build();
  o.traverse((m) => { if (m.isMesh && m.geometry.attributes.position.count < 40) m.castShadow = false; });
  return { object: place(o, p, p.y ?? 0.78), focus: [0, 0.02, 0] };
};

// Stack of books. { n, y, seed, upright }
PROPS.books = (p) => {
  const k = new Kit();
  const r = rng(p.seed ?? 5);
  let y = 0;
  for (let i = 0; i < (p.n ?? 4); i++) {
    const th = 0.03 + r() * 0.04, w = 0.16 + r() * 0.1, d = 0.22 + r() * 0.1;
    k.box(w, th, d, M("book" + BOOK_COLS[i % BOOK_COLS.length], { color: BOOK_COLS[i % BOOK_COLS.length], roughness: 0.7, lineW: 0.45 }), [(r() - 0.5) * 0.03, y + th / 2, (r() - 0.5) * 0.03], [0, (r() - 0.5) * 20, 0]);
    y += th;
  }
  return { object: place(k.build(), p, p.y ?? 0.78) };
};

// Inkstand: tray, two glass wells with brass lids, a pen. { y }
PROPS.inkwell = (p) => {
  const k = new Kit();
  k.box(0.28, 0.018, 0.16, MAT.brass(), [0, 0.009, 0]);
  for (const sx of [-1, 1]) {
    k.add(lathe([[0.0, 0.018], [0.035, 0.018], [0.04, 0.03], [0.035, 0.06], [0.02, 0.065]], 12), MAT.glass(), [sx * 0.07, 0, 0.01]);
    k.add(lathe([[0.024, 0.064], [0.026, 0.075], [0.008, 0.085], [0.006, 0.095]], 10), MAT.brass(), [sx * 0.07, 0, 0.01]);
  }
  k.box(0.2, 0.012, 0.02, MAT.brass(), [0, 0.03, -0.055]);
  k.add(cylG(0.004, 0.003, 0.17, 6), MAT.ebony(), [0, 0.042, -0.05], [0, 0, 90]);
  k.add(cylG(0.003, 0.002, 0.18, 6), M("quill", { color: 0xd9d2c0 }), [0.03, 0.1, 0.02], [0, 0, -20]);
  return { object: place(k.build(), p, p.y ?? 0.78) };
};

// Telegraph instruments: Morse key, sounder, paper-tape register. The key lever taps (animated).
// { y, register: true, sounder: true, rate }
PROPS.telegraph = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  // Morse key
  k.box(0.2, 0.025, 0.1, MAT.walnut(), [0.14, 0.0125, 0.06]);
  k.box(0.05, 0.03, 0.03, MAT.brass(), [0.1, 0.04, 0.06]);
  // sounder: two coils and a brass armature on a base
  if (p.sounder !== false) {
    k.box(0.16, 0.025, 0.12, MAT.walnut(), [-0.08, 0.0125, 0.08]);
    for (const sx of [-1, 1]) k.add(cylG(0.022, 0.022, 0.07, 14), M("coil", { color: 0x2a1a12, roughness: 0.4 }), [-0.08 + sx * 0.03, 0.06, 0.08]);
    k.box(0.14, 0.012, 0.02, MAT.brass(), [-0.08, 0.1, 0.08]);
    k.box(0.02, 0.09, 0.02, MAT.brass(), [-0.15, 0.07, 0.08]);
  }
  // register with paper-tape reel
  if (p.register !== false) {
    k.box(0.3, 0.12, 0.16, MAT.brass(), [0.0, 0.06, -0.12]);
    k.box(0.32, 0.02, 0.18, MAT.walnut(), [0.0, 0.01, -0.12]);
    k.add(cylG(0.07, 0.07, 0.03, 20), MAT.paper(), [-0.2, 0.18, -0.12], [90, 0, 0]);
    k.add(cylG(0.02, 0.02, 0.05, 10), MAT.brass(), [-0.2, 0.18, -0.12], [90, 0, 0]);
    k.box(0.5, 0.002, 0.018, MAT.paper(), [0.12, 0.125, -0.06], [0, 0, -4]);
    for (let i = 0; i < 3; i++) k.add(cylG(0.015, 0.015, 0.02, 12), MAT.iron(), [0.05 + i * 0.05, 0.14, -0.04], [90, 0, 0]);
  }
  k.build(g);
  const lever = new THREE.Group();
  lever.position.set(0.1, 0.05, 0.06);
  lever.userData.dynamic = true;
  lever.add(mesh(box(0.13, 0.01, 0.016), MAT.brass(), [0.065, 0, 0]));
  lever.add(mesh(cylG(0.014, 0.014, 0.012, 12), MAT.ebony(), [0.12, 0.012, 0]));
  g.add(lever);
  const rate = p.rate ?? 1;
  return { object: place(g, p, p.y ?? 0.78), focus: [0, 0.1, 0], update(t) { lever.rotation.z = -Math.max(0, Math.sin(t * 22 * rate) * Math.sin(t * 3.3 * rate + 1)) * 0.1; } };
};

// Typewriter (Underwood No. 5 silhouette). { y, paper: true, typing: rate (carriage creeps) }
PROPS.typewriter = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const blk = M("typeblack", { color: 0x141414, roughness: 0.2, metalness: 0.3, lineW: 0.7 });
  k.add(box(0.36, 0.08, 0.26, 0.015), blk, [0, 0.04, 0.02]);
  k.add(box(0.3, 0.12, 0.12, 0.02), blk, [0, 0.1, -0.08]);
  for (const sx of [-1, 1]) k.box(0.02, 0.14, 0.24, blk, [sx * 0.17, 0.09, -0.02]);
  // keyboard: four stepped rows of round keys
  const keyM = M("keys", { color: 0xd8d4c8, roughness: 0.4, lineW: 0.4 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) {
    k.add(cylG(0.009, 0.009, 0.006, 10), keyM, [-0.13 + c * 0.026 + r * 0.006, 0.085 + r * 0.014, 0.12 - r * 0.025]);
    k.add(cylG(0.002, 0.002, 0.02, 4), MAT.nickel(), [-0.13 + c * 0.026 + r * 0.006, 0.075 + r * 0.014, 0.12 - r * 0.025]);
  }
  k.box(0.2, 0.012, 0.02, keyM, [0, 0.07, 0.15]);
  // typebar basket
  k.add(cached("basket", () => new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20, 1, true, -Math.PI / 2, Math.PI)), blk, [0, 0.15, -0.02], [0, 0, 0]);
  k.build(g);
  // carriage (dynamic: creeps left as the typist types)
  const car = new THREE.Group();
  car.userData.dynamic = true;
  car.position.set(0, 0.2, -0.1);
  const ck = new Kit();
  ck.add(cylG(0.03, 0.03, 0.46, 16), blk, [0, 0, 0], [0, 0, 90]);
  for (const sx of [-1, 1]) ck.add(cylG(0.035, 0.035, 0.015, 14), blk, [sx * 0.24, 0, 0], [0, 0, 90]);
  ck.box(0.5, 0.02, 0.06, blk, [0, -0.02, -0.04]);
  ck.add(tube([[-0.25, 0.0, 0.02], [-0.3, 0.03, 0.05], [-0.33, 0.04, 0.09]], 0.006, 5), MAT.nickel(), [0, 0, 0]);
  if (p.paper !== false) ck.box(0.21, 0.24, 0.002, MAT.paper(), [0, 0.12, -0.02], [-12, 0, 0]);
  ck.build(car);
  g.add(car);
  const rate = p.typing ?? 0;
  return { object: place(g, p, p.y ?? 0.78), focus: [0, 0.2, 0], update(t) { if (rate) car.position.x = 0.12 - ((t * rate * 0.02) % 0.24); } };
};

// Telephone. { kind: "candlestick" (default) | "desk" (wooden box set) | "wall" (crank wall set) | "field" (leather-cased field set), y }
PROPS.phone = (p) => {
  const k = new Kit();
  const kind = p.kind || "candlestick";
  const bk = MAT.bakelite();
  if (kind === "candlestick") {
    k.add(lathe([[0.065, 0], [0.065, 0.015], [0.03, 0.03], [0.016, 0.05]], 18), bk, [0, 0, 0]);
    k.add(cylG(0.012, 0.014, 0.25, 10), bk, [0, 0.17, 0]);
    k.add(lathe([[0.012, 0.29], [0.035, 0.31], [0.04, 0.34], [0.02, 0.35]], 14), bk, [0, 0, 0.03]);
    k.add(cylG(0.018, 0.015, 0.035, 10), MAT.nickel(), [0, 0.3, 0.04], [70, 0, 0]);
    k.box(0.01, 0.04, 0.01, MAT.nickel(), [0.03, 0.24, 0]);
    k.add(lathe([[0.012, 0], [0.018, 0.04], [0.028, 0.09], [0.03, 0.1]], 12), bk, [0.045, 0.16, 0], [0, 0, 180]);
    k.add(tube([[0, 0.02, -0.03], [0.1, 0.0, -0.1], [0.05, 0.12, 0]], 0.004, 4), MAT.cloth(0x1a1410), [0, 0, 0]);
  } else if (kind === "wall") {
    k.box(0.22, 0.34, 0.12, MAT.oak(), [0, 0, 0]);
    k.add(cylG(0.03, 0.03, 0.05, 12), MAT.nickel(), [0.0, 0.1, 0.08], [90, 0, 0]);
    k.add(cylG(0.035, 0.02, 0.07, 12), bk, [0.0, 0.05, 0.1], [60, 0, 0]);
    k.add(tube([[0.11, -0.05, 0], [0.14, -0.05, 0], [0.14, -0.1, 0.02]], 0.006, 4), MAT.iron(), [0, 0, 0]);
    k.add(lathe([[0.015, 0], [0.03, 0.1]], 10), bk, [-0.14, 0.02, 0.05]);
    for (const sx of [-1, 1]) k.add(sphG(0.03, 10, 8), MAT.nickel(), [sx * 0.06, 0.2, 0.05]);
    return { object: place(k.build(), p, p.y ?? 1.5), focus: [0, 0, 0.06] };
  } else if (kind === "field") {
    k.add(box(0.26, 0.18, 0.1, 0.015), MAT.leather(0x4a3220), [0, 0.09, 0]);
    k.add(box(0.2, 0.05, 0.05, 0.01), MAT.bakelite(), [0, 0.2, 0]);
    k.add(tube([[-0.13, 0.12, 0], [-0.17, 0.12, 0], [-0.17, 0.05, 0.03]], 0.008, 5), MAT.iron(), [0, 0, 0]);
    k.box(0.03, 0.2, 0.012, MAT.leather(0x3a2415), [0.1, 0.14, 0.055]);
  } else {
    k.box(0.2, 0.12, 0.22, MAT.walnut(), [0, 0.06, 0]);
    k.add(torG(0.06, 0.012, 6, 16, Math.PI), bk, [0, 0.16, 0], [0, 0, 0]);
    k.add(cylG(0.012, 0.012, 0.2, 8), bk, [0, 0.19, 0], [0, 0, 90]);
  }
  return { object: place(k.build(), p, p.y ?? 0.78), focus: [0, 0.2, 0] };
};

// Clock whose hands show real time (hh:mm) advancing with t.
// { kind: "wall" (default: round dial) | "mantel" | "longcase" | "station", time: "10:59", rate, r, y, face }
PROPS.clock = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "wall";
  const r = p.r ?? (kind === "longcase" ? 0.15 : kind === "mantel" ? 0.09 : kind === "station" ? 0.4 : 0.22);
  let dialY = 0, dialZ = 0.032;
  if (kind === "wall" || kind === "station") {
    k.add(cylG(r + 0.03, r + 0.03, 0.06, 32), kind === "station" ? MAT.iron() : MAT.walnut(), [0, 0, 0], [90, 0, 0]);
    k.add(torG(r + 0.02, 0.012, 6, 32), MAT.brass(), [0, 0, 0.03]);
  } else if (kind === "mantel") {
    k.add(box(0.34, 0.3, 0.14, 0.01), MAT.ebony(), [0, 0.15, 0]);
    k.add(cached("mantelarch", () => new THREE.CylinderGeometry(0.17, 0.17, 0.14, 20, 1, false, -Math.PI / 2, Math.PI)), MAT.ebony(), [0, 0.3, 0], [90, 0, 90]);
    k.box(0.38, 0.03, 0.17, MAT.gilt(), [0, 0.015, 0]);
    for (const sx of [-1, 1]) k.add(sphG(0.02, 8, 6), MAT.gilt(), [sx * 0.15, 0.0, 0.06]);
    k.add(torG(r + 0.01, 0.008, 6, 24), MAT.gilt(), [0, 0.2, 0.072]);
    dialY = 0.2; dialZ = 0.072;
  } else if (kind === "longcase") {
    const wd = MAT.mahogany();
    k.box(0.5, 0.3, 0.3, wd, [0, 0.15, 0]);
    k.box(0.36, 1.2, 0.24, wd, [0, 0.9, 0]);
    k.box(0.44, 0.52, 0.28, wd, [0, 1.76, 0]);
    k.box(0.5, 0.06, 0.32, wd, [0, 2.05, 0]);
    k.add(cached("lcarch", () => new THREE.CylinderGeometry(0.22, 0.22, 0.28, 18, 1, false, -Math.PI / 2, Math.PI)), wd, [0, 2.08, 0], [90, 0, 90]);
    for (const sx of [-1, 1]) k.add(cylG(0.02, 0.02, 0.5, 8), MAT.gilt(), [sx * 0.2, 1.76, 0.14]);
    k.frame(0.16, 0.7, 0.03, 0.02, MAT.gilt(), [0, 0.95, 0.125]);
    k.box(0.12, 0.64, 0.005, M("clockglass", { color: 0x141a1c, roughness: 0.1 }), [0, 0.95, 0.12]);
    dialY = 1.78; dialZ = 0.142;
  }
  const faceTex = textTexture("clockface", (c, w, h) => {
    c.fillStyle = "#e8dfc6"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#1a1612"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "600 34px 'IM Fell English', Georgia, serif";
    const R = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    R.forEach((s, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; c.fillText(s, w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * h * 0.38); });
    c.strokeStyle = "#1a1612"; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2); c.stroke();
  }, 256, 256);
  k.add(cached("clockdisc" + r, () => new THREE.CircleGeometry(r, 40)), texMat("clockface", faceTex, { hatch: 0.4, lineW: 0.4 }), [0, dialY, dialZ]);
  k.build(g);
  const hm = MAT.iron();
  const hour = new THREE.Group(), min = new THREE.Group();
  hour.add(mesh(box(r * 0.07, r * 0.55, 0.004), hm, [0, r * 0.27, 0]));
  min.add(mesh(box(r * 0.045, r * 0.82, 0.004), hm, [0, r * 0.41, 0]));
  hour.position.set(0, dialY, dialZ + 0.004); min.position.set(0, dialY, dialZ + 0.008);
  hour.userData.dynamic = min.userData.dynamic = true;
  g.add(hour, min);
  let pend = null;
  if (kind === "longcase") { pend = new THREE.Group(); pend.userData.dynamic = true; pend.position.set(0, 1.3, 0.11); pend.add(mesh(box(0.008, 0.5, 0.004), MAT.brass(), [0, -0.25, 0])); pend.add(mesh(cylG(0.05, 0.05, 0.01, 16), MAT.brass(), [0, -0.52, 0], [90, 0, 0])); g.add(pend); }
  const [H, Mi] = (p.time || "10:59").split(":").map(Number);
  const rate = p.rate ?? 1; // clock minutes per second of film
  const floorY = kind === "longcase" || kind === "mantel" ? 0 : 2.2;
  const [x, ay, z] = at3(p, p.y ?? floorY);
  g.position.set(x, p.at && p.at.length > 2 ? ay : (p.y ?? floorY), z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return {
    object: g, focus: [0, dialY, 0.05],
    update(t) {
      const mins = H * 60 + Mi + t * rate;
      min.rotation.z = -((mins % 60) / 60) * Math.PI * 2;
      hour.rotation.z = -((mins / 60) % 12 / 12) * Math.PI * 2;
      if (pend) pend.rotation.z = Math.sin(t * Math.PI) * 0.08;
    },
  };
};

// Map table: a table with a staff map spread on it, pins, ruler and pencil.
// { w, d, kind (table kind), map (wallMapTex kind: europe | balkans | front | sea | desert | generic), seed,
//   mapTexture (a THREE texture to use instead), dressing: false (no pins/ruler) }
PROPS.maptable = (p, ctx) => {
  const g = new THREE.Group();
  const w = p.w ?? 2.6, d = p.d ?? 1.6;
  const t = PROPS.table({ w, d, h: 0.9, kind: p.kind || "plain" }).object;
  g.add(t);
  const tex = p.mapTexture || wallMapTex(p.map || "front", p.seed ?? 5);
  const sheet = mesh(new THREE.PlaneGeometry(w - 0.1, d - 0.1), inkMaterial({ color: 0xffffff, map: tex, roughness: 0.9, hatch: 0.4, lineW: 0.4 }), [0, 0.902, 0], [-90, 0, 0]);
  g.add(sheet);
  if (p.dressing !== false) {
    const k = new Kit();
    const r = rng(p.seed ?? 5);
    for (let i = 0; i < 6; i++) k.add(cylG(0.01, 0.01, 0.03, 8), i % 2 ? M("pinred", { color: 0x8a1a14 }) : M("pinblue", { color: 0x1c2a5a }), [(r() - 0.5) * (w - 0.4), 0.915, (r() - 0.5) * (d - 0.4)]);
    k.box(0.3, 0.004, 0.03, M("ruler", { color: 0xb8a070, roughness: 0.6 }), [w * 0.3, 0.905, d * 0.3], [0, 30, 0]);
    k.add(cylG(0.004, 0.004, 0.16, 6), M("pencil", { color: 0x8a1a14 }), [-w * 0.25, 0.906, d * 0.25], [0, 60, 90]);
    k.build(g);
  }
  return { object: place(g, p), focus: [0, 0.9, 0], sheet };
};

// A hanging drape with folds. { w, h, color, folds, y, face, at }
PROPS.curtain = (p) => {
  const w = p.w ?? 1.2, h = p.h ?? 3.2;
  const folds = p.folds ?? Math.max(3, Math.round(w * 9));
  const geo = cached("curtain" + w + "|" + h + "|" + folds, () => {
    const g = new THREE.PlaneGeometry(w, h, folds * 4, 6);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const u = (x / w + 0.5) * folds * Math.PI * 2;
      pos.setZ(i, Math.sin(u) * 0.05 * (1 + 0.3 * (0.5 - y / h)));
    }
    g.computeVertexNormals();
    return g;
  });
  const m = mesh(geo, M("curtain" + (p.color ?? 0x5a1418), { color: p.color ?? 0x5a1418, side: THREE.DoubleSide, roughness: 0.95, lineW: 0.8 }), [0, 0, 0]);
  const g = new THREE.Group(); g.add(m);
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? h / 2, z);
  g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};

// Crates and boxes. { kind: "crate" (default) | "ammo" (rope handles) | "shell" | "tea", size, stencil: text, seed }
PROPS.crate = (p) => {
  const k = new Kit();
  const s = p.size ?? 0.6;
  const kind = p.kind || "crate";
  const w = s, h = kind === "ammo" ? s * 0.45 : s * 0.7, d = kind === "ammo" ? s * 0.5 : s * 0.8;
  const wood = M("crate", { color: 0x6a5234, pattern: "planks", patScale: 4, roughness: 0.9 });
  k.box(w, h, d, wood, [0, h / 2, 0]);
  const bat = M("cratebatten", { color: 0x5a442a, roughness: 0.9 });
  for (const sx of [-1, 1]) { k.box(0.05, h + 0.004, d + 0.02, bat, [sx * (w / 2 - 0.03), h / 2, 0]); }
  k.box(w + 0.012, 0.04, 0.04, bat, [0, h - 0.02, d / 2]);
  k.box(w + 0.012, 0.04, 0.04, bat, [0, 0.02, d / 2]);
  if (kind === "ammo") for (const sx of [-1, 1]) k.add(torG(0.04, 0.008, 4, 10, Math.PI), MAT.canvas(0x8a7a5a), [sx * (w / 2 + 0.01), h * 0.6, 0], [0, 90, 180]);
  if (p.stencil) k.add(cached("stplane" + w, () => new THREE.PlaneGeometry(w * 0.8, w * 0.4)), texMat("stencil" + p.stencil, stencilTex(p.stencil), { transparent: true, roughness: 0.9, lineW: 0.1 }), [0, h * 0.5, d / 2 + 0.003]);
  return { object: place(k.build(), p) };
};

// Steamer trunk / valise. { kind: "trunk" (default) | "domed" | "valise" | "dispatch" (dispatch box), w, open, color }
PROPS.trunk = (p) => {
  const k = new Kit();
  const kind = p.kind || "trunk";
  const skin = kind === "dispatch" ? MAT.leather(p.color ?? 0x5a1a14) : kind === "valise" ? MAT.leather(p.color ?? 0x4a3020) : M("trunkcanvas" + (p.color ?? 0x3a3a2a), { color: p.color ?? 0x3a3a2a, roughness: 0.8 });
  const w = p.w ?? (kind === "valise" ? 0.6 : kind === "dispatch" ? 0.45 : 0.95), h = kind === "valise" ? 0.4 : kind === "dispatch" ? 0.14 : 0.55, d = kind === "valise" ? 0.18 : kind === "dispatch" ? 0.3 : 0.55;
  const slat = MAT.oak();
  k.add(box(w, h * 0.72, d, 0.01), skin, [0, h * 0.36, 0]);
  const open = clamp(p.open ?? 0);
  k.push([0, h * 0.72, -d / 2], [-open * 105, 0, 0]);
  if (kind === "domed") k.add(cached("dome" + w + "|" + d, () => { const g = new THREE.CylinderGeometry(d / 2, d / 2, w, 16, 1, false, 0, Math.PI); g.scale(0.5, 1, 1); return g; }), skin, [0, 0, d / 2], [0, 0, 90]);
  else k.add(box(w, h * 0.28, d, 0.01), skin, [0, h * 0.14, d / 2]);
  k.pop();
  if (kind === "trunk" || kind === "domed") {
    for (const x of [-w * 0.3, w * 0.3]) k.box(0.05, h * 0.72 + 0.004, d + 0.012, M("strap", { color: 0x5a3a20, roughness: 0.6 }), [x, h * 0.36, 0]);
    for (const y of [0.03, h * 0.7]) k.box(w + 0.01, 0.03, d + 0.01, slat, [0, y, 0]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.05, 0.05, 0.05, MAT.brass(), [sx * (w / 2 - 0.02), 0.025, sz * (d / 2 - 0.02)]);
    k.box(0.06, 0.07, 0.02, MAT.brass(), [0, h * 0.68, d / 2 + 0.01]);
    for (const sx of [-1, 1]) k.box(0.02, 0.03, 0.1, M("strap", {}), [sx * (w / 2 + 0.01), h * 0.5, 0]);
  } else if (kind === "valise") {
    k.add(torG(0.05, 0.01, 4, 12, Math.PI), MAT.leather(0x2a1a10), [0, h, 0]);
    for (const sx of [-1, 1]) k.box(0.02, 0.03, 0.015, MAT.brass(), [sx * w * 0.3, h * 0.72, d / 2 + 0.005]);
  } else {
    k.box(0.06, 0.02, 0.01, MAT.brass(), [0, h * 0.7, d / 2 + 0.005]);
    k.add(cached("crown", () => new THREE.CircleGeometry(0.04, 12)), MAT.gilt(), [0, h + 0.001, 0.0], [-90, 0, 0]);
  }
  return { object: place(k.build(), p, p.y ?? 0) };
};

// Samovar. { y, steam }
PROPS.samovar = (p) => {
  const k = new Kit();
  const m = MAT.brass();
  k.add(lathe([[0.1, 0], [0.12, 0.02], [0.05, 0.06], [0.05, 0.1], [0.13, 0.13], [0.16, 0.22], [0.165, 0.34], [0.14, 0.4], [0.06, 0.42], [0.06, 0.46], [0.03, 0.47]], 24), m, [0, 0, 0]);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; k.add(sphG(0.025), m, [Math.cos(a) * 0.08, 0.01, Math.sin(a) * 0.08]); }
  for (const sx of [-1, 1]) k.add(torG(0.05, 0.01, 5, 12, Math.PI), MAT.ebony(), [sx * 0.18, 0.34, 0], [0, 90, sx * 90]);
  k.add(tube([[0, 0.18, 0.16], [0, 0.17, 0.22], [0, 0.13, 0.24]], 0.012, 6), m, [0, 0, 0]);
  k.add(lathe([[0.05, 0.47], [0.07, 0.5], [0.07, 0.56], [0.03, 0.6], [0.02, 0.62]], 16), MAT.porcelain(), [0, 0, 0]);
  return { object: place(k.build(), p, p.y ?? 0.78), focus: [0, 0.3, 0] };
};

// Coat stand with hats and coats. { coats: 0..3, hats: 0..3, color }
PROPS.coatstand = (p) => {
  const k = new Kit();
  const bw = MAT.ebony();
  k.add(cylG(0.02, 0.025, 1.85, 8), bw, [0, 0.925, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    k.add(tube([[0, 0.35, 0], [Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2], [Math.cos(a) * 0.3, 0.0, Math.sin(a) * 0.3]], 0.014, 5), bw, [0, 0, 0]);
    k.add(tube([[0, 1.7, 0], [Math.cos(a + 0.4) * 0.14, 1.72, Math.sin(a + 0.4) * 0.14], [Math.cos(a + 0.4) * 0.18, 1.82, Math.sin(a + 0.4) * 0.18]], 0.012, 5), bw, [0, 0, 0]);
  }
  k.add(sphG(0.035, 8, 6), bw, [0, 1.87, 0]);
  const coats = p.coats ?? 1;
  for (let i = 0; i < coats; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    k.add(cached("coatlump", () => { const g = lathe([[0.02, 0.95], [0.16, 0.9], [0.2, 0.7], [0.22, 0.35], [0.24, 0.0]], 12, 1, 0.55); return g; }), MAT.cloth([0x2a2a2e, 0x4a4436, 0x3a3226][i % 3]), [Math.cos(a) * 0.1, 0.8, Math.sin(a) * 0.1], [0, -a / DEG + 90, 0]);
  }
  for (let i = 0; i < (p.hats ?? 1); i++) {
    const a = (i / 4) * Math.PI * 2 + 2.0;
    k.add(lathe([[0.0, 0.14], [0.08, 0.14], [0.085, 0.02], [0.14, 0.01], [0.14, 0.0], [0.0, 0.0]], 18), MAT.cloth(0x141414), [Math.cos(a) * 0.17, 1.8, Math.sin(a) * 0.17], [0, 0, 20]);
  }
  return { object: place(k.build(), p) };
};

// Iron stove with a flue pipe. { kind: "iron" (pot-belly) | "tiled" (Kachelofen) | "range", lit, pipe (height), power, color }
PROPS.stove = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "iron";
  const ir = M("stoveiron", { color: 0x1c1c1c, roughness: 0.5, metalness: 0.4 });
  let glowAt = [0, 0.3, 0.2], light = null;
  if (kind === "tiled") {
    const tile = M("stovetile" + (p.color ?? 0x7a8a78), { color: p.color ?? 0x7a8a78, roughness: 0.2, pattern: "tiles", patScale: 4.5 });
    k.box(1.0, 0.2, 0.75, tile, [0, 0.1, 0]);
    k.box(0.92, 1.5, 0.66, tile, [0, 0.95, 0]);
    k.box(1.0, 0.1, 0.74, tile, [0, 1.75, 0]);
    k.box(0.84, 0.6, 0.58, tile, [0, 2.1, 0]);
    k.box(0.94, 0.12, 0.68, tile, [0, 2.46, 0]);
    k.add(sphG(0.12, 12, 8), tile, [0, 2.56, 0], [0, 0, 0], [1.6, 0.6, 1.2]);
    k.box(0.3, 0.26, 0.03, MAT.brass(), [0, 0.5, 0.345]);
    glowAt = [0, 0.5, 0.36];
  } else if (kind === "range") {
    k.box(1.1, 0.8, 0.6, ir, [0, 0.4, 0]);
    k.box(1.14, 0.04, 0.64, MAT.steel(), [0, 0.82, 0]);
    for (const x of [-0.25, 0.25]) k.add(cylG(0.1, 0.1, 0.02, 16), MAT.steel(), [x, 0.84, 0]);
    k.box(0.3, 0.25, 0.02, ir, [-0.25, 0.4, 0.31]);
    glowAt = [-0.25, 0.4, 0.33];
    k.add(cylG(0.07, 0.07, p.pipe ?? 1.6, 12), ir, [0.4, 0.82 + (p.pipe ?? 1.6) / 2, -0.2]);
  } else {
    k.add(lathe([[0.18, 0.1], [0.24, 0.2], [0.27, 0.4], [0.24, 0.62], [0.18, 0.7], [0.19, 0.74], [0.12, 0.8]], 20), ir, [0, 0, 0]);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.add(cabriole(0.12, 0.8), ir, [Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16], [0, 90 - a / DEG, 0]); }
    k.add(torG(0.255, 0.015, 5, 24), MAT.steel(), [0, 0.4, 0], [90, 0, 0]);
    k.box(0.16, 0.12, 0.04, ir, [0, 0.35, 0.25]);
    const ph = p.pipe ?? 1.8;
    k.add(cylG(0.065, 0.065, ph, 12), ir, [0, 0.8 + ph / 2, 0]);
    glowAt = [0, 0.33, 0.27];
  }
  k.build(g);
  if (p.lit !== false) {
    const gl = mesh(new THREE.PlaneGeometry(kind === "tiled" ? 0.22 : 0.12, kind === "tiled" ? 0.14 : 0.07), glowMaterial(0xff7a30, 4), glowAt);
    gl.castShadow = false; gl.layers.set(1); g.add(gl);
    light = new THREE.PointLight(0xff8a40, p.power ?? 1.8, p.range ?? 4, 2);
    light.position.set(glowAt[0], glowAt[1], glowAt[2] + 0.15);
    g.add(light);
  }
  const base = p.power ?? 1.8;
  return { object: place(g, p), light, update(t) { if (light) light.intensity = base * (0.8 + 0.2 * noise1(t * 6)); } };
};

// Cast-iron column radiator. { w, h, y, face }
PROPS.radiator = (p) => {
  const k = new Kit();
  const w = p.w ?? 1.0, h = p.h ?? 0.75;
  const m = M("radiator", { color: 0x4a4a44, roughness: 0.5, metalness: 0.3, lineW: 0.6 });
  const n = Math.max(4, Math.round(w / 0.065));
  for (let i = 0; i < n; i++) k.add(box(0.05, h - 0.1, 0.16, 0.02), m, [-w / 2 + (i + 0.5) * (w / n), 0.1 + (h - 0.1) / 2, 0]);
  k.box(w, 0.04, 0.1, m, [0, h - 0.05, 0]); k.box(w, 0.04, 0.1, m, [0, 0.15, 0]);
  for (const sx of [-1, 1]) k.box(0.05, 0.1, 0.1, m, [sx * (w / 2 - 0.05), 0.05, 0]);
  return { object: place(k.build(), p) };
};

// Beds. { kind: "iron" (hospital) | "camp" (narrow iron camp bed) | "bunk" (two-tier timber and chicken wire) |
//   "straw" (palliasse on the floor) | "stretcher", occupied (a figure under the blanket), blanket colour, w, seed }
PROPS.bed = (p) => {
  const k = new Kit();
  const kind = p.kind || "iron";
  const blanket = MAT.blanket(p.blanket ?? 0x4e4a40);
  const iron = M("bediron" + (kind === "camp" ? "b" : "w"), { color: kind === "camp" ? 0x1e1e1e : 0xb8b4a8, roughness: 0.4, metalness: 0.3, lineW: 0.6 });
  const L = kind === "stretcher" ? 2.2 : 1.95, W = p.w ?? (kind === "camp" ? 0.75 : kind === "straw" ? 0.8 : 0.9);
  let top = 0.55;
  if (kind === "straw") {
    k.add(box(W, 0.14, L, 0.05), MAT.canvas(0x8a7a54), [0, 0.07, 0]); top = 0.14;
  } else if (kind === "stretcher") {
    for (const sx of [-1, 1]) k.add(cylG(0.02, 0.02, L, 8), MAT.pine(), [sx * 0.28, 0.12, 0], [90, 0, 0]);
    k.box(0.56, 0.01, L - 0.5, MAT.canvas(0x6a6048), [0, 0.12, 0]);
    for (const z of [-0.8, 0.8]) for (const sx of [-1, 1]) k.box(0.03, 0.12, 0.03, MAT.iron(), [sx * 0.28, 0.06, z]);
    top = 0.13;
  } else if (kind === "bunk") {
    const pine = MAT.pine();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.08, 1.7, 0.08, pine, [sx * (W / 2), 0.85, sz * (L / 2)]);
    for (const y of [0.4, 1.3]) {
      for (const sx of [-1, 1]) k.box(0.06, 0.1, L, pine, [sx * W / 2, y, 0]);
      for (const sz of [-1, 1]) k.box(W, 0.1, 0.06, pine, [0, y, sz * L / 2]);
      k.box(W - 0.06, 0.004, L - 0.06, M("chickenwire", { color: 0x5a5a54, roughness: 0.6, pattern: "tiles", patScale: 12, lineW: 0.3 }), [0, y - 0.02, 0]);
      k.add(box(W - 0.14, 0.12, L - 0.3, 0.05), blanket, [0, y + 0.03, 0.05]);
    }
    top = 1.36;
  } else {
    // iron bedstead: tubular head and foot rails with vertical bars
    for (const sz of [-1, 1]) {
      const hh = sz < 0 ? 1.1 : 0.85;
      for (const sx of [-1, 1]) k.add(cylG(0.018, 0.018, hh, 8), iron, [sx * W / 2, hh / 2, sz * L / 2]);
      k.add(cylG(0.014, 0.014, W, 8), iron, [0, hh - 0.03, sz * L / 2], [0, 0, 90]);
      k.add(cylG(0.012, 0.012, W, 8), iron, [0, 0.42, sz * L / 2], [0, 0, 90]);
      for (let i = 1; i < 6; i++) k.add(cylG(0.008, 0.008, hh - 0.45, 6), iron, [-W / 2 + (i * W) / 6, 0.42 + (hh - 0.45) / 2, sz * L / 2]);
    }
    for (const sx of [-1, 1]) k.box(0.03, 0.04, L, iron, [sx * W / 2, 0.42, 0]);
    k.add(box(W - 0.04, 0.14, L - 0.06, 0.05), MAT.linen(), [0, 0.5, 0]);
    top = 0.57;
  }
  if (kind !== "bunk") {
    // pillow, sheet turn-down and blanket
    k.add(box(W * 0.7, 0.1, 0.32, 0.05), MAT.linen(), [0, top + 0.04, -L / 2 + 0.25]);
    k.add(box(W + (kind === "straw" ? 0 : 0.06), 0.05, L * 0.66, 0.025), blanket, [0, top + 0.02, L * 0.15]);
    if (kind !== "straw" && kind !== "stretcher") for (const sx of [-1, 1]) k.box(0.02, 0.22, L * 0.66, blanket, [sx * (W / 2 + 0.03), top - 0.09, L * 0.15]);
    k.box(W + 0.07, 0.052, 0.12, MAT.linen(), [0, top + 0.022, L * 0.15 - L * 0.33 + 0.06]);
    if (p.occupied) {
      // a body under the blanket and a head on the pillow
      k.add(cached("bodylump", () => ellipsoid(0.2, 0.1, 0.8, 12, 8)), blanket, [0, top + 0.08, L * 0.12]);
      k.add(cached("footlump", () => ellipsoid(0.16, 0.08, 0.2, 10, 6)), blanket, [0, top + 0.07, L * 0.42]);
      k.add(cached("headlump", () => ellipsoid(0.08, 0.1, 0.11, 12, 8)), M("sickskin", { color: 0x9a8270, roughness: 0.8 }), [0, top + 0.13, -L / 2 + 0.3]);
    } else if (p.coat) k.add(box(0.5, 0.08, 0.7, 0.03), MAT.cloth(0x5a5238), [0, top + 0.05, L * 0.1]);
  }
  return { object: place(k.build(), p) };
};

// Folding screen (hospital, dressing). { panels, h, color }
PROPS.screen = (p) => {
  const k = new Kit();
  const n = p.panels ?? 3, h = p.h ?? 1.7, pw = 0.55;
  const cl = M("screencloth" + (p.color ?? 0xd8d2c0), { color: p.color ?? 0xd8d2c0, roughness: 1, side: THREE.DoubleSide, lineW: 0.6 });
  for (let i = 0; i < n; i++) {
    const a = i % 2 ? 25 : -25;
    const x = (i - (n - 1) / 2) * pw * 0.92;
    k.push([x, 0, i % 2 ? -0.1 : 0], [0, a, 0]);
    k.frame(pw, h, 0.03, 0.03, MAT.walnut(), [0, h / 2 + 0.05, 0]);
    k.box(pw - 0.06, h - 0.06, 0.005, cl, [0, h / 2 + 0.05, 0]);
    for (const sx of [-1, 1]) k.box(0.03, 0.05, 0.03, MAT.walnut(), [sx * (pw / 2 - 0.015), 0.025, 0]);
    k.pop();
  }
  return { object: place(k.build(), p) };
};

// Washstand with basin and jug / or a basin on a table. { kind: "stand" | "basin", y }
PROPS.basin = (p) => {
  const k = new Kit();
  let y = p.y ?? 0;
  if ((p.kind || "stand") === "stand") {
    k.box(0.7, 0.03, 0.45, MAT.marble(0xd0cabe), [0, 0.78, 0]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(legTurned(0.765, 0.02), MAT.walnut(), [sx * 0.31, 0, sz * 0.19]);
    k.box(0.64, 0.02, 0.4, MAT.walnut(), [0, 0.2, 0]);
    y = 0.795;
  }
  k.add(lathe([[0.0, 0], [0.09, 0.0], [0.17, 0.08], [0.19, 0.1]], 22), MAT.porcelain(), [0, y, 0]);
  k.add(lathe([[0.06, 0], [0.08, 0.05], [0.09, 0.14], [0.06, 0.22], [0.05, 0.28], [0.065, 0.3]], 16), MAT.porcelain(), [0.1, y + 0.09, 0.02]);
  return { object: place(k.build(), p, 0) };
};

// Bottles, glasses and a tray. { n, kind: "wine" | "tea" (tea glasses on saucers) | "water" (jug and glasses), y, seed }
PROPS.bottles = (p) => {
  const k = new Kit();
  const r = rng(p.seed ?? 9);
  const kind = p.kind || "wine";
  const n = p.n ?? 4;
  if (kind === "tea") {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.1, z = (r() - 0.5) * 0.08;
      k.add(cylG(0.04, 0.04, 0.006, 14), MAT.porcelain(), [x, 0.003, z]);
      k.add(lathe([[0.018, 0.006], [0.022, 0.04], [0.02, 0.07], [0.024, 0.1]], 12), M("teaglass", { color: 0x6a3a1a, roughness: 0.05, metalness: 0.2, lineW: 0.4 }), [x, 0, z]);
    }
  } else if (kind === "water") {
    k.add(lathe([[0.05, 0], [0.07, 0.08], [0.06, 0.18], [0.04, 0.24], [0.05, 0.26]], 16), MAT.glass(), [0, 0, 0]);
    for (let i = 0; i < n - 1; i++) k.add(lathe([[0.025, 0], [0.03, 0.1]], 12), MAT.glass(), [0.12 + i * 0.08, 0, (r() - 0.5) * 0.1]);
  } else {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.09 + (r() - 0.5) * 0.02, z = (r() - 0.5) * 0.1;
      const c = [0x1a2a1a, 0x2a1a10, 0x141c20][Math.floor(r() * 3)];
      k.add(lathe([[0.035, 0], [0.036, 0.2], [0.014, 0.26], [0.013, 0.31]], 12), M("bottle" + c, { color: c, roughness: 0.1, metalness: 0.1, lineW: 0.6 }), [x, 0, z]);
    }
    k.add(lathe([[0.02, 0], [0.03, 0.0], [0.004, 0.02], [0.004, 0.09], [0.035, 0.13], [0.04, 0.17]], 12), MAT.glass(), [0.2, 0, 0.05]);
  }
  return { object: place(k.build(), p, p.y ?? 0.78) };
};

// Counter / bar. { kind: "bar" (café zinc bar with shelves of bottles) | "office" (post/telegraph counter with a grille) | "plain", w, face }
PROPS.counter = (p) => {
  const k = new Kit();
  const kind = p.kind || "plain";
  const w = p.w ?? 3, h = 1.05, d = 0.6;
  const wood = kind === "bar" ? MAT.mahogany() : MAT.oak();
  k.box(w, h - 0.05, d, wood, [0, (h - 0.05) / 2, 0]);
  k.box(w + 0.06, 0.05, d + 0.1, kind === "bar" ? M("zinc", { color: 0x8a8c88, roughness: 0.25, metalness: 0.8 }) : wood, [0, h - 0.025, 0.02]);
  const np = Math.max(2, Math.round(w / 0.7));
  for (let i = 0; i < np; i++) panelXY(k, w / np - 0.08, h - 0.3, wood, -w / 2 + (i + 0.5) * (w / np), (h - 0.05) / 2, d / 2, 0.04);
  k.box(w, 0.1, 0.04, wood, [0, 0.05, d / 2 + 0.02]);
  if (kind === "bar") {
    k.add(cylG(0.02, 0.02, w, 8), MAT.brass(), [0, 0.18, d / 2 + 0.12], [0, 0, 90]);
    const r = rng(p.seed ?? 6);
    // back shelves with bottles against the wall behind the barman
    const bz = -d / 2 - 0.9;
    k.box(w, 2.2, 0.04, wood, [0, 1.1, bz - 0.2]);
    for (let j = 0; j < 3; j++) {
      const y = 1.1 + j * 0.38;
      k.box(w - 0.1, 0.03, 0.25, wood, [0, y, bz - 0.06]);
      for (let x = -w / 2 + 0.12; x < w / 2 - 0.1; x += 0.09 + r() * 0.05) { const c = [0x1a2a1a, 0x3a1a10, 0x2a2418, 0x5a4a2a][Math.floor(r() * 4)]; k.add(lathe([[0.03, 0], [0.032, 0.18], [0.012, 0.24], [0.011, 0.28]], 10), M("bottle" + c, { color: c, roughness: 0.1, metalness: 0.1, lineW: 0.6 }), [x, y + 0.015, bz - 0.06]); }
    }
    k.box(w, 0.9, 0.5, wood, [0, 0.45, bz - 0.0]);
    k.box(w * 0.5, 0.7, 0.012, M("mirrorglass", { color: 0x5a6468, roughness: 0.04, metalness: 0.95 }), [0, 2.35, bz - 0.17]);
  } else if (kind === "office") {
    // brass grille with a window over the counter
    const gh = 0.7;
    for (let x = -w / 2 + 0.05; x <= w / 2 - 0.04; x += 0.06) if (Math.abs(x) > 0.25) k.add(cylG(0.005, 0.005, gh, 5), MAT.brass(), [x, h + gh / 2, 0]);
    k.box(w, 0.04, 0.04, MAT.brass(), [0, h + gh, 0]);
    k.frame(0.5, 0.4, 0.03, 0.03, MAT.brass(), [0, h + 0.2, 0]);
    k.box(w, 0.25, 0.04, wood, [0, h + gh + 0.12, 0]);
  }
  return { object: place(k.build(), p), focus: [0, h, 0] };
};

// Hunting trophies (antlers on shields) for a wall. { n, y, face, at }
PROPS.antlers = (p) => {
  const k = new Kit();
  const bone = M("antler", { color: 0xb8a88a, roughness: 0.6, lineW: 0.6 });
  for (const sx of [-1, 1]) {
    const pts = [[0, 0, 0.05], [sx * 0.12, 0.12, 0.1], [sx * 0.22, 0.32, 0.12], [sx * 0.26, 0.55, 0.1]];
    k.add(tube(pts, 0.018, 6, false, (u) => 1 - u * 0.6), bone, [0, 0, 0]);
    for (const [u, len] of [[0.35, 0.18], [0.6, 0.14], [0.85, 0.12]]) {
      const c = catmull(pts, u);
      k.add(tube([c, [c[0] + sx * 0.02, c[1] + len, c[2] + 0.06]], 0.011, 5, false, (v) => 1 - v * 0.7), bone, [0, 0, 0]);
    }
  }
  k.add(cached("trophyshield", () => { const s = new THREE.Shape(); s.moveTo(-0.12, 0.1); s.lineTo(0.12, 0.1); s.lineTo(0.14, -0.05); s.quadraticCurveTo(0, -0.22, -0.14, -0.05); s.lineTo(-0.12, 0.1); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); }), MAT.walnut(), [0, -0.02, 0]);
  k.add(ellipsoid(0.05, 0.035, 0.04, 10, 8), bone, [0, 0.0, 0.05]);
  const g = k.build();
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.6, z); g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};

// Russian icon corner (icon + red lamp), crucifix, or Ottoman calligraphy roundel on a wall.
// { kind: "icon" | "crucifix" | "levha", seed, y, face, w }
PROPS.icon = (p) => {
  const g = new THREE.Group();
  const k = new Kit();
  const kind = p.kind || "icon";
  if (kind === "icon") {
    k.box(0.36, 0.46, 0.03, MAT.gilt(), [0, 0, 0.015]);
    k.add(cached("pplane0.3|0.4", () => new THREE.PlaneGeometry(0.3, 0.4)), texMat("icon" + (p.seed ?? 1), iconTex(p.seed ?? 1), { roughness: 0.5, hatch: 0.5 }), [0, 0, 0.031]);
    k.box(0.12, 0.012, 0.1, MAT.brass(), [0, -0.35, 0.06]);
    k.add(lathe([[0.0, 0], [0.035, 0.02], [0.04, 0.06], [0.03, 0.08]], 12), M("iconlamp", { color: 0x6a1010, roughness: 0.1 }), [0, -0.34, 0.07]);
    const f = flame(g, 0, -0.26, 0.07, 0.7, 0xff8a50, 10);
    const l = new THREE.PointLight(0xff6a40, p.power ?? 0.4, 2, 2); l.position.set(0, -0.2, 0.15); g.add(l);
  } else if (kind === "crucifix") {
    k.box(0.05, 0.6, 0.03, MAT.ebony(), [0, 0, 0.015]);
    k.box(0.34, 0.05, 0.03, MAT.ebony(), [0, 0.12, 0.015]);
    k.add(ellipsoid(0.02, 0.14, 0.015, 8, 6), MAT.gilt(), [0, 0.02, 0.04]);
    k.box(0.28, 0.02, 0.015, MAT.gilt(), [0, 0.12, 0.04]);
  } else {
    const w = p.w ?? 1.2;
    k.add(cached("disc" + w, () => new THREE.CircleGeometry(w / 2, 48)), texMat("levha" + (p.seed ?? 1), calligraphyTex(p.seed ?? 1), { roughness: 0.5, hatch: 0.5, lineW: 0.3 }), [0, 0, 0.03]);
    k.add(torG(w / 2, 0.03, 8, 48), MAT.gilt(), [0, 0, 0.03]);
  }
  k.build(g);
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 2.0, z); g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};

// Blackboard on an easel or a wall. { text, w, easel, y, face }
PROPS.blackboard = (p) => {
  const k = new Kit();
  const w = p.w ?? 1.8, h = w * 0.5;
  k.frame(w + 0.08, h + 0.08, 0.05, 0.04, MAT.oak(), [0, 0, 0.02]);
  k.add(cached("pplane" + w + "|" + h, () => new THREE.PlaneGeometry(w, h)), texMat("bb" + (p.text || ""), blackboardTex(p.text || ""), { roughness: 0.9, hatch: 0.4, lineW: 0.3 }), [0, 0, 0.012]);
  k.box(w, 0.03, 0.08, MAT.oak(), [0, -h / 2 - 0.04, 0.05]);
  if (p.easel) for (const sx of [-1, 1]) k.box(0.05, 2.0, 0.05, MAT.oak(), [sx * w * 0.4, -h / 2 + 0.2, -0.05], [6, 0, 0]);
  const g = k.build();
  const [x, , z] = at3(p);
  g.position.set(x, p.y ?? 1.5, z); g.rotation.y = (p.face ?? 0) * DEG;
  return { object: g };
};

// Nargile (water pipe). { y }
PROPS.nargile = (p) => {
  const k = new Kit();
  k.add(lathe([[0.0, 0], [0.09, 0.0], [0.12, 0.08], [0.1, 0.16], [0.03, 0.2], [0.025, 0.24]], 18), M("nargileglass", { color: 0x2a4a4a, roughness: 0.05, metalness: 0.2 }), [0, 0, 0]);
  k.add(lathe([[0.02, 0.24], [0.025, 0.5], [0.05, 0.55], [0.02, 0.6], [0.04, 0.66]], 12), MAT.brass(), [0, 0, 0]);
  k.add(tube([[0.03, 0.4, 0], [0.25, 0.35, 0.1], [0.45, 0.1, 0.2], [0.6, 0.05, 0.1]], 0.012, 5), MAT.leather(0x5a2a1a), [0, 0, 0]);
  return { object: place(k.build(), p, p.y ?? 0) };
};

// Potted palm (palace halls, hotels). { h, y }
PROPS.palm = (p) => {
  const k = new Kit();
  const h = p.h ?? 1.8;
  k.add(lathe([[0.18, 0], [0.2, 0.05], [0.26, 0.4], [0.28, 0.45]], 18), MAT.porcelain(), [0, 0, 0]);
  const leaf = M("palmleaf", { color: 0x2a3a22, roughness: 0.7, side: THREE.DoubleSide, lineW: 0.6 });
  const r = rng(p.seed ?? 3);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.3, len = h * (0.5 + r() * 0.4);
    const pts = [[0, 0.4, 0], [Math.cos(a) * len * 0.3, 0.4 + len * 0.7, Math.sin(a) * len * 0.3], [Math.cos(a) * len * 0.8, 0.4 + len * 0.5, Math.sin(a) * len * 0.8]];
    k.add(tube(pts, 0.008, 4), leaf, [0, 0, 0]);
    for (let j = 1; j < 8; j++) {
      const c = catmull(pts, j / 8);
      k.add(cached("frond", () => { const g = new THREE.PlaneGeometry(0.05, 0.36); g.translate(0, -0.16, 0); return g; }), leaf, c, [0, -a / DEG, 50 + j * 4]);
    }
  }
  return { object: place(k.build(), p) };
};

// Coffin on a bier (lying in state, crypts). { draped (a black pall with a cross), wreath, bier: true, color }
PROPS.coffin = (p) => {
  const k = new Kit();
  const bierH = p.bier === false ? 0 : 0.62;
  if (bierH) {
    const cloth = MAT.cloth(0x121214);
    k.box(0.9, bierH, 2.3, cloth, [0, bierH / 2, 0]);
    k.box(0.96, 0.05, 2.36, MAT.gilt(), [0, bierH - 0.02, 0]);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) k.box(0.08, 0.08, 0.08, MAT.gilt(), [sx * 0.45, 0.04, sz * 1.13]);
  }
  const wood = p.color != null ? M("coffin" + p.color, { color: p.color, roughness: 0.3 }) : M("coffinbronze", { color: 0x4a3c2c, roughness: 0.3, metalness: 0.35 });
  const shape = cached("coffinShape", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.24, -1.02); s.lineTo(0.24, -1.02); s.lineTo(0.34, 0.45); s.lineTo(0.27, 1.02); s.lineTo(-0.27, 1.02); s.lineTo(-0.34, 0.45); s.lineTo(-0.24, -1.02);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const lid = cached("coffinLid", () => {
    const s = new THREE.Shape();
    s.moveTo(-0.22, -0.98); s.lineTo(0.22, -0.98); s.lineTo(0.31, 0.45); s.lineTo(0.25, 0.98); s.lineTo(-0.25, 0.98); s.lineTo(-0.31, 0.45); s.lineTo(-0.22, -0.98);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    return g;
  });
  k.add(shape, wood, [0, bierH, 0]);
  k.add(lid, wood, [0, bierH + 0.44, 0]);
  for (const sx of [-1, 1]) for (const z of [-0.6, 0.1, 0.7]) k.box(0.03, 0.05, 0.14, MAT.gilt(), [sx * (0.3 - (z < 0 ? 0.05 : 0)), bierH + 0.22, z]);
  if (p.draped) {
    const pall = M("pall", { color: 0x141216, roughness: 1, side: THREE.DoubleSide, lineW: 0.8 });
    k.add(box(0.95, 0.02, 2.25, 0.01), pall, [0, bierH + 0.62, 0]);
    for (const sx of [-1, 1]) k.box(0.02, 0.5, 2.2, pall, [sx * 0.47, bierH + 0.38, 0]);
    k.box(0.08, 0.004, 1.2, MAT.linen(), [0, bierH + 0.64, 0]);
    k.box(0.6, 0.004, 0.08, MAT.linen(), [0, bierH + 0.64, -0.3]);
  } else {
    k.box(0.06, 0.02, 0.5, MAT.gilt(), [0, bierH + 0.63, -0.2]);
    k.box(0.28, 0.02, 0.06, MAT.gilt(), [0, bierH + 0.63, -0.3]);
  }
  if (p.wreath !== false) k.add(cached("wreath", () => new THREE.TorusGeometry(0.16, 0.05, 6, 16)), M("laurel", { color: 0x2a3a24, roughness: 0.8, lineW: 0.6 }), [0, bierH + 0.66, 0.55], [90, 0, 0]);
  return { object: finish(k, p), focus: [0, bierH + 0.5, 0] };
};
