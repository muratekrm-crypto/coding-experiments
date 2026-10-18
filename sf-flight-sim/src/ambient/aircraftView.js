// Renders AI aircraft: one InstancedMesh per model type (airliner [+ heavy at ×1.45], regional,
// GA, helicopter), ground blob shadows (one call) and nav/strobe/beacon/landing lights into the
// shared LightBatch. Zero allocations per frame.
import * as THREE from 'three';
import { buildAircraftModels } from './aircraftModels.js';
import { FLAG, PHASES } from './flightpaths.js';
import { AIRLINES } from './airTraffic.js';
import { applyDepthBias } from '../core/depth.js';
import { toLinear } from './meshBuilder.js';
import { markRange } from './attrs.js';

const D2R = Math.PI / 180;
const TYPE_MESH = { airliner: 'airliner', heavy: 'airliner', regional: 'regional', ga: 'ga', heli: 'heli' };
const TYPE_SCALE = { airliner: 1, heavy: 1.45, regional: 1, ga: 1, heli: 1 };
// Constant vectors read per frame are Float64Arrays: plain arrays mix integer-only (SMI) and
// fractional (DOUBLE) element kinds ([1, 1, 1] vs [1, 0.06, 0.04]), and a load site that sees both
// boxes every double element it reads in V8's mid tier (Maglev).
const vec = (a) => Float64Array.from(a);
const LIGHT_COLORS = {
  navL: vec([1, 0.06, 0.04]),
  navR: vec([0.1, 1, 0.35]),
  tail: vec([1, 1, 1]),
  strobe: vec([1, 1, 1]),
  beacon: vec([1, 0.08, 0.04]),
  land: vec([1, 0.95, 0.86]),
};
// (leading brand keys: private hidden classes, see boatTraffic.js createBoatEnv)
const livery = (primary, secondary, style) => ({ ambAirLivery: 1, p: vec(toLinear(primary)), s: vec(toLinear(secondary)), style });
const LIVERIES = AIRLINES.map((a) => livery(a.primary, a.secondary, a.style));
const GA_LIVERIES = [livery(0x1d4e89, 0xc0392b, 2), livery(0xa4262c, 0x23395b, 2)];
const HELI_LIVERY = livery(0xd6372e, 0x1d2a3a, 3);

/** Writes a TRS (heading/pitch/roll in degrees, body nose −Z) into a column-major 4×4 at `o`. */
export function writePose(e, o, x, y, z, hdg, pitch, roll, s, R) {
  const P = POSE_TMP;
  P.x = x;
  P.y = y;
  P.z = z;
  P.hdg = hdg;
  P.pitch = pitch;
  P.roll = roll;
  P.s = s;
  writePoseP(e, o, P, R ?? R_TMP);
}
const POSE_TMP = { ambPoseP: 1, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, s: 1.5 };
const R_TMP = new Float32Array(9);

/**
 * Hot-path pose writer: reads x, y, z, hdg, pitch, roll (deg) and s (uniform scale) from `P`,
 * writes the instance matrix at e[o..o+16) (skipped when e is null) and the 3×3 rotation into R
 * (row-major). Only objects and small integers cross the call boundary, so nothing is boxed.
 */
export function writePoseP(e, o, P, R) {
  const a = -P.hdg * D2R;
  const b = P.pitch * D2R;
  const c = -P.roll * D2R;
  const s = P.s;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const cb = Math.cos(b);
  const sb = Math.sin(b);
  const cc = Math.cos(c);
  const sc = Math.sin(c);
  const m00 = ca * cc + sa * sb * sc;
  const m01 = -ca * sc + sa * sb * cc;
  const m02 = sa * cb;
  const m10 = cb * sc;
  const m11 = cb * cc;
  const m12 = -sb;
  const m20 = -sa * cc + ca * sb * sc;
  const m21 = sa * sc + ca * sb * cc;
  const m22 = ca * cb;
  if (e !== null) {
    e[o] = m00 * s;
    e[o + 1] = m10 * s;
    e[o + 2] = m20 * s;
    e[o + 3] = 0;
    e[o + 4] = m01 * s;
    e[o + 5] = m11 * s;
    e[o + 6] = m21 * s;
    e[o + 7] = 0;
    e[o + 8] = m02 * s;
    e[o + 9] = m12 * s;
    e[o + 10] = m22 * s;
    e[o + 11] = 0;
    e[o + 12] = P.x;
    e[o + 13] = P.y;
    e[o + 14] = P.z;
    e[o + 15] = 1;
  }
  R[0] = m00;
  R[1] = m01;
  R[2] = m02;
  R[3] = m10;
  R[4] = m11;
  R[5] = m12;
  R[6] = m20;
  R[7] = m21;
  R[8] = m22;
}

