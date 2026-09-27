// Runway / taxiway / apron pavement: one mesh per airport, MeshStandardMaterial + onBeforeCompile.
// Runway markings (FAA AC 150/5340-1: threshold piano keys, designators, centerline, TDZ, aiming
// point, side stripes, displaced-threshold arrows, blast-pad chevrons) are evaluated analytically in
// the fragment shader in runway coordinates with box-filtered anti-aliasing; asphalt/concrete wear,
// rubber deposits, crack sealant and patches are procedural. Apron floodlight pools come from a small
// baked light map (night only).
import * as THREE from 'three';
import { COVERAGE_GLSL, NOISE_GLSL, buildGlyphTable, designatorGlyphs, GLYPH_W, GLYPH_H, GLYPH_R } from './glsl.js';

const MAX_RWY = 4;

/** Rubber deposit amount per landing end (how busy the touchdown zone is). */
const RUBBER = { SFO: { '28R': 1, '28L': 1, '19L': 0.25, '1R': 0.2, '1L': 0.2, '10L': 0.15, '10R': 0.15, '19R': 0.2 }, OAK: { 30: 1, 12: 0.4, '28R': 0.5, '28L': 0.5, '10R': 0.3, '10L': 0.3, 15: 0.1, 33: 0.1 } };

/** Triangulates flat rings ([outer, holes…] as Float64Array [x, z, …]) with earcut. */
function triangulate(rings, y, kind, pos, rw, idx) {
  const contour = [];
  const holes = [];
  rings.forEach((r, k) => {
    const pts = [];
    for (let i = 0; i < r.length; i += 2) pts.push(new THREE.Vector2(r[i], r[i + 1]));
    if (k === 0) contour.push(...pts);
    else holes.push(pts);
  });
  if (contour.length < 3) return;
  const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
  const all = contour.concat(...holes);
  const base = pos.length / 3;
  for (const p of all) {
    pos.push(p.x, y, p.y);
    rw.push(0, 0, -1, kind);
  }
  for (const f of faces) idx.push(base + f[0], base + f[2], base + f[1]); // CCW seen from above (+y normal)
}

/** Pavement geometry: runway strips (with u/v runway coords) + taxiway and apron polygons. */
export function buildPavementGeometry(layout) {
  const y = layout.elevation;
  const pos = [];
  const rw = [];
  const idx = [];
  for (const r of layout.runways) {
    const u0 = -r.padA;
    const u1 = r.length + r.padB;
    const n = Math.max(2, Math.ceil((u1 - u0) / 150));
    const base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const u = u0 + ((u1 - u0) * k) / n;
      for (const v of [-r.width / 2, 0, r.width / 2]) {
        pos.push(r.sx + r.dx * u + r.rx * v, y, r.sz + r.dz * u + r.rz * v);
        rw.push(u, v, r.index, 0);
      }
    }
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < 2; j++) {
        const a = base + k * 3 + j;
        const b = a + 1;
        const c = a + 3;
        const d = a + 4;
        // orientation: right vector (rx,rz) x dir -> ensure +y facing (checked by normal fix below)
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  for (const poly of layout.taxiways) triangulate(poly, y, 1, pos, rw, idx);
  for (const poly of layout.aprons) triangulate(poly, y, 2, pos, rw, idx);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRw', new THREE.Float32BufferAttribute(rw, 4));
  const normals = new Float32Array(pos.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  // make every triangle face up (+y)
  const P = g.attributes.position.array;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3;
    const b = idx[i + 1] * 3;
    const c = idx[i + 2] * 3;
    const cross = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]);
    if (cross < 0) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
  }
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

