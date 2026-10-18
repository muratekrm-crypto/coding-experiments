// Boats on the Bay: ferries, tour boats, container ships, ships at anchor, tugs and sailboats.
// Positions come from the deterministic schedule in boatTraffic.js (tracks planned offline on the
// real water mask). Rendering: one InstancedMesh per model (shared body material), one dynamic
// foam-wake ribbon mesh (applyDepthBias over the y = 0 sea), nav lights into the shared LightBatch.
// Zero allocations per frame (floats travel through scratch objects, never as call arguments).
// Ferries and tour boats keep their service hours (no ferries at 3 am).
import * as THREE from 'three';
import routesData from './data/routes.json';
import { createBoatTraffic, createBoatEnv } from './boatTraffic.js';
import { buildBoatModels } from './boatModels.js';
import { writePoseP } from './aircraftView.js';
import { markRange } from './attrs.js';
import { toLinear } from './meshBuilder.js';
import { applyDepthBias } from '../core/depth.js';

const D2R = Math.PI / 180;

/** Livery palettes per model: [primary (hull), secondary (stripe/funnel/roof)] sRGB hex. */
const LIVERIES = {
  ferry: [[0xeeeeea, 0xa8322d], [0xeeeeea, 0x1d4e7a], [0xeeeeea, 0x1f7a8c], [0xf0efe9, 0x2b2f6b]],
  tour: [[0xf0f0ec, 0x1d3a6b], [0xeeeeea, 0x0e6b5e], [0x1d3557, 0xf2f2ee]],
  ship: [[0x1b2a3a, 0xd8b03a], [0x6e1d1d, 0xe5e5e0], [0x1e3d2f, 0xe0e0da], [0x222426, 0xc0392b], [0x2b4f7a, 0xe8e8e2]],
  bulker: [[0x1e2a33, 0xc9b23a], [0x6b2a20, 0xd8d8d0], [0x2c3e50, 0xe07b28]],
  tug: [[0xb3261e, 0xf0f0ea], [0x1f5f3a, 0xf0f0ea], [0x1d3d6b, 0xd8b03a], [0x222426, 0xc0392b]],
  sail: [[0xf4f4f0, 0x1d3557], [0xf4f4f0, 0xa8322d], [0x1d3557, 0xf4f4f0], [0xf4f4f0, 0x2a7a8c], [0x8a1c1c, 0xf4f4f0]],
};
// Constant vectors read per frame are Float64Arrays (one element kind at every load site: a site
// that sees both integer-only and fractional plain arrays boxes the doubles in V8's mid tier)
const vec = (a) => Float64Array.from(a);
// (leading brand keys: private hidden classes, see boatTraffic.js createBoatEnv)
const LIN = Object.fromEntries(Object.entries(LIVERIES).map(([k, list]) => [k, list.map(([p, s]) => ({ ambBoatLivery: 1, p: vec(toLinear(p)), s: vec(toLinear(s)) }))]));

const CAPS = { ferry: 12, tour: 6, ship: 4, bulker: 4, tug: 4, sail: 22 };
/** Service hours (local clock) per kind: ferries ~05:30–23:00, tour/excursion boats ~08:30–21:00. */
export const SERVICE_HOURS = Object.freeze({ ferry: [5.5, 23], tour: [8.5, 21] });
/** s of real time over which a sailboat fades in/out when the night factor crosses its threshold */
const SAIL_FADE = 1.5;
/**
 * Solid height above the waterline (m) per MODEL, from the model bounding boxes (+ ~1.5 m): the
 * container ship tops out at 48 m (bridge + mast), the bulker at 36.5 m. Sailboats are not solid.
 */
const SOLID_TOP = { ferry: 12, tour: 14, ship: 50, bulker: 38, tug: 12 };
/**
 * Obstacle label per model: a generic noun the UI localizes on the crash screen ("Collided with a
 * ferry" / "Bir feribot ile çarpıştınız" — see src/ui/crash-reasons.js).
 */
