// Procedural, rigged period characters for the films.
// A figure is a hierarchy of THREE.Bone joints with rigid body parts attached;
// poses are Euler angles per joint, blended over time, plus procedural layers
// (walk cycle, breathing, look-at, talking gestures).
import * as THREE from "../vendor/three.module.min.js";
import { inkMaterial } from "./ink.js";
import { clamp, lerp, smoothstep, DEG, noise1, ease } from "./util.js";
import * as A from "./anatomy.js";
import { JOINTS, BIND } from "./skeleton.js";
import { bodyKey, TAGS } from "./body.js";
import { faceTexture } from "./face.js";

// ---------------------------------------------------------------- materials
const matCache = new Map();
function m(key, opts) {
  if (!matCache.has(key)) matCache.set(key, inkMaterial({ name: key, rim: 1, ...opts }));
  return matCache.get(key);
}
const cloth = (c) => m("cloth" + c, { color: c, roughness: 0.95, side: THREE.DoubleSide });
const clothF = (c, o = {}) => m("clothF" + c + JSON.stringify(o), { color: c, roughness: 0.95, poster: 1.6, pattern: "cloth", ...o });
const leather = (c) => m("leather" + c, { color: c, roughness: 0.5, metalness: 0.05 });
const metal = (c) => m("metal" + c, { color: c, roughness: 0.3, metalness: 0.75 });
const skinMat = (c) => m("skin" + c, { color: c, roughness: 0.8, hatch: 1.3, lineW: 0.28, poster: 1.7 });
const hairMat = (c) => m("hair" + c, { color: c, roughness: 0.55, hatch: 2.2, pattern: "hair", lineW: 0.5 });
const beardMat = (c) => m("beard" + c, { color: c, roughness: 0.6, hatch: 2.2, pattern: "beard", lineW: 0.5 });

// ---------------------------------------------------------------- geometry
const geoCache = new Map();
function cached(key, fn) {
  if (!geoCache.has(key)) geoCache.set(key, fn());
  return geoCache.get(key);
}

// Lathe from [radius, y] pairs, with elliptical cross-section (sx, sz).
function lathe(profile, seg = 24, sx = 1, sz = 1, phiStart = 0, phiLength = Math.PI * 2) {
  // LatheGeometry faces outward when the profile runs bottom → top.
  if (profile[0][1] > profile[profile.length - 1][1]) profile = profile.slice().reverse();
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0005), y));
  const g = new THREE.LatheGeometry(pts, seg, phiStart, phiLength);
  if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
  g.computeVertexNormals();
  return g;
}

// Tapered limb from (0,0,0) down to (0,-len,0).
function limb(len, r0, r1, seg = 14) {
  return cached(`limb${len}|${r0}|${r1}|${seg}`, () => lathe([
    [0.0, r0 * 0.7], [r0 * 0.72, r0 * 0.48], [r0, 0], [lerp(r0, r1, 0.5) * 1.03, -len * 0.5],
    [r1, -len], [r1 * 0.72, -len - r1 * 0.48], [0.0, -len - r1 * 0.7],
  ], seg));
}

function tube(points, radius, radial = 8, closed = false, taper = null) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), radius, radial, closed);
  if (taper) {
    // scale radius along the tube: rebuild by moving vertices toward the curve
    const pos = g.attributes.position;
    const segs = g.parameters.tubularSegments;
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      curve.getPointAt(u, c);
      const s = taper(u);
      for (let j = 0; j <= radial; j++) {
        const idx = i * (radial + 1) + j;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(s).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    g.computeVertexNormals();
  }
  return g;
}

function box(w, h, d, r = 0) {
  if (r <= 0) return new THREE.BoxGeometry(w, h, d);
  // rounded box via subdivided box pushed toward a superellipsoid
  const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6);
  const pos = g.attributes.position, v = new THREE.Vector3();
  const hw = w / 2, hh = h / 2, hd = d / 2;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const ix = clamp(v.x, -hw + r, hw - r), iy = clamp(v.y, -hh + r, hh - r), iz = clamp(v.z, -hd + r, hd - r);
    const inner = new THREE.Vector3(ix, iy, iz);
    const dir = v.clone().sub(inner);
    if (dir.lengthSq() > 1e-10) dir.normalize().multiplyScalar(r);
    pos.setXYZ(i, ix + dir.x, iy + dir.y, iz + dir.z);
  }
  g.computeVertexNormals();
  return g;
}

function ellipsoid(rx, ry, rz, ws = 20, hs = 14) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.scale(rx, ry, rz);
  return g;
}

// Sculpted head. Unit: metres. Face looks toward +Z; origin at the head's centre.
function headGeometry(p) {
  const key = "head" + JSON.stringify(p);
  return cached(key, () => {
    const g = new THREE.SphereGeometry(1, 64, 48);
    const pos = g.attributes.position;
    const v = new THREE.Vector3();
    const gs = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      let { x, y, z } = v;
      const front = smoothstep(0.35, 0.95, z);
      const low = smoothstep(0.05, -0.95, y);
      // jaw taper and chin
      x *= 1 - (1 - p.jaw) * low * (0.55 + 0.45 * smoothstep(-0.2, 0.8, z));
      z *= 1 - 0.07 * front;
      if (z < 0) z *= 1.06 + 0.05 * smoothstep(0.0, 0.6, y);
      y *= y < 0 ? p.long : 1;
      // brow ridge, eye sockets, cheekbones, mouth line, chin
      let dz = 0;
      dz += p.brow * 0.085 * (gs(x, y, 0.32, 0.26, 0.3, 0.09) + gs(x, y, -0.32, 0.26, 0.3, 0.09) + 0.7 * gs(x, y, 0, 0.27, 0.16, 0.08));
      dz -= p.eye * 0.13 * (gs(x, y, 0.33, 0.1, 0.16, 0.1) + gs(x, y, -0.33, 0.1, 0.16, 0.1));
      dz += p.cheek * 0.06 * (gs(x, y, 0.5, -0.1, 0.2, 0.18) + gs(x, y, -0.5, -0.1, 0.2, 0.18));
      dz -= 0.03 * gs(x, y, 0, -0.5, 0.26, 0.04);
      dz += p.chin * 0.09 * gs(x, y, 0, -0.86, 0.3, 0.16);
      z += dz * front;
      pos.setXYZ(i, x * 0.078, y * 0.108, z * 0.098);
    }
    g.computeVertexNormals();
    return g;
  });
}

