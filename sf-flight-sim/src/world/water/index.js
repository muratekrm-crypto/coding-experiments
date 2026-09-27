// Water system (Agent B): the y = 0 ocean/bay surface to the horizon.
// One instanced draw call (CDLOD patches over the camera-centred ocean quadtree, skipping land),
// plus two small per-frame GPU passes that animate the wave patches.
//
// Public API (engine.water):
//   mesh, material, uniforms, waves (current wave set), setFoam(0..1)
//   getWaveHeight(x, z)  approximate surface elevation (Gerstner part) for floats/spray/cameras

import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { CDLODSelector, createPatchGeometry } from '../terrain/cdlod.js';
import { createWaterMaterial, MAX_GER } from './material.js';
import { buildWaves, swellWaves, WavePatches, PATCH_A, PATCH_B } from './waves.js';
import { PlanarReflection } from './reflection.js';

const LEAF = 64;
const LEVELS = 14;           // root 64 * 2^13 = 524 km (horizon at 250 km far plane)
const MAX_PATCHES = 1500;
const LAND_SKIP = 2.5;       // nodes whose terrain minimum is above this carry no water

export async function create(engine, { onProgress } = {}) {
  onProgress?.(0.1, 'water');
  const env = engine.env;
  const su = engine.sharedUniforms;
  const terrain = engine.terrain;

  // terrain sampling uniforms (shared by reference); dummies => deep ocean everywhere
  let tu = terrain?.uniforms;
  if (!tu) {
    console.warn('[water] no terrain system — rendering open ocean everywhere');
    const dummy = new THREE.DataTexture(new Uint16Array([0xd380, 0xe7d0]), 1, 1, THREE.RGFormat, THREE.HalfFloatType);
    dummy.needsUpdate = true;
    tu = {
      tHsI: { value: dummy }, tHsO: { value: dummy }, tRectI: { value: new THREE.Vector4(0, 0, 1, 1) }, tRectO: { value: new THREE.Vector4(0, 0, 1, 1) },
      tTexel: { value: new THREE.Vector2(1, 1) }, tHas: { value: new THREE.Vector4(0, 0, 1, 1) },
    };
  }
  const tmp = new Float32Array(2);
  const bounds = (level, x0, z0, size, out) => {
    if (terrain?.boundsOf) {
      terrain.boundsOf(x0, z0, size, tmp);
      if (tmp[0] > LAND_SKIP) return false;
    }
    out[0] = -3.5; out[1] = 3.5;
    return true;
  };

  const quality = () => engine.settings.get('water') || 'high';
  const gridFor = (q) => (q === 'low' ? 16 : 32);
  let gridN = gridFor(quality());
  const LODK = 2.0;
  const selector = new CDLODSelector({ leafSize: LEAF, levels: LEVELS, gridN, lodK: LODK, bounds, maxInstances: MAX_PATCHES });
  let geometry = createPatchGeometry(gridN, MAX_PATCHES);
  const { material, uniforms: u } = createWaterMaterial(tu, su);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'water';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 100;       // after all default opaque geometry (it blends over the seabed)
  mesh.receiveShadow = false;
  engine.scene.add(mesh);

  let patches = null;
  try { patches = new WavePatches(engine.renderer, 256); } catch (e) { console.warn('[water] wave patches unavailable', e); }
  u.wPatchA.value = patches?.rtA.texture || null;
  u.wPatchB.value = patches?.rtB.texture || null;
  u.wPatch.value.x = PATCH_A;
  u.wPatch.value.y = PATCH_B;

  let refl = null;
  const applyQuality = () => {
    const q = quality();
    if (q === 'ultra' && !refl) {
      try { refl = new PlanarReflection(engine.renderer); refl.setSize(engine.width || 1280, engine.height || 720); } catch (e) { console.warn('[water] planar reflection unavailable', e); refl = null; }
    } else if (q !== 'ultra' && refl) { refl.dispose(); refl = null; }
    u.wRefl.value = refl ? refl.rt.texture : null;
    u.wReflOn.value = 0;
    const g = gridFor(q);
    if (g !== gridN) {
      const old = geometry;
      geometry = createPatchGeometry(g, MAX_PATCHES);
      mesh.geometry = geometry;
      old.dispose();
      gridN = g;
      selector.gridN = g;
      selector.setLodK(LODK);
    }
    for (let l = 0; l < 16; l++) {
      const o = Math.min(l, LEVELS - 1) * 4;
      u.wMorph.value[l].set(selector.morph[o], selector.morph[o + 1], selector.morph[o + 2], selector.morph[o + 3]);
    }
    if (patches) patches.enabledB = q !== 'low';
    u.wPatchCtl.value.x = q !== 'low' ? 1 : 0;
    // vertex density ~ d/(lodK*gridN/2) -> keep ~5 vertices per wavelength
    u.wAmp.value.z = (LODK * g) / 10;
  };
  applyQuality();
  const offSettings = engine.events.on('settings', ({ key }) => { if (key === 'water' || key === 'quality') applyQuality(); });

  // ------------------------------------------------------------------ waves from wind
  let waves = null;
  const lastWind = { s: -1, dx: 0, dz: 0 };
  const curWind = { s: 0, dx: 1, dz: 0 };
  const windNow = () => {
    const w = env.wind;
    let s = Math.hypot(w.x, w.z), dx, dz;
    if (s > 0.2) { dx = w.x / s; dz = w.z / s; }
    else {
      s = env.weather?.windSpeed ?? 5;
      const toDeg = ((env.weather?.windDir ?? 290) + 180) * Math.PI / 180; // meteorological "from" -> travels to
      dx = Math.sin(toDeg); dz = -Math.cos(toDeg);
    }
    curWind.s = s; curWind.dx = dx; curWind.dz = dz;
    return curWind;
  };
  const rebuildWaves = (w) => {
    waves = buildWaves(w.s, w.dx, w.dz);
    patches?.setWaves(waves);
    const all = [...waves.gerstner, ...swellWaves()].slice(0, MAX_GER);
    // limit total steepness (no looping crests): sum(Q*A*k) <= 0.75
    let steep = 0;
    for (const g of all) steep += g.q * g.amp * g.k;
    const qs = steep > 0.75 ? 0.75 / steep : 1;
    all.forEach((g, i) => {
      u.wGerA.value[i].set(g.dx, g.dz, g.k, g.amp);
      u.wGerB.value[i].set(g.omega, g.q * g.amp * qs, g.phase, g.swell);
    });
    u.wGerN.value = all.length;
    u.wPatch.value.z = waves.varA;
    u.wPatch.value.w = waves.varB;
    u.wPatchCtl.value.w = THREE.MathUtils.smoothstep(w.s, 4, 12);   // whitecaps
    u.wWindDir.value.set(w.dx, w.dz);
    // bay chop: fetch-limited, weaker than the open ocean
    u.wAmp.value.x = THREE.MathUtils.clamp(0.35 + w.s * 0.02, 0.35, 0.6);
    lastWind.s = w.s; lastWind.dx = w.dx; lastWind.dz = w.dz;
    api.waves = waves;
  };

  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const stats = { patches: 0, triangles: 0 };

  function update() {
    const cam = engine.camera;
    // wind -> waves (rebuild on noticeable change only)
    const w = windNow();
    if (lastWind.s < 0 || Math.abs(w.s - lastWind.s) > 0.4 || (w.dx * lastWind.dx + w.dz * lastWind.dz) < 0.996) rebuildWaves(w);

    const t = su.uTime.value;
    u.wTime.value = t;
    patches?.render(t);

    // sky / lights
    const sky = env.skyEquirect;
    u.wSky.value = sky || null;
    u.wHasSky.value = sky ? 1 : 0;
    u.wZenith.value.set(env.skyZenithColor.r, env.skyZenithColor.g, env.skyZenithColor.b);
    u.wHorizon.value.set(env.skyHorizonColor.r, env.skyHorizonColor.g, env.skyHorizonColor.b);
    u.wMoonDir.value.copy(env.moonDir);
    const m = env.nightFactor * 0.035 * Math.max(0, env.moonDir.y);
    u.wMoonColor.value.set(m * 0.85, m * 0.9, m);
    u.wPixelAngle.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, engine.height || 720);

    // patches
    cam.updateMatrixWorld();
    if (refl) {
      const ok = refl.render(engine.scene, cam);
      u.wReflOn.value = ok ? 1 : 0;
      u.wReflMatrix.value.copy(refl.matrix);
    }
    projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen);
    selector.recenter(cam.position.x, cam.position.z, 65536);
    const attr = geometry.getAttribute('aPatch');
    const n = selector.select(cam.position, frustum, attr.array);
    geometry.instanceCount = n;
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, Math.max(4, n * 4));
    attr.needsUpdate = true;
    stats.patches = n;
    stats.triangles = n * gridN * gridN * 2;
  }

  /** Gerstner surface elevation (m) at x,z — excludes the small patch waves (< 28 m). */
  function getWaveHeight(x, z) {
    let h = 0;
    const tt = u.wTime.value;
    const e = THREE.MathUtils.smoothstep(-x, u.wExpo.value.z, u.wExpo.value.w);
    for (let i = 0; i < u.wGerN.value; i++) {
      const A = u.wGerA.value[i], B = u.wGerB.value[i];
      const sc = B.w > 0.5 ? e * u.wAmp.value.y : u.wAmp.value.x + (1 - u.wAmp.value.x) * e;
      h += A.w * sc * Math.cos(A.z * (A.x * x + A.y * z) - B.x * tt + B.z);
    }
    return h;
  }

  const api = {
    name: 'water',
    order: ORDER.EFFECTS,
    mesh,
    material,
    uniforms: u,
    stats,
    waves: null,
    getWaveHeight,
    setFoam(v) { u.wFoamAmt.value = v; },
    onResize(w, h) { refl?.setSize(w, h); },
    update,
    dispose() {
      offSettings?.();
      engine.scene.remove(mesh);
      geometry.dispose();
      material.dispose();
      patches?.dispose();
      refl?.dispose();
    },
  };
  onProgress?.(1, 'water');
  return api;
}