const MARKINGS_GLSL = /* glsl */ `
#define MAX_RWY ${MAX_RWY}
#define GW ${GLYPH_W.toFixed(3)}
#define GH ${GLYPH_H.toFixed(3)}
#define GR ${GLYPH_R.toFixed(3)}
uniform vec4 uRwA[MAX_RWY]; // L, W, dispA, dispB
uniform vec4 uRwB[MAX_RWY]; // padA, padB, flagsA, flagsB (1 precision/TDZ, 2 aiming point)
uniform vec4 uRwC[MAX_RWY]; // sx, sz, dx, dz
uniform vec4 uRwD[MAX_RWY]; // priority, rubberA, rubberB, 0
uniform vec4 uGlA[MAX_RWY]; // designator glyphs of end A: digit0, digit1, letter
uniform vec4 uGlB[MAX_RWY];
uniform sampler2D uGlyphTex;
uniform vec2 uGlyphRange[13];
${COVERAGE_GLSL}
${NOISE_GLSL}

// anti-aliased coverage of one designator glyph; p = meters inside the glyph box
float glyphCov(vec2 p, float gi, vec2 fw) {
  if (gi < -0.5) return 0.0;
  if (p.x < -1.5 || p.y < -1.5 || p.x > GW + 1.5 || p.y > GH + 1.5) return 0.0;
  vec2 rg = uGlyphRange[int(gi + 0.5)];
  float best = 1e5;
  vec2 bestV = vec2(1.0, 0.0);
  for (int k = 0; k < 16; k++) {
    if (float(k) >= rg.y) break;
    vec4 sg = texelFetch(uGlyphTex, ivec2(int(rg.x) + k, 0), 0);
    vec2 pa = p - sg.xy, ba = sg.zw - sg.xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    vec2 dv = pa - ba * h;
    float d = length(dv);
    if (d < best) { best = d; bestV = dv; }
  }
  // filter width along the distance gradient (anisotropic: x = across runway, y = along)
  vec2 gdir = abs(bestV) / max(best, 1e-4);
  float f = max(gdir.x * fw.x + gdir.y * fw.y, 0.01);
  return clamp(0.5 - (best - GR) / f, 0.0, 1.0);
}

float designator(float s, float t, vec4 g, vec2 fw) {
  if (s < 50.0 || s > 110.0) return 0.0;
  bool hasL = g.z > -0.5;
  float sNum = hasL ? 82.3 : 58.0;
  float c = 0.0;
  if (hasL) c = glyphCov(vec2(t + GW * 0.5, s - 58.0), g.z, fw);
  if (g.y > -0.5) {
    c = max(c, glyphCov(vec2(t + GW + 0.75, s - sNum), g.x, fw));
    c = max(c, glyphCov(vec2(t - 0.75, s - sNum), g.y, fw));
  } else {
    c = max(c, glyphCov(vec2(t + GW * 0.5, s - sNum), g.x, fw));
  }
  return c;
}

float strokeCov(float d, float r, float f) { return clamp(0.5 - (d - r) / max(f, 0.01), 0.0, 1.0); }

// white arrows in a displaced threshold area (s < 0 = before the landing threshold)
float displacedArrows(float s, float t, float disp, float hw, vec2 fw) {
  float f = max(fw.x, fw.y);
  float w = 0.0;
  // row of arrowheads just before the threshold bar
  float tip = -4.6;
  if (s > tip - 14.5 && s < tip + 1.0) {
    float n = 5.0;
    float cell = (hw * 2.0 - 6.0) / n;
    float k = clamp(floor((t + hw - 3.0) / cell), 0.0, n - 1.0);
    float tc = -hw + 3.0 + (k + 0.5) * cell;
    vec2 p = vec2(t - tc, s - tip);
    float d = min(segDist(p, vec2(-3.4, -13.7), vec2(0.0, 0.0)), segDist(p, vec2(3.4, -13.7), vec2(0.0, 0.0)));
    w = max(w, strokeCov(d, 0.46, f));
  }
  // centerline arrows every 200 ft
  float m = -22.0 - s;
  float k2 = max(floor(m / 61.0 + 0.4), 0.0);
  float tipS = -22.0 - 61.0 * k2;
  if (tipS - 36.6 > -disp + 2.0) {
    vec2 p = vec2(t, s - tipS);
    float d = min(segDist(p, vec2(0.0, -36.6), vec2(0.0, 0.0)),
              min(segDist(p, vec2(-3.0, -7.5), vec2(0.0, 0.0)), segDist(p, vec2(3.0, -7.5), vec2(0.0, 0.0))));
    w = max(w, strokeCov(d, 0.46, f));
  }
  return w;
}

// FAA runway markings. uv = runway coords (u along A->B from A's pavement start, v right of A's direction).
// Returns (white, yellow) paint coverage; also the rubber amount and the blast-pad mask.
vec2 runwayMarkings(vec2 uv, int ri, vec2 fw, out float rubber, out float padMask, out float sOut) {
  vec4 A = uRwA[ri];
  vec4 Bp = uRwB[ri];
  float L = A.x, W = A.y, hw = W * 0.5;
  float u = uv.x, v = uv.y;
  float fs = fw.x, ft = fw.y;
  rubber = 0.0;
  padMask = 0.0;
  sOut = 1e4;
  if (u < 0.0 || u > L) {
    // blast pad / stopway: yellow chevrons pointing at the runway + demarcation bar
    padMask = 1.0;
    float p = u < 0.0 ? -u : u - L;
    float t = u < 0.0 ? v : -v;
    float yellow = boxCov(p, 0.0, 0.91, fs);
    float padLen = u < 0.0 ? Bp.x : Bp.y;
    float sp = padLen > 60.0 ? 30.48 : 15.24;
    float fch = p - abs(t) - 7.6;
    float ch = periodicCov(fch + 1.29, sp, 1.29, fs + ft) * step(-1.29, fch) * step(p, padLen - 1.0);
    yellow = max(yellow, ch * boxCov(abs(t), 0.0, hw - 0.6, ft));
    return vec2(0.0, yellow);
  }
  bool endA = u < L * 0.5;
  float disp = endA ? A.z : A.w;
  float s = endA ? u - A.z : (L - u) - A.w;
  float t = endA ? v : -v;
  float flags = endA ? Bp.z : Bp.w;
  float at = abs(t);
  sOut = s;
  // side stripes (3 ft)
  float white = boxCov(at, hw - 1.21, hw - 0.3, ft);
  // threshold bar + displaced-area arrows
  if (disp > 0.5) {
    white = max(white, boxCov(s, -3.05, 0.0, fs) * boxCov(at, 0.0, hw - 0.3, ft));
    if (s < -3.05) white = max(white, displacedArrows(s, t, disp, hw, fw));
  }
  // threshold stripes ("piano keys"): 150 ft long, 5.75 ft wide, 5.75 ft apart
  float nk = floor(W / 60.96 * 8.0 + 0.5) * 0.5;
  float q = hw - 1.5 - at;
  white = max(white, boxCov(s, 6.1, 51.82, fs) * periodicCov(q, 3.5, 1.75, ft) * boxCov(q, 0.0, nk * 3.5 - 1.75, ft));
  // designation
  white = max(white, designator(s, t, endA ? uGlA[ri] : uGlB[ri], vec2(ft, fs)));
  // centerline: 120 ft stripes, 80 ft gaps, 36 in wide
  float cS = u - (A.z + 121.9);
  float cE = (L - A.w - 121.9) - u;
  white = max(white, boxCov(at, 0.0, 0.457, ft) * periodicCov(cS, 60.96, 36.58, fs) * boxCov(cS, 0.0, 1e6, fs) * boxCov(cE, 0.0, 1e6, fs));
  // aiming point (1,020 ft)
  if (mod(flags, 4.0) >= 2.0) white = max(white, boxCov(s, 310.9, 356.6, fs) * boxCov(at, 11.0, 20.14, ft));
  // touchdown zone markings (precision runways)
  if (mod(flags, 2.0) >= 1.0 && s > 140.0 && s < 950.0) {
    float tq = at - 11.0;
    float pc = periodicCov(tq, 3.35, 1.83, ft);
    float tdz = boxCov(s, 152.4, 175.26, fs) * pc * boxCov(tq, 0.0, 8.53, ft);
    tdz = max(tdz, boxCov(s, 457.2, 480.06, fs) * pc * boxCov(tq, 0.0, 5.18, ft));
    tdz = max(tdz, boxCov(s, 609.6, 632.46, fs) * pc * boxCov(tq, 0.0, 5.18, ft));
    tdz = max(tdz, boxCov(s, 762.0, 784.86, fs) * boxCov(tq, 0.0, 1.83, ft));
    tdz = max(tdz, boxCov(s, 914.4, 937.26, fs) * boxCov(tq, 0.0, 1.83, ft));
    white = max(white, tdz);
  }
  // rubber deposits in the touchdown zone
  float rub = endA ? uRwD[ri].y : uRwD[ri].z;
  float gear = exp(-(abs(t) - 4.5) * (abs(t) - 4.5) / 14.0) + 0.6 * exp(-t * t / 30.0);
  rubber = rub * smoothstep(60.0, 300.0, s) * (1.0 - smoothstep(500.0, 1250.0, s)) * min(gear, 1.0);
  return vec2(white, 0.0);
}

// true if world point lies on a higher-priority runway (its pavement takes precedence)
bool coveredByPrimary(vec2 wp, int ri) {
  for (int j = 0; j < MAX_RWY; j++) {
    if (j >= ri) break;
    vec2 d = wp - uRwC[j].xy;
    float uu = dot(d, uRwC[j].zw);
    float vv = dot(d, vec2(-uRwC[j].w, uRwC[j].z));
    if (uu > -uRwB[j].x && uu < uRwA[j].x + uRwB[j].y && abs(vv) < uRwA[j].y * 0.5) return true;
  }
  return false;
}
`;