function noseGeometry(len = 1, wid = 1, hook = 0) {
  return cached(`nose${len}|${wid}|${hook}`, () => {
    // profile along the nose: bridge (top) to tip to base, lathe-like wedge
    const L = 0.034 * len, W = 0.017 * wid;
    const verts = [
      [0, 0.03, 0.0],            // 0 bridge root
      [0, -0.022, L],            // 1 tip
      [-W, -0.035, 0.004],       // 2 left nostril base
      [W, -0.035, 0.004],        // 3 right nostril base
      [0, -0.04, 0.012],         // 4 under tip / columella base
      [-W * 0.45, 0.005, L * 0.45 + hook * 0.006], // 5 left side of ridge
      [W * 0.45, 0.005, L * 0.45 + hook * 0.006],  // 6 right side of ridge
    ];
    const idx = [0, 5, 1, 0, 1, 6, 5, 2, 1, 6, 1, 3, 2, 4, 1, 1, 4, 3, 0, 2, 5, 0, 6, 3];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts.flat(), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

// ---------------------------------------------------------------- headgear
function hatGeometry(type) {
  return cached("hat:" + type, () => {
    switch (type) {
      case "pickelhaube": {
        const dome = lathe([[0, 0.135], [0.03, 0.13], [0.07, 0.11], [0.094, 0.07], [0.1, 0.02], [0.1, 0.0], [0.0, 0.0]], 28, 1, 1.12);
        const spike = lathe([[0.0, 0.215], [0.006, 0.2], [0.012, 0.15], [0.018, 0.135], [0.0, 0.135]], 12);
        const visor = new THREE.CylinderGeometry(0.105, 0.125, 0.012, 28, 1, false, -Math.PI / 2.2, Math.PI / 1.1);
        visor.translate(0, 0.004, 0.012);
        return merge([dome, spike, visor]);
      }
      case "stahlhelm": {
        const g = lathe([[0, 0.125], [0.05, 0.12], [0.09, 0.09], [0.108, 0.04], [0.112, 0.0], [0.13, -0.035], [0.14, -0.05], [0.135, -0.055], [0.0, -0.055]], 30, 1, 1.12);
        return g;
      }
      case "brodie": {
        return lathe([[0, 0.094], [0.05, 0.09], [0.08, 0.07], [0.097, 0.036], [0.104, 0.012], [0.148, -0.006], [0.16, -0.014], [0.156, -0.018], [0.0, -0.018]], 30, 1, 1.12);
      }
      case "adrian": {
        const dome = lathe([[0, 0.115], [0.05, 0.11], [0.085, 0.08], [0.1, 0.035], [0.105, 0.005], [0.145, -0.02], [0.14, -0.026], [0.0, -0.026]], 30, 1, 1.15);
        const crest = box(0.012, 0.03, 0.2, 0.004);
        crest.translate(0, 0.112, 0);
        return merge([dome, crest]);
      }
      case "kepi": {
        const g = lathe([[0.0, 0.1], [0.085, 0.1], [0.09, 0.095], [0.1, 0.0], [0.0, 0.0]], 24, 1, 1.12);
        g.rotateX(-8 * DEG);
        const visor = new THREE.CylinderGeometry(0.11, 0.115, 0.006, 24, 1, false, -Math.PI / 2.6, Math.PI / 1.3);
        visor.rotateX(14 * DEG); visor.translate(0, 0.0, 0.03);
        return merge([g, visor]);
      }
      case "peaked": {
        const band = lathe([[0.0, 0.05], [0.098, 0.05], [0.1, 0.0], [0.0, 0.0]], 24, 1, 1.12);
        const crown = lathe([[0.0, 0.085], [0.12, 0.08], [0.125, 0.06], [0.1, 0.045], [0.0, 0.045]], 28, 1, 1.12);
        crown.translate(0, 0.0, 0.004);
        const visor = new THREE.CylinderGeometry(0.108, 0.118, 0.006, 24, 1, false, -Math.PI / 2.6, Math.PI / 1.3);
        visor.rotateX(18 * DEG); visor.translate(0, -0.002, 0.03);
        return merge([band, crown, visor]);
      }
      case "kalpak": return lathe([[0, 0.142], [0.06, 0.14], [0.092, 0.135], [0.104, 0.118], [0.108, 0.06], [0.112, 0.0], [0, 0.0]], 30, 1, 1.1);
      case "papakha": return lathe([[0, 0.2], [0.09, 0.2], [0.115, 0.18], [0.12, 0.08], [0.118, 0.0], [0, 0.0]], 26, 1, 1.1);
      case "fez": {
        const g = lathe([[0, 0.13], [0.07, 0.13], [0.075, 0.125], [0.092, 0.0], [0, 0.0]], 24, 1, 1.08);
        const tassel = tube([[0, 0.13, 0], [0.02, 0.12, -0.03], [0.04, 0.07, -0.07]], 0.006, 6);
        return merge([g, tassel]);
      }
      case "kabalak": {
        // Ottoman "Enveriye/kabalak": cloth wound round a light frame
        const g = lathe([[0, 0.12], [0.06, 0.118], [0.095, 0.1], [0.112, 0.06], [0.116, 0.02], [0.112, 0.0], [0.0, 0.0]], 28, 1.05, 1.12);
        const wraps = [0.02, 0.05, 0.08].map((y) => { const t = new THREE.TorusGeometry(0.113 - y * 0.12, 0.007, 6, 28); t.rotateX(Math.PI / 2); t.scale(1.05, 1, 1.12); t.translate(0, y, 0); return t; });
        return merge([g, ...wraps]);
      }
      case "top": {
        const crown = lathe([[0, 0.19], [0.085, 0.19], [0.09, 0.18], [0.082, 0.1], [0.088, 0.0], [0, 0.0]], 26, 1, 1.15);
        const brim = lathe([[0.0, 0.004], [0.14, 0.006], [0.15, 0.012], [0.14, 0.0], [0, -0.004]], 28, 1, 1.12);
        return merge([crown, brim]);
      }
      case "bowler": {
        const crown = lathe([[0, 0.12], [0.06, 0.118], [0.09, 0.09], [0.098, 0.04], [0.098, 0.0], [0, 0.0]], 26, 1, 1.12);
        const brim = lathe([[0, 0.006], [0.125, 0.008], [0.135, 0.02], [0.128, 0.004], [0, 0.0]], 28, 1, 1.1);
        return merge([crown, brim]);
      }
      case "homburg": {
        const crown = lathe([[0, 0.12], [0.05, 0.105], [0.07, 0.12], [0.09, 0.11], [0.095, 0.0], [0, 0.0]], 26, 1, 1.15);
        const brim = lathe([[0, 0.006], [0.135, 0.008], [0.145, 0.022], [0.138, 0.004], [0, 0.0]], 28, 1, 1.1);
        return merge([crown, brim]);
      }
      case "boater": {
        const crown = lathe([[0, 0.075], [0.09, 0.075], [0.092, 0.0], [0, 0.0]], 26, 1, 1.1);
        const brim = lathe([[0, 0.004], [0.16, 0.004], [0.16, -0.004], [0, -0.004]], 28, 1, 1.08);
        return merge([crown, brim]);
      }
      case "flatcap": {
        const g = lathe([[0, 0.06], [0.09, 0.055], [0.11, 0.03], [0.1, 0.0], [0, 0.0]], 24, 1.05, 1.2);
        g.translate(0, 0, 0.012);
        const visor = new THREE.CylinderGeometry(0.1, 0.106, 0.008, 24, 1, false, -Math.PI / 2.8, Math.PI / 1.4);
        visor.rotateX(10 * DEG); visor.translate(0, 0.003, 0.03);
        return merge([g, visor]);
      }
      case "wolseley": case "sunhelmet": {
        // Wolseley pattern sun helmet (Mesopotamia, Egypt, Palestine, Salonika): tall dome, brim
        // sloping down, longer at the back, with a cloth band (puggaree)
        const dome = lathe([[0, 0.185], [0.045, 0.178], [0.082, 0.14], [0.1, 0.08], [0.108, 0.02], [0.11, 0.0], [0.155, -0.04], [0.168, -0.056], [0.163, -0.062], [0.1, -0.03], [0, -0.03]], 28, 1, 1.18);
        const band = lathe([[0.112, 0.045], [0.114, 0.0], [0.108, 0.0], [0.106, 0.045]], 28, 1, 1.18);
        return merge([dome, band]);
      }
      case "lemonsqueezer": {
        // New Zealand pattern: tall crown pinched into a peak, flat wide brim
        const crown = lathe([[0, 0.175], [0.012, 0.17], [0.05, 0.12], [0.082, 0.06], [0.094, 0.0], [0, 0.0]], 4, 1, 1.0);
        crown.rotateY(Math.PI / 4);
        const brim = lathe([[0, 0.004], [0.17, 0.006], [0.175, -0.002], [0, -0.004]], 28, 1, 1.05);
        return merge([crown, brim]);
      }
      case "slouch": {
        const crown = lathe([[0, 0.12], [0.07, 0.11], [0.09, 0.06], [0.095, 0.0], [0, 0.0]], 24, 1, 1.12);
        const brim = lathe([[0, 0.004], [0.17, 0.006], [0.175, -0.002], [0, -0.004]], 28, 1, 1.05);
        // pin up the left side
        const pos = brim.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.x > 0.06) v.y += (v.x - 0.06) * 1.3; pos.setXYZ(i, v.x, v.y, v.z); }
        brim.computeVertexNormals();
        return merge([crown, brim]);
      }
      case "sailor": return lathe([[0, 0.05], [0.11, 0.05], [0.115, 0.04], [0.1, 0.0], [0, 0.0]], 24, 1, 1.1);
      case "turban": {
        const parts = [0.0, 0.035, 0.07].map((y, i) => { const t = new THREE.TorusGeometry(0.1 - i * 0.012, 0.03, 10, 28); t.rotateX(Math.PI / 2); t.scale(1, 1, 1.12); t.translate(0, y, 0); return t; });
        parts.push(ellipsoid(0.085, 0.06, 0.095).translate(0, 0.08, 0));
        return merge(parts);
      }
      case "keffiyeh": {
        const drape = lathe([[0, 0.125], [0.06, 0.122], [0.1, 0.1], [0.118, 0.04], [0.125, -0.06], [0.15, -0.2], [0.17, -0.26], [0.0, -0.26]], 30, 1.05, 1.1);
        // open the face: push front vertices back so the face shows
        const pos = drape.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.z > 0.02 && v.y < 0.07) { v.z = Math.min(v.z, 0.02 + (v.y + 0.26) * 0.02); } pos.setXYZ(i, v.x, v.y, v.z); }
        drape.computeVertexNormals();
        const agal = new THREE.TorusGeometry(0.105, 0.012, 8, 28); agal.rotateX(Math.PI / 2); agal.scale(1, 1, 1.12); agal.translate(0, 0.075, 0);
        return merge([drape, agal]);
      }
      case "nurse": return lathe([[0, 0.1], [0.08, 0.1], [0.1, 0.06], [0.11, 0.0], [0.13, -0.12], [0.14, -0.2], [0.0, -0.2]], 26, 1, 1.1);
      case "womanhat": {
        const crown = lathe([[0, 0.09], [0.07, 0.09], [0.085, 0.0], [0, 0.0]], 24, 1, 1.05);
        const brim = lathe([[0, 0.004], [0.23, 0.01], [0.24, 0.02], [0.23, -0.005], [0, -0.004]], 32, 1, 1.0);
        const plume = tube([[-0.05, 0.08, -0.02], [-0.12, 0.13, -0.06], [-0.2, 0.12, -0.12], [-0.25, 0.06, -0.16]], 0.022, 8, false, (u) => 1 - u * 0.7);
        return merge([crown, brim, plume]);
      }
      case "pilot": {
        const g = lathe([[0, 0.115], [0.07, 0.11], [0.1, 0.07], [0.106, 0.0], [0.1, -0.06], [0.08, -0.1], [0.0, -0.1]], 24, 1.02, 1.12);
        return g;
      }
      default: return null;
    }
  });
}

