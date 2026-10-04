// LAIS world: sky, sun, environment lighting, terrain, track surface, walls/fences, grandstands + crowd,
// infield/pits, surroundings and far field. See docs/ARCHITECTURE.md (World contract).
import * as THREE from 'three';
import { computeSkyParams, skyUniforms, createSkyDome, TIME_PRESETS } from './sky.js';
import { installAerialFog, uninstallAerialFog, StaticShadow } from './atmosphere.js';
import { QUALITY, createMaterials } from './materials.js';
import { buildTrackSurface } from './trackSurface.js';
import { buildWalls } from './walls.js';
import { buildStands } from './stands.js';
import { buildInfield } from './infield.js';
import { buildSurroundings } from './surroundings.js';
import { buildFarField } from './farfield.js';

export { QUALITY };

export function createWorld({ renderer, track, quality = 'high', time = 'afternoon', options = {} }) {
  const t0 = performance.now();
  const Q = QUALITY[quality] || QUALITY.high;
  const scene = new THREE.Scene();
  scene.name = 'LAIS-world';
  const preset = typeof time === 'string' ? TIME_PRESETS[time] || TIME_PRESETS.afternoon : time;
  const sky = computeSkyParams(preset);
  const sunDir = sky.sunDir.clone();

  // aerial perspective for every fogged material
  installAerialFog(sky.aerial, sunDir);
  scene.fog = new THREE.FogExp2(0xbfcad6, 0.0001);

  // ---------------------------------------------------------------- sky dome
  const skyU = skyUniforms(sky);
  const skyDome = createSkyDome(sky, skyU);
  scene.add(skyDome);

  // ---------------------------------------------------------------- sun
  const sun = new THREE.DirectionalLight(sky.sunColor.clone(), sky.sunIntensity);
  sun.name = 'sun';
  sun.castShadow = true;
  const shadowHalf = Q.shadowHalf;
  const sh = sun.shadow;
  sh.mapSize.set(Q.shadowMap, Q.shadowMap);
  sh.camera.left = -shadowHalf; sh.camera.right = shadowHalf; sh.camera.top = shadowHalf; sh.camera.bottom = -shadowHalf;
  sh.camera.near = 1; sh.camera.far = 1400;
  sh.bias = -0.00025;
  sh.normalBias = 0.03;
  sh.radius = Q.shadowRadius;
  sh.camera.updateProjectionMatrix();
  scene.add(sun);
  scene.add(sun.target);
  const sunDist = 600;

  // ---------------------------------------------------------------- materials / textures
  const mats = createMaterials({ renderer, quality: Q, sky, track });

  // static (venue-wide) shadow map, sampled by our own materials beyond the dynamic map
  const venue = new THREE.Box3(new THREE.Vector3(track.bounds.minX - 260, -2, track.bounds.minZ - 260), new THREE.Vector3(track.bounds.maxX + 260, 75, track.bounds.maxZ + 300));
  const staticShadow = new StaticShadow(renderer, sunDir, venue, Q.staticShadowMap);
  mats.setStaticShadow(staticShadow);

  // ---------------------------------------------------------------- content
  const ctx = { scene, track, Q, mats, sky, sunDir, renderer, updaters: [], disposables: [], stats: {} };
  const surface = buildTrackSurface(ctx);
  buildWalls(ctx);
  buildStands(ctx);
  buildInfield(ctx);
  buildSurroundings(ctx);
  const far = buildFarField(ctx);

  // ---------------------------------------------------------------- environment map (sky + ground bounce + stands ring)
  const envMap = buildEnvironment(renderer, sky, skyU);
  scene.environment = envMap;
  scene.environmentIntensity = 1.0;
  scene.background = null;

  // render the static shadow map once everything is in place
  scene.updateMatrixWorld(true);
  staticShadow.render(scene);

  const info = {
    sunDirection: sunDir.clone(),
    exposureHint: 1.0,
    sunColor: sky.sunColor.clone(),
    sunIntensity: sky.sunIntensity,
    buildMs: 0,
    stats: ctx.stats,
  };

  // ---------------------------------------------------------------- per-frame
  const _focus = new THREE.Vector3();
  const _ls = new THREE.Vector3();
  const lightRot = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), sunDir.clone().negate(), new THREE.Vector3(0, 1, 0));
  const lightRotInv = lightRot.clone().invert();
  let clock = 0;

  function update(dt, camera, focusPosition) {
    clock += dt;
    skyU.uTime.value = clock;
    if (focusPosition) _focus.copy(focusPosition); else if (camera) _focus.copy(camera.position);
    // texel-snapped shadow frustum centred on the focus (stable while moving)
    const texel = (2 * shadowHalf) / sh.mapSize.x;
    _ls.copy(_focus).applyMatrix4(lightRotInv);
    _ls.x = Math.round(_ls.x / texel) * texel;
    _ls.y = Math.round(_ls.y / texel) * texel;
    _ls.applyMatrix4(lightRot);
    sun.target.position.copy(_ls);
    sun.position.copy(_ls).addScaledVector(sunDir, sunDist);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    for (const u of ctx.updaters) u(dt, clock, camera, _focus);
  }

  function setQuality(q) {
    const nq = QUALITY[q];
    if (!nq) return;
    sh.mapSize.set(nq.shadowMap, nq.shadowMap);
    sh.radius = nq.shadowRadius;
    if (sh.map) { sh.map.dispose(); sh.map = null; }
    ctx.Q = nq;
    for (const u of ctx.qualityHooks || []) u(nq);
  }

  function dispose() {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    mats.dispose();
    staticShadow.dispose();
    envMap.dispose();
    if (sh.map) sh.map.dispose();
    for (const d of ctx.disposables) d.dispose?.();
    uninstallAerialFog();
  }

  info.buildMs = Math.round(performance.now() - t0);
  return { scene, sun, envMap, update, setQuality, dispose, info, rubber: surface.rubber, sky, far, staticShadow, ctx };
}

function buildEnvironment(renderer, sky, skyU) {
  const envScene = new THREE.Scene();
  const u = THREE.UniformsUtils.clone(skyU);
  u.uShowSun.value = 0;
  const dome = createSkyDome(sky, u);
  envScene.add(dome);
  // ground bounce: average venue albedo lit by sun + sky
  const E = sky.skyIrradiance;
  const sunE = sky.sunIntensity * Math.max(0.05, sky.sunDir.y);
  const alb = [0.13, 0.13, 0.11];
  const gcol = new THREE.Color(
    (alb[0] * (sunE * sky.sunColor.r + E[0])) / Math.PI,
    (alb[1] * (sunE * sky.sunColor.g + E[1])) / Math.PI,
    (alb[2] * (sunE * sky.sunColor.b + E[2])) / Math.PI);
  const ground = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16, 0, Math.PI * 2, Math.PI / 2 + 0.01, Math.PI / 2), new THREE.MeshBasicMaterial({ color: gcol, side: THREE.BackSide }));
  envScene.add(ground);
  // concrete grandstand ring just above the horizon (what a car body reflects in a stadium)
  const ringCol = gcol.clone().multiplyScalar(2.0);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(39, 39, 6, 48, 1, true), new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.BackSide }));
  ring.position.y = 2.4;
  envScene.add(ring);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0, 0.1, 200, { size: 256 });
  pmrem.dispose();
  envScene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  const tex = rt.texture;
  tex.dispose = ((d) => () => { d.call(tex); rt.dispose(); })(tex.dispose);
  return tex;
}
