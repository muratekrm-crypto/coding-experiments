// GPU-animated road traffic: up to ~3000 cars and trucks on the freeways, trunk/primary roads and
// the landmark bridges, in 2 draw calls (instanced vehicle mesh + night head/tail-light points).
//
// CPU work happens only when the camera has moved ~300 m (or the time of day / quality changed):
// trafficAlloc.js rewrites the per-car attributes. Every frame only the uniforms change; the vertex
// shader places each car on its chain (data texture of uniformly spaced samples: x, y, z, heading).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildRoadNetworkJob } from './roadNetwork.js';
import { createTrafficAllocator, CLASS_RADIUS } from './trafficAlloc.js';
import { MeshBuilder, toLinear } from './meshBuilder.js';
import { markRange } from './attrs.js';
import { ADDITIVE_FOG_GLSL, applyLightScale, createScaleState } from './materials.js';

const CAPACITY = { low: 1200, medium: 2000, high: 3000 };
/** Allocator JIT warm-up calls after (re)building the instances (2 per frame). */
const WARM_CALLS = 16;
const TEX_W = 1024;
const CAR_COLORS = [0xe9eae6, 0x18191b, 0xa9adb1, 0x5d6166, 0x1f3459, 0x8e1c1c, 0x2d4a36, 0xc8bea6, 0x3a6ea5, 0xf2f2ef, 0x7b8086, 0x2a2b2e];

/** Shared GLSL: car pose from the network texture + per-instance attributes. */
const POSE_GLSL = /* glsl */ `
uniform highp sampler2D uRoad;
uniform float uRoadW;
uniform float uTimeMs; // ambient clock in integer ms (a small int is stored unboxed on the JS side)
#define uTime (uTimeMs * 0.001)
attribute vec4 iChain;
attribute vec4 iCar;
attribute vec4 iLook;
vec4 roadTexel(float i) {
  float y = floor(i / uRoadW);
  return texelFetch(uRoad, ivec2(int(i - y * uRoadW), int(y)), 0);
}
// world position of the car reference point (road surface, lane centre), heading (rad), pitch, visibility
void carPose(out vec3 pos, out float hdg, out float pitch, out float vis) {
  float W = iCar.w;
  float u = mod(iCar.x + iCar.y * uTime - iChain.w, W);
  float s = iChain.w + u;
  float f = clamp(s / iChain.z, 0.0, iChain.y - 1.001);
  float i = floor(f);
  float fr = f - i;
  vec4 a = roadTexel(iChain.x + i);
  vec4 b = roadTexel(iChain.x + i + 1.0);
  hdg = mix(a.w, b.w, fr);
  pos = mix(a.xyz, b.xyz, fr);
  pos.xz += vec2(cos(hdg), sin(hdg)) * iCar.z;
  pitch = atan((b.y - a.y) / iChain.z);
  float L = iLook.w;
  float fl = iLook.z;
  float fs = mod(fl, 2.0) > 0.5 ? smoothstep(0.0, 40.0, s) : 1.0;
  float fe = fl > 1.5 ? smoothstep(0.0, 40.0, L - s) : 1.0;
  float we = min(u, W - u);
  float fw = W < L - 1.0 ? smoothstep(0.0, 0.05 * W, we) : 1.0;
  vis = fs * fe * fw;
}
// body (nose −Z) → world: pitch about X, then heading (0 = north, clockwise)
vec3 carToWorld(vec3 p, float hdg, float pitch) {
  float cp = cos(pitch), sp = sin(pitch);
  p = vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
  float ch = cos(hdg), sh = sin(hdg);
  return vec3(p.x * ch - p.z * sh, p.y, p.x * sh + p.z * ch);
}
`;