const SURFACE_GLSL = /* glsl */ `
uniform vec2 uSlabAxis;     // concrete slab grid direction
uniform float uNight;
uniform sampler2D uPoolTex; // floodlight pools (R), over uPoolBox
uniform vec4 uPoolBox;      // minX, minZ, sizeX, sizeZ
uniform vec3 uFloodColor;
varying vec4 vRw;
varying vec3 vWPos;

vec3 asphalt(vec2 wp, float base, float fineFade) {
  float big = fbm3(wp * 0.012 + 3.7);
  float mid = fbm3(wp * 0.09 + 11.3);
  float fine = vnoise(wp * 2.7);
  float a = base * (0.78 + 0.42 * big) * (0.88 + 0.24 * mid) * (1.0 + 0.22 * (fine - 0.5) * fineFade);
  return vec3(a * 0.99, a, a * 1.02);
}

vec3 concrete(vec2 wp, vec2 fq, float fineFade) {
  vec2 ax = uSlabAxis;
  vec2 q = vec2(dot(wp, ax), dot(wp, vec2(-ax.y, ax.x)));
  vec2 cell = floor(q / 7.62);
  float h = hash12(cell);
  float h2 = hash12(cell + 71.3);
  float c = 0.30 * (0.9 + 0.16 * h) * (0.88 + 0.26 * fbm3(wp * 0.05 + 5.1));
  c *= 1.0 + 0.12 * (vnoise(wp * 3.1) - 0.5) * fineFade;
  // expansion joints
  float joint = max(periodicCov(q.x + 0.06, 7.62, 0.12, fq.x), periodicCov(q.y + 0.06, 7.62, 0.12, fq.y));
  c *= 1.0 - 0.5 * joint;
  // oil stains / tyre marks
  float st = fbm3(wp * 0.21 + 3.0);
  c *= 1.0 - 0.35 * smoothstep(0.62, 0.8, st) * (0.5 + 0.5 * h2);
  return vec3(c, c * 0.985, c * 0.95);
}
`;