function merge(geos) {
  // Minimal merge for non-indexed + indexed geometries (position/normal only).
  const pos = [], nor = [];
  for (let g of geos) {
    if (!g) continue;
    g = g.index ? g.toNonIndexed() : g;
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
export { merge, lathe, tube, box, ellipsoid, cached };

// ---------------------------------------------------------------- skeleton

export const BONES = Object.keys(JOINTS);

// ---------------------------------------------------------------- poses
// Degrees, [x, y, z]. Conventions (figure faces +Z, its left is +X):
//  spine/chest/neck/head: +x leans forward/nods down, +y turns to its left.
//  shoulders/hips: -x swings the limb forward; shL +z raises left arm sideways, shR -z raises right arm.
//  elbows: -x bends forearm forward/up. knees: +x bends back.
const P = (o) => o;
export const POSES = {
  stand: P({ shL: [2, 0, 5], shR: [2, 0, -5], elL: [-10, 0, 0], elR: [-10, 0, 0], hipL: [0, 0, 2], hipR: [0, 0, -2] }),
  attention: P({ shL: [0, 0, 3], shR: [0, 0, -3], elL: [-4, 0, 0], elR: [-4, 0, 0], chest: [-3, 0, 0], head: [-2, 0, 0] }),
  behind: P({ shL: [18, 0, 9], shR: [18, 0, -9], elL: [-62, 30, 0], elR: [-62, -30, 0], chest: [-4, 0, 0], head: [-3, 0, 0] }),
  crossed: P({ shL: [-12, 0, 12], shR: [-12, 0, -12], elL: [-105, 55, 0], elR: [-108, -55, 0], chest: [-2, 0, 0] }),
  hips_hands: P({ shL: [-5, 0, 32], shR: [-5, 0, -32], elL: [-75, 0, -40], elR: [-75, 0, 40] }),
  point: P({ shR: [-80, 8, -8], elR: [-8, 0, 0], shL: [2, 0, 6], elL: [-12, 0, 0], chest: [0, -8, 0], head: [-4, 0, 0] }),
  point_up: P({ shR: [-140, 0, -10], elR: [-10, 0, 0], shL: [2, 0, 6], elL: [-12, 0, 0], head: [-10, 0, 0] }),
  // the upper arm is twisted -90° so the elbow bends up in the arm's vertical plane (hand at the brow)
  salute: P({ shR: [-30, -90, -80], elR: [-130, 0, 0], shL: [0, 0, 3], elL: [-4, 0, 0], head: [-2, 0, 0], chest: [-3, 0, 0] }),
  speak: P({ shR: [-38, 0, -18], elR: [-72, 0, 10], shL: [4, 0, 6], elL: [-14, 0, 0], head: [-3, 0, 0] }),
  speak2: P({ shR: [-30, 0, -12], elR: [-80, 10, 0], shL: [-26, 0, 14], elL: [-70, -10, 0], head: [-4, 0, 0] }),
  // declaiming: right arm swept out low toward the audience, left hand on the chest (kept below
  // the shoulder so it never reads as a salute)
  orate: P({ shR: [-58, -20, -40], elR: [-18, 0, 0], shL: [-28, 0, 10], elL: [-105, 40, 0], chest: [-6, 0, 0], head: [-8, 0, 0] }),
  read: P({ shL: [-38, 0, 16], elL: [-78, 22, 0], shR: [-38, 0, -16], elR: [-78, -22, 0], neck: [10, 0, 0], head: [16, 0, 0] }),
  present: P({ shL: [-52, 0, 10], elL: [-35, 15, 0], shR: [-52, 0, -10], elR: [-35, -15, 0], chest: [8, 0, 0], head: [6, 0, 0] }),
  offer: P({ shR: [-55, 0, -6], elR: [-25, 0, 0], shL: [2, 0, 5], elL: [-10, 0, 0], chest: [6, 0, 0], head: [4, 0, 0] }),
  handshake: P({ shR: [-38, 0, -4], elR: [-42, 0, 0], shL: [2, 0, 5], elL: [-10, 0, 0], chest: [4, 0, 0] }),
  bow: P({ spine: [14, 0, 0], chest: [16, 0, 0], neck: [6, 0, 0], head: [8, 0, 0], shL: [-10, 0, 4], shR: [-10, 0, -4] }),
  slump: P({ spine: [10, 0, 0], chest: [12, 0, 0], neck: [18, 0, 0], head: [20, 0, 0], shL: [-6, 0, 3], shR: [-6, 0, -3], elL: [-16, 0, 0], elR: [-16, 0, 0] }),
  think: P({ shR: [-40, 0, -8], elR: [-140, -20, 0], shL: [-16, 0, 10], elL: [-100, 50, 0], head: [8, 0, 0], neck: [6, 0, 0] }),
  lean_table: P({ spine: [18, 0, 0], chest: [16, 0, 0], neck: [4, 0, 0], head: [12, 0, 0], shL: [-48, 0, 14], elL: [-12, 0, 0], shR: [-48, 0, -14], elR: [-12, 0, 0] }),
  binoculars: P({ shL: [-78, 0, 30], elL: [-120, 40, 0], shR: [-78, 0, -30], elR: [-120, -40, 0], head: [-4, 0, 0] }),
  rifle_port: P({ shR: [-8, 0, -12], elR: [-78, -30, 0], shL: [-38, 0, 12], elL: [-70, 30, 0], chest: [2, 0, 0] }),
  rifle_aim: P({ shL: [-78, 0, 16], elL: [-18, 20, 0], shR: [-62, 0, -44], elR: [-105, -20, 0], chest: [4, 18, 0], head: [8, 22, 0], neck: [0, 10, 0], hipL: [-10, 0, 6], hipR: [8, 0, -8] }),
  rifle_charge: P({ shL: [-55, 0, 18], elL: [-30, 20, 0], shR: [-15, 0, -24], elR: [-65, -10, 0], spine: [16, 0, 0], chest: [8, 0, 0], head: [-14, 0, 0] }),
  shoulder_arms: P({ shL: [-4, 0, 8], elL: [-14, 0, 0], shR: [-30, 0, -34], elR: [-120, -30, 0], head: [-2, 0, 0] }),
  fist: P({ shR: [-160, 0, -12], elR: [-20, 0, 0], shL: [4, 0, 6], elL: [-10, 0, 0], head: [-12, 0, 0] }),
  wave: P({ shR: [-150, 0, -30], elR: [-40, 0, 0], shL: [4, 0, 6], elL: [-10, 0, 0], head: [-8, 0, 0] }),
  carry: P({ shR: [-150, 0, -20], elR: [-120, -20, 0], shL: [-150, 0, 20], elL: [-120, 20, 0], spine: [6, 0, 4], head: [-6, 0, -8], hipL: [-6, 0, 4], hipR: [6, 0, -4], knL: [10, 0, 0], knR: [10, 0, 0] }),
  crouch: P({ hipsY: -0.32, hipL: [-70, 0, 8], knL: [110, 0, 0], anL: [-38, 0, 0], hipR: [-40, 0, -8], knR: [100, 0, 0], anR: [-50, 0, 0], spine: [22, 0, 0], chest: [10, 0, 0], head: [-18, 0, 0], shL: [-30, 0, 12], elL: [-60, 0, 0], shR: [-30, 0, -12], elR: [-60, 0, 0] }),
  kneel: P({ hipsY: -0.42, hipL: [-88, 0, 6], knL: [92, 0, 0], anL: [0, 0, 0], hipR: [8, 0, -4], knR: [98, 0, 0], anR: [30, 0, 0], spine: [4, 0, 0] }),
  sit: P({ hipsY: -0.45, hipL: [-88, 0, 4], knL: [86, 0, 0], anL: [2, 0, 0], hipR: [-88, 0, -4], knR: [86, 0, 0], anR: [2, 0, 0], shL: [-26, 0, 10], elL: [-58, 0, 0], shR: [-26, 0, -10], elR: [-58, 0, 0], spine: [-2, 0, 0] }),
  sit_write: P({ hipsY: -0.45, hipL: [-88, 0, 4], knL: [86, 0, 0], hipR: [-88, 0, -4], knR: [86, 0, 0], spine: [12, 0, 0], chest: [10, 0, 0], neck: [10, 0, 0], head: [16, 0, 0], shL: [-44, 0, 18], elL: [-62, 30, 0], shR: [-40, 0, -10], elR: [-62, -12, 0] }),
  sit_lean: P({ hipsY: -0.45, hipL: [-88, 0, 4], knL: [86, 0, 0], hipR: [-88, 0, -4], knR: [86, 0, 0], spine: [16, 0, 0], chest: [8, 0, 0], shL: [-50, 0, 14], elL: [-50, 20, 0], shR: [-50, 0, -14], elR: [-50, -20, 0] }),
  sit_car: P({ hipsY: -0.42, hipL: [-80, 0, 6], knL: [70, 0, 0], hipR: [-80, 0, -6], knR: [70, 0, 0], shL: [-20, 0, 12], elL: [-50, 0, 0], shR: [-20, 0, -12], elR: [-50, 0, 0], spine: [-6, 0, 0] }),
  fallen: P({ rootRot: [-88, 0, 0], hipsY: -0.72, shL: [-160, 0, 20], shR: [-120, 0, -30], elL: [-10, 0, 0], elR: [-20, 0, 0], head: [0, 40, 0], hipL: [0, 0, 8], knL: [30, 0, 0] }),
  clutch: P({ spine: [16, 0, 0], chest: [8, 0, 0], shR: [-40, 0, -10], elR: [-110, -40, 0], shL: [-20, 0, 10], elL: [-60, 10, 0], head: [10, 0, 0], knL: [14, 0, 0], knR: [10, 0, 0], hipsY: -0.04 }),
};

// ---------------------------------------------------------------- character presets
// Colours
export const C = {
  skin: 0xac8f7c, skinDark: 0x8e6a50, skinOlive: 0xb08a6c,
  fieldgrey: 0x5f6358, khaki: 0x6f6446, ottoman: 0x676548, horizon: 0x6f8194, frenchblue: 0x2b3450, red: 0x7b1e1e,
  austria: 0x7d8790, russian: 0x6d6a4c, usod: 0x5d5a3c, navy: 0x1b2230, black: 0x141416, dark: 0x24252a, white: 0xd8d4c8,
  cream: 0xd8ceb6, brown: 0x4a3526, grey: 0x55575a, gold: 0xb08a3a, steel: 0x6a6e72,
};

// ---------------------------------------------------------------- figure
export class Figure {
  constructor(spec = {}) {
    this.spec = spec;
    const H = spec.height ?? 1.76;
    this.k = H / 1.76;
    this.root = new THREE.Group();
    this.root.name = spec.id || "figure";
    this.bones = {};
    for (const [name, [parent, x, y, z]] of Object.entries(JOINTS)) {
      const b = new THREE.Bone();
      b.name = name;
      b.position.set(x * this.k, y * this.k, z * this.k);
      (parent ? this.bones[parent] : this.root).add(b);
      this.bones[name] = b;
    }
    this.baseHipsY = this.bones.hips.position.y;
    this.build(spec);
    if (this.body) {
      // bind the sculpted body in the pose it was sculpted in
      this.writePose(BIND);
      this.root.updateMatrixWorld(true);
      this.skeleton = new THREE.Skeleton(BONES.map((n) => this.bones[n]));
      this.body.bind(this.skeleton);
      this.writePose({});
    }
    this.pose = {};
    this.applyPose(POSES[spec.pose || "stand"], 1);
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  add(bone, geo, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = null) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(pos[0] * this.k, pos[1] * this.k, pos[2] * this.k);
    mesh.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
    const s = scale ? scale : [1, 1, 1];
    mesh.scale.set(s[0] * this.k, s[1] * this.k, s[2] * this.k);
    this.bones[bone].add(mesh);
    return mesh;
  }

  build(s) {
    const b = s.build ?? 1;               // 0.85 slim … 1.3 heavy
    const fem = s.sex === "f" ? 1 : 0;
    const skin = skinMat(s.skin ?? C.skin);
    const coatC = s.coat ?? C.fieldgrey;
    const coat = cloth(coatC);
    const trou = cloth(s.trousers ?? coatC);
    const boots = leather(s.boots ?? 0x16130f);
    const hairC = s.hairColor ?? 0x2a211b;
    const hair = hairMat(hairC);
    const gloves = s.gloves ? cloth(s.gloves) : skin;
    const face = { ...(s.face || {}) };
    if (fem) face.fem = 1;

    if (!s.rigid) this.buildBody(s, { skin, coatC, trou, boots, gloves });
    else this.buildRigid(s, { skin, coat, trou, boots, gloves, coatC, b, fem });
    this.buildHead(s, { skin, hair, hairC, face, coatC });
  }

  // One continuous sculpted, skinned body with its garments (see body.js).
  buildBody(s, mt) {
    const key = bodyKey(s);
    const geo = A.bodyGeometry(key, Math.min(s.lod ?? 1, 5));
    const dark = (c, f) => { const k = new THREE.Color(c); k.multiplyScalar(f); return k.getHex(); };
    const coatF = clothF(mt.coatC);
    const byTag = {
      skin: mt.skin,
      coat: coatF,
      trousers: clothF(s.trousers ?? mt.coatC),
      boots: m("boot" + (s.boots ?? 0x16130f) + (s.tallBoots ? "t" : ""), { color: s.boots ?? 0x16130f, roughness: s.tallBoots ? 0.28 : 0.45, metalness: 0.1, lineW: 1.2 }),
      leather: leather(s.belt && s.belt !== true ? s.belt : 0x2a1d14),
      metal: metal(s.buttonColor ?? C.gold),
      collar: s.collarColor ? clothF(s.collarColor) : coatF,
      cuff: s.cuff ? clothF(s.cuff) : coatF,
      shirt: clothF(s.shirtFront ?? 0xdcd8cc, { hatch: 0.6 }),
      tie: clothF(s.tie ?? 0x16161a),
      puttees: clothF(s.puttees ?? mt.coatC, { hatch: 1.6 }),
      skirt: s.skirtColor ? clothF(s.skirtColor) : coatF,
      apron: clothF(s.apron ?? 0xe2ded4, { hatch: 0.6 }),
      sash: clothF(s.sash ?? 0x7b1e1e),
      epaulette: metal(s.epaulettes === true || !s.epaulettes ? C.gold : s.epaulettes),
      pocket: clothF(dark(mt.coatC, 0.84)),
      lapel: clothF(s.lapelColor ?? dark(mt.coatC, 0.8)),
    };
    const mats = TAGS.map((t) => byTag[t] || coatF);
    const mesh = new THREE.SkinnedMesh(geo, mats);
    mesh.name = "body";
    mesh.frustumCulled = false;
    mesh.scale.setScalar(this.k);
    this.root.add(mesh);
    this.body = mesh;
    // hands stay rigid on the wrists; cuffs hide the join
    for (const side of ["L", "R"]) {
      const hand = this.add("wr" + side, A.handGeometry(!!s.gloves, handLod(s)), mt.gloves, [0, 0.012, 0]);
      if (side === "R") hand.scale.x *= -1;
    }
  }

  buildRigid(s, mt) {
    const { skin, coat, trou, boots, gloves, coatC, b, fem } = mt;
    // torso
    this.add("hips", A.pelvisGeometry(b, fem), trou);
    this.add("spine", A.abdomenGeometry(b, fem, s.belly ?? 0), coat);
    this.add("chest", A.chestGeometry(b, fem), coat);
    // neck
    this.add("neck", limb(0.07, 0.047, 0.05), skin, [0, 0.075, 0.0]);
    if (s.collar !== "none") {
      const tall = s.collar === "high" ? 0.05 : 0.035;
      this.add("neck", lathe([[0.0, -0.03], [0.068, -0.03], [0.06, 0.0], [0.055, tall], [0.0, tall]], 22, 1, 1.05), s.collarColor ? cloth(s.collarColor) : coat, [0, 0.0, 0.0]);
    }
    // arms
    for (const side of ["L", "R"]) {
      this.add("sh" + side, limb(0.27, 0.05 * b, 0.043 * b), coat);
      this.add("el" + side, limb(0.235, 0.043 * b, 0.035 * b), coat);
      this.add("el" + side, lathe([[0.0, -0.245], [0.04 * b, -0.245], [0.043 * b, -0.225], [0.041 * b, -0.2], [0.0, -0.2]], 16), s.cuff ? cloth(s.cuff) : coat);
      const hand = this.add("wr" + side, A.handGeometry(!!s.gloves), gloves, [0, 0.01, 0]);
      if (side === "R") hand.scale.x *= -1;
    }
    // legs
    for (const side of ["L", "R"]) {
      this.add("hip" + side, limb(0.4, (s.breeches ? 0.086 : 0.074) * b, 0.05 * b), trou);
      if (s.breeches) this.add("hip" + side, ellipsoid(0.074 * b, 0.11, 0.064 * b), trou, [0.022 * (side === "L" ? 1 : -1), -0.15, 0]);
      const lower = s.puttees ? cloth(s.puttees) : trou;
      if (!s.tallBoots) this.add("kn" + side, limb(0.36, 0.05 * b, 0.04 * b), lower);
      else this.add("kn" + side, limb(0.1, 0.05 * b, 0.048 * b), trou);
      this.add("an" + side, A.bootGeometry(!!s.tallBoots), boots, [0, s.tallBoots ? 0.0 : 0.0, 0]);
    }

    // coat skirt (tunic / greatcoat / frock / dress / robe)
    const skirt = s.skirt ?? "tunic";
    const w = b;
    const skirts = {
      none: null,
      tunic: [[0.15 * w, 0.02], [0.165 * w, -0.08], [0.172 * w, -0.17], [0.0, -0.17]],
      jacket: [[0.148 * w, 0.02], [0.162 * w, -0.08], [0.168 * w, -0.15], [0.0, -0.15]],
      greatcoat: [[0.15 * w, 0.02], [0.185 * w, -0.2], [0.225 * w, -0.45], [0.245 * w, -0.64], [0.0, -0.64]],
      longcoat: [[0.15 * w, 0.02], [0.19 * w, -0.2], [0.235 * w, -0.5], [0.265 * w, -0.8], [0.0, -0.8]],
      frock: [[0.15 * w, 0.02], [0.175 * w, -0.2], [0.195 * w, -0.4], [0.2 * w, -0.52], [0.0, -0.52]],
      dress: [[0.135 * w, 0.06], [0.19 * w, -0.2], [0.27, -0.5], [0.33, -0.84], [0.34, -0.9], [0.0, -0.9]],
      robe: [[0.15 * w, 0.06], [0.21 * w, -0.2], [0.28, -0.5], [0.32, -0.84], [0.33, -0.9], [0.0, -0.9]],
    };
    const prof = skirts[skirt];
    if (prof) {
      const g = cached(`skirt${skirt}${w}`, () => {
        const g0 = lathe(prof, 30, 1.0, skirt === "dress" || skirt === "robe" ? 0.86 : 0.74);
        if (skirt === "frock" || skirt === "longcoat") {
          const pos = g0.attributes.position, v = new THREE.Vector3();
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); if (v.z > 0.04 && skirt === "frock") v.y = Math.max(v.y, -0.1 - (0.15 - v.z) * 1.4); pos.setXYZ(i, v.x, v.y, v.z); }
          g0.computeVertexNormals();
        }
        return g0;
      });
      this.skirt = this.add("hips", g, s.skirtColor ? cloth(s.skirtColor) : coat, [0, 0.1, 0.0]);
    }
    // belt, cross strap, buttons, epaulettes, sash, medals
    if (s.belt) this.add("spine", lathe([[0.0, -0.05], [0.14 * b, -0.05], [0.146 * b, -0.04], [0.146 * b, 0.0], [0.14 * b, 0.01], [0.0, 0.01]], 26, 1.0, 0.72), leather(s.belt === true ? 0x2a1d14 : s.belt), [0, 0.04, 0.0]);
    if (s.strap) this.add("chest", box(0.035, 0.5, 0.01), leather(0x2a1d14), [0.03, 0.08, 0.104], [0, 0, 32]);
    if (s.buttons) {
      const bm = metal(s.buttonColor ?? C.gold);
      const cols = s.buttons === "double" ? [-0.052, 0.052] : [0];
      for (const bx of cols) for (let i = 0; i < 5; i++) this.add("chest", ellipsoid(0.0075, 0.0075, 0.005, 8, 6), bm, [bx, 0.19 - i * 0.052, 0.1 - Math.abs(0.1 - i * 0.03) * 0.02]);
    }
    if (s.epaulettes) for (const side of ["L", "R"]) this.add("sh" + side, box(0.085, 0.012, 0.06, 0.005), metal(s.epaulettes === true ? C.gold : s.epaulettes), [0.0, 0.058, 0]);
    if (s.sash) this.add("chest", box(0.05, 0.55, 0.012), cloth(s.sash), [-0.01, 0.07, 0.106], [0, 0, -34]);
    if (s.medals) for (let i = 0; i < s.medals; i++) this.add("chest", ellipsoid(0.011, 0.015, 0.004, 8, 6), metal(0xc0a060), [0.055 + i * 0.024, 0.15, 0.108]);
    if (s.apron) this.add("spine", box(0.28, 0.62, 0.01), cloth(s.apron), [0, -0.2, 0.108]);
    if (s.shirtFront) this.add("chest", lathe([[0.0, 0.14], [0.045, 0.14], [0.035, 0.22], [0.0, 0.24]], 12, 1, 0.3), cloth(s.shirtFront), [0, 0.0, 0.085]);
    if (s.tie) this.add("chest", box(0.026, 0.1, 0.006), cloth(s.tie), [0, 0.19, 0.114], [10, 0, 0]);
    if (s.cape) this.add("chest", cached("cape" + b, () => lathe([[0.07, 0.3], [0.16 * b, 0.27], [0.22 * b, 0.18], [0.245 * b, 0.0], [0.27 * b, -0.3], [0.29 * b, -0.55]], 30, 1.0, 0.72, Math.PI * 0.32, Math.PI * 1.36)), cloth(s.cape), [0, 0.0, -0.012]);
    if (s.pack) this.add("chest", box(0.3, 0.3, 0.13, 0.03), cloth(s.pack), [0, 0.08, -0.15]);
    if (s.bandolier) this.add("chest", box(0.04, 0.52, 0.02), leather(0x3a2a18), [0.0, 0.08, 0.104], [0, 0, -30]);

  }

  buildHead(s, mt) {
    const { skin, hair, hairC, face, coatC } = mt;
    // head: sculpted face, hair, facial hair, irises
    const HO = [0, 0.07, 0.012];   // head-space origin (eye level) relative to the head bone
    const ftex = s.drawnFace === false ? null : faceTexture({ ...s, face });
    const skinC = s.skin ?? C.skin;
    const faceMat = ftex ? m("face" + skinC + ftex.uuid, { color: skinC, roughness: 0.8, hatch: 1.3, lineW: 0.28, faceMap: ftex, poster: 1.7 }) : skin;
    this.headMesh = this.add("head", A.headGeometry(face), faceMat, HO);
    const hg = A.hairGeometry(...hairArgs(s, face));
    if (hg) this.add("head", hg, hair, HO);
    const fh = A.facialHairGeometry(s.mustache ?? "none", s.beard ?? "none", face);
    if (fh) this.add("head", fh, beardMat(s.beardColor ?? hairC), HO);
    const W = face.width ?? 1;
    if (!ftex) {
      const irisM = m("iris", { color: 0x141210, roughness: 0.15, hatch: 0, ink: 0 });
      const irisG = cached("iris", () => new THREE.CircleGeometry(0.0043, 18));
      for (const sg of [1, -1]) this.add("head", irisG, irisM, [HO[0] + 0.031 * sg * W, HO[1] + 0.0095, HO[2] + 0.0873]);
    }
    if (s.glasses) {
      const gm = metal(0x2b2a28);
      for (const sg of [1, -1]) this.add("head", cached("lens2", () => { const t = new THREE.TorusGeometry(0.0135, 0.0009, 5, 24); t.scale(1, 0.85, 1); return t; }), gm, [HO[0] + 0.031 * sg * W, HO[1] + 0.0095, HO[2] + 0.1005]);
      this.add("head", box(0.02, 0.0014, 0.0014), gm, [HO[0], HO[1] + 0.012, HO[2] + 0.1015]);
    }
    // headgear, seated relative to the head-space origin
    if (s.hat && s.hat !== "none") {
      const hg2 = hatGeometry(s.hat);
      if (hg2) {
        const hatDefaults = { pickelhaube: 0x121214, stahlhelm: 0x53574f, brodie: 0x575a4a, adrian: 0x6f7d8c, kepi: 0x7a1e22, peaked: coatC, kalpak: 0x3a3632, papakha: 0x3a3430, fez: 0x8a1f22, kabalak: 0x7d704f, top: 0x121214, bowler: 0x17161a, homburg: 0x24252a, boater: 0xc8b98e, flatcap: 0x3a3730, slouch: 0x6b5d45, lemonsqueezer: 0x6e6248, wolseley: 0xa89a78, sunhelmet: 0xa89a78, sailor: 0xdddad2, turban: 0xd9d2c0, keffiyeh: 0xd8d0bd, nurse: 0xe4e0d8, womanhat: 0xe0dccf, pilot: 0x3b2a1e };
        const hc = s.hatColor ?? hatDefaults[s.hat] ?? 0x333333;
        const hm = ["pickelhaube", "stahlhelm", "brodie", "adrian"].includes(s.hat) ? m("helm" + hc, { color: hc, roughness: 0.42, metalness: 0.45 })
          : ["kalpak", "papakha"].includes(s.hat) ? m("hatfur3" + hc, { color: hc, roughness: 0.9, hatch: 2.0, pattern: "curl", patScale: 2.2, lineW: 0.6, poster: 1.4 })
          : s.hat === "top" ? m("silk" + hc, { color: hc, roughness: 0.35 }) : cloth(hc);
        const seat = hatSeat(s.hat);
        const sc = { pickelhaube: 0.9, stahlhelm: 0.93, brodie: 0.95, adrian: 0.92, kepi: 0.88, peaked: 0.9, kalpak: 0.9, papakha: 0.86, fez: 0.82, kabalak: 0.86, top: 0.86, bowler: 0.86, homburg: 0.86, boater: 0.86, flatcap: 0.86, slouch: 0.9, lemonsqueezer: 0.9, wolseley: 0.9, sunhelmet: 0.9, sailor: 0.82, turban: 0.86, keffiyeh: 0.84, nurse: 0.84, womanhat: 0.86, pilot: 0.88 }[s.hat] ?? 0.86;
        this.hat = this.add("head", hg2, hm, [HO[0], HO[1] + seat, HO[2] - 0.014], [s.hatTilt ?? -4, 0, 0], [sc, sc, sc]);
        if (s.hat === "pickelhaube" && s.hatColor == null) this.add("head", ellipsoid(0.026, 0.03, 0.007, 10, 8), metal(C.gold), [0, HO[1] + seat + 0.06, HO[2] + 0.078], [-24, 0, 0]);
        if (s.hatBadge) this.add("head", ellipsoid(0.012, 0.012, 0.004, 8, 6), metal(s.hatBadge), [0, HO[1] + seat + 0.03, HO[2] + 0.086]);
      }
    }
    // hand props
    this.props = {};
    for (const hand of ["right", "left"]) {
      const kind = s[hand];
      if (!kind) continue;
      const bone = hand === "right" ? "wrR" : "wrL";
      const obj = handProp(kind);
      if (!obj) continue;
      obj.scale.setScalar(this.k);
      obj.position.set(0, -0.08 * this.k, 0.01 * this.k);
      this.bones[bone].add(obj);
      this.props[hand] = obj;
    }
  }

  // Blend a pose into the current bone rotations (weight 0..1).
  applyPose(pose, wgt = 1, target = this.pose) {
    for (const name of BONES) {
      const v = pose?.[name] || [0, 0, 0];
      const cur = target[name] || (target[name] = [0, 0, 0]);
      for (let i = 0; i < 3; i++) cur[i] = lerp(cur[i], v[i], wgt);
    }
    target.hipsY = lerp(target.hipsY || 0, pose?.hipsY || 0, wgt);
    const rr = pose?.rootRot || [0, 0, 0];
    const cr = target.rootRot || (target.rootRot = [0, 0, 0]);
    for (let i = 0; i < 3; i++) cr[i] = lerp(cr[i], rr[i], wgt);
    return target;
  }

  // Write a pose object (degrees) into the bones.
  writePose(p) {
    for (const name of BONES) {
      const v = p[name] || [0, 0, 0];
      this.bones[name].rotation.set(v[0] * DEG, v[1] * DEG, v[2] * DEG, "ZXY");
    }
    this.bones.hips.position.y = this.baseHipsY + (p.hipsY || 0) * this.k;
    if (p.rootRot) this.bones.hips.rotation.x += p.rootRot[0] * DEG;
  }
}

