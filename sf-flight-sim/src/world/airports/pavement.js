// Airport pavement: one mesh per airfield (runways incl. blast pads, taxiways, aprons, shoulders) at
// the exact field elevation. Every runway marking (FAA AC 150/5340-1: piano keys, designators, side
// stripes, centreline, aiming point, TDZ, displaced-threshold bar + arrows, blast-pad chevrons) is
// drawn analytically in the fragment shader from runway-local coordinates and box-filtered with the
// pixel footprint, so it stays sharp up close and never shimmers far away. Asphalt/concrete get
// procedural wear, patches, slab joints and touchdown-zone rubber; apron floods light it at night.
import * as THREE from 'three';
import { applyDepthBias } from '../../core/depth.js';
import { designatorCode } from './glyphs.js';
import { padsBefore } from './airfield.js';

const KIND = { runway: 0, taxiway: 1, apron: 2, shoulder: 3 };

/** Marking class per runway end: 2 precision, 1 non-precision, 0 visual. */
function markingClass(rw) {
  if (rw.airport === 'SFO') return 2;
  if (rw.ils) return 2;
  if (rw.widthM < 30) return 0;
  return 1;
}

/** s-intervals (from a.start) where another runway's physical pavement crosses a's centreline. */
function crossings(a, runways) {
  const out = [];
  const hw = a.widthM / 2;
  for (const o of runways) {
    if (o.airport !== a.airport || o.id === a.id || o.id === a.opposite) continue;
    let s0 = null;
    for (let s = 0; s <= a.lengthM; s += 1) {
      let inside = false;
      for (const c of [-hw, 0, hw]) {
        const x = a.start.x + a.dir.x * s - a.dir.z * c;
        const z = a.start.z + a.dir.z * s + a.dir.x * c;
        const px = x - o.start.x;
        const pz = z - o.start.z;
        const al = px * o.dir.x + pz * o.dir.z;
        const cr = -px * o.dir.z + pz * o.dir.x;
        if (al >= 0 && al <= o.lengthM && Math.abs(cr) <= o.widthM / 2) inside = true;
      }
      if (inside && s0 == null) s0 = s;
      if (!inside && s0 != null) {
        out.push([s0 - 2, s + 1]);
        s0 = null;
      }
    }
    if (s0 != null) out.push([s0 - 2, a.lengthM + 1]);
  }
  // dedupe (both ends of the same other runway report the same interval)
  out.sort((p, q) => p[0] - q[0]);
  const merged = [];
  for (const iv of out) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1] + 1) last[1] = Math.max(last[1], iv[1]);
    else merged.push(iv.slice());
  }
  return merged;
}

/**
 * Builds the pavement BufferGeometry of one airfield.
 * @param {object} field buildAirfield() result
 */
