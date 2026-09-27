// Env system (atmosphere agent): sky, sun/moon/stars, lighting + shadows, haze & "Karl the Fog",
// clouds and the sea surface. See CONTRACTS.md for ctx; the API published on ctx.env is documented
// on `env` below.
import * as THREE from 'three';
import { installFogChunks, envFogValue, fogUniforms } from './fog.js';
import { createAtmosphere, acesFilmic, smoothstep } from './atmosphere.js';
import { sunPosition, moonPosition, equatorialToWorldMatrix } from './astro.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createClouds } from './clouds.js';
import { createMarineLayer, fallbackHeight } from './marine.js';
import { createEnvMap } from './envmap.js';

const DEG = Math.PI / 180;
const KT = 0.514444;

const QUALITY = {
  low: { shadow: 0, marineSteps: 3 },
  medium: { shadow: 1024, marineSteps: 5 },
  high: { shadow: 2048, marineSteps: 7 },
};
const SHADOW_HALF = 300; // shadow frustum half-size (m) around the player aircraft
const SHADOW_DIST = 1500; // light distance from the target along the sun direction (m)
const HEMI_FRACTION = 0.15; // share of the ambient kept on the HemisphereLight once scene.environment exists
const ENV_TOL = [0.3, 0.03, 0.03, 0.02]; // env-map regeneration thresholds: sun elevation (deg), fog, clouds, night

/** Shortest signed difference b - a on a 24 h clock. */
function hourDelta(a, b) {
  let d = (b - a) % 24;
  if (d > 12) d -= 24;
  if (d < -12) d += 24;
  return d;
}

