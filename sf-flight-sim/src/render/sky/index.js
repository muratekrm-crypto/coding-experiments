// Sky system (engine.sky): time of day & date, sun/moon/stars, physically based atmosphere
// (Hillaire 2020 LUTs), env map + sky equirect, engine.env values, exposure, and it drives
// engine.lighting (key light + cascaded shadows).
//
// API: setTimeOfDay(h), getTimeOfDay(), setDate({year,month,day}), getDate(),
//      renderAerial(renderer, colorTex, depthTex, target, camera)  (used by the pipeline),
//      atmosphere (uniforms + LUT textures for other modules, see docs/agents/C1.md).
import * as THREE from 'three';
import { ORDER } from '../../core/engine.js';
import { ORIGIN, placeLocal } from '../../core/geo.js';
import { sharedUniforms, WEATHER_PRESETS } from '../../core/env.js';
import { julianDayLocal, sunPosition, moonPosition, equatorialToWorldMatrix, dirFromAltAz } from './astro.js';
import { Atmosphere, transmittanceCPU } from './atmosphere.js';
import { createStars } from './stars.js';
import { createLighting } from '../lighting/index.js';
import { FullScreenPass } from '../pipeline/fullscreen.js';

/** Top-of-atmosphere solar illuminance in scene units: white diffuse under the noon sun ~ 1.0. */
export const SUN_ILLUMINANCE = 3.8;
const SUN_DISK_CAP = 320;          // displayed disc radiance cap (bloom friendly)
const MOON_LIGHT = 0.12;           // full-moon irradiance on the ground (artistic, scene units)
const MOON_SKY = 0.06;             // full-moon illuminance used for the moonlit sky in-scatter
const TZ = -7;                     // PDT

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

