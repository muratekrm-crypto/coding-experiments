// Lighting model: turns the physical sky (atmosphere.js, per unit sun irradiance) into display-scaled
// colours for the key light, ambient, sky dome, haze, Karl, clouds and the night sky.
//
// Exposure strategy: renderer.toneMappingExposure stays at 1 and emissive city lights (other
// systems) keep constant brightness; instead the PHYSICAL day terms are multiplied by a scale that
// includes a gentle "auto-exposure" boost when the sun is low (a camera opens up at dusk), capped so
// twilight still darkens. Night terms (moonlight, night sky) are display-referred and fade in with
// nightFactor — night reads as deep blue with glowing city lights, never a grey/golden wash.
//
// Pure JS: returns plain arrays (linear RGB) — the env system copies them into three.js objects.

import { fitHorizon } from './atmosphere.js';

export const LIGHT_PARAMS = Object.freeze({
  sunIntensity: 4.5, // key light at noon (three.js units; with ACES this puts sunlit terrain mid-tones ≈ 0.45)
  exposureRef: 0.69, // horizontal illuminance (per unit sun) that maps to boost 1 (≈ noon)
  maxBoost: 11,
  boostPower: 0.5,
  moonIntensity: 0.55, // key light from a full moon high in the sky
  moonColor: [0.62, 0.74, 1.0],
  nightZenith: [0.0024, 0.0048, 0.0135],
  nightHorizon: [0.0085, 0.0115, 0.0205],
  moonSky: [0.004, 0.0085, 0.021], // extra sky brightness from a bright moon
  cityGlow: [0.1, 0.065, 0.035], // sodium/LED underglow in the fog at night
  fogAlbedo: 0.82,
  groundAlbedo: [0.06, 0.075, 0.08], // sea + land seen from above (for the env map / below the horizon)
  hemiShare: 0.3, // share of the sky ambient given to the HemisphereLight (rest: IBL environment)
});

const DEG = Math.PI / 180;
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const smooth = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** 0 in daylight … 1 at night (sun elevation in degrees). City lights key off this. */
export function nightFactorFor(sunElevationDeg) {
  return 1 - smooth(-8, 4, sunElevationDeg);
}

/**
 * @param {object} atm   createAtmosphere() result
 * @param {object} sky   astro skyState() result
 * @param {object} opts  { camH, fog 0..1 }
 */