function makeInstanced(geometry, material, max, name) {
  const g = geometry;
  const mk = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iLivA', mk());
  g.setAttribute('iLivB', mk());
  g.setAttribute('iState', mk());
  const mesh = new THREE.InstancedMesh(g, material, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.name = name;
  return mesh;
}

/**
 * @param {object} ctx
 * @param {THREE.Material} bodyMaterial shared instanced body material
 * @param {import('./lights.js').LightBatch} lights
 */
export function createAircraftView(ctx, bodyMaterial, lights) {
  const models = buildAircraftModels();
  const group = new THREE.Group();
  group.name = 'ambient-aircraft';
  const meshes = {};
  const caps = { airliner: 20, regional: 10, ga: 4, heli: 3 };
  for (const [key, m] of Object.entries(models)) {
    meshes[key] = makeInstanced(m.geometry, bodyMaterial, caps[key], `ambient-${key}`);
    group.add(meshes[key]);
  }
  // blob shadows on the ground for low aircraft
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0.32 });
  shadowMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSUv;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSUv = position.xz * 2.0;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSUv;')
      .replace('#include <opaque_fragment>', `float sd = length(vSUv * vec2(1.0, 1.0));
float sa = smoothstep(1.0, 0.35, sd);
diffuseColor.a *= sa;
#include <opaque_fragment>`);
  };
  shadowMat.customProgramCacheKey = () => 'ambient-blob-shadow';
  applyDepthBias(shadowMat, 0.0015);
  const shadows = new THREE.InstancedMesh(shadowGeo, shadowMat, 24);
  shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shadows.count = 0;
  shadows.frustumCulled = false;
  shadows.renderOrder = 2;
  shadows.name = 'ambient-aircraft-shadows';
  group.add(shadows);

  const KEYS = Object.keys(meshes);
  // light positions as Float64Arrays (one element kind at every per-frame load site, see `vec`)
  const LIGHTS = {};
  for (const key of KEYS) LIGHTS[key] = models[key].lights.map((l) => ({ ambAirLight: 1, kind: l.kind, p: vec(l.p) }));
  const counts = { airliner: 0, regional: 0, ga: 0, heli: 0 };
  // Per-mesh handles taken once: the per-frame code writes into these typed arrays and never reads
  // three.js objects (InstancedMesh, geometry, attributes) — those classes are shared app-wide, and
  // when another system deprecates their hidden class, V8's mid tier finds no usable feedback for
  // such loads and keeps deoptimizing the reader (see index.js).
  const recs = {};
  for (const key of KEYS) {
    const m = meshes[key];
    const at = m.geometry.attributes;
    recs[key] = { ambMeshRec: 1, mesh: m, cap: m.instanceMatrix.count, inst: m.instanceMatrix.array, A: at.iLivA.array, B: at.iLivB.array, S: at.iState.array, attrs: [m.instanceMatrix, at.iLivA, at.iLivB, at.iState] };
  }
  const shadowRec = { ambShadowRec: 1, n: 0, cap: shadows.instanceMatrix.count, e: shadows.instanceMatrix.array, attr: shadows.instanceMatrix };
  const R = new Float32Array(9);
  const P = { ambPoseP: 1, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, s: 1.5 }; // brand: private hidden class
  const shadowState = { ambShadow: 1, op: -1.5 }; // last blob-shadow opacity written
  /** Per-frame inputs (ambient clock T, night 0..1), set by begin(). */
  let frame = { T: 0, night: 0 };

  /** @param {{T:number, night:number}} f frame state (read during add()/end()) */
  function begin(f) {
    frame = f;
    for (let k = 0; k < KEYS.length; k++) counts[KEYS[k]] = 0;
    shadowRec.n = 0;
  }

  /**
   * Adds one aircraft for this frame.
   * @param {string} type airliner|heavy|regional|ga|heli
   * @param {object} p pose sample (x,y,z,hdg,pitch,roll,gear,flags,speed) + alpha (0..1 fade) +
   *                   seed (per-aircraft phase 0..1)
   * @param {number} liveryIdx
   */
  function add(type, p, liveryIdx) {
    const key = TYPE_MESH[type];
    const rec = recs[key];
    const i = counts[key];
    if (rec === undefined || i >= rec.cap) return;
    counts[key] = i + 1;
    const T = frame.T;
    const night = frame.night;
    const alpha = p.alpha;
    const seed = p.seed;
    // (not TYPE_SCALE[type]: a keyed load of a double-valued entry boxes it on every call)
    const s = type === 'heavy' ? 1.45 : 1;
    P.x = p.x;
    P.y = p.y;
    P.z = p.z;
    P.hdg = p.hdg;
    P.pitch = p.pitch;
    P.roll = p.roll;
    P.s = s;
    writePoseP(rec.inst, i * 16, P, R);
    const liv = type === 'ga' ? GA_LIVERIES[liveryIdx % 2] : type === 'heli' ? HELI_LIVERY : LIVERIES[liveryIdx] ?? LIVERIES[0];
    const A = rec.A;
    const B = rec.B;
    const S = rec.S;
    A[i * 4] = liv.p[0];
    A[i * 4 + 1] = liv.p[1];
    A[i * 4 + 2] = liv.p[2];
    A[i * 4 + 3] = liv.style;
    B[i * 4] = liv.s[0];
    B[i * 4 + 1] = liv.s[1];
    B[i * 4 + 2] = liv.s[2];
    B[i * 4 + 3] = alpha;
    const gearDown = type === 'ga' || type === 'heli' ? 1 : p.gear;
    S[i * 4] = gearDown;
    // rotors / props: heli main rotor ~6.5 rev/s, prop ~40 rev/s (aliased into a slow visible wobble by design)
    S[i * 4 + 1] = type === 'heli' ? (T * 41 + seed * 6.28) % 6.2832 : type === 'ga' ? (T * 23 + seed * 6.28) % 6.2832 : 0;
    S[i * 4 + 2] = 0;
    S[i * 4 + 3] = 0;

    // ground shadow (only when low: <= 120 m above ground; gy = ground height stored in the template)
    const gy = p.gy;
    const agl = p.y - gy;
    if (agl < 120 && shadowRec.n < shadowRec.cap) {
      const j = shadowRec.n++;
      const k = 1 - agl / 120;
      const len = (type === 'ga' ? 8 : type === 'heli' ? 9 : type === 'regional' ? 30 : 36) * s;
      const span = (type === 'ga' ? 11 : type === 'heli' ? 10 : type === 'regional' ? 24 : 34) * s;
      const e = shadowRec.e;
      const h = -p.hdg * D2R;
      const ch = Math.cos(h);
      const sh = Math.sin(h);
      const sx = span * 0.62 * (0.6 + 0.4 * k);
      const sz = len * 0.62 * (0.6 + 0.4 * k);
      const o = j * 16;
      e[o] = ch * sx;
      e[o + 1] = 0;
      e[o + 2] = -sh * sx;
      e[o + 3] = 0;
      e[o + 4] = 0;
      e[o + 5] = 1;
      e[o + 6] = 0;
      e[o + 7] = 0;
      e[o + 8] = sh * sz;
      e[o + 9] = 0;
      e[o + 10] = ch * sz;
      e[o + 11] = 0;
      e[o + 12] = p.x;
      e[o + 13] = gy + 0.08;
      e[o + 14] = p.z;
      e[o + 15] = 1;
    }

    // lights (written through the batch's scratch light: no float arguments)
    const L = LIGHTS[key];
    const day = 1 - night;
    const lt = lights.tmp;
    lt.dx = -R[2];
    lt.dy = -R[5];
    lt.dz = -R[8];
    const strobeOn = p.flags & FLAG.STROBE;
    const ph = (T + seed * 1.7) % 1.2;
    const strobe = ph < 0.06 || (ph > 0.16 && ph < 0.21) ? 1 : 0;
    const bph = (T * 1.05 + seed * 3.1) % 1;
    const bs = Math.sin(bph * Math.PI * 2);
    const bs2 = bs * bs;
    const beacon = bs > 0 ? bs2 * bs2 * bs2 : 0; // max(0, sin)^6 (no Math.max: boxed in V8's mid tier)
    for (let k = 0; k < L.length; k++) {
      const l = L[k];
      let c;
      let I = 0;
      // glow size factor (× the aircraft scale below). Only constants flow into this variable: in
      // Maglev a value mixing `k * s` products with `1.0 * s` (folded to the tagged `s`) became a
      // tagged phi that boxed every size into a heap number (~70 B per aircraft per frame).
      let sizeK = 0.45;
      let pow = 0;
      switch (l.kind) {
        case 'navL':
          c = LIGHT_COLORS.navL;
          I = 2.2 * night + 0.25 * day;
          break;
        case 'navR':
          c = LIGHT_COLORS.navR;
          I = 2.2 * night + 0.25 * day;
          break;
        case 'tail':
          c = LIGHT_COLORS.tail;
          I = 1.6 * night + 0.15 * day;
          break;
        case 'strobeL':
        case 'strobeR':
        case 'strobeT':
          c = LIGHT_COLORS.strobe;
          I = strobeOn && strobe ? 12 * night + 2.2 * day : 0;
          sizeK = 0.8;
          break;
        case 'beaconT':
        case 'beaconB':
          c = LIGHT_COLORS.beacon;
          I = beacon * (4 * night + 1.2 * day);
          sizeK = 0.6;
          break;
        case 'landL':
        case 'landR':
          c = LIGHT_COLORS.land;
          I = p.flags & FLAG.LANDING ? 16 * night + 2.4 * day : 0;
          sizeK = 1;
          pow = 8;
          break;
        case 'taxi':
          c = LIGHT_COLORS.land;
          I = gearDown > 0.9 && p.flags & (FLAG.TAXI | FLAG.LANDING) ? 8 * night + 1.5 * day : 0;
          sizeK = 0.7;
          pow = 5;
          break;
        default:
          continue;
      }
      if (I <= 0) continue;
      const lx = l.p[0] * s;
      const ly = l.p[1] * s;
      const lz = l.p[2] * s;
      lt.x = p.x + R[0] * lx + R[1] * ly + R[2] * lz;
      lt.y = p.y + R[3] * lx + R[4] * ly + R[5] * lz;
      lt.z = p.z + R[6] * lx + R[7] * ly + R[8] * lz;
      lt.r = c[0];
      lt.g = c[1];
      lt.b = c[2];
      lt.I = I * alpha;
      lt.size = sizeK * s;
      lt.pow = pow;
      lights.push();
    }
  }

  function end() {
    const night = frame.night;
    for (let ki = 0; ki < KEYS.length; ki++) {
      const k = KEYS[ki];
      const rec = recs[k];
      const m = rec.mesh;
      const c = counts[k];
      m.count = c;
      m.visible = c > 0;
      if (c > 0) for (let ai = 0; ai < rec.attrs.length; ai++) markRange(rec.attrs[ai], c * 4);
    }
    const ns = shadowRec.n;
    shadows.count = ns;
    shadows.visible = ns > 0;
    if (ns) markRange(shadowRec.attr, ns * 16);
    const op = 0.32 * (1 - 0.7 * night);
    if (shadowState.op !== op) {
      // store on change only (a three.js field: may be tagged), compared with our own copy: the
      // per-frame code does not read three.js objects back (shared app-wide classes, see index.js)
      shadowState.op = op;
      shadowMat.opacity = op;
    }
  }

  return {
    group,
    meshes,
    models,
    begin,
    add,
    end,
    counts,
    dispose() {
      for (const m of Object.values(meshes)) m.geometry.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
    PHASES,
  };
}
