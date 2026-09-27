// Global environment state (time of day, sun, weather) + uniforms shared by custom shaders.
// Written by render/sky (sun/sky/lighting) and render/clouds (weather). Everyone else READS.
// sharedUniforms objects are shared BY REFERENCE: spread them into ShaderMaterial uniforms or
// Object.assign(shader.uniforms, sharedUniforms) inside onBeforeCompile.
import * as THREE from 'three';

export const WEATHER_PRESETS = {
  clear:     { label: { en: 'Clear', tr: 'Açık' },                 cloudCover: 0.0,  cloudBase: 1500, cloudTop: 2600, marineLayer: 0.0, visibility: 60000, windDir: 290, windSpeed: 4,  turbulence: 0.05 },
  fewClouds: { label: { en: 'Few clouds', tr: 'Az bulutlu' },      cloudCover: 0.25, cloudBase: 1100, cloudTop: 2300, marineLayer: 0.0, visibility: 50000, windDir: 290, windSpeed: 6,  turbulence: 0.15 },
  scattered: { label: { en: 'Scattered', tr: 'Parçalı bulutlu' },  cloudCover: 0.45, cloudBase: 900,  cloudTop: 2200, marineLayer: 0.0, visibility: 40000, windDir: 280, windSpeed: 8,  turbulence: 0.25 },
  overcast:  { label: { en: 'Overcast', tr: 'Kapalı' },            cloudCover: 0.9,  cloudBase: 700,  cloudTop: 1900, marineLayer: 0.0, visibility: 20000, windDir: 250, windSpeed: 10, turbulence: 0.35 },
  karlFog:   { label: { en: 'Karl the Fog', tr: 'Karl the Fog (sis)' }, cloudCover: 0.1, cloudBase: 1400, cloudTop: 2400, marineLayer: 1.0, visibility: 25000, windDir: 270, windSpeed: 7, turbulence: 0.2 },
};

export const env = {
  // (lat/lon of the sun/moon computations: ORIGIN in geo.js; clock: local PDT)
  date: { year: 2026, month: 9, day: 27 },   // local date (PDT, UTC-7)
  timeOfDay: 17.25,                          // local hours
  sunDir: new THREE.Vector3(0, 1, 0),        // unit, world, toward the sun
  moonDir: new THREE.Vector3(0, -1, 0),
  sunElevation: 30,                          // degrees
  sunColor: new THREE.Color(1, 1, 1),        // direct sun irradiance at the camera (linear, x intensity)
  moonColor: new THREE.Color(0, 0, 0),
  sunIntensity: 3.0,
  ambientColor: new THREE.Color(0.3, 0.35, 0.45),
  skyZenithColor: new THREE.Color(0.2, 0.4, 0.8),
  skyHorizonColor: new THREE.Color(0.7, 0.8, 0.9),
  hazeColor: new THREE.Color(0.7, 0.8, 0.9),
  hazeDensity: 1 / 40000,
  nightFactor: 0,                            // 0 day .. 1 night (window/street lights)
  exposure: 1.0,
  envMap: null,                              // PMREM texture (also scene.environment)
  skyEquirect: null,                         // HDR equirect sky texture (see glsl.js dirToSkyUV)
  weatherPreset: 'fewClouds',
  weather: { ...WEATHER_PRESETS.fewClouds },
  wind: new THREE.Vector3(),                 // world m/s, direction the air moves TO
};

export const sharedUniforms = {
  uTime:        { value: 0 },
  uSunDir:      { value: env.sunDir },
  uMoonDir:     { value: env.moonDir },
  uSunColor:    { value: new THREE.Vector3(1, 1, 1) },
  uMoonColor:   { value: new THREE.Vector3() },
  uAmbient:     { value: new THREE.Vector3(0.3, 0.35, 0.45) },
  uHazeColor:   { value: new THREE.Vector3(0.7, 0.8, 0.9) },
  uHazeDensity: { value: env.hazeDensity },
  uNight:       { value: 0 },
  uCamPos:      { value: new THREE.Vector3() },
  uSkyEquirect: { value: null },
  uLogDepthFC:  { value: 2 / Math.log2(250000 + 1) },
  uResolution:  { value: new THREE.Vector2(1, 1) },
  uWind:        { value: new THREE.Vector3() },
  // Cloud shadows (written by render/clouds, applied to the sun by render/sky's lighting patch and by
  // custom shaders): shadow = texture(uCloudShadowTex, (xz - params.xy) * params.z + 0.5).r, mixed by params.w.
  uCloudShadowTex:    { value: null },
  uCloudShadowParams: { value: new THREE.Vector4(0, 0, 1 / 20000, 0) },  // centerX, centerZ, 1/size, strength(0 = off)
};

/** Called by the engine once per frame (after systems update, before rendering). */
export function syncSharedUniforms(engine) {
  const u = sharedUniforms;
  u.uTime.value = engine.time.t % 100000;
  u.uSunColor.value.set(env.sunColor.r, env.sunColor.g, env.sunColor.b);
  u.uMoonColor.value.set(env.moonColor.r, env.moonColor.g, env.moonColor.b);
  u.uAmbient.value.set(env.ambientColor.r, env.ambientColor.g, env.ambientColor.b);
  u.uHazeColor.value.set(env.hazeColor.r, env.hazeColor.g, env.hazeColor.b);
  u.uHazeDensity.value = env.hazeDensity;
  u.uNight.value = env.nightFactor;
  u.uCamPos.value.copy(engine.camera.position);
  u.uSkyEquirect.value = env.skyEquirect;
  u.uLogDepthFC.value = 2 / Math.log2(engine.camera.far + 1);
  u.uWind.value.copy(env.wind);
}