// Things held in the hand. Origin at the grip, pointing down (-Y) along the forearm line.
function handProp(kind) {
  const g = new THREE.Group();
  const wood = m("wood", { color: 0x4a3322, roughness: 0.6 });
  const steel = m("steel", { color: 0x5d6064, roughness: 0.3, metalness: 0.8 });
  const paper = m("paper", { color: 0xe6dfcc, roughness: 0.9, hatch: 0.6 });
  switch (kind) {
    case "rifle": {
      const stock = box(0.035, 0.9, 0.05, 0.01); stock.translate(0, -0.2, 0);
      const barrel = new THREE.CylinderGeometry(0.008, 0.008, 0.45, 8); barrel.translate(0, 0.45, 0);
      const bayonet = new THREE.ConeGeometry(0.008, 0.4, 6); bayonet.translate(0, 0.87, 0.0);
      g.add(new THREE.Mesh(stock, wood), new THREE.Mesh(barrel, steel));
      if (kind === "rifle") g.add(new THREE.Mesh(bayonet, steel));
      g.rotation.x = -Math.PI / 2 + 0.2;
      break;
    }
    case "pen": { const p = new THREE.CylinderGeometry(0.004, 0.003, 0.14, 8); p.rotateX(Math.PI / 2.4); g.add(new THREE.Mesh(p, m("pen", { color: 0x111111, roughness: 0.3 }))); break; }
    case "cigar": {
      // held between the fingers, pointing forward; the lit end glows faintly
      const c = new THREE.CylinderGeometry(0.0085, 0.0075, 0.13, 10); c.rotateX(Math.PI / 2); c.translate(0.0, 0.02, 0.06);
      const tip = new THREE.CylinderGeometry(0.0076, 0.0076, 0.008, 10); tip.rotateX(Math.PI / 2); tip.translate(0.0, 0.02, 0.129);
      g.add(new THREE.Mesh(c, m("cigar", { color: 0x5a3a22, roughness: 0.8, hatch: 1.2 })), new THREE.Mesh(tip, m("ember", { color: 0x3a2a22, emissive: 0xff6a2a, emissiveIntensity: 0.9, hatch: 0, ink: 0 })));
      break;
    }
    case "paper": case "document": { const p = new THREE.PlaneGeometry(0.21, 0.29); p.translate(0, -0.1, 0.02); const mesh = new THREE.Mesh(p, m("paper2s", { color: 0xe6dfcc, roughness: 0.9, hatch: 0.6, side: THREE.DoubleSide })); mesh.rotation.x = -0.3; g.add(mesh); break; }
    case "cane": { const c = new THREE.CylinderGeometry(0.01, 0.01, 0.9, 8); c.translate(0, -0.45, 0); g.add(new THREE.Mesh(c, wood)); break; }
    case "sword": { const s = box(0.012, 0.8, 0.003); s.translate(0, 0.45, 0); g.add(new THREE.Mesh(s, steel)); break; }
    case "binoculars": { for (const x of [-0.03, 0.03]) { const c = new THREE.CylinderGeometry(0.02, 0.022, 0.11, 10); c.rotateX(Math.PI / 2); c.translate(x, 0, 0.04); g.add(new THREE.Mesh(c, m("bino", { color: 0x121212, roughness: 0.4 }))); } break; }
    case "pistol": { const b = box(0.025, 0.03, 0.14, 0.005); b.translate(0, 0.0, 0.07); const h = box(0.025, 0.08, 0.03, 0.006); h.translate(0, -0.03, 0.0); g.add(new THREE.Mesh(merge([b, h]), steel)); break; }
    case "flag": { const pole = new THREE.CylinderGeometry(0.012, 0.012, 2.2, 8); pole.translate(0, 0.7, 0); g.add(new THREE.Mesh(pole, wood)); break; }
    case "hat": { const h = hatGeometry("top"); g.add(new THREE.Mesh(h, m("tophat", { color: 0x121214, roughness: 0.5 }))); g.rotation.x = Math.PI; break; }
    case "shell": { const s = lathe([[0, 0.5], [0.05, 0.42], [0.1, 0.25], [0.12, 0.0], [0.12, -0.3], [0.0, -0.3]], 18); g.add(new THREE.Mesh(s, m("brass", { color: 0x8a6a30, roughness: 0.35, metalness: 0.7 }))); break; }
    case "lamp": { const l = lathe([[0, 0.12], [0.03, 0.1], [0.05, 0.0], [0.0, 0.0]], 12); g.add(new THREE.Mesh(l, steel)); break; }
    default: return null;
  }
  return g;
}
export { handProp };