export function buildPavementGeometry(field) {
  const { data, runways } = field;
  const y = field.elevation;
  const pos = [];
  const kind = [];
  const rwv = [];
  const A = [];
  const B = [];
  const C = [];
  const D = [];
  const idx = [];

  function addPolygon(rings, k, rwInfo) {
    const contour = [];
    const holes = [];
    rings.forEach((ring, ri) => {
      const pts = [];
      for (let i = 0; i < ring.length; i += 2) pts.push(new THREE.Vector2(ring[i], ring[i + 1]));
      if (ri === 0) contour.push(...pts);
      else holes.push(pts);
    });
    if (contour.length < 3) return;
    const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
    const all = contour.concat(...holes);
    const base = pos.length / 3;
    for (const p of all) {
      pos.push(p.x, y, p.y);
      kind.push(k);
      if (rwInfo) {
        const px = p.x - rwInfo.a.start.x;
        const pz = p.y - rwInfo.a.start.z;
        rwv.push(px * rwInfo.a.dir.x + pz * rwInfo.a.dir.z, -px * rwInfo.a.dir.z + pz * rwInfo.a.dir.x);
        A.push(...rwInfo.A);
        B.push(...rwInfo.B);
        C.push(...rwInfo.C);
        D.push(...rwInfo.D);
      } else {
        rwv.push(0, 0);
        A.push(0, 0, 0, 0);
        B.push(0, 0, 0, 0);
        C.push(0, 0, 0, 0);
        D.push(0, 0, 0, 0);
      }
    }
    for (const f of faces) {
      const a = all[f[0]];
      const b = all[f[1]];
      const c = all[f[2]];
      // keep every triangle facing +Y
      const cross = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
      if (cross >= 0) idx.push(base + f[0], base + f[1], base + f[2]);
      else idx.push(base + f[0], base + f[2], base + f[1]);
    }
  }

  // runways (priority-clipped polygons from the pipeline) with their marking parameters
  for (const rp of data.runwayPolys ?? []) {
    const [loId, hiId] = rp.key.split('/');
    const a = runways.find((r) => r.id === loId);
    const b = runways.find((r) => r.id === hiId);
    if (!a || !b) continue;
    const xs = crossings(a, runways);
    const info = {
      a,
      A: [a.lengthM, a.widthM, padsBefore(data, a), padsBefore(data, b)],
      B: [a.displacedM, b.displacedM, designatorCode(a.id.replace(/^0/, '')), designatorCode(b.id.replace(/^0/, ''))],
      C: [markingClass(a), markingClass(b), xs[0]?.[0] ?? -1e5, xs[0]?.[1] ?? -1e5],
      D: [xs[1]?.[0] ?? -1e5, xs[1]?.[1] ?? -1e5, xs[2]?.[0] ?? -1e5, xs[2]?.[1] ?? -1e5],
    };
    for (const poly of rp.polys) addPolygon(poly, KIND.runway, info);
  }
  for (const poly of data.taxiways ?? []) addPolygon(poly, KIND.taxiway, null);
  for (const poly of data.aprons ?? []) addPolygon(poly, KIND.apron, null);
  for (const poly of data.shoulders ?? []) addPolygon(poly, KIND.shoulder, null);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const n = new Float32Array(pos.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setAttribute('aRw', new THREE.Float32BufferAttribute(rwv, 2));
  g.setAttribute('aRwA', new THREE.Float32BufferAttribute(A, 4));
  g.setAttribute('aRwB', new THREE.Float32BufferAttribute(B, 4));
  g.setAttribute('aRwC', new THREE.Float32BufferAttribute(C, 4));
  g.setAttribute('aRwD', new THREE.Float32BufferAttribute(D, 4));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** Night flood-light map (R8) over the airfield bounds: pools of light under the apron masts. */
export function buildFloodMap(field, size = 256) {
  const b = field.data.bounds;
  const w = b.maxX - b.minX;
  const h = b.maxZ - b.minZ;
  const res = Math.max(w, h) / size;
  const W = Math.ceil(w / res);
  const H = Math.ceil(h / res);
  const acc = new Float32Array(W * H);
  const add = (x, z, r, I) => {
    const reach = r * 3.2;
    const i0 = Math.max(0, Math.floor((x - reach - b.minX) / res));
    const i1 = Math.min(W - 1, Math.ceil((x + reach - b.minX) / res));
    const j0 = Math.max(0, Math.floor((z - reach - b.minZ) / res));
    const j1 = Math.min(H - 1, Math.ceil((z + reach - b.minZ) / res));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const dx = b.minX + (i + 0.5) * res - x;
        const dz = b.minZ + (j + 0.5) * res - z;
        const q = (dx * dx + dz * dz) / (r * r);
        acc[j * W + i] += I / (1 + q * q * 0.6);
      }
    }
  };
  for (const m of field.data.masts ?? []) if (m.kind === 'flood') add(m.x, m.z, 55, 0.85);
  // terminal facades spill light onto the stands
  for (const s of field.stands) add(s.facade.x + s.normal.x * 14, s.facade.z + s.normal.z * 14, 26, 0.35);
  const px = new Uint8Array(W * H);
  for (let i = 0; i < px.length; i++) px[i] = Math.min(255, Math.round(255 * (1 - Math.exp(-acc[i] * 1.4))));
  const tex = new THREE.DataTexture(px, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.needsUpdate = true;
  return { texture: tex, bounds: new THREE.Vector4(b.minX, b.minZ, 1 / (W * res), 1 / (H * res)) };
}

const VERT_PARS = /* glsl */ `
attribute float aKind;
attribute vec2 aRw;
attribute vec4 aRwA;
attribute vec4 aRwB;
attribute vec4 aRwC;
attribute vec4 aRwD;
varying vec2 vXZ;
varying vec2 vRw;
flat varying float vKind;
flat varying vec4 vRwA;
flat varying vec4 vRwB;
flat varying vec4 vRwC;
flat varying vec4 vRwD;
`;

const VERT_MAIN = /* glsl */ `
vXZ = position.xz;
vRw = aRw;
vKind = aKind;
vRwA = aRwA;
vRwB = aRwB;
vRwC = aRwC;
vRwD = aRwD;
`;

const FRAG_PARS = /* glsl */ `
varying vec2 vXZ;
varying vec2 vRw;
flat varying float vKind;
flat varying vec4 vRwA;
flat varying vec4 vRwB;
flat varying vec4 vRwC;
flat varying vec4 vRwD;
uniform sampler2D uGlyphs;
uniform sampler2D uFlood;
uniform vec4 uFloodBounds;
uniform float uNight;
uniform vec2 uAxis;
uniform vec3 uAsphalt;
uniform vec3 uConcrete;
uniform vec3 uShoulder;
uniform vec3 uPad;
uniform vec3 uWhite;
uniform vec3 uYellow;
float gPaint = 0.0;
float gFlood = 0.0;

float aph(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float avn(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(aph(i), aph(i + vec2(1.0, 0.0)), u.x), mix(aph(i + vec2(0.0, 1.0)), aph(i + vec2(1.0, 1.0)), u.x), u.y);
}
// box-filtered coverage of [a, b] around x for a filter of width w
float cov1(float x, float a, float b, float w) { w = max(w, 1e-4); return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }
float dashI(float x, float period, float on) { return floor(x / period) * on + min(mod(x, period), on); }
// box-filtered coverage of dashes [k*period, k*period + on)
float covDash(float x, float period, float on, float w) { w = max(w, 1e-4); return clamp((dashI(x + 0.5 * w, period, on) - dashI(x - 0.5 * w, period, on)) / w, 0.0, 1.0); }

// one glyph of the designator atlas, cell [c0, c0 + gw] x [d0, d0 + gh] in (c, d) metres
float glyph(float idx, float c, float d, float c0, float d0, float gw, float gh, vec2 dc, vec2 dd) {
  vec2 uv = vec2((c - c0) / gw, (d - d0) / gh);
  if (uv.x < -0.02 || uv.x > 1.02 || uv.y < -0.02 || uv.y > 1.02) return 0.0;
  uv = clamp(uv, 0.0, 1.0);
  vec2 a = vec2((idx + uv.x) / 13.0, uv.y);
  vec2 gx = vec2(dc.x / gw / 13.0, dd.x / gh);
  vec2 gy = vec2(dc.y / gw / 13.0, dd.y / gh);
  return textureGrad(uGlyphs, a, gx, gy).r;
}

float numberGlyphs(float num, float c, float d, float d0, vec2 dc, vec2 dd) {
  float gw = 6.1; float gh = 18.3;
  if (num >= 10.0) {
    float t = floor(num / 10.0);
    float o = num - t * 10.0;
    return max(glyph(t, c, d, -gw - 1.5, d0, gw, gh, dc, dd), glyph(o, c, d, 1.5, d0, gw, gh, dc, dd));
  }
  return glyph(num, c, d, -0.5 * gw, d0, gw, gh, dc, dd);
}

// arrowhead pointing to +d with its tip at (tipD, c0): two 45° arms of thickness t, half-span hs
float arrowHead(float d, float c, float tipD, float c0, float hs, float t, float fw) {
  float lat = abs(c - c0);
  float q = (tipD - d) - lat;
  return cov1(q, 0.0, t, fw) * cov1(lat, -1.0, hs, fw) * step(d, tipD + 0.5);
}

// vec3(white, yellow, pad) paint coverage of a runway fragment
vec3 runwayPaint(vec2 rw, vec4 A, vec4 B, vec4 C, vec4 D) {
  float s = rw.x; float cR = rw.y;
  float L = A.x; float W = A.y; float hw = 0.5 * W;
  vec2 fs = vec2(dFdx(s), dFdy(s));
  vec2 fc = vec2(dFdx(cR), dFdy(cR));
  float fwS = (abs(fs.x) + abs(fs.y)) * 0.9;
  float fwC = (abs(fc.x) + abs(fc.y)) * 0.9;
  float white = 0.0;
  float yellow = 0.0;
  float pad = 0.0;
  // side stripes along the physical runway, interrupted where another runway crosses
  float sideW = W > 40.0 ? 0.91 : 0.46;
  float side = cov1(abs(cR), hw - 0.45 - sideW, hw - 0.45, fwC) * cov1(s, 0.0, L, fwS);
  side *= (1.0 - cov1(s, C.z, C.w, fwS)) * (1.0 - cov1(s, D.x, D.y, fwS)) * (1.0 - cov1(s, D.z, D.w, fwS));
  white = max(white, side);

  float dispLo = B.x; float dispHi = B.y;
  bool lo = s < 0.5 * (dispLo + L - dispHi);
  float d = lo ? s - dispLo : (L - dispHi) - s;
  float c = lo ? cR : -cR;
  vec2 dd = lo ? fs : -fs;
  vec2 dc = lo ? fc : -fc;
  float disp = lo ? dispLo : dispHi;
  float code = lo ? B.z : B.w;
  float cls = lo ? C.x : C.y;
  float dEnd = lo ? s : L - s;
  float landLen = L - dispLo - dispHi;
  float fwD = fwS;

  if (dEnd < 0.0) {
    // blast pad: yellow chevrons pointing at the runway, 3 ft wide every 100 ft
    pad = 1.0;
    float v = -dEnd;
    float q = v - abs(c);
    float chev = covDash(q - 6.0, 30.5, 1.29, fwD + fwC) * step(0.0, q - 4.0);
    chev *= cov1(abs(c), -1.0, hw - 1.5, fwC) * cov1(v, 2.0, 1e5, fwD);
    yellow = max(yellow, chev);
    return vec3(white, yellow, pad);
  }
  // yellow demarcation bar between a blast pad / taxiway and a displaced threshold
  if (disp > 1.0) yellow = max(yellow, cov1(dEnd, 0.0, 0.91, fwD) * cov1(abs(c), -1.0, hw - 0.45, fwC));
  if (d < 0.0) {
    // displaced threshold: white bar, a row of arrowheads, centreline arrows
    white = max(white, cov1(d, -3.05, 0.0, fwD) * cov1(abs(c), -1.0, hw - 0.45, fwC));
    float tip = -4.6;
    float heads = 0.0;
    for (int k = 0; k < 4; k++) {
      float c0 = (float(k) - 1.5) * W * 0.25;
      heads = max(heads, arrowHead(d, c, tip, c0, 4.6, 0.91, fwD + fwC));
    }
    white = max(white, heads);
    float u = tip - d - 18.0;  // distance behind the arrowhead row
    if (u > 0.0 && dEnd > 8.0) {
      float ph = mod(u, 61.0);
      float shaft = covDash(u - 3.0, 61.0, 36.6, fwD) * cov1(c, -0.46, 0.46, fwC);
      float head = cov1(ph - abs(c), 0.0, 0.91, fwD + fwC) * cov1(abs(c), -1.0, 4.0, fwC);
      white = max(white, max(shaft, head) * step(4.0, dEnd - 0.0));
    }
    return vec3(white, yellow, pad);
  }
  // threshold stripes ("piano keys")
  float dDes = 6.1;
  if (cls > 0.5) {
    float n = W > 55.0 ? 8.0 : (W > 40.0 ? 6.0 : 4.0);
    float u = min(1.75, (hw - 1.5) / (2.0 * n));
    float keys = covDash(abs(c) - u, 2.0 * u, u, fwC) * cov1(abs(c), u, 2.0 * u * n, fwC) * cov1(d, 6.1, 51.8, fwD);
    white = max(white, keys);
    dDes = 57.9;
  }
  // designation: letter nearest the threshold, number beyond it
  float num = floor(code / 4.0 + 0.01);
  float letter = code - num * 4.0;
  float desEnd = dDes;
  if (num > 0.5) {
    float d0 = dDes;
    if (letter > 0.5) {
      white = max(white, glyph(9.0 + letter, c, d, -3.05, d0, 6.1, 18.3, dc, dd));
      d0 += 18.3 + 6.1;
    }
    white = max(white, numberGlyphs(num, c, d, d0, dc, dd));
    desEnd = d0 + 18.3;
  }
  // centreline: 120 ft dashes, 80 ft gaps, between both designations (phase from the low end)
  float cw = max(C.x, C.y) > 1.5 ? 0.91 : (max(C.x, C.y) > 0.5 ? 0.46 : 0.30);
  float sA = dispLo + desEnd + 12.2;
  float sB = L - dispHi - desEnd - 12.2;
  float cl = covDash(s - sA, 61.0, 36.6, fwS) * cov1(s, sA, sB, fwS) * cov1(cR, -0.5 * cw, 0.5 * cw, fwC);
  white = max(white, cl);
  // aiming point + touchdown zone
  float ai = W > 40.0 ? 11.0 : hw * 0.36;
  if (cls > 0.5 && landLen > 1300.0) {
    float aw = W > 55.0 ? 9.1 : 6.1;
    white = max(white, cov1(d, 310.9, 356.6, fwD) * cov1(abs(c), ai, ai + aw, fwC));
  }
  if (cls > 1.5 && d < 0.5 * landLen) {
    float tdz = 0.0;
    float g0 = d < 400.0 ? 152.4 : (d < 535.0 ? 457.2 : (d < 690.0 ? 609.6 : (d < 840.0 ? 762.0 : 914.4)));
    float nb = g0 < 200.0 ? 3.0 : (g0 < 700.0 ? 2.0 : 1.0);
    tdz = cov1(d, g0, g0 + 22.9, fwD) * covDash(abs(c) - ai, 3.35, 1.83, fwC) * cov1(abs(c), ai, ai + nb * 3.35 - 1.52, fwC);
    white = max(white, tdz);
  }
  return vec3(white, yellow, pad);
}
`;

const FRAG_COLOR = /* glsl */ `
{
  vec2 fw2 = fwidth(vXZ);
  float px = max(fw2.x, fw2.y);
  vec2 ax = vec2(dot(vXZ, uAxis), dot(vXZ, vec2(-uAxis.y, uAxis.x)));
  float n1 = avn(vXZ * 0.021);
  float n2 = avn(vXZ * 0.093 + 17.3);
  float n3 = avn(vXZ * 0.47 + 5.1);
  float fine = avn(vXZ * 2.7 + 3.3) - 0.5;
  float fineFade = 1.0 - smoothstep(0.06, 0.35, px);
  float tone = 0.9 + 0.14 * (n1 - 0.5) + 0.09 * (n2 - 0.5) + 0.05 * (n3 - 0.5) + 0.07 * fineFade * fine;
  vec3 base;
  float k = vKind;
  vec3 paint = vec3(0.0);
  if (k < 0.5) {
    paint = runwayPaint(vRw, vRwA, vRwB, vRwC, vRwD);
    base = mix(uAsphalt, uPad, paint.z);
    // tyre rubber in both touchdown zones + a faint oily centre strip
    float L = vRwA.x;
    float dLo = vRw.x - vRwB.x;
    float dHi = (L - vRwB.y) - vRw.x;
    float dz = min(dLo, dHi);
    float streak = avn(vec2(vRw.x * 0.045, vRw.y * 0.85)) * 0.6 + avn(vec2(vRw.x * 0.21, vRw.y * 2.3)) * 0.4;
    float lane = exp(-pow(vRw.y / 8.5, 2.0));
    float rub = lane * smoothstep(60.0, 260.0, dz) * (1.0 - smoothstep(650.0, 1250.0, dz)) * (0.35 + 0.65 * streak);
    rub *= 1.0 - paint.z;
    base *= 1.0 - 0.6 * rub - 0.08 * exp(-pow(vRw.y / 3.5, 2.0)) * (1.0 - paint.z);
    paint.xy *= 1.0 - 0.75 * rub;
  } else if (k < 1.5) {
    base = uAsphalt * 1.1;
  } else if (k < 2.5) {
    base = uConcrete;
    // 25 ft concrete slabs: joints (box-filtered, fade to a faint average far away)
    float j = max(covDash(ax.x + 0.04, 7.62, 0.08, fw2.x + fw2.y), covDash(ax.y + 0.04, 7.62, 0.08, fw2.x + fw2.y));
    base *= 1.0 - 0.45 * j;
    // per-slab tone + oil / fuel stains
    vec2 slab = floor(ax / 7.62);
    base *= 0.94 + 0.1 * aph(slab + 3.7);
    float stain = smoothstep(0.62, 0.9, avn(vXZ * 0.16 + 9.0)) * smoothstep(0.4, 0.8, avn(vXZ * 0.6));
    base *= 1.0 - 0.32 * stain;
  } else {
    base = uShoulder;
  }
  if (k > 0.5 && k < 1.5 || k > 2.5) {
    // asphalt patch repairs on taxiways / shoulders: rectangles in an 18 m grid
    vec2 cell = floor(ax / 18.0);
    float hcell = aph(cell + 11.0);
    if (hcell > 0.8) {
      vec2 f = ax - cell * 18.0;
      vec2 lo2 = vec2(aph(cell + 1.3), aph(cell + 2.9)) * 7.0 + 1.0;
      vec2 hi2 = lo2 + vec2(aph(cell + 4.1), aph(cell + 6.7)) * 8.0 + 2.5;
      float patchK = cov1(f.x, lo2.x, hi2.x, fw2.x * 1.4) * cov1(f.y, lo2.y, hi2.y, fw2.y * 1.4);
      base *= 1.0 + patchK * (hcell > 0.9 ? -0.22 : 0.12);
    }
  }
  base *= tone;
  // crack sealant on taxiways / shoulders / blast pads: thin (≈ 6 cm) dark lines along iso-contours
  // of a warped noise field, box-filtered so they fade out instead of aliasing
  if ((k > 0.5 && k < 1.5) || k > 2.5 || paint.z > 0.5) {
    vec2 q = vXZ * 0.07 + vec2(avn(vXZ * 0.31) * 0.8, avn(vXZ * 0.29 + 4.0) * 0.8);
    float nv = avn(q) - 0.5;
    float gw = fwidth(nv);
    float crack = 1.0 - smoothstep(0.0012, 0.0012 + gw * 1.5, abs(nv));
    crack *= fineFade * smoothstep(0.35, 0.75, avn(vXZ * 0.013 + 2.0));
    base *= 1.0 - 0.28 * crack;
  }
  float pw = 0.82 + 0.18 * avn(vXZ * 0.9 + 1.7);
  gPaint = clamp(paint.x + paint.y, 0.0, 1.0);
  vec3 col = mix(base, uWhite * pw, paint.x);
  col = mix(col, uYellow * pw, paint.y);
  diffuseColor.rgb *= col;
  vec2 fuv = (vXZ - uFloodBounds.xy) * uFloodBounds.zw;
  gFlood = texture2D(uFlood, fuv).r;
}
`;

/**
 * Pavement material (shared by every airfield; per-airfield flood map / axis via onBeforeRender
 * is avoided: each airfield gets its own material instance sharing the compiled program).
 */
export function createPavementMaterial({ glyphs, flood, axisDeg = 27.8 }) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  const toLin = (hex) => new THREE.Color(hex);
  const uniforms = {
    uGlyphs: { value: glyphs },
    uFlood: { value: flood.texture },
    uFloodBounds: { value: flood.bounds },
    uNight: { value: 0 },
    uAxis: { value: new THREE.Vector2(Math.cos((axisDeg * Math.PI) / 180), Math.sin((axisDeg * Math.PI) / 180)) },
    uAsphalt: { value: toLin(0x5d5f61) },
    uConcrete: { value: toLin(0x87837a) },
    uShoulder: { value: toLin(0x6e6a62) },
    uPad: { value: toLin(0x4a4a49) },
    uWhite: { value: toLin(0xe9e9e4) },
    uYellow: { value: toLin(0xe0a81e) },
  };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FRAG_COLOR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, gPaint);')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.78, 0.52) * gFlood * uNight * 0.9;',
      );
  };
  m.customProgramCacheKey = () => 'airport-pavement-v1';
  applyDepthBias(m, 0.00006);
  return m;
}
