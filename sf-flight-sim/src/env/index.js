// Atmosphere system (owner: atmosphere agent) — sky, sun/moon/stars, lights & shadows, exposure,
// global fog (aerial perspective + Karl the Fog), clouds and the sea. Contract: CONTRACTS.md.
//
// ctx.env = {
//   sun            DirectionalLight — key light (the sun; the moon at night), shadow-casting on medium/high
//   sunDirection   Vector3 — unit vector toward the sun (world frame; below the horizon at night)
//   moonDirection  Vector3 — unit vector toward the moon
//   hemi           HemisphereLight — ambient fill (the PMREM scene.environment carries the rest)
//   nightFactor    0 day … 1 night (drive emissive windows / runway lights with it)
//   sunElevation   degrees (apparent)
//   timeOfDay      displayed PDT clock hours (animates during transitions)
//   fogColor       Color (linear HDR) — average horizon haze colour
//   skyColor       Color (linear HDR) — zenith sky colour
//   ambientColor   Color (linear) — total ambient irradiance (for custom lit shaders)
//   fogUniforms    shared uniform objects for custom ShaderMaterials (spread them, never clone)
//   setTimeOfDay(h, {immediate})   smooth time-lapse to h (also updates settings.timeOfDay)
//   marineDensityAt(x, y, z)       Karl the Fog extinction coefficient (1/m) at a point
//   cloudDensityAt(x, y, z)        cloud extinction (1/m) at a point
//   visibilityAt(x, y, z)          meteorological visibility (m) — haze + Karl + clouds
// }

import * as THREE from 'three';
import { skyState, equatorialToWorldMatrix } from './astro.js';
import { createAtmosphere, EARTH } from './atmosphere.js';
import { computeLighting, LIGHT_PARAMS } from './lighting.js';
import { createFogUniforms, installFogChunks } from './fogShader.js';
import { createSky } from './sky.js';
import { createStars } from './stars.js';
import { createWater } from './water.js';
import { createClouds, CLOUD_TILE } from './clouds.js';
import { createLights } from './lights.js';
import { buildKarlMap, karlDiurnal, KARL_GRID, KARL_TOP_SCALE, KARL_SOFT } from './karl.js';
import { createMarineField } from './marine.js';
import { tileableFbm } from './noise.js';
import { dirFromHeading } from '../core/geo.js';

const TRANSITION_SECONDS = 2.8;
const KARL_SEGMENTS = { low: 3, medium: 5, high: 6 };
const ENV_MAP_SIZE = { low: 32, medium: 64, high: 128 };
const NOISE_SIZE = 256;
const BILLOW_TILE = 4800; // m per noise tile for Karl billows
const CLOUD_LAYER_Y = 1650; // mid-cloud height used for ground shadows and water reflections