// y of a hat's base plane in head space (eye level = 0)
const HAT_SEAT = { pickelhaube: 0.046, stahlhelm: 0.058, brodie: 0.048, adrian: 0.056, kepi: 0.052, peaked: 0.052, kalpak: 0.05, papakha: 0.05, fez: 0.058, kabalak: 0.052, top: 0.064, bowler: 0.06, homburg: 0.06, boater: 0.07, flatcap: 0.06, slouch: 0.062, lemonsqueezer: 0.062, wolseley: 0.05, sunhelmet: 0.05, sailor: 0.075, turban: 0.05, keffiyeh: 0.056, nurse: 0.06, womanhat: 0.085, pilot: 0.025 };
const hatSeat = (hat) => HAT_SEAT[hat] ?? 0.06;
// hair under a hat is cut off above the hat's seat (no fringe or quiff poking through)
function hairArgs(s, face) {
  const hat = s.hat && s.hat !== "none" && s.hat !== "nurse" ? s.hat : null;
  return [s.hair ?? "short", hat ? { ...face, under: hatSeat(hat) } : face];
}

// hand detail by figure level of detail: hero, crowd (lod 3-4), distant crowd (lod 5)
function handLod(s) { const l = s.lod ?? 1; return l >= 5 ? 5 : l >= 3 ? 3 : 1; }

// The anatomy calls a Figure will make, so they can be pre-built in workers.
export function figureShapeRequests(s = {}) {
  const b = s.build ?? 1, fem = s.sex === "f" ? 1 : 0;
  const face = { ...(s.face || {}) };
  if (fem) face.fem = 1;
  const body = s.rigid ? [] : [["bodyGeometry", [bodyKey(s), Math.min(s.lod ?? 1, 5)]]];
  return [
    ...body,
    ["headGeometry", [face]],
    ["hairGeometry", hairArgs(s, face)],
    ["facialHairGeometry", [s.mustache ?? "none", s.beard ?? "none", face]],
    ["chestGeometry", [b, fem]],
    ["abdomenGeometry", [b, fem, s.belly ?? 0]],
    ["pelvisGeometry", [b, fem]],
    ["handGeometry", [!!s.gloves, handLod(s)]],
    ["bootGeometry", [!!s.tallBoots]],
  ];
}
