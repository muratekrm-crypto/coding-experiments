// Env system (atmosphere owner): sky, sun/moon/hemisphere lights, exposure, fog (altitude haze +
// Karl the Fog), clouds and the sea. See CONTRACTS.md "Atmosphere".
//
// ctx.env = { sun, sunDirection, moonDirection, hemi, nightFactor, sunElevation, timeOfDay, fogColor,
//             skyColor, fogUniforms, setTimeOfDay(h, {immediate}), marineDensityAt(x,y,z),
//             visibilityAt(x,y,z), … }  — assigned at the START of init so later systems can read it.
// Env also installs the renderer's transparent sort (cloud layer, see clouds.js): other systems'
// world-space transparent batches may set userData.envCloudSide ('near' | 'sky' | 'below' | 'above' |
// 'mixed') or userData.envSortPoint {x, y, z} so they are drawn on the right side of the clouds.
import * as THREE from 'three';
import { createFogStruct, installFogChunks, FOG_GLSL_API, hazeForLevel } from './fogShader.js';
import { computePalette, NIGHT } from './palette.js';
import { createEnvNoise } from './noise.js';
import { createSky } from './sky.js';
import { createLights } from './lights.js';
import { createWater } from './water.js';
import { createClouds } from './clouds.js';
import { createFog } from './fog.js';
import { formatClock, sunTimes } from './astro.js';
import { transmittanceAt, ATMOSPHERE } from './atmosphere.js';

const STEPS_BY_QUALITY = { low: 4, medium: 6, high: 8 };
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const FINE_SPACING = 50; // m, own seabed texture when the terrain has no heightTexture
/**
 * Altitude (m) the scene LIGHTS are evaluated at. Lights, fog colours and the water must not depend on
 * where the viewer is (a climbing camera would brighten the ground in steps); only the sky-view LUT
 * uses the camera altitude.
 */
const LIGHT_REF_ALTITUDE = 60;
const SKY_ALT_STEP = 200; // m, the sky-view LUT is re-rendered when the camera altitude crosses a step
const ENV_ALT_STEP = 1500; // m, ... and the PMREM environment map

/**
 * @param {object} ctx engine context (see src/core/context.js)
 * @returns {Promise<{update(dt:number, ctx:object):void, dispose():void}>}
 */