/** Vehicle base geometry: sedan (aAnim.x = 0) and semi truck (aAnim.x = 1) in one mesh. */
function buildVehicleGeometry() {
  const mb = new MeshBuilder();
  // ---- car (4.6 m): body, cabin; parts by aPaint: 0 body, 1 glass, 4 dark, 5 trailer
  mb.set({ paint: 0, anim: [0, 0, 0, 0] });
  mb.box(0, 0.62, 0, 1.82, 0.7, 4.6, { top: [1, 0.97] });
  mb.set({ paint: 1 });
  mb.box(0, 1.2, 0.25, 1.62, 0.48, 2.5, { top: [0.86, 0.72], topShift: [0, 0.12] });
  mb.set({ paint: 4 });
  mb.box(0, 0.3, 0, 1.7, 0.3, 4.0, { bottom: false });
  // ---- truck (18 m): cab, chassis, trailer
  mb.set({ paint: 0, anim: [1, 0, 0, 0] });
  mb.box(0, 1.85, -7.4, 2.45, 2.5, 2.6, { top: [0.96, 0.9] });
  mb.set({ paint: 1, anim: [1, 0, 0, 0] });
  mb.box(0, 2.4, -8.62, 2.2, 0.8, 0.12);
  mb.set({ paint: 4, anim: [1, 0, 0, 0] });
  mb.box(0, 0.62, -1.2, 2.2, 0.75, 15);
  mb.set({ paint: 5, anim: [1, 0, 0, 0] });
  mb.box(0, 2.45, 1.6, 2.55, 2.9, 13.6);
  const g = mb.build();
  g.deleteAttribute('color');
  g.deleteAttribute('aZone');
  return mergeVertices(g);
}

function createVehicleMaterial(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${POSE_GLSL}
uniform vec3 uColors[12];
attribute float aPaint;
attribute vec4 aAnim;
varying float vPart;
varying vec3 vCarCol;
varying vec3 vLocal;
varying float vTruck;
vec3 cPos; float cHdg; float cPitch; float cVis;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `carPose(cPos, cHdg, cPitch, cVis);
vec3 objectNormal = carToWorld(normal, cHdg, cPitch);
#ifdef USE_TANGENT
vec3 objectTangent = vec3(1.0, 0.0, 0.0);
#endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `float isTruck = step(0.5, iLook.x);
vec3 lp = position;
// size jitter: SUVs / vans are taller and longer
float jit = fract(iLook.y);
if (isTruck < 0.5) { lp.y *= 1.0 + 0.3 * step(0.62, jit) * jit; lp.z *= 0.94 + 0.16 * jit; }
float keep = abs(aAnim.x - isTruck) < 0.5 ? cVis : 0.0;
vec3 transformed = cPos + carToWorld(lp * keep, cHdg, cPitch);
vPart = aPaint;
vLocal = lp;
vTruck = isTruck;
vCarCol = uColors[int(floor(iLook.y))];`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNight;
varying float vPart;
varying vec3 vCarCol;
varying vec3 vLocal;
varying float vTruck;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
int part = int(vPart + 0.5);
vec3 c = vCarCol;
float glass = 0.0;
float lightE = 0.0;
vec3 lightC = vec3(0.0);
if (part == 1) { c = vec3(0.05, 0.06, 0.075); glass = 1.0; }
else if (part == 4) { c = vec3(0.04); }
else if (part == 5) { c = mix(vec3(0.86, 0.86, 0.84), vCarCol, step(0.55, fract(vCarCol.r * 7.0 + vCarCol.b * 3.0))); }
// head / tail lights painted on the front / rear faces
float halfL = vTruck > 0.5 ? 8.7 : 2.3;
float zf = vTruck > 0.5 ? -8.7 : -2.3;
if (vLocal.z < zf + 0.06 && abs(vLocal.x) > 0.42 && abs(vLocal.x) < 0.82 && vLocal.y > 0.55 && vLocal.y < 0.82) { c = vec3(0.95, 0.93, 0.85); lightC = vec3(1.0, 0.92, 0.75); lightE = 1.0; }
if (vLocal.z > (vTruck > 0.5 ? 8.35 : 2.24) && abs(vLocal.x) > 0.5 && abs(vLocal.x) < 0.88 && vLocal.y > 0.62 && vLocal.y < (vTruck > 0.5 ? 1.1 : 0.85)) { c = vec3(0.5, 0.04, 0.03); lightC = vec3(1.0, 0.05, 0.03); lightE = 0.8; }
diffuseColor.rgb = c;`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.1, glass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lightC * lightE * (0.15 + 2.5 * uNight);');
  };
  mat.customProgramCacheKey = () => 'ambient-vehicles-v2';
  return mat;
}

