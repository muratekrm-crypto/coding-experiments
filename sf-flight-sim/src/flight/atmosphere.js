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
 * Same as isa(), for the hot loop: reads the altitude from `pos.y` (no double argument to box)
 * and skips the work while the altitude changed by less than 0.25 m.
 * @param {{y:number}} pos
 * @param {{rho:number, temperature:number, pressure:number, a:number, sigma:number, h?:number}} out
 */
export function isaAt(pos, out) {
  const y = pos.y;
  const d = y - out.h;
  if (d < 0.25 && d > -0.25) return out;
  out.h = y;
  const alt = y < -500 ? -500 : y > 20000 ? 20000 : y;
  let T;
  let p;
  // (T/T0)^k written as exp(k·ln): Math.pow is not always compiled inline and may box
  if (alt <= 11000) {
    T = T0 - LAPSE * alt;
    p = P0 * Math.exp(P_EXP * Math.log(T / T0));
  } else {
    T = 216.65;
    p = P11 * Math.exp((-G * (alt - 11000)) / (R * T));
  }
  out.temperature = T;
  out.pressure = p;
  out.rho = p / (R * T);
  out.a = Math.sqrt(GAMMA * R * T);
  out.sigma = out.rho / RHO0;
  return out;
}
const P_EXP = G / (LAPSE * R);
const P11 = P0 * Math.pow(216.65 / T0, G / (LAPSE * R));

/**
 * Wind at the aircraft: settings.wind {speedKt, fromDeg} is the 10 m surface wind; it grows with
 * height (power-law boundary layer) and carries gusts whose strength scales with the wind speed
 * (plus mechanical turbulence close to the ground). Deterministic in time, so tests are repeatable.
 */
export function createWind() {
  /** Inputs of step(): sim time (s) and height of the CG above the ground (m). */
  const inp = { t: 0, agl: 0 };
  return {
    inp,
    /**
     * @param {number} t sim time (s)
     * @param {number} agl height of the CG above the ground (m)
     * @param {{speedKt?:number, fromDeg?:number}|undefined} wind settings.wind
     * @param {{x:number,y:number,z:number}} out world wind velocity (m/s, the air moves this way)
     */
    sample(t, agl, wind, out) {
      inp.t = t;
      inp.agl = agl;
      return this.step(wind, out);
    },
    /** Hot-loop form of sample(): reads t and agl from `inp`. */
    step(wind, out) {
      const t = inp.t;
      const agl = inp.agl;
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
      let profile = Math.exp(0.14 * Math.log(h / 10)); // (h/10)^0.14 (no Math.pow in the hot loop)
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
