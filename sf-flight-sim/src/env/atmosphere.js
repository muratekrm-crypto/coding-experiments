// Physically based single-scattering atmosphere (Rayleigh + Mie + ozone) evaluated on the CPU.
//
// Produces a small "sky-view LUT" (radiance per view direction, relative to the sun azimuth) for the
// current sun elevation. The sky dome, the water reflection and the sky-coloured fog all sample the
// same LUT, so everything agrees. Recomputing it costs ~2-4 ms and only happens when the sun moves
// (time-of-day change) or the haze setting changes.
//
// Units: radiance in "three.js light units" consistent with the DirectionalLight intensity used for the
// sun (E_SUN below), so sky brightness, sunlight and hemisphere fill are mutually consistent under
// the renderer's fixed ACES exposure.
//
// LUT layout (W x H, RGBA float, row-major, row 0 = horizon):
//   u = sqrt(phi / PI)      phi = angle between the view azimuth and the sun azimuth (0..PI, mirror symmetric)
//   v = sqrt(el / (PI/2))   el = view elevation (0..PI/2); below-horizon directions use the horizon row
//   texel (i, j) centre ↔ u = (i + .5) / W, v = (j + .5) / H

const PI = Math.PI;
const RG = 6360e3; // ground radius (m)
const RT = 6440e3; // top of atmosphere (m)
const HR = 8000; // Rayleigh scale height
const HM = 1200; // Mie scale height
const BR = [5.802e-6, 13.558e-6, 33.1e-6]; // Rayleigh scattering
const BM = 2.6e-6; // Mie scattering (clear); scaled by `haze`
const BO = [0.65e-6, 1.881e-6, 0.085e-6]; // ozone absorption
const G = 0.78; // Mie anisotropy

/** Solar irradiance at the top of the atmosphere, slightly white-balanced so noon sunlight reads neutral-warm. */
export const E_SUN = [4.25 * 0.97, 4.25 * 0.985, 4.25 * 1.07];

/** Multiple-scattering fudge (isotropic): brightens the sky & keeps twilight from going grey. */
const K_MS = 0.28;
/** Overall sky gain (single scattering underestimates brightness a bit). */
const SKY_GAIN = 2.0;

// --- transmittance LUT -------------------------------------------------------------------------
const T_H = 32;
const T_MU = 256;
const MU_MIN_W = -Math.sqrt(0.35); // w = sign(mu) * sqrt(|mu|)
const T_HTOP = RT - RG;

function ozone(h) {
  return Math.max(0, 1 - Math.abs(h - 25000) / 15000);
}

/** Optical depth (per channel) from radius r along cos-zenith mu to the top of the atmosphere. */
function opticalDepthToTop(r, mu, mie, out) {
  const disc = r * r * (mu * mu - 1) + RT * RT;
  const d = -r * mu + Math.sqrt(Math.max(0, disc));
  const N = 40;
  let tr = 0;
  let tm = 0;
  let to = 0;
  const dt = d / N;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) * dt;
    const ri = Math.sqrt(r * r + t * t + 2 * r * mu * t);
    const h = Math.max(0, ri - RG); // rays through the planet accumulate "sea level" density: soft terminator
    tr += Math.exp(-h / HR);
    tm += Math.exp(-h / HM);
    to += ozone(h);
  }
  tr *= dt;
  tm *= dt;
  to *= dt;
  for (let c = 0; c < 3; c++) out[c] = BR[c] * tr + mie * 1.11 * tm + BO[c] * to;
  return out;
}

function buildTransmittanceLut(mie) {
  const lut = new Float32Array(T_H * T_MU * 3);
  const tau = [0, 0, 0];
  for (let j = 0; j < T_H; j++) {
    const x = j / (T_H - 1);
    const h = x * x * T_HTOP;
    const r = RG + h;
    for (let i = 0; i < T_MU; i++) {
      const w = MU_MIN_W + (i / (T_MU - 1)) * (1 - MU_MIN_W);
      const mu = Math.sign(w) * w * w;
      opticalDepthToTop(r, mu, mie, tau);
      const o = (j * T_MU + i) * 3;
      lut[o] = Math.exp(-tau[0]);
      lut[o + 1] = Math.exp(-tau[1]);
      lut[o + 2] = Math.exp(-tau[2]);
    }
  }
  return lut;
}