/** Additive head/tail-light sprites with a minimum pixel size (streams visible from the air). */
function createCarLightMaterial(ctx, uniforms) {
  const u = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    ...(ctx.env?.fogUniforms ?? {}),
    ...uniforms,
    uScale: { value: 400 },
  };
  return new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
${POSE_GLSL}
uniform float uScale;
uniform float uNight;
attribute vec3 aSpot; // x: 0 head / 1 tail, y: height, z: unused
varying vec3 vCol;
void main() {
  vec3 cPos; float cHdg; float cPitch; float cVis;
  carPose(cPos, cHdg, cPitch, cVis);
  float isTruck = step(0.5, iLook.x);
  float tail = aSpot.x;
  float halfL = isTruck > 0.5 ? 8.9 : 2.35;
  vec3 lp = vec3(0.0, aSpot.y + isTruck * 0.25, tail > 0.5 ? halfL : -halfL);
  vec3 transformed = cPos + carToWorld(lp, cHdg, cPitch);
  vec4 worldPosition = vec4(transformed, 1.0);
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  float dist = max(-mvPosition.z, 0.5);
  vec3 fwd = vec3(sin(cHdg), 0.0, -cos(cHdg));
  vec3 toCam = normalize(cameraPosition - transformed);
  float facing = tail > 0.5 ? max(dot(toCam, -fwd), 0.0) : max(dot(toCam, fwd), 0.0);
  float I = (tail > 0.5 ? 1.1 : 1.6) * mix(0.32, 1.0, facing * facing) * uNight * cVis;
  float px = 1.15 * uScale / dist;
  float size = clamp(px, 1.8, 6.0);
  I *= mix(0.55, 1.0, clamp(px / 1.8, 0.0, 1.0));
  vCol = (tail > 0.5 ? vec3(1.0, 0.06, 0.03) : vec3(1.0, 0.9, 0.7)) * I;
  gl_PointSize = I > 0.003 ? size * 2.0 : 0.0;
  #include <logdepthbuf_vertex>
  {
    #include <fog_vertex>
  }
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
varying vec3 vCol;
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c) * 4.0;
  float a = exp(-d2 * 2.4) + exp(-d2 * 0.6) * 0.18;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol * a, 1.0);
  ${ADDITIVE_FOG_GLSL}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
  });
}

/** Loads the raw roads (ctx.city.roads when it is the loader format, else roads.bin). */
async function loadRoadsData(ctx) {
  const r = ctx.city?.roads;
  if (r && r.xs && r.zs && r.start && r.length && r.oneway) return r;
  const { loadRoads } = await import('../data/roads.js');
  return loadRoads(await ctx.data.binary('roads.bin'));
}

/**
 * @param {object} ctx
 * @param {{seed:number, activity:(h:number)=>number}} opt
 * @returns {Promise<object|null>}
 */