/**
 * Pavement mesh for one airport layout.
 * @returns {THREE.Mesh}
 */
export function createPavement(ctx, layout, { poolTexture, poolBox }) {
  const geometry = buildPavementGeometry(layout);
  const n = layout.runways.length;
  if (n > MAX_RWY) throw new Error('too many runways');
  const v4 = () => Array.from({ length: MAX_RWY }, () => new THREE.Vector4());
  const U = {
    uRwA: { value: v4() },
    uRwB: { value: v4() },
    uRwC: { value: v4() },
    uRwD: { value: v4() },
    uGlA: { value: v4() },
    uGlB: { value: v4() },
    uGlyphTex: { value: null },
    uGlyphRange: { value: [] },
    uSlabAxis: { value: new THREE.Vector2(layout.runways[0].dx, layout.runways[0].dz) },
    uNight: { value: 0 },
    uPoolTex: { value: poolTexture },
    uPoolBox: { value: new THREE.Vector4(poolBox.minX, poolBox.minZ, poolBox.sizeX, poolBox.sizeZ) },
    uFloodColor: { value: new THREE.Color(1.0, 0.82, 0.6) },
  };
  const rubber = RUBBER[layout.code] ?? {};
  for (const r of layout.runways) {
    const i = r.index;
    const flags = (end) => (end.ils ? 1 : 0) + (r.length - end.displacedM > 1280 ? 2 : 0);
    U.uRwA.value[i].set(r.length, r.width, r.a.displacedM, r.b.displacedM);
    U.uRwB.value[i].set(r.padA, r.padB, flags(r.a), flags(r.b));
    U.uRwC.value[i].set(r.sx, r.sz, r.dx, r.dz);
    U.uRwD.value[i].set(r.priority, rubber[r.a.id] ?? 0.3, rubber[r.b.id] ?? 0.3, 0);
    U.uGlA.value[i].set(...designatorGlyphs(r.a.id), 0);
    U.uGlB.value[i].set(...designatorGlyphs(r.b.id), 0);
  }
  for (let i = n; i < MAX_RWY; i++) U.uRwA.value[i].set(0, 0, 0, 0);
  const glyphs = buildGlyphTable();
  const gt = new THREE.DataTexture(glyphs.segs, glyphs.count, 1, THREE.RGBAFormat, THREE.FloatType);
  gt.minFilter = gt.magFilter = THREE.NearestFilter;
  gt.needsUpdate = true;
  U.uGlyphTex.value = gt;
  for (let k = 0; k < 13; k++) U.uGlyphRange.value.push(new THREE.Vector2(glyphs.ranges[2 * k], glyphs.ranges[2 * k + 1]));

  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  material.name = `airport-pavement-${layout.code}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRw;\nvarying vec4 vRw;\nvarying vec3 vWPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvRw = aRw;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${MARKINGS_GLSL}\n${SURFACE_GLSL}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 wp = vWPos.xz;
        vec2 fwp = fwidth(wp);
        vec2 fwr = fwidth(vRw.xy);
        vec2 ax = uSlabAxis;
        vec2 fq = fwidth(vec2(dot(wp, ax), dot(wp, vec2(-ax.y, ax.x))));
        float fineFade = 1.0 - smoothstep(0.08, 0.45, max(fwp.x, fwp.y));
        float kind = vRw.w;
        vec3 alb;
        float paintRough = 0.0;
        if (kind < 0.5) {
          int ri = int(vRw.z + 0.5);
          if (coveredByPrimary(wp, ri)) discard;
          float rubber, padMask, sEnd;
          vec2 paint = runwayMarkings(vRw.xy, ri, fwr, rubber, padMask, sEnd);
          float W = uRwA[ri].y;
          // grooved asphalt, darker oily centre lanes, slightly lighter edges
          float base = mix(0.1, 0.075, padMask);
          float centreBand = exp(-vRw.y * vRw.y / 90.0);
          alb = asphalt(wp, base, fineFade) * (1.0 - 0.18 * centreBand) * (1.0 + 0.1 * smoothstep(W * 0.3, W * 0.5, abs(vRw.y)));
          // paving lane joints every 25 ft
          alb *= 1.0 - 0.25 * periodicCov(vRw.y + W * 0.5 + 0.05, 7.62, 0.1, fwr.y) * (1.0 - padMask);
          // repair patches
          vec2 pc = floor(vec2(vRw.x / 38.0, (vRw.y + W * 0.5) / 15.24));
          float ph = hash12(pc + float(ri) * 13.0);
          if (ph < 0.14) {
            vec2 lo = vec2(pc.x * 38.0 + 3.0 + 8.0 * hash12(pc + 3.1), pc.y * 15.24 - W * 0.5 + 0.4);
            vec2 hi = lo + vec2(10.0 + 18.0 * hash12(pc + 5.7), 14.4);
            float inP = boxCov(vRw.x, lo.x, hi.x, fwr.x) * boxCov(vRw.y, lo.y, hi.y, fwr.y);
            alb *= 1.0 + inP * (ph < 0.07 ? -0.22 : 0.16);
          }
          // crack sealant: transverse cracks across part of the width, plus sparse meandering ones
          float cu = floor(vRw.x / 9.0);
          float ch = hash12(vec2(cu, float(ri) * 7.0 + 1.0));
          float cpos = cu * 9.0 + 2.0 + 5.0 * hash12(vec2(cu, 3.0)) + 0.8 * vnoise(vec2(vRw.y * 0.35, cu));
          float cspan = abs(vRw.y - (hash12(vec2(cu, 5.0)) - 0.5) * W * 0.6) < W * (0.12 + 0.3 * hash12(vec2(cu, 9.0))) ? 1.0 : 0.0;
          float tcrack = ch < 0.28 ? boxCov(vRw.x, cpos - 0.03, cpos + 0.03, fwr.x) * cspan : 0.0;
          float cn = vnoise(wp * 0.03 + vec2(vnoise(wp * 0.09) * 1.4));
          float crack = (1.0 - smoothstep(0.0, fwidth(cn) * 1.2 + 0.0015, abs(cn - 0.5))) * step(0.62, vnoise(wp * 0.011 + 7.0));
          alb *= 1.0 - 0.38 * max(tcrack, crack) * (0.35 + 0.65 * fineFade);
          // rubber: long streaks along the runway
          float streak = vnoise(vec2(vRw.x * 0.008, vRw.y * 0.7)) * 0.55 + vnoise(vec2(vRw.x * 0.03, vRw.y * 2.1)) * 0.45;
          float rb = clamp(rubber * (0.35 + 1.1 * streak), 0.0, 1.0);
          alb = mix(alb, vec3(0.018, 0.018, 0.02), rb * 0.9);
          // paint (worn, darkened by rubber)
          float wear = 0.78 + 0.22 * vnoise(wp * 0.6);
          float pw = paint.x * wear * (1.0 - 0.7 * rb);
          float py = paint.y * wear;
          alb = mix(alb, vec3(0.62, 0.62, 0.6), pw);
          alb = mix(alb, vec3(0.62, 0.42, 0.035), py);
          paintRough = max(pw, py);
        } else if (kind < 1.5) {
          alb = asphalt(wp + 97.0, 0.118, fineFade);
          float cn = vnoise(wp * 0.05 + vec2(vnoise(wp * 0.17) * 1.2));
          float crack = (1.0 - smoothstep(0.0, fwidth(cn) * 1.2 + 0.0012, abs(cn - 0.5))) * step(0.66, vnoise(wp * 0.011 + 3.0));
          alb *= 1.0 - 0.22 * crack * (0.3 + 0.7 * fineFade);
        } else {
          alb = concrete(wp, fq, fineFade);
        }
        diffuseColor.rgb *= alb;
        `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.7, paintRough);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          vec2 luv = (vWPos.xz - uPoolBox.xy) / uPoolBox.zw;
          float pool = texture2D(uPoolTex, luv).r;
          totalEmissiveRadiance += diffuseColor.rgb * uFloodColor * pool * uNight * 1.25;
        }`,
      );
  };
  material.customProgramCacheKey = () => `airport-pavement-v1-${MAX_RWY}`;

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `pavement-${layout.code}`;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData.uniforms = U;
  return mesh;
}

/**
 * Bakes the apron floodlight pools into a small R8 light map (4 m texels) over the airport.
 * @returns {{texture: THREE.DataTexture, box: {minX, minZ, sizeX, sizeZ}}}
 */
export function bakeFloodPools(layout, { texel = 4, radius = 70 } = {}) {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of layout.masts) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  if (!layout.masts.length) {
    const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RedFormat);
    t.needsUpdate = true;
    return { texture: t, box: { minX: 0, minZ: 0, sizeX: 1, sizeZ: 1 } };
  }
  minX -= radius + texel;
  minZ -= radius + texel;
  maxX += radius + texel;
  maxZ += radius + texel;
  const w = Math.ceil((maxX - minX) / texel);
  const h = Math.ceil((maxZ - minZ) / texel);
  const acc = new Float32Array(w * h);
  const rT = Math.ceil(radius / texel);
  for (const [x, z] of layout.masts) {
    const ci = Math.floor((x - minX) / texel);
    const cj = Math.floor((z - minZ) / texel);
    for (let j = cj - rT; j <= cj + rT; j++) {
      if (j < 0 || j >= h) continue;
      for (let i = ci - rT; i <= ci + rT; i++) {
        if (i < 0 || i >= w) continue;
        const dx = minX + (i + 0.5) * texel - x;
        const dz = minZ + (j + 0.5) * texel - z;
        const d2 = (dx * dx + dz * dz) / (radius * radius);
        if (d2 >= 1) continue;
        // bright core under the mast, soft wide falloff (inverse-square-ish, tapered to 0 at radius)
        acc[j * w + i] += (1 - d2) ** 2 / (1 + 6 * d2);
      }
    }
  }
  const data = new Uint8Array(w * h);
  for (let k = 0; k < acc.length; k++) data[k] = Math.min(255, Math.round(255 * (1 - Math.exp(-acc[k] * 1.4))));
  const texture = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return { texture, box: { minX, minZ, sizeX: w * texel, sizeZ: h * texel } };
}