export async function create(engine, { onProgress } = {}) {
  const env = engine.env, renderer = engine.renderer, scene = engine.scene, settings = engine.settings;
  const params = engine.params || {};
  const test = !!params.test;
  scene.background = null;

  const lighting = createLighting(engine);
  engine.lighting = lighting;
  const atmo = new Atmosphere(renderer, { test });
  const U = atmo.uniforms;
  const dome = atmo.createSkyDome();
  scene.add(dome);
  const stars = createStars(U);
  scene.add(stars.points);
  const apMat = atmo.createAerialPassMaterial();
  const apPass = new FullScreenPass(apMat);
  onProgress?.(0.5);

  // extra shared uniforms (documented for other modules)
  sharedUniforms.uMoonDir = sharedUniforms.uMoonDir || { value: env.moonDir };
  sharedUniforms.uMoonColor = sharedUniforms.uMoonColor || { value: new THREE.Vector3() };
  env.moonColor = new THREE.Color(0, 0, 0);
  env.whiteBalance = new THREE.Vector3(1, 1, 1);
  env.nightGlowColor = new THREE.Color(0, 0, 0);
  env.sunElevation = 0;
  env.moonIllumination = 1;

  const cityDir = (() => { const p = placeLocal('salesforce') || { x: 3500, z: -8000 }; return new THREE.Vector3(p.x, 0, p.z); })();

  const st = {
    tod: Number.isFinite(env.timeOfDay) ? env.timeOfDay : 16.5,
    date: { ...env.date },
    astroTod: NaN, astroDateKey: '',
    lastEmitMin: -1,
    exposure: 1, exposureInit: false,
    moon: { dir: { x: 0, y: -1, z: 0 } },
    sun: {},
    timeJump: true,
  };
  const eqM = new Array(9);
  const Tsun = [1, 1, 1], Tmoon = [1, 1, 1];
  const sunE = new THREE.Color(), moonE = new THREE.Color();
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  const wbRef = [1, 1, 1];

  // Fixed camera white balance: neutralise the colour of noon sunlight under the current haze (70%).
  function updateWhiteBalance() {
    transmittanceCPU(0.05, Math.sin(55 * Math.PI / 180), atmo.params, wbRef);
    const g = wbRef[1];
    const k = 0.7;
    env.whiteBalance.set(Math.pow(g / wbRef[0], k), 1, Math.pow(g / wbRef[2], k));
    const m = (env.whiteBalance.x * 0.2126 + 0.7152 + env.whiteBalance.z * 0.0722);
    env.whiteBalance.multiplyScalar(1 / m);
  }

  function computeAstro() {
    const jd = julianDayLocal(st.date, st.tod, TZ);
    const sp = sunPosition(jd, ORIGIN.lat, ORIGIN.lon, st.sun);
    dirFromAltAz(sp.elevation, sp.azimuth, env.sunDir);
    env.sunElevation = sp.elevation;
    equatorialToWorldMatrix(jd, ORIGIN.lat, ORIGIN.lon, eqM);
    const mp = moonPosition(jd, ORIGIN.lat, ORIGIN.lon, eqM, sp.eclipticLongitude, st.moon);
    env.moonDir.set(mp.dir.x, mp.dir.y, mp.dir.z);
    env.moonIllumination = mp.illumination;
    stars.uniforms.uEqToWorld.value.set(eqM[0], eqM[1], eqM[2], eqM[3], eqM[4], eqM[5], eqM[6], eqM[7], eqM[8]);
    // moon disc frame: up = celestial north projected on the sky, right = sky-west
    v1.set(eqM[2], eqM[5], eqM[8]);
    v2.copy(env.moonDir).multiplyScalar(v1.dot(env.moonDir));
    U.uMoonUp.value.copy(v1).sub(v2).normalize();
    U.uMoonRight.value.crossVectors(env.moonDir, U.uMoonUp.value).normalize();
    U.uMoonRadius.value = mp.angularRadius;
  }

  function setTimeOfDay(h, { silent = false } = {}) {
    if (!Number.isFinite(h)) return;
    st.tod = ((h % 24) + 24) % 24;
    env.timeOfDay = st.tod;
    st.timeJump = true;
    computeAstro();
    st.astroTod = st.tod;
    if (!silent) engine.events.emit('time', { timeOfDay: st.tod });
  }

  function setDate(y, m, d) {
    const o = typeof y === 'object' ? y : { year: y, month: m, day: d };
    st.date = { year: o.year | 0, month: o.month | 0, day: o.day | 0 };
    env.date = { ...st.date };
    st.timeJump = true;
    computeAstro();
    engine.events.emit('time', { timeOfDay: st.tod });
  }

  function advanceDate(days) {
    const t = Date.UTC(st.date.year, st.date.month - 1, st.date.day) + days * 86400000;
    const dt = new Date(t);
    st.date = { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
    env.date = { ...st.date };
  }

  // Without a clouds module, honour ?weather= ourselves so the atmosphere still matches.
  engine.events.on('spawn', (e) => {
    if (!engine.clouds?.setWeather && e?.weather && WEATHER_PRESETS[e.weather]) {
      env.weatherPreset = e.weather;
      env.weather = { ...WEATHER_PRESETS[e.weather] };
    }
    st.timeJump = true;
  });

  setTimeOfDay(st.tod, { silent: true });
  updateWhiteBalance();

  const sky = {
    name: 'sky',
    order: ORDER.ENV,
    atmosphere: atmo,
    stars,
    dome,
    setTimeOfDay,
    getTimeOfDay: () => st.tod,
    setDate,
    getDate: () => ({ ...st.date }),
    /** Sun / moon data (degrees) for UI. */
    getAstro: () => ({ sunElevation: st.sun.elevation, sunAzimuth: st.sun.azimuth, moonElevation: st.moon.elevation, moonAzimuth: st.moon.azimuth, moonIllumination: st.moon.illumination }),

    update(dt, t) {
      // --- time flow
      const flowParam = params.timeFlow !== undefined ? Number(params.timeFlow) : undefined;
      const flow = Number.isFinite(flowParam) ? flowParam : (test ? 0 : Number(settings.get('timeFlow') ?? 1));
      if (flow > 0 && !engine.time.paused) {
        let h = st.tod + (dt * flow) / 3600;
        if (h >= 24) { h -= 24; advanceDate(1); }
        st.tod = h; env.timeOfDay = h;
      }
      if (st.tod !== st.astroTod) { computeAstro(); st.astroTod = st.tod; }
      const minute = Math.floor(st.tod * 60);
      if (minute !== st.lastEmitMin) { if (st.lastEmitMin >= 0 && flow > 0) engine.events.emit('time', { timeOfDay: st.tod }); st.lastEmitMin = minute; }

      // --- weather -> atmosphere
      const w = env.weather || {};
      const prevKey = atmo._paramKey;
      atmo.setWeather(w);
      if (atmo._paramKey !== prevKey) updateWhiteBalance();
      const cover = w.cloudCover ?? 0;
      const marine = w.marineLayer ?? 0;
      const sunDim = w.sunOcclusion !== undefined ? 1 - w.sunOcclusion : 1 - 0.93 * smooth(0.5, 0.95, cover);

      // --- illuminances at the camera
      const cam = engine.camera.position;
      const camH = Math.max(2, cam.y) / 1000;
      transmittanceCPU(camH, env.sunDir.y, atmo.params, Tsun);
      sunE.setRGB(Tsun[0], Tsun[1], Tsun[2]).multiplyScalar(SUN_ILLUMINANCE * sunDim);
      const alpha = 180 - (st.moon.elongation ?? 180);
      const phase = Math.pow(10, -0.4 * (0.026 * Math.abs(alpha) + 4e-9 * Math.pow(alpha, 4)));
      transmittanceCPU(camH, env.moonDir.y, atmo.params, Tmoon);
      const night = 1 - smooth(-10, 2, env.sunElevation);
      moonE.setRGB(Tmoon[0] * 0.92, Tmoon[1] * 0.96, Tmoon[2] * 1.06).multiplyScalar(MOON_LIGHT * phase * sunDim * smooth(0.2, 0.8, night));

      // --- atmosphere uniforms
      // Twilight 'eye adaptation' boost of the (physically very dark) twilight sky: x1 above -2.5 deg, x15 below -8.5 deg.
      U.uSunIll.value.setScalar(SUN_ILLUMINANCE * (1 + 14 * smooth(-2.5, -8.5, env.sunElevation)));
      U.uMoonIll.value.set(0.92, 0.96, 1.06).multiplyScalar(MOON_SKY * phase * night);
      U.uSunDiskRadiance.value.setScalar(Math.min(SUN_ILLUMINANCE / (Math.PI * U.uSunRadius.value ** 2), SUN_DISK_CAP));
      U.uMoonRadiance.value.set(0.97, 0.97, 0.95).multiplyScalar(0.12 + 0.33 * night);
      U.uMoonAureole.value.copy(U.uMoonIll.value).multiplyScalar(atmo.params.mieScat * atmo.params.mieH * 1.6);
      const glow = 1 + 1.6 * cover + 1.2 * marine;
      U.uNightZenith.value.set(0.00016, 0.0003, 0.0008);
      U.uCityGlow.value.set(0.0105, 0.0062, 0.0032).multiplyScalar(glow * Math.min(1, (1 - smooth(-12, -3, env.sunElevation)) / Math.max(night, 1e-3)));
      U.uCityDir.value.copy(cityDir).sub(v1.set(cam.x, 0, cam.z));
      if (U.uCityDir.value.lengthSq() < 1e6) U.uCityDir.value.set(0.3, 0, -1);
      U.uNightF.value = night;
      U.uOvercast.value = 0.9 * smooth(0.55, 0.95, cover);
      const pr = atmo.probe;
      const skyIrrL = pr.valid ? lum(pr.skyIrr) : SUN_ILLUMINANCE * 0.15 * Math.max(0.02, env.sunDir.y);
      const gi = Math.max(0, env.sunDir.y) * lum(sunE) + skyIrrL;
      U.uGroundIrr.value.setScalar(gi);
      const oc = 0.3 * (SUN_ILLUMINANCE * Tsun[1] * Math.max(0, env.sunDir.y) + skyIrrL) * 9 / (7 * Math.PI);
      U.uOvercastZenith.value.set(0.95, 0.97, 1.0).multiplyScalar(oc);
      stars.uniforms.uStarBrightness.value = 0.9 * (1 - smooth(-14, -3, env.sunElevation)) * (1 - 0.85 * cover) * (1 - 0.8 * marine);
      stars.points.visible = stars.uniforms.uStarBrightness.value > 0.001;
      stars.uniforms.uTime.value = t % 1000;
      stars.uniforms.uPixelRatio.value = renderer.getPixelRatio();

      // --- LUTs & env capture
      const captureKey = `${night.toFixed(2)}|${cover.toFixed(2)}|${marine.toFixed(2)}|${atmo._paramKey}`;
      atmo.update({ camY: cam.y, sunDir: env.sunDir, moonDir: env.moonDir, time: t, captureKey });

      // --- engine.env
      env.sunColor.copy(sunE);
      env.sunIntensity = Math.max(sunE.r, sunE.g, sunE.b);
      env.moonColor.copy(moonE);
      sharedUniforms.uMoonColor.value.set(moonE.r, moonE.g, moonE.b);
      if (pr.valid) {
        env.ambientColor.copy(pr.skyIrr);
        env.skyZenithColor.copy(pr.zenith);
        env.skyHorizonColor.copy(pr.horizon);
        env.hazeColor.copy(pr.haze);
      }
      env.hazeDensity = (0.013558 + atmo.params.mieExt) / 1000;
      env.nightFactor = night;
      env.nightGlowColor.setRGB(U.uCityGlow.value.x, U.uCityGlow.value.y, U.uCityGlow.value.z);
      env.skyEquirect = atmo.equirect.texture;
      const envTex = atmo.envRT?.texture || null;
      if (env.envMap !== envTex) { env.envMap = envTex; scene.environment = envTex; }
      else if (scene.environment !== envTex) scene.environment = envTex;

      // --- exposure (time-of-day based, partially compensating like a camera / the eye)
      const skyIrrNow = pr.valid ? lum(pr.skyIrr) : skyIrrL;
      const Eh = Math.max(0, env.sunDir.y) * lum(sunE) + skyIrrNow + Math.max(0, env.moonDir.y) * lum(moonE) + 0.004 * night;
      // Night cap 7.5x (emissive calibration, ARCHITECTURE §5); the eye/camera opens up further in
      // deep civil/nautical twilight so the blue hour keeps its colour.
      const el = env.sunElevation;
      const twi = smooth(-14, -8, el) * (1 - smooth(-6, -2, el));
      const cap = 7.5 + 10 * twi;
      const target = Math.min(cap, Math.max(1, Math.pow(3.0 / Math.max(Eh, 1e-4), 0.6)));
      if (!st.exposureInit || st.timeJump || test) st.exposure = target;
      else st.exposure += (target - st.exposure) * (1 - Math.exp(-dt / 0.6));
      st.exposureInit = true;
      st.timeJump = false;
      env.exposure = st.exposure;

      // --- key light + shadows
      const g = engine.world?.getTerrainHeight ? engine.world.getTerrainHeight(cam.x, cam.z) : 0;
      lighting.update(sunE, moonE, env.sunDir, env.moonDir, cam.y - Math.max(0, g || 0));
    },

    /** Aerial-perspective full-screen pass (called by the pipeline). Returns true when written. */
    renderAerial(r, colorTex, depthTex, target, camera) {
      const u = apMat.uniforms;
      u.tColor.value = colorTex; u.tDepth.value = depthTex;
      u.uProj.value.copy(camera.projectionMatrix);
      u.uCamRot.value.setFromMatrix4(camera.matrixWorld);
      u.uTexel.value.set(1 / target.width, 1 / target.height);
      u.uNightHaze.value.copy(U.uCityGlow.value).multiplyScalar(0.55);
      const cs = engine.clouds?.shadow?.uniforms;
      if (cs?.tCloudShadow?.value) { u.tCloudShadow.value = cs.tCloudShadow.value; u.uCloudShadowXf.value.copy(cs.uCloudShadowXf.value); }
      else u.uCloudShadowXf.value.w = 0;
      apPass.render(r, target);
      return true;
    },

    dispose() {
      scene.remove(dome, stars.points);
      atmo.dispose();
      lighting.dispose();
    },
  };
  onProgress?.(1);
  return sky;
}
