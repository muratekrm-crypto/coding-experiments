// Global environment state (time of day, sun, weather) + uniforms shared by all
// custom shaders. OWNER of the values: render/sky (atmosphere) and render/clouds (weather).
// Everyone else only READS them. Uniform objects are shared BY REFERENCE: put them
// straight into your ShaderMaterial uniforms, e.g.
//   uniforms: { ...sharedUniforms, uMyThing: { value: 1 } }
// or in onBeforeCompile: Object.assign(shader.uniforms, sharedUniforms)

import * as THREE from 'three';

export const WEATHER_PRESETS = {
  clear:     { label: { tr: 'Açık', en: 'Clear' },                cloudCover: 0.0,  cloudBase: 1500, cloudTop: 2600, marineLayer: 0.0, visibility: 60000, windDir: 290, windSpeed: 4,  turbulence: 0.05 },
  fewClouds: { label: { tr: 'Az Bulutlu', en: 'Few Clouds' },     cloudCover: 0.25, cloudBase: 1100, cloudTop: 2300, marineLayer: 0.0, visibility: 50000, windDir: 290, windSpeed: 6,  turbulence: 0.15 },
  scattered: { label: { tr: 'Parçalı Bulutlu', en: 'Scattered' }, cloudCover: 0.45, cloudBase: 900,  cloudTop: 2200, marineLayer: 0.0, visibility: 40000, windDir: 280, windSpeed: 8,  turbulence: 0.25 },
  overcast:  { label: { tr: 'Kapalı', en: 'Overcast' },           cloudCover: 0.9,  cloudBase: 700,  cloudTop: 1900, marineLayer: 0.0, visibility: 20000, windDir: 250, windSpeed: 10, turbulence: 0.35 },
  karlFog:   { label: { tr: 'Karl the Fog (Sis)', en: 'Karl the Fog' }, cloudCover: 0.1, cloudBase: 1400, cloudTop: 2400, marineLayer: 1.0, visibility: 25000, windDir: 270, windSpeed: 7, turbulence: 0.2 },
};

export const env = {
  // --- time / sun (written by render/sky) ---
  date: { year: 2026, month: 9, day: 27 },   // local date (PDT, UTC-7)
  timeOfDay: 16.5,                           // local solar-clock hours 0..24 (PDT)
  sunDir: new THREE.Vector3(0, 1, 0),        // unit, world, pointing from ground TOWARD the sun
  moonDir: new THREE.Vector3(0, -1, 0),
  moonColor: new THREE.Color(0, 0, 0),       // linear RGB of direct moonlight (× intensity)
  moonIllumination: 1,                       // lit fraction of the moon disc 0..1
  sunElevation: 30,                          // degrees above the horizon (negative at night)
  nightGlowColor: new THREE.Color(0, 0, 0),  // city light-pollution glow near the horizon
  whiteBalance: new THREE.Vector3(1, 1, 1),  // camera white-balance multipliers used by the pipeline
  sunColor: new THREE.Color(1, 1, 1),        // linear RGB of direct sun light at the camera (already × intensity)
  sunIntensity: 3.0,                         // scalar used for the DirectionalLight
  ambientColor: new THREE.Color(0.3, 0.35, 0.45), // average sky irradiance (linear)
  skyZenithColor: new THREE.Color(0.2, 0.4, 0.8),
  skyHorizonColor: new THREE.Color(0.7, 0.8, 0.9),
  hazeColor: new THREE.Color(0.7, 0.8, 0.9), // aerial-perspective in-scatter tint (linear)
  hazeDensity: 1 / 40000,                    // extinction per meter near sea level
  nightFactor: 0,                            // 0 = full day, 1 = full night (use for window/street lights)
  exposure: 1.0,
  envMap: null,        // THREE.Texture (PMREM) for PBR materials; also assigned to scene.environment
  skyEquirect: null,   // THREE.Texture, HDR linear equirect sky (see glsl.js dirToSkyUV) for custom shaders
  // --- weather (written by render/clouds) ---
  weatherPreset: 'fewClouds',
  weather: { ...WEATHER_PRESETS.fewClouds },
  wind: new THREE.Vector3(),  // world m/s (direction the air moves TO), at 10 m AGL
};

export const sharedUniforms = {
  uTime:          { value: 0 },                       // seconds since start (wraps every 1e5 s)
  uSunDir:        { value: env.sunDir },
  uSunColor:      { value: new THREE.Vector3(1, 1, 1) }, // env.sunColor as vec3
  uMoonDir:       { value: env.moonDir },
  uMoonColor:     { value: new THREE.Vector3() },     // env.moonColor as vec3
  uAmbient:       { value: new THREE.Vector3(0.3, 0.35, 0.45) },
  uHazeColor:     { value: new THREE.Vector3(0.7, 0.8, 0.9) },
  uHazeDensity:   { value: env.hazeDensity },
  uNight:         { value: 0 },                       // env.nightFactor
  uCamPos:        { value: new THREE.Vector3() },     // world camera position
  uSkyEquirect:   { value: null },                    // env.skyEquirect
  uLogDepthFC:    { value: 2 / Math.log2(250000 + 1) }, // 2 / log2(camera.far + 1)
  uResolution:    { value: new THREE.Vector2(1, 1) }, // render target size in pixels
  uWind:          { value: new THREE.Vector3() },
};

/** Called once per frame by the engine (after systems update, before render). */
export function syncSharedUniforms(engine) {
  const u = sharedUniforms;
  u.uTime.value = engine.time.t % 100000;
  u.uSunColor.value.set(env.sunColor.r, env.sunColor.g, env.sunColor.b);
  u.uAmbient.value.set(env.ambientColor.r, env.ambientColor.g, env.ambientColor.b);
  u.uHazeColor.value.set(env.hazeColor.r, env.hazeColor.g, env.hazeColor.b);
  u.uHazeDensity.value = env.hazeDensity;
  u.uNight.value = env.nightFactor;
  u.uCamPos.value.copy(engine.camera.position);
  u.uSkyEquirect.value = env.skyEquirect;
  u.uLogDepthFC.value = 2 / Math.log2(engine.camera.far + 1);
  u.uWind.value.copy(env.wind);
}
