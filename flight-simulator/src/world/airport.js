// The airport: a 3200 × 45 m runway (09/27) with ICAO markings drawn procedurally in the pavement shader (box-
// filtered so they stay crisp up close and never shimmer from far away), taxiways with hold-short markings, a concrete
// apron with stands, terminal, control tower, hangars and fuel farm at real size, and a full night lighting system
// (edge, centreline, threshold, taxiway, approach lights with sequenced flashers, and PAPI that really shows the glide slope).
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { reg, GU } from '../core/materials.js';
import { bake2D } from '../render/textures.js';
import { makeLightPoints } from '../render/lights.js';
import { RUNWAY, TAXI_Z, APRON } from './layout.js';
import { FS, B, Batch } from './buildings.js';
import { P } from './props.js';
import { Rng } from '../core/util.js';

export const airport = { boxes: [], stands: [], lights: null, pavedRects: [] };
const LIFT = { runway: 0.16, taxi: 0.13, apron: 0.1 };
const RW_HALF = 30;                         // runway half width including 7.5 m shoulders
const CONNECT_X = [-1570, -900, -300, 300, 900, 1570], APRON_LINKS = [-700, -150, 350];
export const STAND_X = [-900, -815, -730, -645, -560, -475, -390, -305];
const STOP_Z = -545, LANE_Z = -330;
const MASTS = []; for (let x = APRON.x0 + 60; x < APRON.x1; x += 160) MASTS.push(x);

