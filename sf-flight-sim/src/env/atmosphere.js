// Physically based single-scattering atmosphere (Rayleigh + Mie + ozone absorption) with a cheap
// multiple-scattering term. The SAME model exists twice:
//   - JavaScript (this file): sun colour at the ground, a handful of sky samples for the lights,
//     fog colour and tests (no three.js needed);
//   - GLSL (ATMOSPHERE_GLSL): the sky-view LUT that the sky dome, the haze fog and the water sample.
// Keep them in sync (constants come from ATMOSPHERE and are injected as #defines).
//
// Units: metres; radiance in "scene units" where the sun's top-of-atmosphere irradiance is
// ATMOSPHERE.sunIrradiance (so a sunlit diffuse surface lands near mid-grey after tone mapping).

export const ATMOSPHERE = Object.freeze({
  planetRadius: 6360e3,
  atmosphereRadius: 6460e3,
  rayleighScattering: [5.802e-6, 13.558e-6, 33.1e-6],
  rayleighScaleHeight: 8000,
  // coastal aerosol: a little hazier than the textbook 4e-6 (SF marine air)
  mieScattering: 7.0e-6,
  mieExtinctionRatio: 1.11,
  mieScaleHeight: 1200,
  mieG: 0.78,
  ozoneAbsorption: [0.65e-6, 1.881e-6, 0.085e-6],
  ozoneCenter: 25000,
  ozoneWidth: 15000,
  sunIrradiance: 4.0,
  sunAngularRadius: 0.00465, // rad (0.267 deg)
  multipleScattering: 0.45,
});

const A = ATMOSPHERE;

/** Density profile at altitude h (m): [rayleigh, mie, ozone]. */
export function densities(h, out = [0, 0, 0]) {
  out[0] = Math.exp(-Math.max(h, 0) / A.rayleighScaleHeight);
  out[1] = Math.exp(-Math.max(h, 0) / A.mieScaleHeight);
  out[2] = Math.max(0, 1 - Math.abs(h - A.ozoneCenter) / A.ozoneWidth);
  return out;
}

/** Distance from a point at radius r with direction cosine mu to the sphere of radius R (or -1). */
function raySphere(r, mu, R) {
  const b = r * mu;
  const c = r * r - R * R;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  const t1 = -b - s;
  const t2 = -b + s;
  if (t1 > 0) return t1;
  if (t2 > 0) return t2;
  return -1;
}

const _d = [0, 0, 0];

/**
 * Optical depth (per channel) from altitude h along a ray with elevation cosine mu (= sin(elev))
 * to the top of the atmosphere. Returns null when the ray hits the planet.
 */
export function opticalDepth(h, mu, steps = 24, out = [0, 0, 0]) {
  const r = A.planetRadius + Math.max(h, 0);
  if (raySphere(r, mu, A.planetRadius) > 0 && mu < 0) {
    // below the geometric horizon: through the ground — treat as fully opaque
    out[0] = out[1] = out[2] = 1e9;
    return out;
  }
  const len = raySphere(r, mu, A.atmosphereRadius);
  out[0] = out[1] = out[2] = 0;
  if (len <= 0) return out;
  const ds = len / steps;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) * ds;
    const hh = Math.sqrt(r * r + t * t + 2 * r * t * mu) - A.planetRadius;
    densities(hh, _d);
    for (let c = 0; c < 3; c++) {
      out[c] +=
        (A.rayleighScattering[c] * _d[0] + A.mieScattering * A.mieExtinctionRatio * _d[1] + A.ozoneAbsorption[c] * _d[2]) * ds;
    }
  }
  return out;
}

/** Transmittance (rgb 0..1) from altitude h toward elevation angle elevDeg (with a soft horizon). */
export function transmittance(h, elevDeg, out = [0, 0, 0]) {
  // soften the sharp horizon cut: below the horizon the sun fades out over ~1 deg (planet + terrain)
  const mu = Math.sin((elevDeg * Math.PI) / 180);
  const tau = opticalDepth(h, Math.max(mu, -0.0001), 32, [0, 0, 0]);
  const fade = Math.min(1, Math.max(0, (elevDeg + 1.2) / 1.2));
  for (let c = 0; c < 3; c++) out[c] = Math.exp(-tau[c]) * fade;
  return out;
}

/**
 * Sun transmittance (rgb 0..1) for a point at altitude h, by the TRUE sun elevation (deg, may be
 * negative): an elevated point (the cloud layer) still sees the sun after it set at sea level — the
 * horizon dips by acos(R / (R + h)) — through a long, grazing, very red path. Fades out softly at the
 * dipped horizon (refraction + the sun's disc).
 */