export async function init(ctx) {
  installFogChunks();
  const { scene, renderer, settings, bus } = ctx;
  const q = () => QUALITY[settings.quality] ?? QUALITY.high;

  // ---------------------------------------------------------------------------------- lights
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.name = 'env:sun';
  sun.shadow.camera.left = -SHADOW_HALF;
  sun.shadow.camera.right = SHADOW_HALF;
  sun.shadow.camera.top = SHADOW_HALF;
  sun.shadow.camera.bottom = -SHADOW_HALF;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = SHADOW_DIST * 2;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.05;
  scene.add(sun);
  scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0x9ec5e8, 0x3a3a30, 1);
  hemi.name = 'env:hemi';
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0x0b1020, 0);
  ambient.name = 'env:nightAmbient';
  scene.add(ambient);

  function applyShadowQuality() {
    const size = q().shadow;
    if (size > 0) {
      renderer.shadowMap.enabled = true;
      sun.castShadow = true;
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) {
          sun.shadow.map.dispose();
          sun.shadow.map = null;
        }
      }
    } else {
      sun.castShadow = false;
    }
  }
  applyShadowQuality();

  // ---------------------------------------------------------------------------------- atmosphere
  const atmo = createAtmosphere();
  const lutHalf = new Uint16Array(atmo.width * atmo.height * 4);
  const lutTex = new THREE.DataTexture(lutHalf, atmo.width, atmo.height, THREE.RGBAFormat, THREE.HalfFloatType);
  lutTex.magFilter = lutTex.minFilter = THREE.LinearFilter;
  lutTex.wrapS = lutTex.wrapT = THREE.ClampToEdgeWrapping;
  lutTex.generateMipmaps = false;
  lutTex.colorSpace = THREE.NoColorSpace;
  envFogValue.skyLut = lutTex;

  // image-based ambient + reflections for every MeshStandardMaterial (see envmap.js)
  const envMap = createEnvMap(renderer, lutTex);

  // fog object (fallback formula for materials without the envFog uniform)
  const fogColor = new THREE.Color(0x9ec5e8);
  scene.fog = new THREE.FogExp2(fogColor, 0.00005);
  scene.background = fogColor;

  // ---------------------------------------------------------------------------------- scene objects
  const sky = createSky(lutTex);
  scene.add(sky.group);
  const water = createWater(ctx);
  water.uniforms.skyLut.value = lutTex;
  scene.add(water.mesh);
  const clouds = createClouds();
  scene.add(clouds.mesh);
  const marine = createMarineLayer(envFogValue);
  marine.build(fallbackHeight, 'fallback');
  envFogValue.enabled = 1;

  // ---------------------------------------------------------------------------------- state
  const cur = {
    time: settings.timeOfDay,
    fog: settings.fog,
    clouds: settings.clouds,
  };
  let lutSunEl = NaN;
  let lutCooldown = 0;
  let lutHaze = NaN;
  let waveTime = 0;
  let linkedTerrain = null;
  const marineDrift = { x: 0, y: 0 };

  const sunDirection = new THREE.Vector3(0, 1, 0);
  const moonDirection = new THREE.Vector3(0, -1, 0);
  const lightDirection = new THREE.Vector3(0, 1, 0);
  const sunIrr = [0, 0, 0];
  const sunIrrCloud = [0, 0, 0]; // sunlight at cloud base altitude (stays lit after ground sunset)
  const sunIrrFog = [0, 0, 0]; // sunlight on the marine-layer top
  const tmp3 = [0, 0, 0];
  const tmpV = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const eqMat = new THREE.Matrix3();

  /** Public API (ctx.env). */
  const env = {
    /** DirectionalLight key light: the sun by day, the moon at night. Casts the player-area shadows. */
    sun,
    /** Unit vector toward the (apparent) sun — valid even when it is below the horizon. */
    sunDirection,
    /** Unit vector toward the moon. */
    moonDirection,
    /** Unit vector toward the current key light (= sun.position - sun.target.position, normalised). */
    lightDirection,
    hemi,
    ambient,
    /** 0 = full day … 1 = night (≈0.45 at sunset). City window lights, street lights, etc. */
    nightFactor: 0,
    /** Apparent sun elevation (degrees). */
    sunElevation: 0,
    /** Current (animated) local time in hours. */
    timeOfDay: cur.time,
    /** Display-referred horizon haze colour (same object as scene.fog.color). */
    fogColor,
    /** Linear average sky radiance (ambient) and direct sun irradiance colours, for custom shaders. */
    skyColor: new THREE.Color(),
    sunColor: new THREE.Color(),
    /** Merge into custom ShaderMaterial uniforms (with fog: true) to get the env fog. */
    fogUniforms,
    /** Sky LUT texture (advanced: see sky.js SKY_LOOKUP_GLSL). */
    skyTexture: lutTex,
    water,
    clouds,
    sky,
    /**
     * Set the time of day (hours 0-24). Goes through settings (UI stays in sync); animates smoothly
     * unless { immediate: true }.
     */
    setTimeOfDay(h, { immediate = false } = {}) {
      const v = ((Number(h) % 24) + 24) % 24;
      settings.set('timeOfDay', v);
      if (immediate) {
        cur.time = v;
        refresh(0, true);
      }
    },
    /** Karl the Fog density at a point: 0 (clear) .. 1 (inside the marine layer). */
    marineDensityAt: (x, y, z) => marine.densityAt(x, y, z),
    /** Rough visibility (m) at a point (haze + marine layer). */
    visibilityAt: (x, y, z) => marine.visibilityAt(x, y, z),
    debug: { lutMs: 0, marineMs: 0, get marineSource() { return marine.source; } },
  };
  ctx.env = env;

  // ---------------------------------------------------------------------------------- per-frame logic
  function computeLut(sunEl, haze) {
    const t0 = performance.now();
    atmo.setHaze(haze);
    const lut = atmo.compute(sunEl);
    const toHalf = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < lut.length; i++) lutHalf[i] = toHalf(lut[i]);
    lutTex.needsUpdate = true;
    lutSunEl = sunEl;
    lutHaze = haze;
    env.debug.lutMs = performance.now() - t0;
  }

  function refresh(realDt, force = false) {
    // --- sun & moon
    const sp = sunPosition(cur.time);
    sunDirection.set(sp.dir.x, sp.dir.y, sp.dir.z);
    const sunEl = sp.apparentAltitude;
    const mp = moonPosition(cur.time);
    moonDirection.set(mp.dir.x, mp.dir.y, mp.dir.z);
    env.sunElevation = sunEl / DEG;
    env.timeOfDay = cur.time;

    const haze = 1 + 1.8 * cur.fog;
    lutCooldown -= realDt;
    const lutStale = Math.abs(sunEl - lutSunEl) > 0.04 * DEG || Math.abs(haze - lutHaze) > 0.02;
    // throttled to ~20 Hz during time-of-day transitions (a recompute costs a few ms)
    if (force || (lutStale && lutCooldown <= 0)) {
      computeLut(sunEl, haze);
      lutCooldown = 0.05;
    }

    // --- colours
    atmo.sunIrradiance(sunEl, sunIrr);
    atmo.sunIrradiance(sunEl + 1.1 * DEG, sunIrrCloud, 1500); // + horizon dip at 1.5 km
    atmo.sunIrradiance(sunEl + 0.6 * DEG, sunIrrFog, 450);
    const amb = atmo.ambient;
    const overcast = smoothstep(0.55, 1.0, cur.clouds);
    const sunDim = 1 - 0.55 * overcast;
    const night = smoothstep(4 * DEG, -8 * DEG, sunEl);
    env.nightFactor = night;

    // moon light (only once the sun is gone)
    const moonUp = smoothstep(-1 * DEG, 10 * DEG, mp.apparentAltitude);
    const moonLightK = 0.3 * Math.pow(mp.illumination, 1.5) * moonUp * smoothstep(-3 * DEG, -10 * DEG, sunEl);
    const useMoon = sunEl < -2 * DEG && moonLightK > 0.0;

    // key light
    const key = useMoon ? moonDirection : sunDirection;
    lightDirection.copy(key);
    let kr;
    let kg;
    let kb;
    if (useMoon) {
      kr = 0.72 * moonLightK;
      kg = 0.82 * moonLightK;
      kb = 1.0 * moonLightK;
    } else {
      kr = sunIrr[0] * sunDim;
      kg = sunIrr[1] * sunDim;
      kb = sunIrr[2] * sunDim;
    }
    const km = Math.max(kr, kg, kb, 1e-6);
    sun.color.setRGB(kr / km, kg / km, kb / km);
    sun.intensity = km < 1e-5 ? 0 : km;
    env.sunColor.setRGB(sunIrr[0] * sunDim, sunIrr[1] * sunDim, sunIrr[2] * sunDim);

    // hemisphere fill = sky irradiance (pi * average radiance), a touch desaturated; ground bounce
    // twilight fill: the eye adapts more than the exposure curve alone can show (ACES toe)
    const twilight = smoothstep(12 * DEG, 0, sunEl) * smoothstep(-14 * DEG, -4 * DEG, sunEl);
    const HEMI_K = (0.8 + 0.5 * overcast) * (1 + 2.2 * twilight);
    const lum = 0.2126 * amb[0] + 0.7152 * amb[1] + 0.0722 * amb[2];
    const sat = 0.8;
    const sr = (lum + (amb[0] - lum) * sat) * Math.PI * HEMI_K;
    const sg = (lum + (amb[1] - lum) * sat) * Math.PI * HEMI_K;
    const sb = (lum + (amb[2] - lum) * sat) * Math.PI * HEMI_K;
    const eDown = [
      sunIrr[0] * sunDim * Math.max(sunDirection.y, 0) + Math.PI * amb[0],
      sunIrr[1] * sunDim * Math.max(sunDirection.y, 0) + Math.PI * amb[1],
      sunIrr[2] * sunDim * Math.max(sunDirection.y, 0) + Math.PI * amb[2],
    ];
    const gAlb = [0.11, 0.105, 0.085];
    hemi.color.setRGB(sr, sg, sb);
    hemi.groundColor.setRGB(gAlb[0] * eDown[0] * HEMI_K, gAlb[1] * eDown[1] * HEMI_K, gAlb[2] * eDown[2] * HEMI_K);
    // with scene.environment the PMREM sky carries most of the ambient (IBL diffuse + specular);
    // the hemisphere light keeps a small share for materials without IBL.
    hemi.intensity = scene.environment ? HEMI_FRACTION : 1;
    scene.environmentIntensity = HEMI_K * (1 - HEMI_FRACTION) * 1.05;
    env.skyColor.setRGB(amb[0], amb[1], amb[2]);
    // night floor: moonlit / city-glow ambient so the world never goes pitch black
    ambient.color.setRGB(0.55, 0.62, 0.85);
    ambient.intensity = night * (0.05 + 0.1 * Math.pow(mp.illumination, 2) * moonUp);

    // --- haze / fog colour
    const vis = 80000 * Math.pow(0.125, cur.fog); // visibility at sea level
    envFogValue.haze.set(3.912 / vis, 1 / 1400, 1, 0);
    // gentle auto-exposure (eye adaptation): dusk and night are lifted out of the ACES toe
    const exposure =
      (1 + 1.0 * smoothstep(7 * DEG, -3 * DEG, sunEl) + 0.5 * smoothstep(-3 * DEG, -12 * DEG, sunEl)) * (1 + 0.25 * overcast);
    renderer.toneMappingExposure = exposure;
    env.exposure = exposure;
    const hz = atmo.horizon;
    acesFilmic(hz, exposure, tmp3);
    fogColor.setRGB(tmp3[0], tmp3[1], tmp3[2]);
    const camH = Math.max(0, camPos.y);
    scene.fog.density = (3.912 / vis) * Math.exp(-camH / 1400) * 0.8;
    envFogValue.sunDir.copy(sunDirection);
    const shl = Math.hypot(sunDirection.x, sunDirection.z) || 1;
    envFogValue.sunH.set(sunDirection.x / shl, sunDirection.z / shl);

    // marine layer colours (HDR)
    const sinEl = Math.max(0, sunDirection.y);
    const glow = [0.055, 0.042, 0.03]; // city light scattered in the fog/cloud bases (LED + sodium mix)
    const litK = (0.12 + 0.2 * sinEl) * sunDim;
    const fs = sunIrrFog;
    const moonTop = moonLightK * 0.22 * Math.max(moonDirection.y, 0.2); // moonlit fog tops at night
    envFogValue.marineLit.set(
      fs[0] * litK + amb[0] * 1.3 + glow[0] * night * 0.35 + moonTop * 0.72,
      fs[1] * litK + amb[1] * 1.3 + glow[1] * night * 0.35 + moonTop * 0.82,
      fs[2] * litK + amb[2] * 1.3 + glow[2] * night * 0.35 + moonTop,
    );
    // inside the layer: multiply-scattered light is nearly neutral grey (desaturated sky + sun)
    const ambLum = 0.2126 * amb[0] + 0.7152 * amb[1] + 0.0722 * amb[2];
    const shK = 0.07 * sunDim * Math.min(1, sinEl * 3 + 0.15);
    envFogValue.marineShade.set(
      (ambLum + (amb[0] - ambLum) * 0.3) * 1.15 + fs[0] * shK + glow[0] * night * 0.75,
      (ambLum + (amb[1] - ambLum) * 0.3) * 1.15 + fs[1] * shK + glow[1] * night * 0.75,
      (ambLum + (amb[2] - ambLum) * 0.3) * 1.15 + fs[2] * shK + glow[2] * night * 0.75,
    );

    // --- sky dome
    const su = sky.uniforms;
    su.skySunH.value.copy(envFogValue.sunH);
    su.sunDir.value.copy(sunDirection);
    const discK = 1.6 + 16 * smoothstep(2 * DEG, 25 * DEG, sunEl);
    su.sunDisc.value.setRGB(sunIrr[0] * discK, sunIrr[1] * discK, sunIrr[2] * discK);
    const haloK = 0.06 * (0.7 + cur.fog);
    su.sunHalo.value.setRGB(sunIrr[0] * haloK, sunIrr[1] * haloK, sunIrr[2] * haloK);
    su.moonDir.value.copy(moonDirection);
    atmo.transmittance(Math.max(mp.apparentAltitude, 0), tmp3);
    const mb = 0.42 / Math.max(1, exposure * 0.6) + 0.1 * (1 - night); // keep the maria readable under night exposure
    su.moonColor.value.setRGB(0.95 * mb * tmp3[0], 0.93 * mb * tmp3[1], 0.86 * mb * tmp3[2]);
    const mg = 0.05 * mp.illumination * night * (0.6 + cur.fog);
    su.moonGlow.value.setRGB(0.8 * mg * tmp3[0], 0.85 * mg * tmp3[1], 0.95 * mg * tmp3[2]);
    su.overcastAmt.value = overcast * 0.85;
    const olum = lum * 2.3;
    su.overcast.value.setRGB(olum * 0.98 + amb[0] * 0.2, olum + amb[1] * 0.2, olum * 1.04 + amb[2] * 0.2);

    // stars
    const st = sky.starUniforms;
    st.uNight.value = smoothstep(-5 * DEG, -15 * DEG, sunEl) * (1 - 0.55 * mp.illumination * moonUp) * (1 - overcast);
    const m = equatorialToWorldMatrix(cur.time);
    eqMat.fromArray(m);
    st.uEq.value.copy(eqMat);
    st.uPixelRatio.value = renderer.getPixelRatio();

    // --- water
    const wu = water.uniforms;
    wu.skySunH.value.copy(envFogValue.sunH);
    wu.uSunDir.value.copy(sunDirection);
    wu.uSunIrr.value.setRGB(sunIrr[0] * sunDim, sunIrr[1] * sunDim, sunIrr[2] * sunDim);
    wu.uLightDir.value.copy(lightDirection);
    if (useMoon) wu.uLightIrr.value.setRGB(kr * 1.6, kg * 1.6, kb * 1.6);
    else wu.uLightIrr.value.setRGB(sunIrr[0] * sunDim, sunIrr[1] * sunDim, sunIrr[2] * sunDim);
    wu.uAmbient.value.setRGB(amb[0], amb[1], amb[2]);
    wu.uCloudCover.value = cur.clouds;
    wu.uCloudTint.value.setRGB(olum * 0.9 + sunIrr[0] * 0.03, olum * 0.92 + sunIrr[1] * 0.03, olum * 0.97 + sunIrr[2] * 0.03);
    wu.uCityGlow.value.setRGB(0.035 * night, 0.022 * night, 0.012 * night);

    // --- environment map (regenerated only when the sky changed noticeably)
    const eu = envMap.uniforms;
    eu.skySunH.value.copy(envFogValue.sunH);
    eu.sunDir.value.copy(sunDirection);
    eu.sunGlow.value.setRGB(sunIrr[0] * 0.04 * sunDim, sunIrr[1] * 0.04 * sunDim, sunIrr[2] * 0.04 * sunDim);
    eu.overcast.value.copy(su.overcast.value);
    eu.overcastAmt.value = su.overcastAmt.value;
    eu.groundColor.value.setRGB(
      (gAlb[0] * eDown[0]) / Math.PI * 0.85 + amb[0] * 0.12,
      (gAlb[1] * eDown[1]) / Math.PI * 0.85 + amb[1] * 0.12,
      (gAlb[2] * eDown[2]) / Math.PI * 0.85 + amb[2] * 0.12,
    );
    eu.cityGlow.value.setRGB(0.03 * night, 0.019 * night, 0.01 * night);
    envMap.update(realDt, [sunEl / DEG, cur.fog, cur.clouds, night], ENV_TOL, force);
    if (envMap.texture && scene.environment !== envMap.texture) scene.environment = envMap.texture;

    // --- clouds lighting
    const cu = clouds.uniforms;
    cu.uSunDir.value.copy(sunDirection);
    cu.uSunIrr.value.setRGB(sunIrrCloud[0] * sunDim, sunIrrCloud[1] * sunDim, sunIrrCloud[2] * sunDim);
    cu.uAmb.value.setRGB(amb[0] * (1 + overcast), amb[1] * (1 + overcast), amb[2] * (1 + overcast));
    cu.uGround.value.setRGB(gAlb[0] * eDown[0] / Math.PI, gAlb[1] * eDown[1] / Math.PI, gAlb[2] * eDown[2] / Math.PI);
    cu.uCityGlow.value.setRGB(glow[0] * night * 0.8, glow[1] * night * 0.8, glow[2] * night * 0.8);
    if (useMoon) {
      cu.uSunDir.value.copy(moonDirection);
      cu.uSunIrr.value.setRGB(kr, kg, kb);
    }
  }

  function updateShadow() {
    if (!sun.castShadow) {
      // keep the light pointing the right way for materials even without shadows
      sun.position.copy(lightDirection).multiplyScalar(SHADOW_DIST).add(camPos);
      sun.target.position.copy(camPos);
      return;
    }
    // shadow centre: the player aircraft (visual holder, else sim state), else in front of the camera
    const holder = ctx.aircraftVisual?.holder;
    const st = ctx.aircraft?.state;
    if (holder?.isObject3D) holder.getWorldPosition(tmpV);
    else if (st?.position) tmpV.copy(st.position);
    else {
      ctx.camera.getWorldDirection(tmpV);
      tmpV.multiplyScalar(120).add(camPos);
    }
    // texel snapping in light space (stable shadows while moving)
    const f = lightDirection;
    const up = Math.abs(f.y) > 0.99 ? _Z : _Y;
    // light-space axes (= the shadow camera's x/y axes up to sign; only their span matters here)
    _right.crossVectors(f, up).normalize();
    _up.crossVectors(_right, f).normalize();
    const texel = (2 * SHADOW_HALF) / sun.shadow.mapSize.x;
    let u = tmpV.dot(_right);
    let v = tmpV.dot(_up);
    const w = tmpV.dot(f);
    u = Math.round(u / texel) * texel;
    v = Math.round(v / texel) * texel;
    tmpV.copy(_right).multiplyScalar(u).addScaledVector(_up, v).addScaledVector(f, w);
    sun.target.position.copy(tmpV);
    sun.position.copy(tmpV).addScaledVector(f, SHADOW_DIST);
    sun.target.updateMatrixWorld();
  }
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _Y = new THREE.Vector3(0, 1, 0);
  const _Z = new THREE.Vector3(0, 0, 1);

  function checkTerrain() {
    const t = ctx.world.terrain;
    if (!t || t === linkedTerrain) {
      if (t && water.uniforms.uHasDepth.value < 0.5) water.linkTerrain(t);
      return;
    }
    linkedTerrain = t;
    if (typeof t.getHeight === 'function') {
      try {
        env.debug.marineMs = marine.build((x, z) => t.getHeight(x, z), 'terrain');
      } catch (err) {
        console.warn('[env] marine layer build from terrain failed, keeping fallback', err);
      }
    }
    water.linkTerrain(t);
  }

  // ---------------------------------------------------------------------------------- events
  bus.on('settings:changed', ({ key }) => {
    if (key === 'quality') {
      applyShadowQuality();
      water.setQuality();
    }
  });

  camPos.setFromMatrixPosition(ctx.camera.matrixWorld);
  refresh(0, true);
  checkTerrain();
  bus.emit('loading:progress', { label: 'Sky & sea', fraction: 0.12 });

  return {
    update(dt, ctx2) {
      const c = ctx2 ?? ctx;
      const realDt = Math.min(c.time?.dt ?? dt, 0.1);
      camPos.setFromMatrixPosition(c.camera.matrixWorld);
      // animate towards settings (real time, so menu changes preview while paused)
      const dh = hourDelta(cur.time, settings.timeOfDay);
      if (Math.abs(dh) > 1e-4) {
        const step = dh * (1 - Math.exp(-realDt * 2.2));
        cur.time = (((cur.time + (Math.abs(step) < 1e-4 ? dh : step)) % 24) + 24) % 24;
      }
      cur.fog += (settings.fog - cur.fog) * (1 - Math.exp(-realDt * 1.5));
      cur.clouds += (settings.clouds - cur.clouds) * (1 - Math.exp(-realDt * 1.5));

      checkTerrain();
      refresh(realDt);
      updateShadow();

      // wind
      const w = settings.wind ?? { speedKt: 8, fromDeg: 280 };
      const toDeg = ((w.fromDeg ?? 280) + 180) * DEG;
      const wx = Math.sin(toDeg);
      const wz = -Math.cos(toDeg);
      const ws = (w.speedKt ?? 8) * KT;
      waveTime += dt;
      water.uniforms.uTime.value = waveTime;
      water.uniforms.uWindDir.value.set(wx, wz);
      water.uniforms.uWind.value = Math.min(1, Math.max(0.08, (w.speedKt ?? 8) / 24));

      clouds.update(dt, camPos, { coverage: cur.clouds, windX: wx * ws * 1.6, windZ: wz * ws * 1.6 });
      marineDrift.x += wx * ws * 0.35 * dt;
      marineDrift.y += wz * ws * 0.35 * dt;
      marine.update({ fog: cur.fog, steps: q().marineSteps, windDrift: { x: -marineDrift.x, y: -marineDrift.y } });
      sky.starUniforms.uTime.value += realDt;
    },
  };
}