function sampleTransmittance(lut, h, mu, out) {
  const x = Math.sqrt(Math.min(Math.max(h, 0), T_HTOP) / T_HTOP) * (T_H - 1);
  const wv = Math.sign(mu) * Math.sqrt(Math.abs(mu));
  const y = ((Math.min(Math.max(wv, MU_MIN_W), 1) - MU_MIN_W) / (1 - MU_MIN_W)) * (T_MU - 1);
  const j0 = Math.min(Math.floor(x), T_H - 2);
  const i0 = Math.min(Math.floor(y), T_MU - 2);
  const fx = x - j0;
  const fy = y - i0;
  const a = (j0 * T_MU + i0) * 3;
  const b = a + 3;
  const c = a + T_MU * 3;
  const d = c + 3;
  for (let k = 0; k < 3; k++) {
    const top = lut[a + k] + (lut[b + k] - lut[a + k]) * fy;
    const bot = lut[c + k] + (lut[d + k] - lut[c + k]) * fy;
    out[k] = top + (bot - top) * fx;
  }
  return out;
}

const rayleighPhase = (c) => (3 / (16 * PI)) * (1 + c * c);
function miePhase(c) {
  const g2 = G * G;
  return ((3 / (8 * PI)) * ((1 - g2) * (1 + c * c))) / ((2 + g2) * Math.pow(1 + g2 - 2 * G * c, 1.5));
}

/** Night sky floor (moonless-ish sky + San Francisco light-pollution glow), radiance units. */
export function nightSkyRadiance(el, out) {
  const s = Math.max(0, Math.sin(el));
  const zen = [0.0055, 0.009, 0.019];
  const hor = [0.0095, 0.0115, 0.018];
  const glow = [0.026, 0.016, 0.009]; // sodium/LED city glow hugging the horizon
  const t = Math.pow(1 - s, 4);
  const g = Math.exp(-el / 0.06);
  for (let c = 0; c < 3; c++) out[c] = zen[c] + (hor[c] - zen[c]) * t + glow[c] * g;
  return out;
}

/**
 * Creates the atmosphere model.
 * @param {{width?:number, height?:number, viewerHeight?:number}} [opts]
 */