export function computeLighting(atm, sky, { camH = 10, fog = 0.35, params = LIGHT_PARAMS } = {}) {
  const P = params;
  const s = sky.sun.dir;
  const m = sky.moon.dir;
  const e = sky.sun.apparentAltitude;
  const night = nightFactorFor(e);
  const day = smooth(-2, 6, e);

  // --- physical terms at ground level (exposure) and at the camera
  const Tg = atm.sunTransmittance(10, s.y);
  const Esky = atm.skyIrradiance(10, s.x, s.y, s.z);
  const direct = Tg.map((t) => t * Math.max(s.y, 0));
  const Eh = lum(direct) + lum(Esky);
  const boost = Math.min(P.maxBoost, Math.max(1, Math.pow(P.exposureRef / Math.max(Eh, 1e-7), P.boostPower)));
  const scale = P.sunIntensity * boost;
  const Tcam = atm.sunTransmittance(camH, s.y);

  // --- key light: the sun, fading out just after sunset; then the moon fades in (direction swaps
  // while both are dark, so shadows never jump)
  const sunFade = smooth(-1, 2.5, e);
  // things high up still see the sun after it set on the ground (horizon dip): afterglow on the
  // fog tops (~400 m) and the clouds (~1.8 km)
  const dip = (h) => (Math.acos(atm.params.Rg / (atm.params.Rg + h)) * 180) / Math.PI;
  const karlSunFade = smooth(-1, 2.5, e + dip(400));
  const cloudSunFade = smooth(-1.2, 2.5, e + dip(1800));
  const tMax = Math.max(Tcam[0], Tcam[1], Tcam[2], 1e-6);
  const sunColor = Tcam.map((t) => t / tMax);
  const sunI = scale * tMax * sunFade;
  const moonUp = smooth(-1, 8, sky.moon.apparentAltitude);
  const illum = sky.moon.illumination;
  const moonI = P.moonIntensity * Math.pow(illum, 1.5) * moonUp * smooth(-1, -5, e);
  const keyIsSun = e > -1;
  const key = keyIsSun
    ? { dir: s, color: sunColor, intensity: sunI }
    : { dir: m, color: P.moonColor, intensity: moonI };

  // --- ambient
  const moonAmb = moonI * 0.18; // moonlit sky + ground bounce
  const skyAmb = Esky.map((v, i) => v * scale + night * (P.nightZenith[i] + P.nightHorizon[i]) * 2.2 + moonAmb * P.moonColor[i] * 0.35);
  const groundIrr = direct.map((d, i) => (d * sunFade + Esky[i]) * scale * P.groundAlbedo[i] * 1.2 + night * 0.004);
  const hemiI = Math.max(lum(skyAmb), 1e-5);
  const hemi = {
    skyColor: skyAmb.map((v) => v / hemiI),
    groundColor: groundIrr.map((v) => v / hemiI),
    intensity: hemiI * P.hemiShare,
  };

  // --- sky dome
  const moonSkyAmt = moonUp * illum * night;
  const nightZenith = P.nightZenith.map((v, i) => v * night + P.moonSky[i] * moonSkyAmt);
  const nightHorizon = P.nightHorizon.map((v, i) => v * night + P.moonSky[i] * moonSkyAmt * 1.3);
  const discLum = Math.min(8300 * scale * lum(Tcam), 60);
  const sunDisc = Tcam.map((t) => t / Math.max(lum(Tcam), 1e-6));
  const groundRad = [0, 1, 2].map((i) => ((direct[i] * sunFade + Esky[i]) * scale * P.groundAlbedo[i]) / Math.PI + night * 0.0025);

  // --- haze: horizon ring fitted to the model (display-scaled), plus night sky & moon halo
  const ring = [];
  const L = [0, 0, 0];
  const sh = Math.hypot(s.x, s.z) || 1;
  const sxh = s.x / sh;
  const szh = s.z / sh;
  for (let k = 0; k < 10; k++) {
    const az = (k / 9) * Math.PI; // 0 = toward the sun, π = away
    const c = Math.cos(az);
    const sn = Math.sin(az);
    const dx = sxh * c - szh * sn;
    const dz = szh * c + sxh * sn;
    const vy = 0.012;
    const n = Math.hypot(dx, dz) / Math.sqrt(1 - vy * vy);
    atm.skyRadiance(Math.max(camH, 10), dx / n, vy, dz / n, s.x, s.y, s.z, 32, L);
    const cosTheta = (dx / n) * s.x + vy * s.y + (dz / n) * s.z;
    ring.push({ cosTheta, rgb: [L[0] * scale, L[1] * scale, L[2] * scale] });
  }
  const fit = fitHorizon(ring, atm.params.mieG);
  const hazeA = fit.a.map((v, i) => v + nightHorizon[i]);
  const moonGlow = P.moonColor.map((c) => c * 0.045 * moonUp * illum * night);
  const avgHorizon = [0, 1, 2].map((i) => ring.reduce((a, r) => a + r.rgb[i], 0) / ring.length + nightHorizon[i]);
  const hazeSigma = 2.5e-5 + 3.5e-5 * fog;

  // --- Karl the Fog (display-scaled light in a thick stratus layer). Tops take the colour of the
  // light that hits them (golden/pink at sunset); inside, many scattering events leave a clean,
  // neutral grey with a hint of sky blue — never a muddy tinted soup.
  const fa = P.fogAlbedo / Math.PI;
  const T400 = atm.sunTransmittance(400, s.y);
  // cloud tops are far from Lambertian: they stay bright under a grazing sun
  const sunOnTop = (0.22 + 0.78 * Math.max(s.y, 0)) * karlSunFade;
  const moonKarl = moonI * 0.8;
  // isotropic part: desaturated (many scattering events); the sun's colour lives in a separate
  // forward-scattering lobe (golden glow toward a low sun) instead of tinting the whole fog
  // Inside a thick deck the light has scattered many times: it keeps its BRIGHTNESS but loses the
  // sun's hue (a dim, desaturated orange reads as brown), so the interior is a luminous neutral
  // grey, faintly cool from the skylight; only the tops keep a soft tint of the light on them.
  const isoRaw = [0, 1, 2].map((i) => fa * (scale * (T400[i] * sunOnTop * 0.8 + Esky[i] * 1.3) + moonKarl * P.moonColor[i]));
  const isoLum = Math.max(lum(isoRaw), 1e-6);
  const skyLum = Math.max(lum(Esky), 1e-9);
  const karlLit = isoRaw.map((v, i) => isoLum * (1 + (v / isoLum - 1) * 0.18) + night * (nightHorizon[i] * 1.5 + 0.004));
  const karlDim = [0, 1, 2].map((i) => isoLum * 0.8 * (1 + (Esky[i] / skyLum - 1) * 0.12) + night * (nightHorizon[i] * 0.9 + 0.0025));
  // forward-scattered sunlight (narrow golden glow toward the sun), a little desaturated
  const T400lum = lum(T400);
  const karlSun = T400.map((t) => (t + (T400lum - t) * 0.35) * scale * karlSunFade * fa * 0.9);
  const cityGlow = P.cityGlow.map((v) => v * night);

  // --- clouds: key light (sun at ~1.8 km, or the moon), sky light from above, bounce from below
  const T1800 = atm.sunTransmittance(1800, s.y);
  const cloudSun = keyIsSun || cloudSunFade > 0.01 ? T1800.map((t) => t * scale * cloudSunFade) : P.moonColor.map((c) => c * moonI * 1.1);
  const cloudAmbTop = [0, 1, 2].map((i) => Esky[i] * scale * 1.1 + moonI * 0.06 * P.moonColor[i] + night * P.nightZenith[i] * 2.5);
  const cloudAmbBottom = [0, 1, 2].map((i) => groundIrr[i] * 0.9 + Esky[i] * scale * 0.35 + night * (P.cityGlow[i] * 0.3 + P.nightHorizon[i] * 0.8));

  // zenith (for ctx.env.skyColor)
  atm.skyRadiance(Math.max(camH, 10), 0, 1, 0, s.x, s.y, s.z, 24, L);
  const zenith = L.map((v, i) => v * scale + nightZenith[i]);

  return {
    sunDir: s,
    moonDir: m,
    sunElevation: e,
    moonElevation: sky.moon.apparentAltitude,
    moonIllumination: illum,
    nightFactor: night,
    dayFactor: day,
    boost,
    scale,
    key,
    keyIsSun,
    sunIntensity: sunI,
    moonIntensity: moonI,
    hemi,
    ambientIrradiance: skyAmb,
    sky: { scale, nightZenith, nightHorizon, sunDisc, discLum, ground: groundRad },
    haze: { a: hazeA, b: fit.b, c: fit.c, g: atm.params.mieG, sigma: hazeSigma, moonGlow },
    karl: { lit: karlLit, dim: karlDim, sun: karlSun, glow: cityGlow },
    clouds: { sun: cloudSun, ambTop: cloudAmbTop, ambBottom: cloudAmbBottom, sunLit: keyIsSun || cloudSunFade > 0.01 },
    horizon: avgHorizon,
    zenith,
  };
}

export { lum as luminance, DEG };