export function transmittanceAt(h, elevDeg, out = [0, 0, 0]) {
  const r = A.planetRadius + Math.max(h, 0);
  const dip = (Math.acos(A.planetRadius / r) * 180) / Math.PI;
  // (just above the grazing ray: a ray below it ends in the ground)
  const muMin = -Math.sin((dip * Math.PI) / 180) + 2e-5;
  const mu = Math.max(Math.sin((elevDeg * Math.PI) / 180), muMin);
  const tau = opticalDepth(h, mu, 48, [0, 0, 0]);
  const fade = Math.min(1, Math.max(0, (elevDeg + dip + 0.6) / 1.2));
  for (let c = 0; c < 3; c++) out[c] = Math.exp(-tau[c]) * fade;
  return out;
}

const rayleighPhase = (cosT) => (3 / (16 * Math.PI)) * (1 + cosT * cosT);
function miePhase(cosT, g = A.mieG) {
  // Cornette-Shanks
  const g2 = g * g;
  return ((3 / (8 * Math.PI)) * ((1 - g2) * (1 + cosT * cosT))) / ((2 + g2) * Math.pow(1 + g2 - 2 * g * cosT, 1.5));
}

/**
 * Single-scattering sky radiance seen from altitude h toward world direction dir (unit {x,y,z})
 * for a light of irradiance `E` (rgb) from direction lightDir. Adds the multiple-scattering term.
 * Directions below the horizon are clamped to the horizon (the ground/water hides them).
 */
export function skyRadiance(dir, lightDir, h = 0, E = [A.sunIrradiance, A.sunIrradiance, A.sunIrradiance], out = [0, 0, 0], steps = 24) {
  const r = A.planetRadius + Math.max(h, 1);
  const dy = Math.max(dir.y, 0.0005);
  const n = Math.hypot(dir.x, dy, dir.z);
  const vx = dir.x / n;
  const vy = dy / n;
  const vz = dir.z / n;
  const cosT = vx * lightDir.x + vy * lightDir.y + vz * lightDir.z;
  const pR = rayleighPhase(cosT);
  const pM = miePhase(cosT);
  const len = raySphere(r, vy, A.atmosphereRadius);
  out[0] = out[1] = out[2] = 0;
  if (len <= 0) return out;
  const tauV = [0, 0, 0];
  const tauL = [0, 0, 0];
  // non-uniform steps: denser near the viewer (most of the air is low)
  let tPrev = 0;
  for (let i = 0; i < steps; i++) {
    const f = (i + 1) / steps;
    const t = len * f * f;
    const ds = t - tPrev;
    const tm = tPrev + ds * 0.5;
    tPrev = t;
    // sample position (planet-centred, viewer at (0, r, 0) in a frame where y = up)
    const px = vx * tm;
    const py = r + vy * tm;
    const pz = vz * tm;
    const pr = Math.hypot(px, py, pz);
    const hh = pr - A.planetRadius;
    densities(hh, _d);
    for (let c = 0; c < 3; c++) {
      tauV[c] +=
        (A.rayleighScattering[c] * _d[0] + A.mieScattering * A.mieExtinctionRatio * _d[1] + A.ozoneAbsorption[c] * _d[2]) * ds * 0.5;
    }
    // light direction cosine at the sample (local up = p / |p|)
    const dR = _d[0];
    const dM = _d[1];
    const dO = _d[2];
    const muL = (px * lightDir.x + py * lightDir.y + pz * lightDir.z) / pr;
    opticalDepth(hh, muL, 8, tauL);
    // multiple scattering: isotropic, Rayleigh-coloured (higher orders are blue), driven by the
    // softened LUMINANCE of the sun transmittance (keeps the twilight zenith blue, not grey)
    const tLl = Math.sqrt(Math.max(0, 0.2126 * Math.exp(-tauL[0]) + 0.7152 * Math.exp(-tauL[1]) + 0.0722 * Math.exp(-tauL[2])));
    for (let c = 0; c < 3; c++) {
      const tL = Math.exp(-tauL[c]);
      const tV = Math.exp(-tauV[c]);
      const scatR = A.rayleighScattering[c] * dR;
      const scatM = A.mieScattering * dM;
      const single = (scatR * pR + scatM * pM) * tL;
      const ms = (scatR * 1.15 + scatM * 0.5) * A.multipleScattering * tLl * Math.max(0, muL + 0.3) * 0.3;
      out[c] += E[c] * (single + ms) * tV * ds;
    }
    for (let c = 0; c < 3; c++) {
      tauV[c] += (A.rayleighScattering[c] * dR + A.mieScattering * A.mieExtinctionRatio * dM + A.ozoneAbsorption[c] * dO) * ds * 0.5;
    }
  }
  return out;
}