export function createAtmosphere({ width = 48, height = 40, viewerHeight = 250 } = {}) {
  const W = width;
  const H = height;
  let haze = 1;
  let transLut = buildTransmittanceLut(BM * haze);
  const lut = new Float32Array(W * H * 4);
  const tmp = [0, 0, 0];
  const tsun = [0, 0, 0];
  const nightTmp = [0, 0, 0];
  const r0 = RG + viewerHeight;

  // precompute direction tables
  const phis = new Float32Array(W);
  const els = new Float32Array(H);
  for (let i = 0; i < W; i++) phis[i] = Math.pow((i + 0.5) / W, 2) * PI;
  for (let j = 0; j < H; j++) els[j] = Math.pow((j + 0.5) / H, 2) * (PI / 2);

  const STEPS = 16;

  /**
   * Radiance for one view direction (local frame: y up, sun in the x-y plane).
   * @returns {number[]} out (rgb)
   */
  function inscatter(el, phi, sunEl, out) {
    const ce = Math.cos(el);
    const dx = ce * Math.cos(phi);
    const dy = Math.sin(el);
    const dz = ce * Math.sin(phi);
    const lx = Math.cos(sunEl);
    const ly = Math.sin(sunEl);
    const cosTheta = dx * lx + dy * ly;
    const pr = rayleighPhase(cosTheta);
    const pm = miePhase(cosTheta);
    const mie = BM * haze;
    // distance to top of atmosphere from (0, r0, 0)
    const b = r0 * dy;
    const tTop = -b + Math.sqrt(b * b - (r0 * r0 - RT * RT));
    let odr = 0;
    let odg = 0;
    let odb = 0;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let prevT = 0;
    for (let k = 0; k < STEPS; k++) {
      const tk = tTop * Math.pow((k + 1) / STEPS, 2);
      const dt = tk - prevT;
      const t = prevT + dt * 0.5;
      prevT = tk;
      const px = t * dx;
      const py = r0 + t * dy;
      const pz = t * dz;
      const r = Math.sqrt(px * px + py * py + pz * pz);
      const h = r - RG;
      const rR = Math.exp(-h / HR);
      const rM = Math.exp(-h / HM);
      const rO = ozone(h);
      const er = BR[0] * rR + mie * 1.11 * rM + BO[0] * rO;
      const eg = BR[1] * rR + mie * 1.11 * rM + BO[1] * rO;
      const eb = BR[2] * rR + mie * 1.11 * rM + BO[2] * rO;
      // transmittance camera -> sample (midpoint)
      const tvr = Math.exp(-(odr + er * dt * 0.5));
      const tvg = Math.exp(-(odg + eg * dt * 0.5));
      const tvb = Math.exp(-(odb + eb * dt * 0.5));
      odr += er * dt;
      odg += eg * dt;
      odb += eb * dt;
      const muS = (px * lx + py * ly) / r;
      sampleTransmittance(transLut, h, muS, tsun);
      // multiple scattering: isotropic, driven by a "softened" sun visibility
      sampleTransmittance(transLut, h, muS + 0.12, tmp);
      const ms = K_MS / (4 * PI);
      const sR = BR[0] * rR;
      const sG = BR[1] * rR;
      const sB = BR[2] * rR;
      const sM = mie * rM;
      sr += ((sR * pr + sM * pm) * tsun[0] + (sR + sM) * ms * tmp[0]) * tvr * dt;
      sg += ((sG * pr + sM * pm) * tsun[1] + (sG + sM) * ms * tmp[1]) * tvg * dt;
      sb += ((sB * pr + sM * pm) * tsun[2] + (sB + sM) * ms * tmp[2]) * tvb * dt;
    }
    out[0] = sr * E_SUN[0] * SKY_GAIN;
    out[1] = sg * E_SUN[1] * SKY_GAIN;
    out[2] = sb * E_SUN[2] * SKY_GAIN;
    return out;
  }

  const api = {
    width: W,
    height: H,
    lut,
    /** Hemisphere-average (cosine weighted) sky radiance, rgb — i.e. irradiance / PI on a flat surface. */
    ambient: [0, 0, 0],
    /** Average horizon radiance (all azimuths), rgb. */
    horizon: [0, 0, 0],
    /** Horizon radiance toward / away from the sun. */
    horizonSun: [0, 0, 0],
    horizonAnti: [0, 0, 0],
    /** Zenith radiance. */
    zenith: [0, 0, 0],

    /** Mie haze multiplier (1 = clear marine air). Rebuilds the transmittance table when changed. */
    setHaze(h) {
      if (Math.abs(h - haze) < 1e-3) return false;
      haze = h;
      transLut = buildTransmittanceLut(BM * haze);
      return true;
    },

    /** Transmittance from the viewer toward a direction of elevation `el` (rgb 0..1). */
    transmittance(el, out = [0, 0, 0], h = viewerHeight) {
      return sampleTransmittance(transLut, h, Math.sin(el), out);
    },

    /**
     * Irradiance (rgb, light units) of direct sunlight at the viewer for sun elevation `el` (radians).
     * Includes the soft cut-off of the solar disc at the horizon.
     */
    sunIrradiance(el, out = [0, 0, 0], h = viewerHeight) {
      sampleTransmittance(transLut, h, Math.sin(el), out);
      // disc sinking below the horizon (semi-diameter 0.27°) — geometric horizon at viewer height
      const vis = smoothstep(-0.9, 0.3, (el * 180) / PI);
      for (let c = 0; c < 3; c++) out[c] *= E_SUN[c] * vis;
      return out;
    },

    /** Fill `lut` for a given sun elevation (radians) and update the summary colours. */
    compute(sunEl) {
      const dark = sunEl < -0.33; // sun below -19°: only the night floor
      let aw = 0;
      const amb = [0, 0, 0];
      const hor = [0, 0, 0];
      for (let j = 0; j < H; j++) {
        const el = els[j];
        nightSkyRadiance(el, nightTmp);
        // solid-angle weight of this row for the cosine-weighted average
        const v0 = j / H;
        const v1 = (j + 1) / H;
        const e0 = v0 * v0 * (PI / 2);
        const e1 = v1 * v1 * (PI / 2);
        const rowW = 0.5 * (Math.sin(e1) ** 2 - Math.sin(e0) ** 2); // ∫ sin cos de
        for (let i = 0; i < W; i++) {
          if (dark) {
            tmp[0] = tmp[1] = tmp[2] = 0;
          } else {
            inscatter(el, phis[i], sunEl, tmp);
          }
          const o = (j * W + i) * 4;
          lut[o] = tmp[0] + nightTmp[0];
          lut[o + 1] = tmp[1] + nightTmp[1];
          lut[o + 2] = tmp[2] + nightTmp[2];
          lut[o + 3] = 1;
          // azimuth weight (u-mapping: phi = u^2 * PI -> dphi = 2u du PI)
          const u0 = i / W;
          const u1 = (i + 1) / W;
          const colW = (u1 * u1 - u0 * u0) * rowW;
          amb[0] += lut[o] * colW;
          amb[1] += lut[o + 1] * colW;
          amb[2] += lut[o + 2] * colW;
          aw += colW;
          if (j === 1) {
            hor[0] += lut[o] * (u1 * u1 - u0 * u0);
            hor[1] += lut[o + 1] * (u1 * u1 - u0 * u0);
            hor[2] += lut[o + 2] * (u1 * u1 - u0 * u0);
          }
        }
      }
      for (let c = 0; c < 3; c++) {
        api.ambient[c] = amb[c] / aw;
        api.horizon[c] = hor[c];
        api.horizonSun[c] = lut[(1 * W + 0) * 4 + c];
        api.horizonAnti[c] = lut[(1 * W + (W - 1)) * 4 + c];
        api.zenith[c] = lut[((H - 1) * W + 0) * 4 + c];
      }
      return lut;
    },

    /** Bilinear lookup of the current LUT for a view elevation/relative azimuth (radians). */
    sample(el, phi, out = [0, 0, 0]) {
      const u = Math.sqrt(Math.min(Math.max(phi, 0), PI) / PI) * W - 0.5;
      const v = Math.sqrt(Math.min(Math.max(el, 0), PI / 2) / (PI / 2)) * H - 0.5;
      const i0 = Math.max(0, Math.min(W - 2, Math.floor(u)));
      const j0 = Math.max(0, Math.min(H - 2, Math.floor(v)));
      const fu = Math.min(1, Math.max(0, u - i0));
      const fv = Math.min(1, Math.max(0, v - j0));
      for (let c = 0; c < 3; c++) {
        const a = lut[(j0 * W + i0) * 4 + c];
        const b = lut[(j0 * W + i0 + 1) * 4 + c];
        const d = lut[((j0 + 1) * W + i0) * 4 + c];
        const e = lut[((j0 + 1) * W + i0 + 1) * 4 + c];
        out[c] = (a + (b - a) * fu) * (1 - fv) + (d + (e - d) * fu) * fv;
      }
      return out;
    },
  };
  return api;
}

export function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** three.js ACESFilmicToneMapping (exposure 1) on an rgb triple, returns display-linear rgb 0..1. */
export function acesFilmic(rgb, exposure = 1, out = [0, 0, 0]) {
  const s = exposure / 0.6;
  const r = rgb[0] * s;
  const g = rgb[1] * s;
  const b = rgb[2] * s;
  // input matrix (column-major in GLSL, written row-wise here)
  let x = 0.59719 * r + 0.35458 * g + 0.04823 * b;
  let y = 0.076 * r + 0.90834 * g + 0.01566 * b;
  let z = 0.0284 * r + 0.13383 * g + 0.83777 * b;
  const fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  x = fit(x);
  y = fit(y);
  z = fit(z);
  out[0] = Math.min(1, Math.max(0, 1.60475 * x - 0.53108 * y - 0.07367 * z));
  out[1] = Math.min(1, Math.max(0, -0.10208 * x + 1.10813 * y - 0.00605 * z));
  out[2] = Math.min(1, Math.max(0, -0.00327 * x - 0.07276 * y + 1.07602 * z));
  return out;
}