export async function createRoadTraffic(ctx, { seed = 1 } = {}) {
  const group = new THREE.Group();
  group.name = 'ambient-roads';
  const uniforms = {
    uRoad: { value: null },
    uRoadW: { value: TEX_W },
    uTimeMs: { value: 0 },
    uNight: { value: 0 },
    uColors: { value: CAR_COLORS.map((c) => new THREE.Color().fromArray(toLinear(c))) },
  };
  // per-frame uniform handles + last written values (see index.js: the per-frame code does not
  // read through three.js objects)
  const uTimeMs = uniforms.uTimeMs;
  const uNight = uniforms.uNight;
  const live = { ambRoadLive: 1, night: -1.5 };
  const scaleState = createScaleState();
  let lightScaleU = null; // the light material's uScale (set when the instances are built)
  let instAttrs = []; // the per-car instance attributes (set when the instances are built)
  let roads = null;
  try {
    roads = await loadRoadsData(ctx);
  } catch (err) {
    console.warn('[ambient] road data unavailable — no road traffic', err);
    return null;
  }

  let net = null;
  let alloc = null;
  let mesh = null;
  let points = null;
  let tex = null;
  let lightMat = null;
  let geo = null;
  let ptsGeo = null;
  let bridgeKeys = '';
  let checkIn = 0; // frames until the next rebuild check
  let warmK = WARM_CALLS; // allocator JIT warm-up calls done (see update)
  let job = null; // time-sliced network build in progress
  let jobT0 = 0;
  const state = { built: false, buildMs: 0, chains: 0, samples: 0, cars: 0, bridges: 0 };

  function bridgeSignature() {
    const bp = ctx.landmarks?.bridgePaths;
    return bp ? Object.keys(bp).sort().join(',') : '';
  }
  // cheap change detection for the periodic check (no allocation unless something changed)
  let seenBp = null;
  let seenBpCount = 0;
  function bridgesChanged() {
    const bp = ctx.landmarks?.bridgePaths ?? null;
    let n = 0;
    if (bp) for (const k in bp) n++;
    if (bp === seenBp && n === seenBpCount) return false;
    seenBp = bp;
    seenBpCount = n;
    return bridgeSignature() !== bridgeKeys;
  }

  /** Starts a (time-sliced) network build; false while the terrain is not there yet. */
  function startBuild() {
    const t = ctx.world?.terrain;
    if (!t?.getHeight) return false;
    bridgeKeys = bridgeSignature();
    jobT0 = performance.now();
    job = buildRoadNetworkJob(roads, {
      heightAt: (x, z) => {
        const h = t.getHeight(x, z);
        return Number.isFinite(h) ? Math.max(h, 0) : 0;
      },
      isWater: t.isWater ? (x, z) => t.isWater(x, z) : () => false,
      bridgePaths: ctx.landmarks?.bridgePaths ?? {},
    });
    return true;
  }

  /** Advances the build for ≤ budget ms; uploads the GPU resources when it completes. */
  function stepBuild(budget) {
    const t0 = performance.now();
    for (;;) {
      const r = job.next();
      if (r.done) {
        job = null;
        finishBuild(r.value);
        return;
      }
      if (performance.now() - t0 > budget) return;
    }
  }

  function finishBuild(network) {
    const t0 = performance.now();
    disposeGpu();
    net = network;
    const rows = Math.max(1, Math.ceil(net.samples / TEX_W));
    const texData = new Float32Array(TEX_W * rows * 4);
    texData.set(net.data);
    tex = new THREE.DataTexture(texData, TEX_W, rows, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    uniforms.uRoad.value = tex;
    buildInstances();
    state.built = true;
    state.buildMs = Math.round(performance.now() - jobT0);
    state.uploadMs = Math.round(performance.now() - t0);
    state.chains = net.chains.length;
    state.samples = net.samples;
    state.bridges = net.stats.bridgeChains;
    return true;
  }

  /** Allocator + instanced vehicle / light geometry for the current quality (network unchanged). */
  function buildInstances() {
    disposeInstances();
    const cap = CAPACITY[ctx.settings?.quality] ?? CAPACITY.high;
    alloc = createTrafficAllocator(net, { capacity: cap, seed });
    warmK = 0;
    const base = buildVehicleGeometry();
    geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    for (const name of ['position', 'normal', 'aPaint', 'aAnim']) geo.setAttribute(name, base.getAttribute(name));
    const iChain = new THREE.InstancedBufferAttribute(alloc.iChain, 4).setUsage(THREE.DynamicDrawUsage);
    const iCar = new THREE.InstancedBufferAttribute(alloc.iCar, 4).setUsage(THREE.DynamicDrawUsage);
    const iLook = new THREE.InstancedBufferAttribute(alloc.iLook, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iChain', iChain);
    geo.setAttribute('iCar', iCar);
    geo.setAttribute('iLook', iLook);
    instAttrs = [iChain, iCar, iLook];
    geo.instanceCount = 0;
    mesh = new THREE.Mesh(geo, vehicleMat);
    mesh.frustumCulled = false;
    mesh.name = 'ambient-vehicles';
    group.add(mesh);
    // head / tail light sprites (2 per vehicle) sharing the instance attributes
    ptsGeo = new THREE.InstancedBufferGeometry();
    ptsGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    ptsGeo.setAttribute('aSpot', new THREE.Float32BufferAttribute([0, 0.68, 0, 1, 0.75, 0], 3));
    ptsGeo.setAttribute('iChain', iChain);
    ptsGeo.setAttribute('iCar', iCar);
    ptsGeo.setAttribute('iLook', iLook);
    ptsGeo.instanceCount = 0;
    lightMat = createCarLightMaterial(ctx, uniforms);
    lightScaleU = lightMat.uniforms.uScale;
    scaleState.v = -1.5; // a new uniform: write it on the next frame
    points = new THREE.Points(ptsGeo, lightMat);
    points.frustumCulled = false;
    points.renderOrder = 21;
    points.name = 'ambient-vehicle-lights';
    group.add(points);
  }

  function disposeInstances() {
    if (mesh) group.remove(mesh);
    if (points) group.remove(points);
    geo?.dispose();
    ptsGeo?.dispose();
    lightMat?.dispose();
    mesh = points = geo = ptsGeo = lightMat = null;
    alloc = null;
  }

  function disposeGpu() {
    disposeInstances();
    tex?.dispose();
    tex = null;
    state.built = false;
  }

  const vehicleMat = createVehicleMaterial(uniforms);
  startBuild(); // built in slices during the first frames (the menu); retried if the terrain is late

  function markAll() {
    for (let k = 0; k < instAttrs.length; k++) markRange(instAttrs[k], alloc.state.count * 4);
  }

  let lastDensity = -1;
  let lastQuality = ctx.settings?.quality;
  return {
    group,
    state,
    get count() {
      return alloc ? alloc.state.count : 0;
    },
    get network() {
      return net;
    },
    get allocator() {
      return alloc;
    },
    /**
     * @param {{T:number, night:number, activity:number}} f shared frame state (ambient clock,
     *   night 0..1, diurnal traffic density 0..1)
     */
    update(f) {
      if (job) stepBuild(state.built ? 2 : 4);
      if (!job && --checkIn <= 0) {
        checkIn = 120; // ~2 s at 60 fps (frame-counted: no wall-clock reads on the hot path)
        // late terrain / late landmark bridges → (re)build the network; quality → new allocator
        const q = ctx.settings?.quality;
        if (!state.built || bridgesChanged()) {
          lastQuality = q;
          startBuild();
          lastDensity = -1;
        } else if (q !== lastQuality) {
          lastQuality = q;
          buildInstances();
          lastDensity = -1;
        }
      }
      if (!state.built || !mesh) return;
      let fresh = false;
      if (warmK < WARM_CALLS) {
        // JIT warm-up of the allocator, two calls per frame for its first frames (it then runs
        // optimized from the start; see trafficAlloc.warm). It overwrote the instance arrays:
        // allocate for the camera below, in the same frame.
        alloc.warm(net.data, warmK, 2);
        warmK += 2;
        fresh = true;
      }
      const cam = ctx.camera.position;
      const density = Math.round(f.activity * 20) / 20;
      const s = alloc.state;
      const mx = cam.x - s.lastX;
      const mz = cam.z - s.lastZ;
      const moved = Math.sqrt(mx * mx + mz * mz);
      if (fresh || !(moved < 300) || density !== lastDensity) {
        lastDensity = density;
        alloc.allocate(net.data, cam.x, cam.z, density);
        geo.instanceCount = s.count;
        ptsGeo.instanceCount = s.count;
        markAll();
        state.cars = s.count;
      }
      uTimeMs.value = (f.T * 1000) | 0; // integer: no heap number per frame
      if (live.night !== f.night) {
        // on change only, compared with our own copy (never read back through three.js objects)
        live.night = f.night;
        uNight.value = f.night;
      }
      mesh.visible = s.count > 0;
      points.visible = s.count > 0 && f.night > 0.04;
      applyLightScale(lightScaleU, ctx, scaleState);
    },
    dispose() {
      disposeGpu();
      vehicleMat.dispose();
    },
    CLASS_RADIUS,
  };
}
