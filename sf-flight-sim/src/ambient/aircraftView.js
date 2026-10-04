// Renders AI aircraft: one InstancedMesh per model type (airliner [+ heavy at ×1.45], regional,
// GA, helicopter), ground blob shadows (one call) and nav/strobe/beacon/landing lights into the
// shared LightBatch. Zero allocations per frame.
import * as THREE from 'three';
import { buildAircraftModels } from './aircraftModels.js';
import { FLAG, PHASES } from './flightpaths.js';
import { AIRLINES } from './airTraffic.js';
import { applyDepthBias } from '../core/depth.js';
import { toLinear } from './meshBuilder.js';

const D2R = Math.PI / 180;
const INST_ATTRS = ['iLivA', 'iLivB', 'iState'];
const TYPE_MESH = { airliner: 'airliner', heavy: 'airliner', regional: 'regional', ga: 'ga', heli: 'heli' };
const TYPE_SCALE = { airliner: 1, heavy: 1.45, regional: 1, ga: 1, heli: 1 };
const LIGHT_COLORS = {
  navL: [1, 0.06, 0.04],
  navR: [0.1, 1, 0.35],
  tail: [1, 1, 1],
  strobe: [1, 1, 1],
  beacon: [1, 0.08, 0.04],
  land: [1, 0.95, 0.86],
};
const LIVERIES = AIRLINES.map((a) => ({ p: toLinear(a.primary), s: toLinear(a.secondary), style: a.style }));
const GA_LIVERIES = [
  { p: toLinear(0x1d4e89), s: toLinear(0xc0392b), style: 2 },
  { p: toLinear(0xa4262c), s: toLinear(0x23395b), style: 2 },
];
const HELI_LIVERY = { p: toLinear(0xd6372e), s: toLinear(0x1d2a3a), style: 3 };