/* ---------------- pavement ---------------- */
function designatorTexture() {
  const c = document.createElement('canvas'); c.width = 960; c.height = 360;
  const g = c.getContext('2d'); g.fillStyle = '#fff';
  const font = '700 500px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
  const put = (txt, cx) => { g.save(); g.translate(cx, 356); g.scale(0.43, 1); g.font = font; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(txt, 0, 0); g.restore(); };
  put('0', 120); put('9', 360); put('2', 600); put('7', 840);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function pavementMaterial() {
  const detail = bake2D(512, `vec4 bake(vec2 uv){
    float agg = fbmP(uv * 160., 160., 3), stain = fbmP(uv * 6., 6., 5), crack = worley2P(uv * 14., 14.).y - worley2P(uv * 14., 14.).x;
    float c = .92 + .16 * agg - .18 * smoothstep(.55, .8, stain) - .25 * (1. - smoothstep(.0, .015, crack)) * step(.6, fbmP(uv * 3. + 5., 3., 3));
    return vec4(c, stain, agg, 1.); }`);
  const desig = designatorTexture();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.name = 'pavement';
  return reg(m, sh => {
    Object.assign(sh.uniforms, { uDet: { value: detail }, uDesig: { value: desig }, uNight: GU.night });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aP; attribute float aK; varying vec4 vP; varying float vK; varying vec2 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP; vK = aK; vW = (modelMatrix * vec4(position, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uDet, uDesig; uniform float uNight; varying vec4 vP; varying float vK; varying vec2 vW;
// exact box-filtered coverage of [lo,hi] over a pixel footprint of half-width w, and of a pulse train (period P, duty D)
float cov1(float x, float w, float lo, float hi) { return clamp((min(x + w, hi) - max(x - w, lo)) / (2. * w), 0., 1.); }
float Fp(float x, float P, float D) { return floor(x / P) * D + min(mod(x, P), D); }
float pulse(float x, float w, float P, float D) { return clamp((Fp(x + w, P, D) - Fp(x - w, P, D)) / (2. * w), 0., 1.); }
// runway markings seen from one threshold: se = distance from the threshold, te = offset to the pilot's right
float rwyEnd(float se, float te, float ws, float wt, float digit0) {
  float at = abs(te), m = 0.;
  m += cov1(se, ws, 6., 36.) * cov1(at, wt, 2.25, 22.05) * pulse(at - 2.25, wt, 3.6, 1.8);          // threshold piano keys
  m += cov1(se, ws, 400., 460.) * cov1(at, wt, 9., 19.);                                              // aiming point
  for (int k = 0; k < 5; k++) {                                                                       // touchdown zone
    float p = k == 0 ? 150. : k == 1 ? 300. : k == 2 ? 600. : k == 3 ? 750. : 900., n = k < 2 ? 3. : k < 4 ? 2. : 1.;
    m += cov1(se, ws, p, p + 22.5) * cov1(at, wt, 9., 9. + n * 3.3 - 1.5) * pulse(at - 9., wt, 3.3, 1.8);
  }
  if (se > 46. && se < 59. && at < 6.) {                                                             // designator, 9 m numerals
    vec2 uv = vec2(((te + 6.) / 12. + digit0) * .5, (se - 48.) / 9.);
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    m += textureGrad(uDesig, uv, dx, dy).r * step(0., uv.y) * step(uv.y, 1.);
  }
  return m;
}`)
      .replace('#include <map_fragment>', `
vec3 pav; float pRough = .85, paint = 0.; vec3 paintCol = vec3(.62);
{
  vec4 d1 = texture2D(uDet, vW / 9.), d2 = texture2D(uDet, vW / 41. + .37);
  float det = d1.r * mix(1., d2.r, .6), stain = d2.g;
  float s = vP.x, t = vP.y, L = vP.z, W = vP.w;
  float ws = max(fwidth(s) * .5, .004), wt = max(fwidth(t) * .5, .004);
  int K = int(vK + .5);
  if (K == 0) {                         // runway
    bool shoulder = abs(t) > 22.5;
    pav = shoulder ? vec3(.085, .085, .082) : vec3(.07, .07, .072);
    float seA = s, seB = L - s;
    float m = s < L * .5 ? rwyEnd(seA, t, ws, wt, 0.) : rwyEnd(seB, -t, ws, wt, 1.);
    m += cov1(abs(t), wt, 21.6, 22.5) * cov1(s, ws, 0., L);                                           // edge lines
    m += cov1(t, wt, -.45, .45) * pulse(s - 69., ws, 50., 30.) * cov1(s, ws, 69., L - 69.);          // centreline
    paint = clamp(m, 0., 1.);
    // rubber deposits in the touchdown zones, polished wheel tracks
    float se = min(seA, seB), td = smoothstep(80., 200., se) * (1. - smoothstep(500., 1100., se)) * (1. - smoothstep(4., 10., abs(abs(t) - 3.)));
    pav *= 1. - .55 * td * smoothstep(.3, .7, d1.g + .2);
    pRough = shoulder ? .92 : .8 - .15 * td;
  } else if (K == 1) {                  // taxiway
    pav = vec3(.075, .074, .072);
    float m = cov1(t, wt, -.15, .15);
    m += cov1(abs(t), wt, 10.9, 11.05) + cov1(abs(t), wt, 11.2, 11.35);                              // edge lines
    // runway holding position (pattern A) on connectors: dashed lines on the runway side, solid on the taxiway side
    float hs = vP.z > 0. ? 60. : -1e4;
    m += (cov1(s, ws, hs - 1.5, hs - 1.2) + cov1(s, ws, hs - .9, hs - .6)) * pulse(t + 20., wt, 1.8, .9);
    m += cov1(s, ws, hs - .3, hs) + cov1(s, ws, hs + .3, hs + .6);
    paint = clamp(m, 0., 1.); paintCol = vec3(.78, .52, .04);
    pRough = .84;
  } else {                              // apron: concrete slabs with joints, taxilane and stand markings
    vec2 slabI = floor(vW / 5.); float slab = fract(sin(dot(slabI, vec2(12.9898, 78.233))) * 43758.5453);
    pav = vec3(.27, .265, .25) * (.9 + .14 * slab) * (.94 + .12 * d2.b);
    float nearStand = cov1(vW.y, 20., ${STOP_Z}., ${STOP_Z + 70}.);
    pav *= 1. - .35 * nearStand * smoothstep(.45, .75, d1.g) ;                                       // oil and tyre stains on the stands
    float wx = max(fwidth(vW.x) * .5, .004), wz = max(fwidth(vW.y) * .5, .004);
    float joint = max(pulse(vW.x + .02, wx, 5., .04), pulse(vW.y + .02, wz, 5., .04));
    pav *= 1. - .35 * joint;
    float m = cov1(vW.y, wz, ${LANE_Z - 0.25}, ${LANE_Z + 0.25}) * cov1(vW.x, wx, ${APRON.x0 + 30}., ${APRON.x1 - 30}.);
    ${STAND_X.map(x => `m += cov1(vW.x, wx, ${x - 0.25}, ${x + 0.25}) * cov1(vW.y, wz, ${STOP_Z}., ${LANE_Z}.) + cov1(abs(vW.x - (${x}.)), wx, 0., 3.) * cov1(vW.y, wz, ${STOP_Z - 0.5}, ${STOP_Z}.);`).join('\n    ')}
    paint = clamp(m, 0., 1.); paintCol = vec3(.78, .52, .04);
    pRough = .9;
  }
  pav *= det * (.92 + .16 * stain);
  diffuseColor.rgb = mix(pav, paintCol * (.9 + .1 * det), paint * .92);
  pRough = mix(pRough, .6, paint);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pRough;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float pool = 0.;
  for (int k = 0; k < ${MASTS.length}; k++) { vec2 q = vW - vec2(${APRON.x0 + 60}. + float(k) * 160., ${APRON.z0 + 8}.); pool += exp(-dot(q, q) / 4000.); }
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .82, .6) * pool * uNight * .25; }`);
  }, 'pavement');
}
function pavement() {
  const pos = [], ap = [], ak = [], idx = [];
  // a rectangle made of segments (so no huge triangles); s runs along `dir` from `start`, t across it
  const rect = (x0, z0, x1, z1, axis, kind, lift, sFrom, flip = false, hold = false) => {
    const L = axis === 'x' ? x1 - x0 : z1 - z0, W = axis === 'x' ? z1 - z0 : x1 - x0, n = Math.max(1, Math.ceil(L / 40)), base = pos.length / 3;
    airport.pavedRects.push([x0, z0, x1, z1]);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= 2; j++) {
      const a = i / n * L, b = (j / 2 - .5) * W;
      const x = axis === 'x' ? x0 + a : (x0 + x1) / 2 + b, z = axis === 'x' ? (z0 + z1) / 2 + b : z0 + a;
      pos.push(x, lift, z);
      const s = flip ? sFrom - a : sFrom + a;
      ap.push(kind === 0 ? s : Math.abs(s), axis === 'x' ? z - (z0 + z1) / 2 : x - (x0 + x1) / 2, kind === 1 && !hold ? -1 : L, W); ak.push(kind);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j, b = a + 3; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  };
  const R = RUNWAY;
  rect(R.x0, -RW_HALF, R.x1, RW_HALF, 'x', 0, LIFT.runway, 0);
  rect(-1581.5, TAXI_Z - 11.5, 1581.5, TAXI_Z + 11.5, 'x', 1, LIFT.taxi, 0);
  for (const x of CONNECT_X) rect(x - 11.5, TAXI_Z + 11.5, x + 11.5, -RW_HALF, 'z', 1, LIFT.taxi, -RW_HALF - (TAXI_Z + 11.5), true, true);
  for (const x of APRON_LINKS) rect(x - 11.5, APRON.z1, x + 11.5, TAXI_Z - 11.5, 'z', 1, LIFT.taxi, 0);
  rect(APRON.x0, APRON.z0, APRON.x1, APRON.z1, 'x', 2, LIFT.apron, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(ap, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(ak, 1));
  g.setIndex(idx); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, pavementMaterial()); mesh.receiveShadow = true; mesh.name = 'airfield-pavement';
  scene.add(mesh);
}
/** is this point on a paved surface (runway, taxiway, apron)? */
export function onPavement(x, z) { for (const [x0, z0, x1, z1] of airport.pavedRects) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true; return false; }

/* ---------------- buildings ---------------- */
const tanks = new Batch('fuel tanks', new THREE.CylinderGeometry(0.5, 0.5, 1, 32).translate(0, 0.5, 0), reg(new THREE.MeshStandardMaterial({ color: 0xe9ebec, roughness: 0.45, metalness: 0.3 })), { cell: 3000 });
function buildings() {
  const rng = new Rng(9090), W = new THREE.Color(1, 1, 1);
  const box = (x, z, w, d, o) => {
    const F = FS[o.fac], G = FS[o.gf || o.fac], RF = FS[o.roof || 'roof_light'], FR = FS[o.frontL || o.gf || o.fac];
    const gH = o.gH || 0, par = o.par ?? 1.2, y0 = o.y0 || 0, h = gH + (o.floors || 0) * F.storey + par;
    const bay = len => { const b = F.tileW / 4; return len / Math.max(1, Math.round(len / b)); };
    B.big.add(x, y0, z, 0, w, h, d, o.tint || W, { aFac: [F.i, G.i, gH, RF.i], aFac2: [par, rng.int(0, 977), o.bayX || bay(w), o.bayZ || bay(d)], aFac3: [o.front || 0, FR.i] });
    airport.boxes.push({ x, z, w, d, h: y0 + h }); return y0 + h;
  };
  const prism = (x, z, dia, o, sides) => {
    const F = FS[o.fac], G = FS[o.gf || o.fac], RF = FS[o.roof || 'roof_dark'];
    const gH = o.gH || 0, par = o.par ?? 1.2, y0 = o.y0 || 0, h = gH + o.floors * F.storey + par;
    const face = dia * Math.sin(Math.PI / sides), bay = face / Math.max(1, Math.round(face / (F.tileW / 4)));
    (sides === 8 ? B.oct : B.round).add(x, y0, z, 0, dia, h, dia, o.tint || W, { aFac: [F.i, G.i, gH, RF.i], aFac2: [par, rng.int(0, 977), bay, bay], aFac3: [0, G.i] });
    airport.boxes.push({ x, z, w: dia, d: dia, h: y0 + h }); return y0 + h;
  };
  // terminal: a 660 m glass pier facing the apron, with a taller departures hall behind
  box(-620, -617.5, 660, 55, { fac: 'terminal', gf: 'gf_lobby', gH: 6, floors: 3, par: 1.4, front: 1, roof: 'roof_light' });
  box(-620, -672, 360, 54, { fac: 'cw_blue', gf: 'gf_lobby', gH: 6, floors: 5, par: 1.6, roof: 'roof_light' });
  // jet bridges from the terminal to each stand
  for (const x of STAND_X) {
    B.plant.add(x - 9, 3.2, -569, 0, 3.4, 3, 42, new THREE.Color(0.78, 0.8, 0.82));
    B.plant.add(x - 9, 0, -552, 0, 1.2, 3.2, 1.2, new THREE.Color(0.35, 0.36, 0.38));
    airport.stands.push({ x, z: STOP_Z });
  }
  // control tower: concrete shaft, glass cab, antenna
  box(-200, -650, 34, 22, { fac: 'office_ribbon', gf: 'gf_lobby', gH: 6, floors: 1, par: 1 });
  const shaftTop = prism(-200, -640, 10, { fac: 'office_stone', floors: 13, par: 0.3, roof: 'roof_gravel', tint: new THREE.Color(0.9, 0.9, 0.92) }, 20);
  const cabTop = prism(-200, -640, 17, { y0: shaftTop, fac: 'cw_dark', floors: 1, par: 1.4, roof: 'roof_dark' }, 8);
  B.mast.add(-200, cabTop, -640, 0, 0.8, 14, 0.8, W);
  // maintenance hangars: 100 × 80 m, 20 m doors facing the apron, shallow gable roofs
  for (const x of [170, 290, 410]) {
    const top = box(x, -612, 100, 80, { fac: 'ind_metal', gf: 'ind_metal', gH: 20, frontL: 'gf_hangar', front: 1, floors: 1, par: 0, roof: 'roof_light', bayX: 6, tint: new THREE.Color(0.92, 0.95, 1) });
    B.gable.add(x, top, -612, Math.PI / 2, 81, 100 / 2 * Math.tan(9 * Math.PI / 180), 101, new THREE.Color(0.55, 0.58, 0.6), { aRf: [0.5, 0, 0, 0], aWall: [0.42, 0.45, 0.48] });
  }
  // fuel farm
  for (const [x, z] of [[610, -610], [650, -610], [610, -655], [650, -655]]) { tanks.add(x, 0, z, 0, 30, 14, 30, W); airport.boxes.push({ x, z, w: 30, d: 30, h: 14 }); }
  // service road, forecourt, access link, car park
  B.asphalt.add(-525, 0.08, -575, 0, 850, 1, 30, W);
  B.asphalt.add(-540, 0.08, -715, 0, 840, 1, 30, W);
  B.asphalt.add(-150, 0.08, -845, 0, 30, 1, 230, W);
  B.asphalt.add(-570, 0.06, -838, 0, 740, 1, 185, W);
  const CARC = [0xe8eaec, 0xb9bdc1, 0x1c1f23, 0x8a1d18, 0x243e73, 0xc4b27a, 0xf2f2f4, 0x4c555c].map(c => new THREE.Color(c));
  for (let row = 0; row < 12; row++) for (let k = 0; k < 140; k++) {
    if (rng.chance(0.25)) continue;
    P.car.add(-930 + k * 5.2, 0.08, -752 - row * 15 - (row % 2) * 1, row % 2 ? Math.PI : 0, 1, 1, 1, rng.pick(CARC));
  }
  // apron service vehicles
  for (const x of STAND_X) if (rng.chance(0.7)) P.truck.add(x + rng.range(18, 26), LIFT.apron, STOP_Z + rng.range(10, 40), Math.PI / 2 * (rng.chance(0.5) ? 1 : -1), 0.55, 0.8, 0.45, new THREE.Color(1, 0.85, 0.2));
}

/* ---------------- lights ---------------- */
function lights() {
  const pos = [], col = [], size = [], papi = [], seq = [];
  const add = (x, y, z, c, s, p = 0, q = -1) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); size.push(s); papi.push(p); seq.push(q); };
  const WHITE = [5, 4.6, 3.8], YEL = [5, 3.4, 0.9], GREEN = [0.3, 5, 1.4], RED = [5, 0.25, 0.15], BLUE = [0.35, 0.6, 5];
  const R = RUNWAY, len = R.x1 - R.x0;
  for (let s = 0; s <= len + 0.1; s += 60) for (const side of [-1, 1]) add(R.x0 + s, 0.45, side * 23.5, (s < 600 || s > len - 600) ? YEL : WHITE, 1.1);
  for (let s = 15; s < len; s += 15) add(R.x0 + s, LIFT.runway + 0.05, 0, WHITE, 0.6);
  for (let t = -22; t <= 22; t += 3) { add(R.x0 - 1.5, 0.35, t, GREEN, 0.9); add(R.x1 + 1.5, 0.35, t, GREEN, 0.9); add(R.x0 - 3, 0.35, t, RED, 0.7); add(R.x1 + 3, 0.35, t, RED, 0.7); }
  // approach lights: 900 m centre row of 5-light barrettes, crossbar at 300 m, sequenced flashers
  for (const [x0, dir] of [[R.x0, -1], [R.x1, 1]]) {
    for (let k = 1; k <= 30; k++) { const x = x0 + dir * k * 30, y = 1 + k * 0.08;
      for (let b = -2; b <= 2; b++) add(x, y, b * 1.05, WHITE, 1.2);
      add(x, y + 0.6, 0, [9, 9, 10], 2.2, 0, 30 - k);
      if (k === 10) for (let b = -15; b <= 15; b += 1.5) if (Math.abs(b) > 3) add(x, y, b, WHITE, 1.2); }
  }
  // PAPI: four units left of each runway, 400 m in; each shows white above its angle, red below
  for (const [x, zs] of [[R.x0 + 400, -1], [R.x1 - 400, 1]]) [3.5, 3.17, 2.83, 2.5].forEach((a, i) => add(x, 0.9, zs * (37.5 + i * 9), WHITE, 1.6, a));
  // taxiway edge lights (blue)
  for (let x = -1581.5; x <= 1581.5; x += 45) for (const side of [-1, 1]) { if (CONNECT_X.some(c => Math.abs(c - x) < 14) || APRON_LINKS.some(c => Math.abs(c - x) < 14)) continue; add(x, 0.35, TAXI_Z + side * 12.3, BLUE, 0.8); }
  for (const cx of CONNECT_X) for (let z = TAXI_Z + 20; z < -RW_HALF - 4; z += 30) for (const side of [-1, 1]) add(cx + side * 12.3, 0.35, z, BLUE, 0.8);
  // apron floodlight masts
  for (const x of MASTS) add(x, 28, APRON.z0 + 8, [6, 4.6, 3], 6);
  // tower beacon and obstruction lights on tall structures
  add(-200, 76, -640, RED, 2.5);
  airport.lights = makeLightPoints('airfield-lights', { pos, col, size, papi, seq });
}

export function buildAirport() { pavement(); buildings(); lights(); return airport; }
airport.hit = (x, y, z) => { for (const b of airport.boxes) if (y < b.h + 0.5 && Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1) return true; return false; };