/** GLSL #defines for the shared constants. */
export function atmosphereDefines() {
  const f = (v) => (Number.isInteger(v) ? `${v}.0` : `${v}`);
  const v3 = (a) => `vec3(${a.map(f).join(', ')})`;
  return /* glsl */ `
#define ATM_RG ${f(A.planetRadius)}
#define ATM_RT ${f(A.atmosphereRadius)}
#define ATM_BR ${v3(A.rayleighScattering)}
#define ATM_HR ${f(A.rayleighScaleHeight)}
#define ATM_BM ${f(A.mieScattering)}
#define ATM_BM_EXT ${f(A.mieScattering * A.mieExtinctionRatio)}
#define ATM_HM ${f(A.mieScaleHeight)}
#define ATM_G ${f(A.mieG)}
#define ATM_OZ ${v3(A.ozoneAbsorption)}
#define ATM_OZ_C ${f(A.ozoneCenter)}
#define ATM_OZ_W ${f(A.ozoneWidth)}
#define ATM_MS ${f(A.multipleScattering)}
`;
}

/** GLSL implementation of skyRadiance (same model) — used to fill the sky-view LUT. */
export const ATMOSPHERE_GLSL = /* glsl */ `
float atmRaySphere(float r, float mu, float R) {
  float b = r * mu;
  float c = r * r - R * R;
  float disc = b * b - c;
  if (disc < 0.0) return -1.0;
  float s = sqrt(disc);
  float t1 = -b - s;
  float t2 = -b + s;
  return t1 > 0.0 ? t1 : (t2 > 0.0 ? t2 : -1.0);
}
vec3 atmDensities(float h) {
  h = max(h, 0.0);
  return vec3(exp(-h / ATM_HR), exp(-h / ATM_HM), max(0.0, 1.0 - abs(h - ATM_OZ_C) / ATM_OZ_W));
}
vec3 atmExtinction(vec3 d) {
  return ATM_BR * d.x + vec3(ATM_BM_EXT * d.y) + ATM_OZ * d.z;
}
vec3 atmOpticalDepth(float h, float mu) {
  float r = ATM_RG + max(h, 0.0);
  if (mu < 0.0 && atmRaySphere(r, mu, ATM_RG) > 0.0) return vec3(1e9);
  float len = atmRaySphere(r, mu, ATM_RT);
  if (len <= 0.0) return vec3(0.0);
  float ds = len / 8.0;
  vec3 tau = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float t = (float(i) + 0.5) * ds;
    float hh = sqrt(r * r + t * t + 2.0 * r * t * mu) - ATM_RG;
    tau += atmExtinction(atmDensities(hh)) * ds;
  }
  return tau;
}
float atmRayleighPhase(float c) { return 0.0596831 * (1.0 + c * c); }
float atmMiePhase(float c) {
  float g2 = ATM_G * ATM_G;
  return 0.1193662 * ((1.0 - g2) * (1.0 + c * c)) / ((2.0 + g2) * pow(1.0 + g2 - 2.0 * ATM_G * c, 1.5));
}
// radiance toward v (unit, y up) from altitude h for a light from L with irradiance E
vec3 atmSkyRadiance(vec3 v, vec3 L, float h, vec3 E) {
  float r = ATM_RG + max(h, 1.0);
  v.y = max(v.y, 0.0005);
  v = normalize(v);
  float cosT = dot(v, L);
  float pR = atmRayleighPhase(cosT);
  float pM = atmMiePhase(cosT);
  float len = atmRaySphere(r, v.y, ATM_RT);
  if (len <= 0.0) return vec3(0.0);
  vec3 tauV = vec3(0.0);
  vec3 sum = vec3(0.0);
  float tPrev = 0.0;
  const int STEPS = 20;
  for (int i = 0; i < STEPS; i++) {
    float f = float(i + 1) / float(STEPS);
    float t = len * f * f;
    float ds = t - tPrev;
    float tm = tPrev + ds * 0.5;
    tPrev = t;
    vec3 p = vec3(0.0, r, 0.0) + v * tm;
    float pr = length(p);
    float hh = pr - ATM_RG;
    vec3 d = atmDensities(hh);
    vec3 ext = atmExtinction(d);
    tauV += ext * ds * 0.5;
    float muL = dot(p, L) / pr;
    vec3 tL = exp(-atmOpticalDepth(hh, muL));
    vec3 scatR = ATM_BR * d.x;
    vec3 scatM = vec3(ATM_BM * d.y);
    vec3 single = (scatR * pR + scatM * pM) * tL;
    float tLl = sqrt(max(0.0, dot(tL, vec3(0.2126, 0.7152, 0.0722))));
    vec3 ms = (scatR * 1.15 + scatM * 0.5) * ATM_MS * tLl * max(0.0, muL + 0.3) * 0.3;
    sum += (single + ms) * exp(-tauV) * ds;
    tauV += ext * ds * 0.5;
  }
  return sum * E;
}
`;