/** Writes a TRS (heading/pitch/roll in degrees, body nose −Z) into a column-major 4×4 at `o`. */
export function writePose(e, o, x, y, z, hdg, pitch, roll, s, R) {
  const a = -hdg * D2R;
  const b = pitch * D2R;
  const c = -roll * D2R;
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
  if (e) {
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
    e[o + 12] = x;
    e[o + 13] = y;
    e[o + 14] = z;
    e[o + 15] = 1;
  }
  if (R) {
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

  const counts = { airliner: 0, regional: 0, ga: 0, heli: 0 };
  const R = new Float32Array(9);
  const sample = {};
  const ground = { height: 0, type: 'ground', friction: 0.8 };

  function begin() {
    for (const k in counts) counts[k] = 0;
    shadows.count = 0;
  }

  /**
   * Adds one aircraft for this frame.
   * @param {string} type airliner|heavy|regional|ga|heli
   * @param {object} p pose sample (x,y,z,hdg,pitch,roll,gear,flags,speed)
   * @param {number} liveryIdx
   * @param {number} alpha 0..1 fade
   * @param {number} T ambient clock (s) – drives strobes/beacons/rotors
   * @param {number} seed per-aircraft phase 0..1
   * @param {number} night 0..1
   */
  function add(type, p, liveryIdx, alpha, T, seed, night) {
    const key = TYPE_MESH[type];
    const mesh = meshes[key];
    const i = counts[key];
    if (!mesh || i >= mesh.instanceMatrix.count) return;
    counts[key] = i + 1;
    const s = TYPE_SCALE[type];
    writePose(mesh.instanceMatrix.array, i * 16, p.x, p.y, p.z, p.hdg, p.pitch, p.roll, s, R);
    const liv = type === 'ga' ? GA_LIVERIES[liveryIdx % 2] : type === 'heli' ? HELI_LIVERY : LIVERIES[liveryIdx] ?? LIVERIES[0];
    const A = mesh.geometry.attributes.iLivA.array;
    const B = mesh.geometry.attributes.iLivB.array;
    const S = mesh.geometry.attributes.iState.array;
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

    // ground shadow (only when low: <= 120 m above ground)
    const gy = groundHeight(p.x, p.z);
    const agl = p.y - gy;
    if (agl < 120 && shadows.count < shadows.instanceMatrix.count) {
      const j = shadows.count++;
      const k = 1 - agl / 120;
      const len = (type === 'ga' ? 8 : type === 'heli' ? 9 : type === 'regional' ? 30 : 36) * s;
      const span = (type === 'ga' ? 11 : type === 'heli' ? 10 : type === 'regional' ? 24 : 34) * s;
      const e = shadows.instanceMatrix.array;
      const h = -p.hdg * D2R;
      const ch = Math.cos(h);
      const sh = Math.sin(h);
      const sx = span * 0.62 * (0.6 + 0.4 * k);
      const sz = len * 0.62 * (0.6 + 0.4 * k);
      e[j * 16] = ch * sx;
      e[j * 16 + 1] = 0;
      e[j * 16 + 2] = -sh * sx;
      e[j * 16 + 3] = 0;
      e[j * 16 + 4] = 0;
      e[j * 16 + 5] = 1;
      e[j * 16 + 6] = 0;
      e[j * 16 + 7] = 0;
      e[j * 16 + 8] = sh * sz;
      e[j * 16 + 9] = 0;
      e[j * 16 + 10] = ch * sz;
      e[j * 16 + 11] = 0;
      e[j * 16 + 12] = p.x;
      e[j * 16 + 13] = gy + 0.08;
      e[j * 16 + 14] = p.z;
      e[j * 16 + 15] = 1;
    }

    // lights
    const L = models[key].lights;
    const day = 1 - night;
    const fx = -R[2];
    const fy = -R[5];
    const fz = -R[8];
    const strobeOn = p.flags & FLAG.STROBE;
    const ph = (T + seed * 1.7) % 1.2;
    const strobe = ph < 0.06 || (ph > 0.16 && ph < 0.21) ? 1 : 0;
    const bph = (T * 1.05 + seed * 3.1) % 1;
    const beacon = Math.max(0, Math.sin(bph * Math.PI * 2)) ** 6;
    for (let k = 0; k < L.length; k++) {
      const l = L[k];
      const lx = l.p[0] * s;
      const ly = l.p[1] * s;
      const lz = l.p[2] * s;
      const wx = p.x + R[0] * lx + R[1] * ly + R[2] * lz;
      const wy = p.y + R[3] * lx + R[4] * ly + R[5] * lz;
      const wz = p.z + R[6] * lx + R[7] * ly + R[8] * lz;
      let c;
      let I = 0;
      let size = 0.45 * s;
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
          size = 0.8 * s;
          break;
        case 'beaconT':
        case 'beaconB':
          c = LIGHT_COLORS.beacon;
          I = beacon * (4 * night + 1.2 * day);
          size = 0.6 * s;
          break;
        case 'landL':
        case 'landR':
          c = LIGHT_COLORS.land;
          I = p.flags & FLAG.LANDING ? 16 * night + 2.4 * day : 0;
          size = 1.0 * s;
          pow = 8;
          break;
        case 'taxi':
          c = LIGHT_COLORS.land;
          I = gearDown > 0.9 && p.flags & (FLAG.TAXI | FLAG.LANDING) ? 8 * night + 1.5 * day : 0;
          size = 0.7 * s;
          pow = 5;
          break;
        default:
          continue;
      }
      if (I > 0) lights.add(wx, wy, wz, c[0], c[1], c[2], I * alpha, size, fx, fy, fz, pow);
    }
  }

  let world = null;
  function groundHeight(x, z) {
    if (!world) return 0;
    world.groundAt(x, z, ground);
    return ground.height;
  }

  function end(night) {
    for (const k in meshes) {
      const m = meshes[k];
      m.count = counts[k];
      m.visible = counts[k] > 0;
      if (counts[k] > 0) {
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, counts[k] * 16);
        m.instanceMatrix.needsUpdate = true;
        for (let ai = 0; ai < INST_ATTRS.length; ai++) {
          const attr = m.geometry.attributes[INST_ATTRS[ai]];
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, counts[k] * 4);
          attr.needsUpdate = true;
        }
      }
    }
    shadows.visible = shadows.count > 0;
    if (shadows.count) {
      shadows.instanceMatrix.clearUpdateRanges();
      shadows.instanceMatrix.addUpdateRange(0, shadows.count * 16);
      shadows.instanceMatrix.needsUpdate = true;
    }
    shadowMat.opacity = 0.32 * (1 - 0.7 * night);
  }

  return {
    group,
    meshes,
    models,
    begin,
    add,
    end,
    setWorld(w) {
      world = w;
    },
    counts,
    dispose() {
      for (const m of Object.values(meshes)) m.geometry.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
    PHASES,
  };
}
