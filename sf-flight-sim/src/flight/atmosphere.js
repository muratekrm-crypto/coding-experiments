// ISA atmosphere + wind / gust / turbulence model for the flight model.

const KT = 0.514444;
const T0 = 288.15;
const P0 = 101325;
const R_AIR = 287.05;
export const RHO0 = 1.225;

/**
 * International Standard Atmosphere (troposphere, clamped below 11 km, above −500 m).
 * @param {number} h geometric altitude (m MSL)
 * @param {object} [out]
 * @returns {{rho:number, T:number, p:number, a:number, sigma:number}}
 */
export function isa(h, out = {}) {
  const hc = h < -500 ? -500 : h > 11000 ? 11000 : h;
  const T = T0 - 0.0065 * hc;
  const p = P0 * Math.pow(T / T0, 5.25588);
  out.T = T;
  out.p = p;
  out.rho = p / (R_AIR * T);
  out.a = Math.sqrt(1.4 * R_AIR * T);
  out.sigma = out.rho / RHO0;
  return out;
}

/** Small deterministic PRNG (mulberry32) so tests and replays are repeatable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Wind field around the aircraft: steady wind (from settings.wind {speedKt, fromDeg}) with a
 * boundary-layer profile, slow gusts and Dryden-like turbulence (first-order filtered noise with
 * MIL-F-8785C low-altitude length scales). Intensity scales with wind speed: calm = smooth air.
 * Output: world-frame wind velocity (m/s, the direction the air moves) + a rolling gust rate.
 */
export function createWindModel(seed = 12345) {
  let rand = mulberry32(seed);
  let spare = null;
  const gauss = () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    let v = 0;
    while (u < 1e-12) u = rand();
    v = rand();
    const m = Math.sqrt(-2 * Math.log(u));
    spare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  };

  const out = { x: 0, y: 0, z: 0, rollGust: 0, speed: 0 };
  let tu = 0;
  let tv = 0;
  let tw = 0;
  let tp = 0;
  let gust = 0;
  let gustTarget = 0;
  let gustTimer = 0;

  return {
    wind: out,
    reset(newSeed = seed) {
      rand = mulberry32(newSeed);
      spare = null;
      tu = tv = tw = tp = gust = gustTarget = gustTimer = 0;
      out.x = out.y = out.z = out.rollGust = out.speed = 0;
    },
    /**
     * @param {number} dt seconds since the last call
     * @param {{speedKt:number, fromDeg:number}|null} w steady wind setting
     * @param {number} agl height above ground (m)
     * @param {number} airspeed (m/s), for the turbulence time scale
     * @param {number} span wing span (m), for the rolling gust
     */
    update(dt, w, agl, airspeed, span = 11) {
      const speed = w && Number.isFinite(w.speedKt) ? Math.max(0, w.speedKt) * KT : 0;
      if (speed < 0.05) {
        out.x = out.y = out.z = out.rollGust = out.speed = 0;
        tu = tv = tw = tp = gust = 0;
        return out;
      }
      const h = Math.max(agl, 1);
      // boundary layer: 1/7 power law referenced to 10 m, clamped
      let prof = Math.pow(h / 10, 0.143);
      prof = prof < 0.55 ? 0.55 : prof > 1.5 ? 1.5 : prof;

      // slow gusts (a few seconds each), only once the wind is noticeable
      gustTimer -= dt;
      if (gustTimer <= 0) {
        gustTimer = 3 + rand() * 9;
        gustTarget = speed > 4 ? rand() * rand() * 0.45 * speed : 0;
      }
      gust += (gustTarget - gust) * Math.min(1, dt / 1.5);

      const mean = speed * prof + gust;
      const from = ((w.fromDeg ?? 0) * Math.PI) / 180;
      // air moves towards fromDeg + 180; heading dir (sin h, -cos h) in x/z
      const dx = -Math.sin(from);
      const dz = Math.cos(from);

      // Dryden-like turbulence (light: ~10–15 % of the wind speed)
      const hf = Math.min(h, 300);
      const sigmaW = 0.1 * speed;
      const k = 0.177 + 0.000823 * hf / 0.3048;
      const sigmaU = sigmaW / Math.pow(k, 0.4);
      const Lw = Math.max(15, hf);
      const Lu = Math.max(60, (hf / 0.3048 / Math.pow(k, 1.2)) * 0.3048);
      const V = Math.max(airspeed, 10);
      const au = Math.exp((-V * dt) / Lu);
      const aw = Math.exp((-V * dt) / Lw);
      const nu = Math.sqrt(Math.max(0, 1 - au * au));
      const nw = Math.sqrt(Math.max(0, 1 - aw * aw));
      tu = au * tu + sigmaU * nu * gauss();
      tv = au * tv + sigmaU * nu * gauss();
      tw = aw * tw + sigmaW * Math.min(1, h / 60 + 0.25) * nw * gauss();
      // rolling gust (differential vertical gust across the span)
      const sigmaP = (1.9 * sigmaW) / Math.sqrt(Lw * Math.max(span, 5));
      const ap = Math.exp((-V * dt) / Math.max(Lw, 30));
      tp = ap * tp + sigmaP * Math.sqrt(Math.max(0, 1 - ap * ap)) * gauss();

      out.x = dx * mean + tu;
      out.z = dz * mean + tv;
      out.y = tw;
      out.rollGust = tp;
      out.speed = mean;
      return out;
    },
  };
}
