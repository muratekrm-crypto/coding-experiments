// Wind field seen by the aircraft: mean wind (env.wind, defined at 10 m AGL) with a
// boundary-layer profile, slow gusts, and Dryden-like turbulence (Ornstein-Uhlenbeck
// processes with MIL-F-8785C-style scale lengths) including spanwise / lengthwise
// gradients so gusts produce rolling, pitching and yawing bumps, not just heave.

import { Rng, clamp } from './util.js';

function ou(x, sigma, dt, V, L, rng) {
  const a = Math.exp(-(V * dt) / Math.max(L, 1));
  return x * a + sigma * Math.sqrt(1 - a * a) * rng.gauss();
}

export class WindModel {
  constructor(seed = 7) {
    this.rng = new Rng(seed);
    // World-frame outputs (m/s, air motion direction)
    this.mean = { x: 0, y: 0, z: 0 };   // mean wind at the aircraft height (incl. gust factor)
    this.turb = { x: 0, y: 0, z: 0 };   // turbulence at the CG (world)
    // Body-frame gradients (m/s per m): w (body up) vs body x (span) and z (length), v (body x) vs z
    this.dWdX = 0; this.dWdZ = 0; this.dVdZ = 0;
    this._u = 0; this._v = 0; this._w = 0; this._gust = 0; this._gdir = 0;
    this._p = 0; this._q = 0; this._r = 0;
    this.intensity = 0;
    this.enabled = true;
  }

  reset(seed) {
    if (seed !== undefined) this.rng = new Rng(seed);
    this._u = this._v = this._w = this._gust = this._gdir = this._p = this._q = this._r = 0;
    this.turb.x = this.turb.y = this.turb.z = 0;
    this.dWdX = this.dWdZ = this.dVdZ = 0;
  }

  /**
   * @param dt step (s)  @param env engine.env (wind Vector3 at 10 m, weather.turbulence 0..1)
   * @param agl height above ground (m) @param vel aircraft world velocity @param span wing span (m)
   */
  update(dt, env, agl, vel, span, length) {
    const w10 = env?.wind || { x: 0, y: 0, z: 0 };
    const turbLevel = this.enabled ? clamp(env?.weather?.turbulence ?? 0.1, 0, 1) : 0;
    const ws = Math.hypot(w10.x, w10.z);
    const h = Math.max(agl, 0.3);
    // Boundary-layer profile: log law below 10 m, 1/7 power law above, capped.
    const prof = h < 10 ? clamp(Math.log(h / 0.03) / Math.log(10 / 0.03), 0.25, 1) : Math.min(1.6, Math.pow(h / 10, 0.143));
    const V = Math.max(10, Math.hypot(vel.x - w10.x, vel.y, vel.z - w10.z));

    // Gusts: slowly varying speed factor & direction wobble (stronger with turbulence).
    const gs = this.enabled ? 0.08 + 0.35 * turbLevel : 0;
    this._gust = ou(this._gust, gs, dt, 1, 7, this.rng);
    this._gdir = ou(this._gdir, this.enabled ? 0.06 + 0.2 * turbLevel : 0, dt, 1, 12, this.rng);
    const f = prof * (1 + this._gust);
    const c = Math.cos(this._gdir), s = Math.sin(this._gdir);
    this.mean.x = (w10.x * c - w10.z * s) * f;
    this.mean.z = (w10.x * s + w10.z * c) * f;
    this.mean.y = 0;

    // Turbulence intensity: weather + mechanical turbulence near the ground from wind speed.
    const mech = ws * 0.12 * clamp(1 - agl / 400, 0, 1);
    const sigW = this.enabled ? 0.15 + 2.6 * turbLevel + mech : 0;
    const altFactor = agl > 600 ? clamp(1 - (agl - 600) / 6000, 0.35, 1) : 1;
    const sw = sigW * altFactor;
    const hs = clamp(h, 5, 533);
    const Lw = hs, Luv = clamp(hs / Math.pow(0.177 + 0.000823 * hs / 0.3048, 1.2), 30, 533);
    const suv = sw * clamp(1 / Math.pow(0.177 + 0.000823 * hs / 0.3048, 0.4), 1, 2);
    this._u = ou(this._u, suv, dt, V, Luv, this.rng);
    this._v = ou(this._v, suv, dt, V, Luv, this.rng);
    this._w = ou(this._w, sw * (agl < 3 ? agl / 3 : 1), dt, V, Lw, this.rng);
    // Rotate u/v into the horizontal flight direction.
    const hv = Math.hypot(vel.x, vel.z);
    const dx = hv > 1 ? vel.x / hv : 0, dz = hv > 1 ? vel.z / hv : -1;
    this.turb.x = this._u * dx - this._v * dz;
    this.turb.z = this._u * dz + this._v * dx;
    this.turb.y = this._w;
    // Gradients (short scale lengths ~ a few spans).
    const b = Math.max(span, 5), l = Math.max(length, 5);
    this._p = ou(this._p, (0.9 * sw) / b, dt, V, 2.5 * b, this.rng);
    this._q = ou(this._q, (0.5 * sw) / l, dt, V, 3 * l, this.rng);
    this._r = ou(this._r, (0.5 * suv) / l, dt, V, 3 * l, this.rng);
    this.dWdX = this._p; this.dWdZ = this._q; this.dVdZ = this._r;
    this.intensity = sw;
  }
}
