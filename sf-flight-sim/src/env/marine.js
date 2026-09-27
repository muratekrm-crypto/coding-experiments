// CPU side of the fog: point queries used by ctx.env.marineDensityAt / visibilityAt (HUD, audio,
// AI, METAR-style readouts). Mirrors the shader exactly: same Karl map, same level weights, same
// billow noise and haze model.

import { karlLevelWeights, karlSigma, karlTopAt, karlProfile, KARL_SOFT } from './karl.js';
import { sampleWrap } from './noise.js';

const RAYLEIGH_G = 13.558e-6; // green-channel Rayleigh extinction at sea level (1/m)

export function createMarineField() {
  let map = null;
  let fog = 0;
  const weights = [0, 0, 0];
  let sigma = 0;
  let billowAmp = 0;
  let noise = null;
  let noiseSize = 0;
  let noiseOffX = 0;
  let noiseOffZ = 0;
  let noiseInvScale = 1 / 2000;
  let noiseCos = 1;
  let noiseSin = 0;
  let haze0 = 2.5e-5;
  let hazeInvH = 1 / 900;
  let extraSigma = 0; // e.g. inside a cloud at the camera (set by the cloud system)

  const api = {
    get map() {
      return map;
    },
    get fog() {
      return fog;
    },
    get weights() {
      return weights;
    },
    get sigma() {
      return sigma;
    },
    get billowAmp() {
      return billowAmp;
    },
    setMap(m) {
      map = m;
    },
    /** settings.fog 0..1 (already smoothed by the caller). */
    setFog(f) {
      fog = Math.min(Math.max(f, 0), 1);
      karlLevelWeights(fog, weights);
      sigma = fog > 0.001 ? karlSigma(fog) : 0;
      billowAmp = 15 + 40 * fog;
    },
    /** Billow noise (0.7·R + 0.3·G of the shared texture): Float32 array in [0,1], size×size, tiling every 1/invScale m. */
    setNoise(data, size, invScale) {
      noise = data;
      noiseSize = size;
      noiseInvScale = invScale;
    },
    setNoiseOffset(x, z) {
      noiseOffX = x;
      noiseOffZ = z;
    },
    /** Wind heading angle (rad) used to streak the billows (same as uEnvWind.w). */
    setNoiseAngle(a) {
      noiseCos = Math.cos(a);
      noiseSin = Math.sin(a);
    },
    setHaze(sigma0, invH) {
      haze0 = sigma0;
      hazeInvH = invH;
    },
    setExtraSigma(s) {
      extraSigma = s;
    },
    /** Fog-top height (m MSL) at (x, z), 0 where Karl is absent. */
    topAt(x, z) {
      if (!map || sigma === 0) return 0;
      let b = 0;
      if (noise) {
        const qx = x + noiseOffX;
        const qz = z + noiseOffZ;
        const u = (noiseCos * qx + noiseSin * qz) * noiseInvScale;
        const v = (-noiseSin * qx + noiseCos * qz) * 1.8 * noiseInvScale;
        b = (sampleWrap(noise, noiseSize, u, v) - 0.5) * billowAmp;
      }
      return karlTopAt(map, weights, x, z, b);
    },
    /** Marine-layer extinction coefficient (1/m) at a world point. */
    densityAt(x, y, z) {
      if (!map || sigma === 0) return 0;
      return sigma * karlProfile(y, api.topAt(x, z), KARL_SOFT);
    },
    /** Haze (aerosol + air) extinction (1/m) at altitude y. */
    hazeAt(y) {
      const h = Math.max(y, 0);
      return haze0 * Math.exp(-h * hazeInvH) + RAYLEIGH_G * Math.exp(-h / 8000);
    },
    /** Meteorological visibility (m, 5 % contrast) at a world point, capped at 80 km. */
    visibilityAt(x, y, z) {
      const s = api.densityAt(x, y, z) + api.hazeAt(y) + extraSigma;
      return Math.min(3.912 / Math.max(s, 1e-9), 80000);
    },
  };
  return api;
}
