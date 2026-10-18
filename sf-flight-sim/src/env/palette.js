// Time-of-day "palette": every colour, intensity and exposure the env system derives from the sun and
// moon positions — computed in JS from the SAME atmosphere model as the sky LUT (atmosphere.js), so
// lights, fog and sky always agree. Pure math (no three.js): Vitest checks it.
//
// Light units ("scene units", see atmosphere.js): the sun's top-of-atmosphere irradiance is
// ATMOSPHERE.sunIrradiance (4), so the noon sun lands near DirectionalLight intensity 3.2, the sky
// fill near 0.6–1 — what the rest of the team tunes their materials against.

import { skyState } from './astro.js';
import { ATMOSPHERE, skyRadiance, transmittance } from './atmosphere.js';

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** Keeps a warm tint on the peach/orange side: green >= blue + 0.5 (red - blue), i.e. hue >= ~30 deg. */
const peach = (c) => (c[0] > c[2] ? [c[0], Math.max(c[1], c[2] + 0.5 * (c[0] - c[2])), c[2]] : c);

/** Art constants for the night (the physical model alone would render black). */
export const NIGHT = Object.freeze({
  /** night-sky radiance at the zenith / horizon (deep blue, linear) */
  skyZenith: [0.0021, 0.0048, 0.0142],
  skyHorizon: [0.0075, 0.0102, 0.0185],
  /** warm light-pollution glow near the horizon over the Bay Area */
  cityGlow: [0.010, 0.0065, 0.0035],
  /** moonlight intensity at full moon high in the sky, and its tint */
  moonIntensity: 0.55,
  moonTint: [0.72, 0.84, 1.0],
  /** moonlit-sky scale relative to the sun model (artistic: brighter than physical) */
  moonSky: 0.0012,
  /** extra "blue hour" sky between sunset and full night (peaks with the sun ~5 deg down) */
  twilightZenith: [0.0016, 0.0042, 0.012],
  twilightHorizon: [0.005, 0.0075, 0.0145],
  /** ambient fill at night (hemisphere, linear rgb, already x intensity) */
  hemiSky: [0.012, 0.019, 0.04],
  hemiGround: [0.004, 0.0042, 0.005],
});

/** Blue-hour weight 0..1 (bell around the sun 2–9 deg below the horizon). */
export function twilightFor(sunElevation) {
  return smooth(1, -3, sunElevation) * smooth(-12, -6, sunElevation);
}

/** Night factor 0 (day) … 1 (night) from the sun elevation (deg). Lights come on around sunset. */
export function nightFactorFor(sunElevation) {
  return smooth(3, -9, sunElevation);
}

/**
 * Tone-mapping exposure by sun elevation (an "eye adaptation" curve): day 0.95, lifted through the
 * golden hour and dusk (the sky gets ~10x darker), back down for the night so emissive lights glow
 * against a deep-blue sky instead of washing out.
 */
const EXPOSURE_KEYS = [
  [-90, 1.7],
  [-12, 1.7],
  [-8, 2.0],
  [-4, 2.25],
  [0, 1.8],
  [5, 1.2],
  [20, 0.95],
  [90, 0.95],
];
export function exposureFor(sunElevation) {
  const e = Math.min(90, Math.max(-90, sunElevation));
  for (let i = 1; i < EXPOSURE_KEYS.length; i++) {
    const [e1, v1] = EXPOSURE_KEYS[i];
    if (e <= e1) {
      const [e0, v0] = EXPOSURE_KEYS[i - 1];
      const t = (e - e0) / (e1 - e0);
      return v0 + (v1 - v0) * t * t * (3 - 2 * t);
    }
  }
  return 0.95;
}

/** Fog "top" thickness modulation by clock time: +10 % at 04:00 (thickest), -10 % at 16:00. */
export function fogTimeScale(h) {
  return 1 + 0.1 * Math.cos(((h - 4) / 24) * Math.PI * 2);
}

const RINGS = [
  { el: 6, w: 0.1 },
  { el: 22, w: 0.3 },
  { el: 45, w: 0.36 },
  { el: 72, w: 0.24 },
];
const AZ = 6;
const _dir = { x: 0, y: 0, z: 0 };

/**
 * Cosine-weighted sky irradiance on a horizontal surface (rgb) + horizon/zenith radiance for a light
 * from `lightDir` (irradiance E rgb), seen from altitude h.
 */
