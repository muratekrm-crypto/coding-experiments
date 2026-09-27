// International Standard Atmosphere (troposphere + lower stratosphere) and
// airspeed conversions (TAS <-> CAS, compressible).

import { clamp } from './util.js';

export const ISA = { T0: 288.15, P0: 101325, RHO0: 1.225, A0: 340.294, R: 287.053, GAMMA: 1.4, L: 0.0065 };

/** Fill `out` with { T, p, rho, a, sigma } at geometric altitude h (m MSL). */
export function atmosphere(h, out = {}) {
  h = clamp(h, -500, 25000);
  let T, p;
  if (h < 11000) {
    T = ISA.T0 - ISA.L * h;
    p = ISA.P0 * Math.pow(T / ISA.T0, 5.255877);
  } else {
    T = 216.65;
    p = 22632.06 * Math.exp(-(h - 11000) / 6341.62);
  }
  out.T = T;
  out.p = p;
  out.rho = p / (ISA.R * T);
  out.a = Math.sqrt(ISA.GAMMA * ISA.R * T);
  out.sigma = out.rho / ISA.RHO0;
  return out;
}

/** Calibrated airspeed (m/s) from true airspeed (m/s) at atmosphere `atm`. */
export function casFromTas(tas, atm) {
  const M = tas / atm.a;
  const qc = atm.p * (Math.pow(1 + 0.2 * M * M, 3.5) - 1);
  return ISA.A0 * Math.sqrt(5 * (Math.pow(qc / ISA.P0 + 1, 2 / 7) - 1));
}

/** True airspeed (m/s) from calibrated airspeed (m/s). */
export function tasFromCas(cas, atm) {
  const qc = ISA.P0 * (Math.pow(1 + 0.2 * (cas / ISA.A0) ** 2, 3.5) - 1);
  const M = Math.sqrt(5 * (Math.pow(qc / atm.p + 1, 2 / 7) - 1));
  return M * atm.a;
}