const CRASH_LABEL = { ferry: 'a ferry', tour: 'a boat', ship: 'a ship', bulker: 'a ship', tug: 'a boat', sail: 'a boat' };
const WAKE_K = 14; // ribbon segments per boat
const WAKE_AGE = { ferry: 42, tour: 40, ship: 130, tug: 40, sail: 14, anchored: 0 };

const LIGHT = {
  mast: vec([1, 0.96, 0.88]),
  port: vec([1, 0.08, 0.05]),
  stbd: vec([0.1, 1, 0.35]),
  stern: vec([1, 0.95, 0.85]),
  deck: vec([1, 0.82, 0.55]),
  flood: vec([1, 0.86, 0.62]),
  anchor: vec([1, 0.95, 0.85]),
};

function makeInstanced(geometry, material, max, name) {
  const mk = () => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('iLivA', mk());
  geometry.setAttribute('iLivB', mk());
  geometry.setAttribute('iState', mk());
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.name = name;
  return mesh;
}

/** Foam material: lit (dark at night), soft V arms + turbulent centre wash, biased over the sea. */
function createWakeMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2f6f8, roughness: 0.92, metalness: 0, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWake;\nattribute float aWash;\nvarying vec4 vWake;\nvarying float vWash;\nvarying vec2 vWxz;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWake = aWake;\nvWash = aWash;\nvWxz = position.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vWake;
varying float vWash;
varying vec2 vWxz;
float wkHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wkNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wkHash(i), wkHash(i + vec2(1, 0)), f.x), mix(wkHash(i + vec2(0, 1)), wkHash(i + vec2(1, 1)), f.x), f.y);
}`,
      )
      .replace(
        '#include <alphamap_fragment>',
        `#include <alphamap_fragment>
{
  // vWake: x lateral offset (m, signed), y age 0..1, z strength, w half width (m); vWash: wash half width (m)
  float lat = abs(vWake.x);
  float hw = max(vWake.w, 0.1);
  float age = clamp(vWake.y, 0.0, 1.0);
  float n = wkNoise(vWxz * 0.09) * 0.55 + wkNoise(vWxz * 0.31) * 0.3 + wkNoise(vWxz * 1.1) * 0.15;
  // Kelvin arms: bright crests just inside the ribbon edge, widening and fading with age
  float armW = 1.5 + 5.0 * age;
  float arms = smoothstep(hw - armW * 2.2, hw - armW * 0.6, lat) * (1.0 - smoothstep(hw - armW * 0.6, hw, lat)) * pow(1.0 - age, 1.3);
  // turbulent wash behind the hull
  float wash = (1.0 - smoothstep(vWash * 0.55, vWash, lat)) * exp(-age * 4.5);
  float nn = n * n * 1.6;
  float foam = arms * (0.3 + 0.8 * n) + wash * (0.25 + nn) * (0.75 + 0.25 * smoothstep(vWash * 0.9, 0.0, lat));
  diffuseColor.a *= clamp(foam * vWake.z * 1.35, 0.0, 0.95);
  if (diffuseColor.a < 0.01) discard;
}`,
      );
  };
  mat.customProgramCacheKey = () => 'ambient-wake-v3';
  applyDepthBias(mat, 0.0025);
  return mat;
}

/**
 * @param {object} ctx
 * @param {{bodyMaterial: THREE.Material, lights: import('./lights.js').LightBatch, seed: number}} opt
 */
export function createBoats(ctx, { bodyMaterial, lights, seed = 1 }) {
  const traffic = createBoatTraffic(routesData, { seed });
  const models = buildBoatModels();
  const group = new THREE.Group();
  group.name = 'ambient-boats';
  const meshes = {};
  for (const [key, m] of Object.entries(models)) {
    meshes[key] = makeInstanced(m.geometry, bodyMaterial, CAPS[key], `ambient-boat-${key}`);
    group.add(meshes[key]);
  }
  const counts = Object.fromEntries(Object.keys(models).map((k) => [k, 0]));

  // ---- wake ribbons (one draw call)
  const maxWakes = traffic.boats.length;
  const vPer = (WAKE_K + 2) * 2;
  const wakePos = new Float32Array(maxWakes * vPer * 3);
  const wakeAttr = new Float32Array(maxWakes * vPer * 4);
  const wakeWash = new Float32Array(maxWakes * vPer);
  const idx = [];
  for (let b = 0; b < maxWakes; b++) {
    const o = b * vPer;
    for (let k = 0; k < WAKE_K + 1; k++) {
      const a = o + k * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const wakeGeo = new THREE.BufferGeometry();
  wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3).setUsage(THREE.DynamicDrawUsage));
  wakeGeo.setAttribute('aWake', new THREE.BufferAttribute(wakeAttr, 4).setUsage(THREE.DynamicDrawUsage));
  wakeGeo.setAttribute('aWash', new THREE.BufferAttribute(wakeWash, 1).setUsage(THREE.DynamicDrawUsage));
  wakeGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(maxWakes * vPer * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  wakeGeo.setIndex(idx);
  wakeGeo.setDrawRange(0, 0);
  const wakeMat = createWakeMaterial();
  const wakes = new THREE.Mesh(wakeGeo, wakeMat);
  wakes.frustumCulled = false;
  wakes.renderOrder = 1;
  wakes.name = 'ambient-wakes';
  group.add(wakes);

  // ---- per-frame state (preallocated; every float field starts as a double so it stays unboxed,
  // and every object starts with a unique brand key so its hidden class is private — see
  // createBoatEnv in boatTraffic.js)
  const mkPose = () => ({ ambBoatPose: 1, t: 0.5, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, speed: 0.5, alpha: 0.5, wake: 0.5, sail: 0.5, s: 1.5, moving: false, backing: false });
  const pose = mkPose();
  const past = mkPose();
  const R = new Float32Array(9);
  const env = createBoatEnv(); // the sampler's complete env record (one hidden class, double fields)
  /** Scratch wake vertex pair (see putWake). */
  const W = { ambWake: 1, x: 0.5, z: 0.5, dx: 0.5, dz: 0.5, halfW: 0.5, age: 0.5, strength: 0.5, wash: 0.5 };
  const MODEL_KEYS = Object.keys(models);
  // light positions as Float64Arrays (see `vec`)
  const LIGHTS = {};
  for (const key of MODEL_KEYS) LIGHTS[key] = models[key].lights.map((l) => ({ ambBoatLight: 1, kind: l.kind, p: vec(l.p) }));
  // Per-model handles taken once: the per-frame code writes into these typed arrays and never reads
  // three.js objects (shared app-wide classes: a hidden class deprecated by another system leaves
  // V8's mid tier without usable feedback for such loads — see index.js)
  const recs = {};
  for (const key of MODEL_KEYS) {
    const m = meshes[key];
    const at = m.geometry.attributes;
    recs[key] = { ambBoatMesh: 1, mesh: m, cap: CAPS[key], inst: m.instanceMatrix.array, A: at.iLivA.array, B: at.iLivB.array, S: at.iState.array, attrs: [m.instanceMatrix, at.iLivA, at.iLivB, at.iState] };
  }
  const wakeAttrs = [wakeGeo.attributes.position, wakeGeo.attributes.aWake, wakeGeo.attributes.aWash];
  const wakeRange = wakeGeo.drawRange;
  let frame = { T: 0, night: 0, hour: 12 };
  const live = traffic.boats.map((b) => ({
    ambBoatLive: 1,
    boat: b,
    wakeAge: WAKE_AGE[b.kind] ?? 0, // s of wake behind the hull (0 = none)
    wakeK: b.kind === 'sail' ? 0.4 : 1, // wake strength factor
    entry: { ambBoat: 1, x: 0.5, y: 0.5, z: 0.5, heading: 0.5, type: b.kind, model: b.model, name: b.name, speed: 0.5, length: b.hull.length, visible: false },
    x: 0.5,
    z: 0.5,
    hdg: 0.5,
    alpha: 0.5,
    fade: -1.5, // sailboats: shown alpha, easing toward the sampler's present/absent (< 0: not yet set)
  }));
  let nWake = 0;

  /** Writes vertex pair k of wake ribbon block o from the scratch record W. */
  function putWake(o, k) {
    const x = W.x;
    const z = W.z;
    const halfW = W.halfW;
    const age = W.age;
    const strength = W.strength;
    const wash = W.wash;
    const rx = -W.dz; // right = (-dz, dx)
    const rz = W.dx;
    const i0 = (o + k * 2) * 3;
    wakePos[i0] = x - rx * halfW;
    wakePos[i0 + 1] = 0.05;
    wakePos[i0 + 2] = z - rz * halfW;
    wakePos[i0 + 3] = x + rx * halfW;
    wakePos[i0 + 4] = 0.05;
    wakePos[i0 + 5] = z + rz * halfW;
    const j0 = (o + k * 2) * 4;
    wakeAttr[j0] = -halfW;
    wakeAttr[j0 + 1] = age;
    wakeAttr[j0 + 2] = strength;
    wakeAttr[j0 + 3] = halfW;
    wakeAttr[j0 + 4] = halfW;
    wakeAttr[j0 + 5] = age;
    wakeAttr[j0 + 6] = strength;
    wakeAttr[j0 + 7] = halfW;
    wakeWash[o + k * 2] = wash;
    wakeWash[o + k * 2 + 1] = wash;
  }

  /**
   * Foam ribbon for boat b: the bow wave, then the stern positions the boat had `age` seconds ago
   * (sampled from the schedule itself, so curves, docking and pivots shape the wake correctly);
   * the ribbon widens with age like a Kelvin wake.
   */
  function writeWake(l) {
    const b = l.boat;
    const T = frame.T;
    const A = l.wakeAge;
    if (A === 0 || nWake >= maxWakes) return;
    const strength = pose.wake * (pose.backing ? 0.25 : 1) * l.wakeK;
    if (strength < 0.02) return;
    const L = b.hull.length;
    const beam = b.hull.beam;
    const o = nWake * vPer;
    nWake++;
    const h0 = pose.hdg * D2R;
    const fx = Math.sin(h0);
    const fz = -Math.cos(h0);
    // bow wave: foam hugging the hull sides from the bow back
    W.x = pose.x + fx * L * 0.5;
    W.z = pose.z + fz * L * 0.5;
    W.dx = fx;
    W.dz = fz;
    W.halfW = beam * 0.35;
    W.age = 0.02;
    W.strength = strength * 0.8;
    W.wash = 0;
    putWake(o, 0);
    for (let k = 0; k <= WAKE_K; k++) {
      const f = k / WAKE_K;
      const age = A * f * f;
      past.t = T - age;
      traffic.sampleAt(b, past, env);
      const h = past.hdg * D2R;
      const dx = Math.sin(h);
      const dz = -Math.cos(h);
      const v = Math.abs(past.speed);
      // Kelvin wedge: half-angle ≈ 19.5° (tan ≈ 0.35) of the distance run since that moment
      W.x = past.x - dx * L * 0.48;
      W.z = past.z - dz * L * 0.48;
      W.dx = dx;
      W.dz = dz;
      W.halfW = beam * 0.62 + 0.33 * v * age;
      W.age = f;
      const vk = v * 0.5 + 0.2;
      W.strength = strength * (vk < 1 ? vk : 1);
      W.wash = beam * (0.5 + 0.9 * f);
      putWake(o, k + 1);
    }
  }

  // ---- obstacles: large hulls are solid (oriented boxes)
  const solidKinds = SOLID_TOP;
  const obstacle = {
    name: 'ambient-boats',
    test(x, y, z, r) {
      if (!group.visible || y > 70 + r) return null;
      for (let i = 0; i < live.length; i++) {
        const l = live[i];
        const top = solidKinds[l.boat.model];
        if (!top || l.alpha < 0.5) continue;
        const dx = x - l.x;
        const dz = z - l.z;
        const hl = l.boat.hull.length / 2;
        const reach = hl + r + 10;
        if (dx * dx + dz * dz > reach * reach) continue;
        const h = l.hdg * D2R;
        const fx = Math.sin(h);
        const fz = -Math.cos(h);
        let along = dx * fx + dz * fz;
        let across = -dx * fz + dz * fx;
        if (along < 0) along = -along;
        if (across < 0) across = -across;
        if (along < hl + r && across < l.boat.hull.beam / 2 + r && y < top + r && y > -4 - r) return { name: 'boat', label: CRASH_LABEL[l.boat.model] ?? 'a boat', boat: l.boat.name };
      }
      return null;
    },
  };

  function addLights(model, b) {
    const night = frame.night;
    if (night < 0.02) return;
    const T = frame.T;
    const L = LIGHTS[model];
    const I0 = night * pose.alpha;
    const lt = lights.tmp;
    for (let k = 0; k < L.length; k++) {
      const l = L[k];
      const lx = l.p[0];
      const ly = l.p[1];
      const lz = l.p[2];
      let c = LIGHT[l.kind];
      let I = 0;
      let size = 0.5;
      // beam direction in body frame → world
      let bx = 0;
      let bz = 0;
      let pow = 0;
      switch (l.kind) {
        case 'mast':
          I = 3.2;
          bz = -1;
          pow = 0.5;
          break;
        case 'port':
          I = 2.6;
          bx = -0.93;
          bz = -0.37;
          pow = 1.4;
          break;
        case 'stbd':
          I = 2.6;
          bx = 0.93;
          bz = -0.37;
          pow = 1.4;
          break;
        case 'stern':
          I = 2.2;
          bz = 1;
          pow = 1.2;
          break;
        case 'anchor':
          I = 3.0;
          break;
        case 'deck':
          I = 1.6;
          size = 1.2;
          break;
        case 'flood':
          I = 4.5;
          size = 3.0;
          break;
        default:
          continue;
      }
      if (b.kind === 'sail' && l.kind === 'mast') {
        c = LIGHT.mast; // tricolour masthead simplified to white
      }
      // gentle twinkle on the water for the big floods
      if (l.kind === 'flood') I *= 0.9 + 0.1 * Math.sin(T * 3 + k);
      lt.x = pose.x + R[0] * lx + R[1] * ly + R[2] * lz;
      lt.y = pose.y + R[3] * lx + R[4] * ly + R[5] * lz;
      lt.z = pose.z + R[6] * lx + R[7] * ly + R[8] * lz;
      lt.r = c[0];
      lt.g = c[1];
      lt.b = c[2];
      lt.I = I * I0;
      lt.size = size;
      lt.dx = R[0] * bx + R[2] * bz;
      lt.dy = R[3] * bx + R[5] * bz;
      lt.dz = R[6] * bx + R[8] * bz;
      lt.pow = pow;
      lights.push();
    }
  }

  return {
    group,
    traffic,
    meshes,
    counts,
    obstacle,
    get count() {
      let n = 0;
      for (const k in counts) n += counts[k];
      return n;
    },
    /**
     * @param {{T:number, night:number, windFrom:number, hour:number, rdt?:number}} f shared frame
     *   state (rdt: real seconds since the last frame, also while paused — sailboat fades)
     * @param {object[]} out ctx.ambient.boats (refilled in place)
     */
    update(f, out) {
      frame = f;
      const T = f.T;
      env.night = f.night;
      env.windFromDeg = f.windFrom;
      const hour = ((f.hour % 24) + 24) % 24;
      const rdt = f.rdt;
      const fadeStep = rdt > 0 ? rdt / SAIL_FADE : 1; // (no frame time: snap)
      for (let k = 0; k < MODEL_KEYS.length; k++) counts[MODEL_KEYS[k]] = 0;
      nWake = 0;
      let nOut = 0;
      for (let i = 0; i < live.length; i++) {
        const l = live[i];
        const b = l.boat;
        pose.t = T;
        traffic.sampleAt(b, pose, env);
        if (b.sail) {
          // each sailboat is present or not at a given night factor (boatTraffic: its own point of
          // dusk); a change — the time of day being animated — fades over SAIL_FADE s instead of popping
          const target = pose.alpha;
          let fa = l.fade;
          if (fa < 0) fa = target;
          else if (fa < target) {
            fa += fadeStep;
            if (fa > target) fa = target;
          } else if (fa > target) {
            fa -= fadeStep;
            if (fa < target) fa = target;
          }
          l.fade = fa;
          if (fa !== target) {
            pose.alpha = fa;
            const wk = Math.abs(pose.speed) / b.vRef;
            pose.wake = (wk < 1 ? wk : 1) * fa;
          }
        }
        const svc = SERVICE_HOURS[b.kind];
        if (svc !== undefined && (hour < svc[0] || hour >= svc[1])) pose.alpha = 0; // tied up for the night
        l.x = pose.x;
        l.z = pose.z;
        l.hdg = pose.hdg;
        l.alpha = pose.alpha;
        const e = l.entry;
        e.visible = pose.alpha > 0.02;
        if (!e.visible) continue;
        const rec = recs[b.model];
        const n = counts[b.model];
        if (rec === undefined || n >= rec.cap) continue;
        counts[b.model] = n + 1;
        pose.s = 1;
        writePoseP(rec.inst, n * 16, pose, R);
        const pal = LIN[b.model];
        const liv = pal[b.livery % pal.length];
        const A = rec.A;
        const B = rec.B;
        const S = rec.S;
        A[n * 4] = liv.p[0];
        A[n * 4 + 1] = liv.p[1];
        A[n * 4 + 2] = liv.p[2];
        A[n * 4 + 3] = 2;
        B[n * 4] = liv.s[0];
        B[n * 4 + 1] = liv.s[1];
        B[n * 4 + 2] = liv.s[2];
        B[n * 4 + 3] = pose.alpha;
        S[n * 4] = 1;
        S[n * 4 + 1] = (T * 2.1 + b.phase) % 6.2832; // radar
        S[n * 4 + 2] = pose.sail;
        S[n * 4 + 3] = 0;
        writeWake(l);
        addLights(b.model, b);
        e.x = pose.x;
        e.y = pose.y;
        e.z = pose.z;
        e.heading = pose.hdg;
        e.speed = pose.speed;
        out[nOut++] = e;
      }
      out.length = nOut;
      for (let k = 0; k < MODEL_KEYS.length; k++) {
        const rec = recs[MODEL_KEYS[k]];
        const m = rec.mesh;
        const c = counts[MODEL_KEYS[k]];
        m.count = c;
        m.visible = c > 0;
        if (c) for (let a = 0; a < rec.attrs.length; a++) markRange(rec.attrs[a], c * 4);
      }
      wakeRange.count = nWake * (WAKE_K + 1) * 6;
      wakes.visible = nWake > 0;
      if (nWake) for (let a = 0; a < wakeAttrs.length; a++) markRange(wakeAttrs[a], nWake * vPer);
    },
    dispose() {
      for (const m of Object.values(meshes)) m.geometry.dispose();
      wakeGeo.dispose();
      wakeMat.dispose();
    },
  };
}