export async function init(ctx) {
  const { scene, renderer, camera, settings, bus } = ctx;
  const progress = (label, fraction) => bus.emit('loading:progress', { label, fraction });

  // ---- ctx.env first: other systems read it during their own init -------------------------
  const lights = createLights(scene);
  const marine = createMarineField();
  let clouds = null;
  const env = {
    sun: lights.sun,
    hemi: lights.hemi,
    sunDirection: new THREE.Vector3(0, 1, 0),
    moonDirection: new THREE.Vector3(0, -1, 0),
    nightFactor: 0,
    sunElevation: 45,
    timeOfDay: settings.timeOfDay,
    fogColor: new THREE.Color(0.6, 0.7, 0.8),
    skyColor: new THREE.Color(0.2, 0.4, 0.8),
    ambientColor: new THREE.Color(0.3, 0.35, 0.45),
    fogUniforms: null,
    setTimeOfDay,
    marineDensityAt: (x, y, z) => marine.densityAt(x, y, z),
    cloudDensityAt: (x, y, z) => (clouds ? clouds.densityAt(x, y, z) : 0),
    visibilityAt(x, y, z) {
      const c = clouds ? clouds.densityAt(x, y, z) : 0;
      const v = marine.visibilityAt(x, y, z);
      return c > 0 ? Math.min(v, 3.912 / (3.912 / v + c)) : v;
    },
    /** Debug/test handle. */
    debug: null,
  };
  ctx.env = env;
  progress('Sky', 0.05);

  // ---- shared noise (RGB: billow fBm; A: cloud coverage painted by the cloud system) ---------
  const fbmA = tileableFbm(NOISE_SIZE, { baseCells: 4, octaves: 5, seed: 3 });
  const fbmB = tileableFbm(NOISE_SIZE, { baseCells: 8, octaves: 4, seed: 9 });
  const noiseData = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  const billow = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let i = 0; i < billow.length; i++) {
    const r = Math.round(Math.min(1, Math.max(0, fbmA[i] * 0.75 + 0.5)) * 255);
    const g = Math.round(Math.min(1, Math.max(0, fbmB[i] * 0.75 + 0.5)) * 255);
    billow[i] = (r * 0.7 + g * 0.3) / 255; // same mix as envKarlTop() in the shader
    noiseData[i * 4] = r;
    noiseData[i * 4 + 1] = g;
    noiseData[i * 4 + 2] = 128;
    noiseData[i * 4 + 3] = 0;
  }
  const noiseTex = new THREE.DataTexture(noiseData, NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.colorSpace = THREE.NoColorSpace;
  noiseTex.needsUpdate = true;
  marine.setNoise(billow, NOISE_SIZE, 1 / BILLOW_TILE);

  // Karl map texture: allocated at its final size now, filled when the terrain is available
  const karlData = new Uint8Array(KARL_GRID.nx * KARL_GRID.nz * 4);
  const karlTex = new THREE.DataTexture(karlData, KARL_GRID.nx, KARL_GRID.nz, THREE.RGBAFormat);
  karlTex.minFilter = THREE.LinearFilter;
  karlTex.magFilter = THREE.LinearFilter;
  karlTex.wrapS = karlTex.wrapT = THREE.ClampToEdgeWrapping;
  karlTex.generateMipmaps = false;
  karlTex.colorSpace = THREE.NoColorSpace;
  karlTex.needsUpdate = true;

  const fogUniforms = createFogUniforms(karlTex, noiseTex);
  env.fogUniforms = fogUniforms;
  installFogChunks(fogUniforms);
  const U = (name) => fogUniforms[name].value;
  U('uEnvFog').x = 1;
  U('uEnvKarlXf').set(KARL_GRID.minX, KARL_GRID.minZ, 1 / (KARL_GRID.nx * KARL_GRID.cell), 1 / (KARL_GRID.nz * KARL_GRID.cell));
  U('uEnvWind').z = 1 / BILLOW_TILE;
  U('uEnvCloud').z = 1 / CLOUD_TILE;

  scene.fog = new THREE.FogExp2(0x9ab0c4, 2.2e-5); // fallback for shaders without env uniforms
  scene.background = null;

  // ---- atmosphere, sky, stars, water, clouds ------------------------------------------------
  const atm = createAtmosphere(EARTH);
  progress('Sky', 0.35);
  const sky = createSky(renderer, atm, fogUniforms);
  scene.add(sky.dome);
  const stars = createStars(fogUniforms);
  scene.add(stars.points);
  const water = createWater(sky, fogUniforms);
  scene.add(water.mesh);
  clouds = createClouds(fogUniforms, { data: noiseData, size: NOISE_SIZE, texture: noiseTex }, { quality: settings.quality });
  scene.add(clouds.mesh);
  progress('Sky', 0.6);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // ---- state ------------------------------------------------------------------------------
  let quality = settings.quality;
  let curTime = wrap24(settings.timeOfDay);
  let trans = null; // { from, to (unwrapped, ≥ from), t, dur }
  let fogAmount = clamp01(settings.fog);
  let fogTarget = fogAmount;
  let cloudAmount = clamp01(settings.clouds);
  let cloudTarget = cloudAmount;
  let windVec = { x: 0, z: 0 };
  let sky0 = null;
  let skyTime = NaN;
  let light = null;
  const lightKey = { t: NaN, h: NaN, fog: NaN };
  let lastEnv = null;
  let spareEnv = { e: 0, s: 1, n: 0, m: 0, h: 0 };
  let envTimer = 0;
  let inCloud = 0;
  let time = 0;
  let billowX = 0;
  let billowZ = 0;
  let karlJob = null;
  let karlMap = null;
  let karlTerrain = null;
  let karlFade = 1;
  let heightTexSeen = null;
  const center = new THREE.Vector3();
  const eqMat = new Array(9);
  const cloudWind = { x: 0, z: 0 };
  U('uEnvCloud').y = CLOUD_LAYER_Y;
  water.uniforms.uCloudAlt.value = CLOUD_LAYER_Y;

  function applyWind() {
    const w = settings.wind ?? { speedKt: 8, fromDeg: 280 };
    const to = dirFromHeading((w.fromDeg ?? 280) + 180);
    const ms = Math.max(0, w.speedKt ?? 0) * 0.514444;
    windVec = { x: to.x * ms, z: to.z * ms };
    const ang = Math.atan2(to.z, to.x);
    fogUniforms.uEnvWind.value.w = ang;
    marine.setNoiseAngle(ang);
    water.setWind(w.speedKt ?? 0, w.fromDeg ?? 280);
  }
  applyWind();

  function applyQuality(q) {
    quality = q;
    lights.setQuality(renderer, q);
    water.setQuality(q);
    clouds.setQuality(q);
    U('uEnvFog').w = KARL_SEGMENTS[q] ?? 5;
    lastEnv = null; // re-render the environment map at the new size
  }
  applyQuality(quality);

  // ---- time of day ----------------------------------------------------------------------------
  function setTimeOfDay(h, { immediate = false } = {}) {
    const target = wrap24(Number(h));
    if (!Number.isFinite(target)) return;
    if (immediate) {
      trans = null;
      curTime = target;
    } else if (Math.abs(target - (trans ? wrap24(trans.to) : curTime)) > 1e-6) {
      // always run forward in time (a little time-lapse through dusk/night)
      let to = target;
      while (to < curTime) to += 24;
      trans = { from: curTime, to, t: 0, dur: TRANSITION_SECONDS };
    }
    if (Math.abs((settings.timeOfDay ?? 0) - target) > 1e-6) settings.set('timeOfDay', target);
  }

  // the terrain arrives after env init: build the Karl map while the loading screen fades out
  const offReady = bus.on('sim:ready', () => pollKarl(Infinity));
  const offSettings = bus.on('settings:changed', ({ key, value }) => {
    if (key === 'timeOfDay') setTimeOfDay(value);
    else if (key === 'fog') fogTarget = clamp01(value);
    else if (key === 'clouds') cloudTarget = clamp01(value);
    else if (key === 'wind') applyWind();
    else if (key === 'quality') applyQuality(value);
  });

  // ---- per-frame helpers -------------------------------------------------------------------
  function shadowCenter(out) {
    const holder = ctx.aircraftVisual?.holder;
    if (holder?.getWorldPosition) return holder.getWorldPosition(out);
    const p = ctx.aircraft?.state?.position;
    if (p) return out.set(p.x, p.y, p.z);
    return out.copy(camera.position);
  }

  function updateLighting(camH) {
    if (skyTime !== curTime) {
      sky0 = skyState(curTime);
      skyTime = curTime;
    }
    const hb = Math.round(camH / 100);
    if (light && lightKey.t === curTime && lightKey.h === hb && Math.abs(lightKey.fog - fogAmount) < 5e-4) return false;
    lightKey.t = curTime;
    lightKey.h = hb;
    lightKey.fog = fogAmount;
    light = computeLighting(atm, sky0, { camH, fog: fogAmount });
    const L = light;

    env.sunDirection.set(L.sunDir.x, L.sunDir.y, L.sunDir.z);
    env.moonDirection.set(L.moonDir.x, L.moonDir.y, L.moonDir.z);
    env.nightFactor = L.nightFactor;
    env.sunElevation = L.sunElevation;
    env.fogColor.setRGB(L.horizon[0], L.horizon[1], L.horizon[2]);
    env.skyColor.setRGB(L.zenith[0], L.zenith[1], L.zenith[2]);
    env.ambientColor.setRGB(L.ambientIrradiance[0], L.ambientIrradiance[1], L.ambientIrradiance[2]);

    // key light
    const sun = lights.sun;
    sun.color.setRGB(L.key.color[0], L.key.color[1], L.key.color[2]);
    sun.intensity = L.key.intensity;
    sun.visible = L.key.intensity > 0.002;
    lights.hemi.color.setRGB(...L.hemi.skyColor);
    lights.hemi.groundColor.setRGB(...L.hemi.groundColor);
    lights.hemi.intensity = L.hemi.intensity;
    scene.environmentIntensity = 1 - LIGHT_PARAMS.hemiShare;

    // sky dome / env source
    const S = sky.shared;
    S.uSunDirection.value.copy(env.sunDirection);
    S.uMoonDirection.value.copy(env.moonDirection);
    S.uSkyScale.value.set(L.sky.scale, L.sky.discLum, 1.6 * (0.35 + 0.65 * L.nightFactor) * (0.3 + 0.7 * L.moonIllumination), 2.3);
    S.uSunDisc.value.set(...L.sky.sunDisc);
    S.uNightZenith.value.set(...L.sky.nightZenith);
    S.uNightHorizon.value.set(...L.sky.nightHorizon);
    S.uGround.value.set(...L.sky.ground);

    // fog
    U('uEnvSunDir').set(L.sunDir.x, L.sunDir.y, L.sunDir.z, L.dayFactor);
    U('uEnvHaze').set(L.haze.sigma, 1 / 900, 1, 0);
    U('uEnvHazeA').set(L.haze.a[0], L.haze.a[1], L.haze.a[2], L.haze.g);
    U('uEnvHazeB').set(L.haze.b[0], L.haze.b[1], L.haze.b[2], 0);
    U('uEnvHazeC').set(L.haze.c[0], L.haze.c[1], L.haze.c[2], 0);
    U('uEnvMoon').set(L.moonDir.x, L.moonDir.y, L.moonDir.z, 0);
    U('uEnvMoonGlow').set(L.haze.moonGlow[0], L.haze.moonGlow[1], L.haze.moonGlow[2], 0);
    U('uEnvKarlLit').set(L.karl.lit[0], L.karl.lit[1], L.karl.lit[2], 0);
    U('uEnvKarlSun').set(L.karl.sun[0], L.karl.sun[1], L.karl.sun[2], 48);
    const dim = U('uEnvKarlDim');
    dim.x = L.karl.dim[0];
    dim.y = L.karl.dim[1];
    dim.z = L.karl.dim[2];
    U('uEnvGlow').set(L.karl.glow[0], L.karl.glow[1], L.karl.glow[2], L.nightFactor);
    marine.setHaze(L.haze.sigma, 1 / 900);
    scene.fog.color.setRGB(...L.horizon.map((v) => aces(v)), THREE.SRGBColorSpace);

    // water
    const W = water.uniforms;
    W.uKeyDir.value.set(L.key.dir.x, Math.max(L.key.dir.y, 0.02), L.key.dir.z).normalize();
    W.uKeyColor.value.setRGB(L.key.color[0] * L.key.intensity, L.key.color[1] * L.key.intensity, L.key.color[2] * L.key.intensity);
    W.uAmbient.value.setRGB(...L.ambientIrradiance.map((v) => v / Math.PI));

    // clouds
    const C = clouds.uniforms;
    C.uCloudSun.value.setRGB(...L.clouds.sun);
    C.uAmbTop.value.setRGB(...L.clouds.ambTop);
    C.uAmbBottom.value.setRGB(...L.clouds.ambBottom);
    C.uCloudParams.value.set(0.92, 1, L.nightFactor, 1 / 380);
    clouds.setSun(L.clouds.sunLit ? L.sunDir : L.moonDir);
    const under = L.clouds.ambBottom;
    W.uCloudColor.value.setRGB(under[0] * 0.55, under[1] * 0.55, under[2] * 0.55);
    U('uEnvCloudFog').set(
      (L.clouds.ambTop[0] + L.clouds.sun[0] * 0.25) * 0.45,
      (L.clouds.ambTop[1] + L.clouds.sun[1] * 0.25) * 0.45,
      (L.clouds.ambTop[2] + L.clouds.sun[2] * 0.25) * 0.45,
      0,
    );
    return true;
  }

  function updateFogUniforms(dt, realDt) {
    // Karl amount (smoothed), level weights, max top for early outs, billow drift
    karlFade = Math.min(1, karlFade + realDt / 1.5);
    // slider value × gentle diurnal cycle (thicker at dawn/evening, thinner mid-afternoon)
    const karlAmount = fogAmount * karlFade * karlDiurnal(curTime);
    marine.setFog(karlMap ? karlAmount : 0);
    const w = marine.weights;
    const sigma = karlMap && karlAmount > 0.002 ? marine.sigma : 0;
    U('uEnvFog').z = sigma;
    U('uEnvKarlSel').set(w[0] * KARL_TOP_SCALE, w[1] * KARL_TOP_SCALE, w[2] * KARL_TOP_SCALE, marine.billowAmp);
    let maxTop = 0;
    if (karlMap) for (let l = 0; l < 3; l++) maxTop += w[l] * karlMap.maxTop[l];
    U('uEnvKarlDim').w = maxTop + marine.billowAmp * 0.5 + KARL_SOFT;
    billowX = (billowX + windVec.x * 0.35 * dt) % (BILLOW_TILE * 64);
    billowZ = (billowZ + windVec.z * 0.35 * dt) % (BILLOW_TILE * 64);
    U('uEnvWind').x = -billowX;
    U('uEnvWind').y = -billowZ;
    marine.setNoiseOffset(-billowX, -billowZ);
    // angular size of one pixel (for the fog's explicit noise LOD)
    const hPx = Math.max(renderer.domElement.height || 540, 1);
    U('uEnvFog').y = (2 * Math.tan(((camera.fov ?? 65) * Math.PI) / 360)) / hPx;
  }

  function pollKarl(budgetMs = ctx.manual ? Infinity : 3) {
    const terrain = ctx.world?.terrain;
    if (!terrain?.getHeight) return;
    if (terrain !== karlTerrain) {
      karlTerrain = terrain;
      karlJob = buildKarlMap(terrain);
    }
    if (!karlJob) return;
    const t0 = performance.now();
    for (;;) {
      const r = karlJob.next();
      if (r.done) {
        karlJob = null;
        const m = r.value;
        m.maxTop = m.tops.map((t) => {
          let mx = 0;
          for (let i = 0; i < t.length; i++) mx = Math.max(mx, t[i]);
          return mx;
        });
        // fade in only if the fog appears while the player is already flying
        karlFade = ctx.time?.frame > 2 ? 0 : 1;
        karlMap = m;
        karlData.set(m.rgba);
        karlTex.needsUpdate = true;
        marine.setMap(m);
        break;
      }
      if (performance.now() - t0 > budgetMs) break;
    }
  }

  function pollHeightTexture() {
    const t = ctx.world?.terrain;
    const tex = t?.heightTexture;
    if (tex && tex !== heightTexSeen) {
      heightTexSeen = tex;
      water.setHeightTexture(tex, t.bounds, t.heightTextures?.hi ?? null, t.heightTextures?.far ?? null);
    }
  }

  function renderEnvIfNeeded(dt, force = false) {
    envTimer -= dt;
    const L = light;
    const sig = spareEnv;
    sig.e = L.sunElevation;
    sig.s = L.scale;
    sig.n = L.nightFactor;
    sig.m = L.moonIllumination * (L.moonElevation > 0 ? 1 : 0);
    sig.h = sky.state.lutH;
    const changed =
      !lastEnv ||
      Math.abs(sig.e - lastEnv.e) > 0.6 ||
      Math.abs(sig.s / lastEnv.s - 1) > 0.06 ||
      Math.abs(sig.n - lastEnv.n) > 0.04 ||
      Math.abs(sig.m - lastEnv.m) > 0.1 ||
      Math.abs(sig.h - lastEnv.h) > 1500;
    if (!changed || (!force && envTimer > 0 && lastEnv)) return;
    scene.environment = sky.renderEnvironment(ENV_MAP_SIZE[quality] ?? 64);
    spareEnv = lastEnv ?? { e: 0, s: 1, n: 0, m: 0, h: 0 };
    lastEnv = sig;
    envTimer = 0.4;
  }

  function frame(dt, realDt = dt) {
    time += dt;
    // time-of-day transition (time-lapse) — runs on real time so menus (paused sim) preview it
    if (trans) {
      trans.t += realDt / trans.dur;
      const k = trans.t >= 1 ? 1 : trans.t * trans.t * (3 - 2 * trans.t);
      curTime = wrap24(trans.from + (trans.to - trans.from) * k);
      if (trans.t >= 1) trans = null;
    }
    env.timeOfDay = curTime;
    // fog / clouds easing
    const kf = 1 - Math.exp(-realDt * 1.6);
    fogAmount += (fogTarget - fogAmount) * (Math.abs(fogTarget - fogAmount) < 1e-4 ? 1 : kf);
    cloudAmount += (cloudTarget - cloudAmount) * (Math.abs(cloudTarget - cloudAmount) < 1e-4 ? 1 : kf);

    const camH = Math.max(camera.position.y, 0);
    updateLighting(camH);
    sky.updateLut(camH, env.sunDirection.y);
    renderEnvIfNeeded(dt, false);

    // key light + shadow frustum
    lights.place(light.key.dir, shadowCenter(center));

    // stars: equatorial → world by local sidereal time
    equatorialToWorldMatrix(sky0.lst, undefined, eqMat);
    const sm = stars.material.uniforms;
    sm.uEqToWorld.value.set(eqMat[0], eqMat[3], eqMat[6], eqMat[1], eqMat[4], eqMat[7], eqMat[2], eqMat[5], eqMat[8]);
    const starVis = smoothstep(0.35, 0.95, light.nightFactor);
    sm.uStars.value.set(starVis, renderer.getPixelRatio(), time, 0);
    stars.points.visible = starVis > 0.003;

    // sea, clouds, fog
    water.follow(camera);
    water.update(time);
    pollHeightTexture();
    // clouds drift ~1.6× faster than the surface wind (plus a little westerly steering flow)
    cloudWind.x = windVec.x * 1.6 + 1.5;
    cloudWind.z = windVec.z * 1.6;
    clouds.update(dt, camera, cloudAmount, cloudWind);
    U('uEnvCloudXf').set(-clouds.drift.x + CLOUD_TILE / 2, -clouds.drift.z + CLOUD_TILE / 2, 0, 0);
    U('uEnvCloud').x = Math.min(0.45, cloudAmount * 0.7) * light.dayFactor;
    const cd = clouds.densityAt(camera.position.x, camera.position.y, camera.position.z);
    inCloud += (cd - inCloud) * (1 - Math.exp(-realDt * 4));
    U('uEnvCloud').w = inCloud > 1e-5 ? inCloud : 0;
    pollKarl();
    updateFogUniforms(dt, realDt);
  }

  // ---- first frame: everything ready before other systems compile their materials -----------
  setTimeOfDay(curTime, { immediate: true });
  frame(0);
  sky.updateLut(Math.max(camera.position.y, 0), env.sunDirection.y, true);
  renderEnvIfNeeded(0, true);
  progress('Sky', 0.85);
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  } catch (err) {
    console.warn('[env] shader precompile failed', err);
  }
  progress('Sky', 1);

  env.debug = {
    atm,
    sky,
    water,
    clouds,
    stars,
    lights,
    marine,
    get lighting() {
      return light;
    },
    get karlReady() {
      return !!karlMap;
    },
    get fogAmount() {
      return fogAmount;
    },
    get cloudAmount() {
      return cloudAmount;
    },
    drawCalls: () => ({ lut: sky.state.lutRenders, env: sky.state.envRenders, cloudInstances: clouds.instanceCount }),
  };

  return {
    update(dt) {
      // dt is 0 while paused; time-of-day / fog / cloud transitions still run on real time
      const real = Math.min(Math.max(ctx.time?.dt ?? dt, 0), 0.1);
      frame(dt, dt > 0 ? dt : real);
    },
    dispose() {
      offSettings();
      offReady();
      scene.remove(sky.dome, stars.points, water.mesh, clouds.mesh, lights.sun, lights.sun.target, lights.hemi);
      sky.dispose();
      water.dispose();
      clouds.dispose();
      noiseTex.dispose();
      karlTex.dispose();
    },
  };
}

function wrap24(h) {
  return ((h % 24) + 24) % 24;
}
function clamp01(v) {
  return Math.min(1, Math.max(0, Number(v) || 0));
}
function smoothstep(a, b, x) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}
/** ACES filmic (three's fit, exposure 1) on one linear channel → display value (approximate). */
function aces(v) {
  const x = v / 0.6;
  const a = x * (x + 0.0245786) - 0.000090537;
  const b = x * (0.983729 * x + 0.432951) + 0.238081;
  return Math.min(1, Math.max(0, a / b));
}
