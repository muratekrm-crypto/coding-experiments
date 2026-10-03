// International Standard Atmosphere + the wind field (steady wind with a boundary-layer profile
// and deterministic gusts). Zero allocations: results go into caller-owned objects.

export const RHO0 = 1.225; // kg/m³
const T0 = 288.15;
const P0 = 101325;
const R = 287.053;
const GAMMA = 1.4;
const LAPSE = 0.0065;
const G = 9.80665;
const KT = 0.514444;
const DEG = Math.PI / 180;

/**
 * ISA properties at geometric altitude h (m MSL). Writes {rho, temperature, pressure, a, sigma}.
 * @param {number} h
 * @param {{rho:number, temperature:number, pressure:number, a:number, sigma:number}} out
 */
export function isa(h, out) {
  const alt = h < -500 ? -500 : h > 20000 ? 20000 : h;
  let T;
  let p;
  if (alt <= 11000) {
    T = T0 - LAPSE * alt;
    p = P0 * Math.pow(T / T0, G / (LAPSE * R));
  } else {
    T = 216.65;
    const p11 = P0 * Math.pow(216.65 / T0, G / (LAPSE * R));
    p = p11 * Math.exp((-G * (alt - 11000)) / (R * T));
  }
  out.temperature = T;
  out.pressure = p;
  out.rho = p / (R * T);
  out.a = Math.sqrt(GAMMA * R * T);
  out.sigma = out.rho / RHO0;
  return out;
}

/**
 * Wind at the aircraft: settings.wind {speedKt, fromDeg} is the 10 m surface wind; it grows with
 * height (power-law boundary layer) and carries gusts whose strength scales with the wind speed
 * (plus mechanical turbulence close to the ground). Deterministic in time, so tests are repeatable.
 */
export function createWind() {
  return {
    /**
     * @param {number} t sim time (s)
     * @param {number} agl height of the CG above the ground (m)
     * @param {{speedKt?:number, fromDeg?:number}|undefined} wind settings.wind
     * @param {{x:number,y:number,z:number}} out world wind velocity (m/s, the air moves this way)
     */
    sample(t, agl, wind, out) {
      const speed = (wind?.speedKt ?? 0) * KT;
      if (!(speed > 0.01)) {
        out.x = 0;
        out.y = 0;
        out.z = 0;
        return out;
      }
      const to = ((wind.fromDeg ?? 0) + 180) * DEG;
      const dx = Math.sin(to);
      const dz = -Math.cos(to);
      const h = agl < 1 ? 1 : agl;
      let profile = Math.pow(h / 10, 0.14);
      if (profile > 1.35) profile = 1.35;
      const steady = speed * profile;
      // gusts: three incommensurate sines per axis ≈ band-limited turbulence
      const nearGround = agl < 300 ? 1 - agl / 300 : 0;
      const sigma = speed * (0.1 + 0.06 * nearGround);
      const gu = sigma * (0.6 * Math.sin(0.37 * t + 1.3) + 0.3 * Math.sin(1.13 * t + 0.2) + 0.15 * Math.sin(2.71 * t + 4.1));
      const gv = sigma * (0.5 * Math.sin(0.29 * t + 2.1) + 0.3 * Math.sin(0.97 * t + 5.3) + 0.15 * Math.sin(2.33 * t + 0.7));
      const gw = sigma * 0.4 * (0.6 * Math.sin(0.53 * t + 3.7) + 0.4 * Math.sin(1.61 * t + 1.9)) * (agl < 30 ? agl / 30 : 1);
      const along = steady + gu;
      out.x = dx * along - dz * gv;
      out.z = dz * along + dx * gv;
      out.y = gw;
      return out;
    },
  };
}
