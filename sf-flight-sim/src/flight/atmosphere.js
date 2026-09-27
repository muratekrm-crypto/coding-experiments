// ISA standard atmosphere, airspeed conversions and the wind field (steady wind with a surface
// boundary layer, slow gusts and light "frozen" turbulence). Zero allocations: results go to `out`.
import { KT } from '../core/geo.js';

export const G0 = 9.80665;
export const RHO0 = 1.225;
const T0 = 288.15;
const P0 = 101325;
const LAPSE = 0.0065;
const R_AIR = 287.053;
const GAMMA = 1.4;
export const A0 = Math.sqrt(GAMMA * R_AIR * T0); // 340.3 m/s

/** ISA at geometric altitude h (m): writes { T (K), p (Pa), rho (kg/m³), a (m/s) } into out. */
export function isa(h, out) {
  const hc = h < -500 ? -500 : h > 20000 ? 20000 : h;
  let T;
  let p;
  if (hc <= 11000) {
    T = T0 - LAPSE * hc;
    p = P0 * Math.pow(T / T0, 5.25588);
  } else {
    T = 216.65;
    p = 22632.1 * Math.exp((-G0 / (R_AIR * T)) * (hc - 11000));
  }
  out.T = T;
  out.p = p;
  out.rho = p / (R_AIR * T);
  out.a = Math.sqrt(GAMMA * R_AIR * T);
  return out;
}

/**
 * Hot-path ISA + CAS for the simulator core: reads S.pos.y and S.V, writes S.rho, S.pres, S.sos and
 * S.ias (struct in/out: no boxed double arguments or return values per substep).
 */
export function airDataInto(S) {
  const h = S.pos.y;
  const hc = h < -500 ? -500 : h > 20000 ? 20000 : h;
  const T = hc <= 11000 ? T0 - LAPSE * hc : 216.65;
  const p = hc <= 11000 ? P0 * Math.pow(T / T0, 5.25588) : 22632.1 * Math.exp((-G0 / (R_AIR * T)) * (hc - 11000));
  const a = Math.sqrt(GAMMA * R_AIR * T);
  S.rho = p / (R_AIR * T);
  S.pres = p;
  S.sos = a;
  const M = S.V / a;
  const qc =
    M <= 1 ? p * (Math.pow(1 + 0.2 * M * M, 3.5) - 1) : p * ((166.9216 * Math.pow(M, 7)) / Math.pow(7 * M * M - 1, 2.5) - 1);
  S.ias = A0 * Math.sqrt(5 * (Math.pow(qc / P0 + 1, 2 / 7) - 1));
}

/** Calibrated airspeed (m/s) for true airspeed `tas` at static pressure p and speed of sound a. */
export function casFromTas(tas, p, a) {
  const M = Math.abs(tas) / a;
  let qc;
  if (M <= 1) qc = p * (Math.pow(1 + 0.2 * M * M, 3.5) - 1);
  else qc = p * ((166.9216 * Math.pow(M, 7)) / Math.pow(7 * M * M - 1, 2.5) - 1); // Rayleigh pitot
  return A0 * Math.sqrt(5 * (Math.pow(qc / P0 + 1, 2 / 7) - 1));
}

/** True airspeed (m/s) for a calibrated airspeed at the given ISA conditions. */
export function tasFromCas(cas, p, a, rho) {
  let tas = cas * Math.sqrt(RHO0 / rho);
  for (let i = 0; i < 4; i++) {
    const c = casFromTas(tas, p, a);
    if (c > 1e-6) tas *= cas / c;
  }
  return tas;
}

const DEG = Math.PI / 180;

/**
 * Wind at a point (world m/s, the air's velocity) from settings.wind { speedKt, fromDeg }.
 * - boundary layer: power law referenced to 10 m AGL (×0.55 at the surface … ×1.5 aloft)
 * - gusts: slow, occasional surges of up to +22 % of the mean wind
 * - light turbulence: a frozen spatial field (60–400 m wavelengths) drifting in time,
 *   σ ≈ 9 % of the wind; the vertical part fades out near the ground.
 */
export function windAt(wind, x, y, z, agl, t, out) {
  _p.x = x;
  _p.y = y;
  _p.z = z;
  _p.agl = agl;
  _p.t = t;
  return windAtPoint(wind, _p, out);
}

const _p = { x: 0.5, y: 0.5, z: 0.5, agl: 0.5, t: 0.5 };

/**
 * Same as windAt, reading the sample point from `p` { x, y, z, agl, t } (hot path: no double
 * arguments to box when the call is not inlined).
 */
export function windAtPoint(wind, p, out) {
  const x = p.x;
  const y = p.y;
  const z = p.z;
  const agl = p.agl;
  const t = p.t;
  const spd = (wind?.speedKt ?? 0) * KT;
  if (!(spd > 0.01)) {
    out.x = 0;
    out.y = 0;
    out.z = 0;
    return out;
  }
  // (written without reassigned locals / constant-vs-computed ternaries: keeps doubles unboxed)
  const to = ((wind.fromDeg ?? 0) + 180) * DEG; // direction the air moves toward
  const dx = Math.sin(to);
  const dz = -Math.cos(to);
  const prof = Math.min(1.5, Math.max(0.55, Math.pow(Math.max(agl, 0.5) / 10, 0.14)));
  const g = Math.sin(t * 0.21 + 0.7) * Math.sin(t * 0.057 + 2.1);
  const U = spd * prof * (1 + 0.22 * Math.max(g, 0));
  const sig = 0.09 * spd * prof;
  const tu =
    0.6 * Math.sin(0.0123 * x + 0.9 * t) + 0.4 * Math.sin(0.031 * z - 1.7 * t + 1.3) + 0.3 * Math.sin(0.052 * (x + z) + 2.3 * t + 0.4);
  const tw =
    0.6 * Math.sin(0.0147 * z + 0.8 * t + 2.2) + 0.4 * Math.sin(0.027 * x + 1.5 * t + 0.3) + 0.3 * Math.sin(0.061 * (x - z) - 2.1 * t + 1.1);
  const tv =
    0.6 * Math.sin(0.017 * (x + 0.5 * z) + 1.1 * t + 0.9) + 0.4 * Math.sin(0.043 * (z - 0.3 * x) - 1.9 * t) + 0.25 * Math.sin(0.009 * y + 0.37 * t);
  const vfade = Math.min(1, Math.max(0, agl / 40));
  out.x = dx * U + sig * tu;
  out.y = 0.6 * sig * tv * vfade;
  out.z = dz * U + sig * tw;
  return out;
}