export async function init(ctx) {
  const { renderer, scene, settings, bus } = ctx;
  const manual = !!ctx.manual;

  // ---------------------------------------------------------------- shared fog plumbing (first!)
  const struct = createFogStruct(THREE);
  const fogUniforms = installFogChunks(THREE, struct);
  const noiseTile = createEnvNoise(256);
  const noiseTexture = new THREE.DataTexture(noiseTile.data, noiseTile.size, noiseTile.size, THREE.RGBAFormat);
  noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping;
  noiseTexture.magFilter = THREE.LinearFilter;
  noiseTexture.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTexture.generateMipmaps = true;
  noiseTexture.colorSpace = THREE.NoColorSpace;
  noiseTexture.name = 'env-noise';
  noiseTexture.needsUpdate = true;
  struct.steps = STEPS_BY_QUALITY[settings.quality] ?? 6;

  const sunDirection = new THREE.Vector3(0, 1, 0);
  const moonDirection = new THREE.Vector3(0, -1, 0);
  const fogColor = new THREE.Color(0.7, 0.72, 0.75);
  const skyColor = new THREE.Color(0.6, 0.75, 0.9);
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.000018); // fallback for materials without env uniforms

  const env = {
    sun: null,
    hemi: null,
    sunDirection,
    moonDirection,
    nightFactor: 0,
    sunElevation: 0,
    timeOfDay: Number(settings.timeOfDay) || 16.5,
    fogColor,
    skyColor,
    /** Spread into custom ShaderMaterials: `{ ...UniformsUtils.clone(UniformsLib.fog), ...ctx.env.fogUniforms, ... }` */
    fogUniforms,
    /** GLSL helpers: `envFogTransmittance(vec3 worldPos)` (needs <fog_pars_vertex|fragment>). */
    glsl: FOG_GLSL_API,
    exposure: 1,
    keyIsMoon: false,
    inCloud: 0,
    fogReady: false,
    sunTimes: sunTimes(),
    formatClock,
    setTimeOfDay,
    marineDensityAt: () => 0,
    visibilityAt: () => 80000,
    stats: () => ({}),
  };
  ctx.env = env;

  // ---------------------------------------------------------------- parts
  const sky = createSky(ctx, { fogUniforms, noiseTexture });
  struct.lut = sky.lutTexture;
  const lights = createLights(ctx);
  env.sun = lights.sun;
  env.hemi = lights.hemi;
  const water = createWater(ctx, { fogUniforms, noiseTexture, lutTexture: sky.lutTexture });
  water.setWind(settings.wind);
  water.setQuality(settings.quality);
  const clouds = createClouds(ctx, { fogUniforms, noiseTexture });
  struct.cloudMap = clouds.shadowTexture;
  struct.cloudRect = clouds.shadowRect; // shared Vector4, updated when the clouds regenerate
  const fog = createFog(ctx, struct, { sync: manual });
  fog.onSeabed = (tex, rect) => water.setCoarse(tex, rect);
  env.marineDensityAt = fog.marineDensityAt;
  env.visibilityAt = (x, y, z) => fog.visibilityAt(x, y, z);
  struct.enabled = 1;

  // ---------------------------------------------------------------- time of day
  let shownTime = env.timeOfDay;
  let anim = null; // { from, delta, t, dur }
  let palette = null;
  let paletteTime = NaN;
  let skyAlt = NaN; // camera altitude (quantized) the sky-view LUT was set up for
  let envAlt = NaN; // ... and the environment map was rendered at
  let lutDirty = true;
  let envDirty = true;
  let envAge = 0;
  let exposure = 1;

  /**
   * Sets the clock (PDT hours). Animated over ~1–3 s unless immediate (default: immediate in the
   * deterministic ?manual=1 mode, animated otherwise).
   */
  function setTimeOfDay(h, { immediate = manual } = {}) {
    const target = ((Number(h) % 24) + 24) % 24;
    if (!Number.isFinite(target)) return;
    if (immediate) {
      anim = null;
      shownTime = target;
      env.timeOfDay = target;
      refreshPalette(true);
      return;
    }
    let delta = target - shownTime;
    if (delta > 12) delta -= 24;
    if (delta < -12) delta += 24;
    if (Math.abs(delta) < 1e-4) return;
    anim = { from: shownTime, delta, t: 0, dur: Math.min(3.2, 1.2 + Math.abs(delta) * 0.22) };
  }

  const cloudSun = new THREE.Vector3();
  const cloudAmbTop = new THREE.Vector3();
  const cloudAmbBottom = new THREE.Vector3();

  function refreshPalette(force = false) {
    const alt = Math.round(Math.max(0, cameraAltitude()) / SKY_ALT_STEP) * SKY_ALT_STEP;
    if (alt !== skyAlt && palette && !force && Math.abs(shownTime - paletteTime) < 1 / 240) {
      // only the viewer's altitude changed: the sky-view LUT follows it, the lights do not
      skyAlt = alt;
      sky.setPalette(palette, NIGHT, alt);
      lutDirty = true;
      if (Math.abs(alt - envAlt) >= ENV_ALT_STEP) envDirty = true;
      return;
    }
    if (!force && Math.abs(shownTime - paletteTime) < 1 / 240) return;
    const sunMovedFar = !palette || Math.abs(shownTime - paletteTime) > 0.02 || alt !== skyAlt;
    palette = computePalette(shownTime, { altitude: LIGHT_REF_ALTITUDE });
    paletteTime = shownTime;
    skyAlt = alt;
    const p = palette;
    env.palette = p;
    env.timeOfDay = shownTime;
    env.nightFactor = p.nightFactor;
    env.sunElevation = p.sunElevation;
    env.keyIsMoon = p.key.isMoon;
    sunDirection.set(p.sunDir.x, p.sunDir.y, p.sunDir.z);
    moonDirection.set(p.moonDir.x, p.moonDir.y, p.moonDir.z);
    fogColor.setRGB(...p.fogColor, THREE.LinearSRGBColorSpace);
    skyColor.setRGB(...p.horizon, THREE.LinearSRGBColorSpace);
    scene.fog.color.copy(skyColor);
    // clear colour (the dome covers it; keeps any gap consistent)
    if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color();
    scene.background.copy(skyColor);

    sky.setPalette(p, NIGHT, alt);
    lights.setPalette(p);
    water.setPalette(p);

    // fog struct lighting
    struct.colTop.set(...p.fog.colTop);
    struct.colBottom.set(...p.fog.colBottom);
    struct.colShade.set(...p.fog.colShade);
    struct.reliefGain = p.fog.reliefGain;
    struct.topSky = p.fog.topSky;
    struct.topSkySat = p.fog.topSkySat;
    // fog relief / forward glow follow the KEY light (the moon at night)
    struct.sunDir.set(p.key.dir.x, Math.max(p.key.dir.y, 0.02), p.key.dir.z).normalize();
    struct.sunGlow.set(...p.fog.sunGlow);
    fog.setTopScale(p.fogTimeScale);

    // clouds: sunlit at ~1.8 km (whiter than at sea level near sunset)
    const cp = computeCloudLight(p);
    cloudSun.copy(cp.sun);
    cloudAmbTop.copy(cp.top);
    cloudAmbBottom.copy(cp.bottom);
    // multiple scattering: less of the (reddened) low sun diffuses through to the shaded sides
    const msLow = smooth(14, 2, p.sunElevation) * smooth(-3, 1, p.sunElevation);
    clouds.setPalette(p, cloudSun, cloudAmbTop, cloudAmbBottom, p.key.isMoon ? 0.15 : 0.36 * (1 - 0.45 * msLow), 1 - 0.75 * p.nightFactor);
    struct.cloudColor.copy(cloudAmbTop).multiplyScalar(0.6).addScaledVector(cloudSun, 0.55);

    if (sunMovedFar || force) {
      lutDirty = true;
      envDirty = true;
    }
  }

  /** Cloud lighting at ~1.8 km: whiter/longer sunlight than at sea level near sunset, soft ambient. */
  function computeCloudLight(p) {
    const albedo = 0.9 / Math.PI;
    let sunE;
    if (!p.key.isMoon) {
      // (true geometry at 1.8 km: the layer keeps a red afterglow for a few minutes after sunset)
      const T = transmittanceAt(1800, p.sunElevation);
      sunE = T.map((t) => t * ATMOSPHERE.sunIrradiance);
    } else {
      // the same share of moonlight as the fog tops get (palette.js), so the two layers agree
      sunE = p.moon.color.map((c) => c * p.moon.intensity * 0.5);
    }
    const sky = p.skyIrradiance;
    const L = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    // desaturate the sky light (the cloud also sees the bright horizon and the other clouds)
    const skyL = L(sky);
    // golden hour / sunset: the shaded sides are lit by the (blue) sky — keep more of its hue so
    // they read blue-grey, not sun-tinted brown
    const lowSun = smooth(14, 2, p.sunElevation) * smooth(-3, 1, p.sunElevation);
    const hue = 0.6 + 0.2 * lowSun;
    // the bright horizon adds light too, but only its brightness (its colour would paint every
    // cloud orange at sunset)
    const hzL = L(p.horizon) * 0.5 * (1 - 0.6 * p.nightFactor) * (1 - 0.4 * lowSun);
    const top = new THREE.Vector3(
      hue * sky[0] + (1 - hue) * skyL + hzL,
      hue * sky[1] + (1 - hue) * skyL + hzL,
      hue * sky[2] + (1 - hue) * skyL + hzL,
    ).multiplyScalar(albedo * 1.2); // (+ light bounced between the clouds)
    const bottom = new THREE.Vector3(...p.hemi.ground)
      .multiplyScalar(2.0)
      .add(new THREE.Vector3(skyL, skyL, skyL).multiplyScalar(0.35))
      .add(new THREE.Vector3(...(p.cityUnderglow ?? [0, 0, 0])).multiplyScalar(0.8)) // city glow on the bases at night
      .multiplyScalar(albedo);
    return { sun: new THREE.Vector3(...sunE).multiplyScalar(albedo), top, bottom };
  }

  const camPos = new THREE.Vector3();
  function cameraAltitude() {
    ctx.camera.getWorldPosition(camPos);
    return camPos.y;
  }

  // ---------------------------------------------------------------- fine seabed texture
  let fineState = null; // { terrain, w, h, data, row, rect }
  function pollFineSeabed() {
    if (water.hasFine || fineState?.done) return;
    const t = ctx.world?.terrain;
    if (!t?.getHeight || !t.bounds) return;
    const ht = t.heightTexture;
    if (ht?.isTexture && (ht.type === THREE.FloatType || ht.type === THREE.HalfFloatType) && (ht.image?.width ?? 0) > 1) {
      water.setFine(ht, ht.userData?.bounds ?? t.bounds);
      fineState = { done: true };
      return;
    }
    if (!fineState) {
      const b = t.bounds;
      const w = Math.ceil((b.maxX - b.minX) / FINE_SPACING);
      const h = Math.ceil((b.maxZ - b.minZ) / FINE_SPACING);
      fineState = { terrain: t, w, h, data: new Uint16Array(w * h), row: 0, rect: { minX: b.minX, minZ: b.minZ, maxX: b.minX + w * FINE_SPACING, maxZ: b.minZ + h * FINE_SPACING } };
    }
    const s = fineState;
    const toHalf = THREE.DataUtils.toHalfFloat;
    const t0 = performance.now();
    while (s.row < s.h && (manual || performance.now() - t0 < 4)) {
      const z = s.rect.minZ + (s.row + 0.5) * FINE_SPACING;
      for (let i = 0; i < s.w; i++) {
        const x = s.rect.minX + (i + 0.5) * FINE_SPACING;
        s.data[s.row * s.w + i] = toHalf(Math.max(-200, Math.min(100, s.terrain.getHeight(x, z))));
      }
      s.row++;
    }
    if (s.row >= s.h) {
      const tex = new THREE.DataTexture(s.data, s.w, s.h, THREE.RedFormat, THREE.HalfFloatType);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
      tex.name = 'env-seabed-fine';
      tex.userData.ownedByEnv = true;
      tex.needsUpdate = true;
      water.setFine(tex, s.rect);
      fineState = { done: true };
    }
  }

  // ---------------------------------------------------------------- settings
  function fogHaze(level) {
    // a damp marine day is a little hazier overall
    const hz = hazeForLevel(level);
    struct.hazeMie = hz.mie;
    struct.hazeRayleigh = hz.rayleigh;
  }
  fogHaze(settings.fog);
  fog.setLevel(settings.fog, { immediate: true });
  clouds.setCoverage(settings.clouds ?? 0.35, true);

  const offSettings = bus.on('settings:changed', ({ key, value }) => {
    if (key === 'timeOfDay') setTimeOfDay(value);
    else if (key === 'fog') {
      fog.setLevel(value, { immediate: manual });
      fogHaze(value);
    } else if (key === 'clouds') clouds.setCoverage(value, manual);
    else if (key === 'wind') water.setWind(value);
    else if (key === 'quality') {
      lights.applyQuality(value);
      water.setQuality(value);
      struct.steps = STEPS_BY_QUALITY[value] ?? 6;
    }
  });

  refreshPalette(true); // the LUT + environment map render on the first update (before the first frame)

  // ---------------------------------------------------------------- frame
  const windVel = new THREE.Vector3();
  function windVector() {
    const w = settings.wind ?? { speedKt: 8, fromDeg: 280 };
    const from = ((w.fromDeg ?? 280) * Math.PI) / 180;
    const s = (w.speedKt ?? 8) * 0.514444;
    // blowing toward from + 180 deg (heading: 0 = north = -Z, 90 = east = +X)
    return windVel.set(-Math.sin(from) * s, 0, Math.cos(from) * s);
  }

  let frames = 0;
  function update(dt) {
    frames++;
    // Presentation transitions (time-of-day animation, exposure easing, fog cross-fade, cloud coverage
    // ramp, wind easing) run on REAL frame time, so the start/pause menus preview setting changes live
    // and nothing time-lapses after FLY. The sim dt (0 while paused) only drives what belongs to the
    // simulated world: wind drift of clouds and fog billows, waves, star twinkle.
    const rdt = ctx.paused ? Math.min(Math.max(Number(ctx.time?.dt) || 0, 0), 0.1) : dt;
    // time-of-day animation (eased)
    if (anim) {
      anim.t = Math.min(1, anim.t + rdt / anim.dur);
      const e = anim.t * anim.t * (3 - 2 * anim.t);
      shownTime = (((anim.from + anim.delta * e) % 24) + 24) % 24;
      if (anim.t >= 1) {
        anim = null;
        envDirty = true;
      }
    }
    refreshPalette(false);

    if (lutDirty) {
      sky.renderLUT();
      lutDirty = false;
    }
    envAge += rdt;
    // PMREM: at most ~3x per second while the sky animates; always at the end of an animation
    if (envDirty && (envAge > 0.33 || manual || !anim)) {
      sky.renderEnvironment();
      envDirty = false;
      envAge = 0;
      envAlt = skyAlt;
    }

    // exposure (smooth)
    const target = palette.exposure;
    exposure = manual || frames < 3 ? target : exposure + (target - exposure) * (1 - Math.exp(-rdt * 3));
    renderer.toneMappingExposure = exposure;
    env.exposure = exposure;
    struct.exposure = exposure; // (the fog's warm limiter judges on-screen brightness)

    const wind = windVector();
    fog.update(dt, wind, rdt); // manual mode: terrain sampling + field are synchronous (deterministic captures)
    env.fogReady = fog.ready;
    pollFineSeabed();

    lights.update();
    sky.update(dt, ctx.camera);
    water.update(dt, ctx.camera, rdt);
    clouds.update(dt, ctx.camera, wind, rdt);

    // is the camera inside the marine layer? (orders fog vs. haze in the shader)
    ctx.camera.getWorldPosition(camPos);
    struct.camFog = Math.min(1, fog.marineDensityAt(camPos.x, camPos.y, camPos.z) * 1.5);
    // in-cloud fog around the camera
    const inside = clouds.inside;
    env.inCloud = inside;
    struct.cloudSigma = inside > 0.001 ? 0.018 * inside : 0;
    // cloud shadows on the ground (sun well up only)
    const sunUp = smooth(4, 15, palette.sunElevation);
    struct.cloudShadow = clouds.mesh.visible ? 0.5 * sunUp : 0;
    struct.cloudCoverage = clouds.coverage;
    struct.cloudWind.set(clouds.wind.x, clouds.wind.z);
    struct.shadowDir.set(sunDirection.x, Math.max(sunDirection.y, 0.1), sunDirection.z).normalize();
  }

  env.stats = () => ({
    time: formatClock(shownTime),
    sunElevation: +env.sunElevation.toFixed(2),
    nightFactor: +env.nightFactor.toFixed(3),
    exposure: +exposure.toFixed(3),
    fogLevel: fog.level,
    fogReady: fog.ready,
    fogMaxTop: +struct.maxTop.toFixed(1),
    cloudCoverage: +clouds.coverage.toFixed(3),
    cloudPuffs: clouds.mesh.geometry.instanceCount,
    inCloud: +env.inCloud.toFixed(3),
    seabedFine: water.hasFine,
  });

  return {
    update,
    dispose() {
      offSettings();
      sky.dispose();
      lights.dispose();
      water.dispose();
      clouds.dispose();
      fog.dispose();
      noiseTexture.dispose();
      scene.fog = null;
      if (ctx.env === env) ctx.env = null;
    },
  };
}
