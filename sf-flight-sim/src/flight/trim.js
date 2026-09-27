// Level-flight trim: finds angle of attack, elevator and throttle so that the full force model
// (aero + thrust + gravity, the same code the simulation runs) is in equilibrium for wings-level,
// unaccelerated flight at a given true airspeed. Damped Newton iteration with a numerical Jacobian;
// if the throttle saturates it is frozen and only α / elevator are solved.
import { updateKinematics, updateAirData, computeForces, setAttitude } from './forces.js';
import { windAt } from './atmosphere.js';

const wind = { x: 0, y: 0, z: 0 };
const r0 = new Float64Array(3);
const r1 = new Float64Array(3);
const J = new Float64Array(9);

/**
 * @param {object} S simulator core (position, flaps, gear, speedbrake already set)
 * @param {number} Vtas true airspeed (m/s)
 * @param {number} psi heading (rad)
 * @returns {{alpha:number, de:number, throttle:number, ok:boolean}}
 */
export function trimLevelFlight(S, Vtas, psi) {
  const dx = Math.sin(psi);
  const dz = -Math.cos(psi);
  const cfg = S.cfg;
  const A = S.A;

  function evalRes(alpha, de, thr, out) {
    setAttitude(S.quat, psi, alpha, 0);
    S.w.set(0, 0, 0);
    updateKinematics(S);
    windAt(S.settings?.wind, S.pos.x, S.pos.y, S.pos.z, S.hAGL, S.t, wind);
    S.vel.set(wind.x + Vtas * dx, wind.y, wind.z + Vtas * dz);
    updateAirData(S);
    S.de = de;
    S.da = 0;
    S.dr = 0;
    S.engine.update(thr, S.V, S.rho, S.mach, S.alpha, 0);
    computeForces(S);
    out[0] = S.Fx * dx + S.Fz * dz;
    out[1] = S.Fy;
    out[2] = S.Mx;
  }

  // initial guess from the linear model
  const qS = 0.5 * 1.2 * Vtas * Vtas * cfg.wingArea;
  let alpha = ((S.m * 9.81) / Math.max(qS, 1) - A.CL0 - S.dCL0) / A.CLa;
  alpha = Math.max(-0.1, Math.min(0.25, alpha));
  let de = -(A.Cm0 + S.dCm + A.Cma * alpha) / (A.Cmde * cfg.controls.elevatorMax);
  de = Math.max(-1, Math.min(1, de));
  let thr = 0.5;
  let thrFixed = false;
  const W = S.m * 9.81;
  let ok = false;

  for (let it = 0; it < 60; it++) {
    evalRes(alpha, de, thr, r0);
    const e0 = Math.abs(r0[0]) / W;
    const e1 = Math.abs(r0[1]) / W;
    const e2 = Math.abs(r0[2]) / (W * cfg.chord);
    if (e1 < 1e-5 && e2 < 1e-6 && (thrFixed || e0 < 1e-5)) {
      ok = true;
      break;
    }
    const eps = [1e-4, 1e-4, 1e-3];
    const x = [alpha, de, thr];
    for (let j = 0; j < 3; j++) {
      const xs = x.slice();
      xs[j] += eps[j];
      evalRes(xs[0], xs[1], xs[2], r1);
      for (let i = 0; i < 3; i++) J[i * 3 + j] = (r1[i] - r0[i]) / eps[j];
    }
    let da;
    let dd;
    let dt = 0;
    if (!thrFixed) {
      const sol = solve3(J, -r0[0], -r0[1], -r0[2]);
      if (!sol) break;
      [dt, da, dd] = [sol[2], sol[0], sol[1]];
    } else {
      // rows 1 (vertical) and 2 (pitch) in α and δe
      const a11 = J[3];
      const a12 = J[4];
      const a21 = J[6];
      const a22 = J[7];
      const det = a11 * a22 - a12 * a21;
      if (Math.abs(det) < 1e-12) break;
      da = (-r0[1] * a22 + r0[2] * a12) / det;
      dd = (-r0[2] * a11 + r0[1] * a21) / det;
    }
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    alpha += lim(da, 0.05);
    de = Math.max(-1, Math.min(1, de + lim(dd, 0.25)));
    if (!thrFixed) {
      thr += lim(dt, 0.3);
      if (thr > 1 || thr < 0) {
        thr = Math.max(0, Math.min(1, thr));
        thrFixed = true;
      }
    }
  }
  evalRes(alpha, de, thr, r0);
  return { alpha, de, throttle: thr, ok };
}

/** Solves the 3×3 system J·x = b (Cramer). Returns [x0, x1, x2] or null. */
function solve3(M, b0, b1, b2) {
  const [a, b, c, d, e, f, g, h, i] = M;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const x0 = (b0 * (e * i - f * h) - b * (b1 * i - f * b2) + c * (b1 * h - e * b2)) / det;
  const x1 = (a * (b1 * i - f * b2) - b0 * (d * i - f * g) + c * (d * b2 - b1 * g)) / det;
  const x2 = (a * (e * b2 - b1 * h) - b * (d * b2 - b1 * g) + b0 * (d * h - e * g)) / det;
  return [x0, x1, x2];
}