export function skyIrradiance(lightDir, h = 0, E) {
  const D2R = Math.PI / 180;
  const sum = [0, 0, 0];
  const tmp = [0, 0, 0];
  for (const ring of RINGS) {
    const ce = Math.cos(ring.el * D2R);
    const se = Math.sin(ring.el * D2R);
    for (let a = 0; a < AZ; a++) {
      const az = ((a + 0.5) / AZ) * Math.PI * 2;
      _dir.x = Math.sin(az) * ce;
      _dir.y = se;
      _dir.z = -Math.cos(az) * ce;
      skyRadiance(_dir, lightDir, h, E, tmp, 16);
      // cos-weighted (∫ L cos dω ≈ π * weighted mean), ring weights sum to 1
      for (let c = 0; c < 3; c++) sum[c] += (tmp[c] * ring.w) / AZ;
    }
  }
  return scale3(sum, Math.PI);
}

/**
 * Everything time-of-day dependent, for the PDT clock hour h.
 * @param {number} h clock hours
 * @param {{altitude?:number}} [opts] viewer altitude (m) for the sun colour
 */
export function computePalette(h, { altitude = 0 } = {}) {
  const sky = skyState(h);
  const sunEl = sky.sunElevation;
  const moonEl = sky.moonElevation;
  const night = nightFactorFor(sunEl);
  const twilight = twilightFor(sunEl);
  const I = ATMOSPHERE.sunIrradiance;
  const E = [I, I, I];
  const alt = Math.max(0, altitude);

  // --- sun: colour + irradiance at the viewer
  const Tsun = transmittance(alt, sunEl);
  const sunIrr = scale3(Tsun, I); // rgb irradiance normal to the sun
  const sunMu = Math.max(0, Math.sin((sunEl * Math.PI) / 180));

  // --- sky irradiance (sun-lit sky + night floor + moon-lit sky)
  const daySky = sunEl > -10 ? skyIrradiance(sky.sunDir, alt, E) : [0, 0, 0];
  const nightSkyE = add3(scale3(NIGHT.hemiSky, night), scale3(NIGHT.twilightZenith, twilight * Math.PI * 1.6));
  const moonUp = smooth(-2, 6, moonEl);
  const moonlight = NIGHT.moonIntensity * sky.moonIllumination * moonUp * smooth(-2.5, -9, sunEl);
  const Tmoon = transmittance(alt, Math.max(moonEl, 0.5));
  const moonCol = mix3([1, 1, 1], Tmoon, 0.6).map((v, i) => v * NIGHT.moonTint[i]);

  // --- key light: the sun, or the moon at night (swap happens where both are ~0)
  const useMoon = sunEl < -2.5;
  const keyDir = useMoon ? sky.moonDir : sky.sunDir;
  let keyColor;
  let keyIntensity;
  if (!useMoon) {
    keyIntensity = lum(sunIrr);
    keyColor = keyIntensity > 1e-6 ? scale3(sunIrr, 1 / Math.max(...sunIrr)) : [1, 1, 1];
  } else {
    keyIntensity = moonlight * lum(moonCol);
    keyColor = scale3(moonCol, 1 / Math.max(...moonCol));
  }

  // --- hemisphere fill (three: irradiance = mix(ground, sky) * intensity, no pi)
  const hemiScale = 0.75;
  const skyE = add3(scale3(daySky, hemiScale), nightSkyE);
  const groundAlbedo = [0.11, 0.115, 0.1];
  const groundIrr = add3(scale3(sunIrr, sunMu), daySky);
  const groundE = add3(
    groundIrr.map((v, i) => v * groundAlbedo[i] * hemiScale),
    scale3(NIGHT.hemiGround, night),
  );

  // --- reference sky radiances (scene.background clear colour, haze fallback)
  const tmp = [0, 0, 0];
  const az = Math.atan2(sky.sunDir.x, -sky.sunDir.z);
  const dirAt = (azim, el) => ({
    x: Math.sin(azim) * Math.cos((el * Math.PI) / 180),
    y: Math.sin((el * Math.PI) / 180),
    z: -Math.cos(azim) * Math.cos((el * Math.PI) / 180),
  });
  const dayHorizon = sunEl > -10 ? skyRadiance(dirAt(az + Math.PI / 2, 2), sky.sunDir, alt, E, tmp, 16).slice() : [0, 0, 0];
  const dayZenith = sunEl > -10 ? skyRadiance({ x: 0, y: 1, z: 0 }, sky.sunDir, alt, E, tmp, 16).slice() : [0, 0, 0];
  const horizon = add3(add3(dayHorizon, scale3(add3(NIGHT.skyHorizon, NIGHT.cityGlow), night)), scale3(NIGHT.twilightHorizon, twilight));
  const zenith = add3(add3(dayZenith, scale3(NIGHT.skyZenith, night)), scale3(NIGHT.twilightZenith, twilight));

  // --- Karl the Fog lighting: sunlit tops (peach at sunset), luminous NEUTRAL grey inside
  const fogAlbedo = 0.86 / Math.PI;
  const moonOnFog = scale3(moonCol, moonlight * Math.max(0.2, Math.sin((Math.max(moonEl, 0) * Math.PI) / 180)));
  const cityUnderglow = scale3([0.028, 0.0268, 0.0258], night); // (mostly LED) city glow lighting the fog from below
  // the sun as seen at the fog-top altitude (~300 m: a little less air mass than at the viewer's ref)
  const sunIrrTop = scale3(transmittance(Math.max(alt, 300), sunEl), I);
  const lowSun = smooth(14, 2, sunEl) * smooth(-1.5, 1, sunEl);
  // a volume, not a Lambertian plane: at grazing incidence the top layer still scatters a lot of light
  // toward a grazing viewer (and billow crests face the low sun), so the cosine has a floor that rises
  // as the sun gets low
  const sunOnTop = scale3(sunIrrTop, Math.max(sunMu, 0.3 + 0.3 * lowSun) * fogAlbedo);
  const skyOnTop = scale3(daySky, fogAlbedo);
  // night: the tops see the moon and (a little of) the city glow; kept dim so the blanket reads as
  // a moonlit layer below the moonlit clouds, not a dusk-bright sheet
  const nightOnTop = add3(scale3(moonOnFog, fogAlbedo * 0.5), scale3(cityUnderglow, 0.3));
  const restOnTop = add3(skyOnTop, nightOnTop);
  let topL = lum(add3(sunOnTop, restOnTop));
  // a sunlit cloud top is never darker than the open horizon sky around it (both are scattered
  // sunlight): this keeps golden-hour / sunset tops luminous instead of dull taupe
  const sunUp = smooth(-3, 1, sunEl);
  // (around sunset the tops are the brightest thing below the horizon: the billows facing the low sun
  // and the whole bright western sky light them — luminous peach, never a dim warm grey = taupe)
  // Twilight hold: from sunset into the blue hour the blanket stays a luminous layer RELATIVE TO THE
  // SKY that lights it (~1.5x the horizon radiance through sunset, easing to ~0.8x by nautical
  // twilight / night). Without it the tops lost 8x on screen within ~15 min of sunset while the rest
  // of the scene lost ~2x: a dim, sun-tinted blanket = brown.
  const hold = lerp(0.8, 1.5, smooth(-8, -0.6, sunEl));
  topL = Math.max(topL, lum(dayHorizon) * lerp(1.15, 1.55, lowSun) * sunUp, lum(horizon) * hold);
  // tint: white, warmed toward the sun's hue in proportion to its share — capped and kept on the
  // peach side (hue >= ~30 deg): the reddened sunset sun must not paint the tops pink or brown.
  const sunShare = Math.min(1, lum(sunOnTop) / Math.max(1e-9, lum(add3(sunOnTop, restOnTop))));
  const sunHue = Math.max(...sunIrrTop) > 1e-9 ? scale3(sunIrrTop, 1 / Math.max(...sunIrrTop)) : [1, 1, 1];
  const warm = peach(mix3([1, 1, 1], sunHue, Math.min(0.32, 0.55 * sunShare)));
  // billow troughs / faces turned away from the sun: lit by the sky plus light diffusing through the
  // layer — a soft cool grey-lavender (never the darker interior grey: that read as brown mottling)
  const skyHue = Math.max(...daySky) > 1e-9 ? scale3(daySky, 1 / Math.max(...daySky)) : [1, 1, 1];
  const shadeTint = mix3([0.97, 0.985, 1.02], skyHue, 0.2 * sunUp);
  // Without direct sun the tops take the colour of the sky dome that lights them: a pale lavender
  // just after sunset, the blue-grey of the blue hour, then the cool moonlit grey of the night.
  const wLav = smooth(1.5, -0.8, sunEl) * (1 - smooth(-1.5, -4, sunEl));
  const wBlue = smooth(-1.5, -4, sunEl) * (1 - smooth(-6.5, -9.5, sunEl));
  const coolTint = add3(add3(scale3(shadeTint, 1 - wLav - wBlue), scale3([0.99, 0.962, 1.03], wLav)), scale3([0.915, 0.95, 1.05], wBlue));
  // Warmth needs brightness: a warm hue at a low value reads as brown. The peach share fades with the
  // on-screen luminance of the tops (luminance x the exposure of this hour).
  const exposure = exposureFor(sunEl);
  const warmOk = smooth(0.1, 0.26, topL * exposure);
  const warmW = Math.min(1, sunShare * 2 + 0.35 * lowSun * sunUp) * warmOk;
  const tint = mix3(coolTint, warm, warmW);
  const colTop = scale3(tint, topL / Math.max(1e-9, lum(tint)));
  // (no direct light in the blue hour: soft relief, the shaded faces stay close to the tops)
  const flat = smooth(0.5, -2, sunEl) * (1 - smooth(-6, -9, sunEl));
  const shadeL = Math.max(lum(restOnTop) + 0.35 * lum(sunOnTop), topL * lerp(lerp(0.5, 0.62, lowSun), 0.82, flat));
  const shadeCol = mix3(shadeTint, coolTint, smooth(1, -1, sunEl));
  const colShade = scale3(shadeCol, shadeL / Math.max(1e-9, lum(shadeCol)));
  const neutral = [0.975, 0.99, 1.03];
  const insideL = lum(add3(scale3(sunIrr, Math.max(sunMu, 0.2) * 0.55), daySky)) * fogAlbedo * 0.62;
  const colBottom = add3(scale3(neutral, insideL + lum(moonOnFog) * fogAlbedo * 0.4), scale3(cityUnderglow, 0.8));
  // forward-scattering glow toward the sun (stronger at a low sun: the golden sheen on the fog toward
  // the sunset), half desaturated (no orange murk inside the fog)
  const sunGlow = scale3(mix3([lum(sunIrrTop), lum(sunIrrTop), lum(sunIrrTop)], sunIrrTop, 0.5), (0.07 + 0.16 * lowSun) * (1 - night));
  // relief contrast of the billowy top (lower when the sun is low: long soft shadows, no mottling)
  const reliefGain = 2.4 * lerp(1, 0.6, lowSun);
  // golden hour -> sunset -> early twilight: share of the low sky (sampled per view direction in the
  // shader) that the top forward-scatters toward a grazing viewer — the fog takes on the luminous
  // horizon colours (the afterglow toward the sunset lasts until the sun is ~3.5 deg down)
  const topSky = 0.35 * smooth(16, 4, sunEl) * smooth(-3.5, 0, sunEl);
  // ... but only as much of the horizon's (red-orange) HUE as the brightness allows (see warmOk)
  const topSkySat = lerp(0.3, 1, warmOk);

  // fog colour for others (mid-depth fog), sky colour (horizon)
  const fogColor = mix3(colBottom, colTop, 0.45);

  return {
    hour: h,
    sky,
    sunDir: sky.sunDir,
    moonDir: sky.moonDir,
    sunElevation: sunEl,
    moonElevation: moonEl,
    moonIllumination: sky.moonIllumination,
    moonPhase: sky.moonPhase,
    nightFactor: night,
    twilight,
    exposure: exposureFor(sunEl),
    sunTransmittance: Tsun,
    sunIrradiance: sunIrr,
    key: { dir: keyDir, color: keyColor, intensity: keyIntensity, isMoon: useMoon },
    moon: { color: moonCol, intensity: moonlight, transmittance: Tmoon },
    hemi: { sky: skyE, ground: groundE },
    skyIrradiance: add3(daySky, nightSkyE),
    horizon,
    zenith,
    fog: { colTop, colBottom, colShade, sunGlow, reliefGain, topSky, topSkySat },
    /** city light glowing on the underside of fog/clouds at night (rgb irradiance-ish) */
    cityUnderglow,
    fogColor,
    fogTimeScale: fogTimeScale(h),
  };
}
