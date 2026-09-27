// Per-substep kinematics, air data and the aero + propulsion + gravity force/moment assembly.
// All functions operate on the simulator core `S` (see sim.js) and allocate nothing.
//
// Frames: world (+X east, +Y up, +Z south); body "three" frame (+X right wing, +Y up, +Z tail).
// S.R is the row-major body→world rotation matrix; its columns are the body axes in world.
// Forces accumulate in WORLD axes (S.Fx, S.Fy, S.Fz); moments in BODY three axes (S.Mx pitch-up,
// S.My yaw-left, S.Mz roll-left) — aero-convention L/M/N are converted on the way in.
import { airDataInto, windAtPoint, G0 } from './atmosphere.js';
import { aeroCoefficients } from './aero.js';

const wind = { x: 0, y: 0, z: 0 };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Rotation matrix, Euler angles (rad) and world angular velocity from the quaternion. */
export function updateKinematics(S) {
  const q = S.quat;
  const x = q.x;
  const y = q.y;
  const z = q.z;
  const w = q.w;
  const R = S.R;
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  R[0] = 1 - 2 * (yy + zz);
  R[1] = 2 * (x * y - w * z);
  R[2] = 2 * (x * z + w * y);
  R[3] = 2 * (x * y + w * z);
  R[4] = 1 - 2 * (xx + zz);
  R[5] = 2 * (y * z - w * x);
  R[6] = 2 * (x * z - w * y);
  R[7] = 2 * (y * z + w * x);
  R[8] = 1 - 2 * (xx + yy);
  S.theta = Math.asin(clamp(-R[5], -1, 1));
  S.phi = Math.atan2(-R[3], R[4]);
  S.psi = Math.atan2(-R[2], R[8]);
  const b = S.w;
  S.wwx = R[0] * b.x + R[1] * b.y + R[2] * b.z;
  S.wwy = R[3] * b.x + R[4] * b.y + R[5] * b.z;
  S.wwz = R[6] * b.x + R[7] * b.y + R[8] * b.z;
}

/** Ground under the CG (height, type) and CG height above it. */
export function probeGround(S) {
  const g = S.world ? S.world.groundAt(S.pos.x, S.pos.z, S.gnd) : null;
  if (g) {
    S.groundH = g.height;
    S.groundType = g.type;
  } else {
    S.groundH = 0;
    S.groundType = 'ground';
  }
  S.hAGL = S.pos.y - S.groundH;
}

/** Atmosphere, wind, body-axis air velocity, α, β, aero-axis rates, q̄, Mach, IAS. */
export function updateAirData(S) {
  const pos = S.pos;
  const vel = S.vel;
  const wp = S.windProbe;
  wp.x = pos.x;
  wp.y = pos.y;
  wp.z = pos.z;
  wp.agl = S.hAGL;
  wp.t = S.t;
  windAtPoint(S.settings?.wind, wp, wind);
  S.windX = wind.x;
  S.windY = wind.y;
  S.windZ = wind.z;
  const ax = vel.x - wind.x;
  const ay = vel.y - wind.y;
  const az = vel.z - wind.z;
  const R = S.R;
  const bx = R[0] * ax + R[3] * ay + R[6] * az;
  const by = R[1] * ax + R[4] * ay + R[7] * az;
  const bz = R[2] * ax + R[5] * ay + R[8] * az;
  S.vbx = bx;
  S.vby = by;
  S.vbz = bz;
  const V = Math.sqrt(bx * bx + by * by + bz * bz);
  S.V = V;
  if (V > 0.5) {
    S.alpha = Math.atan2(-by, -bz);
    S.beta = Math.asin(clamp(bx / V, -1, 1));
  } else {
    S.alpha = 0;
    S.beta = 0;
  }
  S.pA = -S.w.z;
  S.qA = S.w.x;
  S.rA = -S.w.y;
  airDataInto(S); // ρ, p, a and IAS for the current altitude / TAS
  S.qbar = 0.5 * S.rho * V * V;
  S.mach = V / S.sos;
}

/** Interpolates the per-detent flap increments for the current (animated) flap angle. */
export function updateFlapAero(S) {
  if (S.flapCache === S.flapAngle) return;
  S.flapCache = S.flapAngle;
  const det = S.cfg.flapDetents;
  const F = S.A.flaps;
  const n = det.length;
  if (n < 2) {
    S.dCL0 = F.dCL0[0];
    S.clMax = F.clMax[0];
    S.dCD = F.dCD[0];
    S.dCm = F.dCm[0];
    return;
  }
  let i = 0;
  while (i < n - 2 && S.flapAngle > det[i + 1]) i++;
  const span = det[i + 1] - det[i];
  const t = span > 0 ? clamp((S.flapAngle - det[i]) / span, 0, 1) : 0;
  S.dCL0 = F.dCL0[i] + (F.dCL0[i + 1] - F.dCL0[i]) * t;
  S.clMax = F.clMax[i] + (F.clMax[i + 1] - F.clMax[i]) * t;
  S.dCD = F.dCD[i] + (F.dCD[i + 1] - F.dCD[i]) * t;
  S.dCm = F.dCm[i] + (F.dCm[i + 1] - F.dCm[i]) * t;
}

/**
 * Resets the accumulators and adds gravity, aerodynamics and thrust.
 * Requires updateKinematics + updateAirData + updateFlapAero and a current engine state.
 */
export function computeForces(S) {
  const cfg = S.cfg;
  const CT = cfg.controls;
  const R = S.R;
  S.Fx = 0;
  S.Fy = -S.m * G0;
  S.Fz = 0;
  S.Mx = 0;
  S.My = 0;
  S.Mz = 0;

  const V = S.V;
  const eng = S.engine;
  if (V > 0.5) {
    const ai = S.ai;
    const Vd = V > 5 ? V : 5; // floor for the non-dimensional rates (damping terms)
    ai.alpha = S.alpha;
    ai.beta = S.beta;
    ai.phat = (S.pA * cfg.wingspan) / (2 * Vd);
    ai.qhat = (S.qA * cfg.chord) / (2 * Vd);
    ai.rhat = (S.rA * cfg.wingspan) / (2 * Vd);
    ai.de = S.de * CT.elevatorMax;
    ai.da = S.da * CT.aileronMax;
    ai.dr = S.dr * CT.rudderMax;
    const qb = S.qbar > 1e-3 ? S.qbar : 1e-3;
    ai.tailq = (qb + eng.washQ) / qb;
    ai.dCL0 = S.dCL0;
    ai.clMax = S.clMax;
    ai.dCD = S.dCD;
    ai.dCm = S.dCm;
    ai.gear = S.gearPos;
    ai.sb = S.sb;
    // McCormick ground-effect factor on induced drag (inline: see aero.js groundEffectFactor)
    const ger = (16 * Math.max(S.hAGL, 0.05)) / cfg.wingspan;
    ai.ge = S.hAGL < 1.5 * cfg.wingspan ? (ger * ger) / (1 + ger * ger) : 1;
    ai.mach = S.mach;
    const co = aeroCoefficients(S.A, ai, S.co);
    const qS = qb * cfg.wingArea;
    const L = qS * co.CL;
    const D = qS * co.CD;
    const Y = qS * co.CY;
    const ix = S.vbx / V;
    const iy = S.vby / V;
    const iz = S.vbz / V;
    // drag opposes the air-relative velocity, lift ⟂ to it in the plane of symmetry, side force along +X
    let fx = -D * ix + Y;
    let fy = -D * iy;
    let fz = -D * iz;
    const ln = Math.sqrt(iy * iy + iz * iz);
    if (ln > 1e-6) {
      fy += (L * -iz) / ln;
      fz += (L * iy) / ln;
    }
    S.Fx += R[0] * fx + R[1] * fy + R[2] * fz;
    S.Fy += R[3] * fx + R[4] * fy + R[5] * fz;
    S.Fz += R[6] * fx + R[7] * fy + R[8] * fz;
    S.Mx += qS * cfg.chord * co.Cm;
    S.My -= qS * cfg.wingspan * co.Cn;
    S.Mz -= qS * cfg.wingspan * co.Cl;
    S.aPk = co.aPk;
    S.aNk = co.aNk;
    S.stallFrac = co.stall;
  } else {
    S.stallFrac = 0;
  }

  // thrust along body -Z at each engine; moment r × F = (-ry·T, rx·T, 0)
  const pts = S.enginePos;
  const Te = eng.thrust / pts.length;
  if (Te !== 0) {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      S.Mx -= p[1] * Te;
      S.My += p[0] * Te;
    }
    S.Fx -= eng.thrust * R[2];
    S.Fy -= eng.thrust * R[5];
    S.Fz -= eng.thrust * R[8];
  }
  S.Mz -= eng.rollMoment;
  S.My -= eng.yawMoment;
}

/** Sets a body→world quaternion from heading ψ (0 = north, + east), pitch θ (+ up), roll φ (+ right). */
export function setAttitude(q, psi, theta, phi) {
  // q = Ry(-ψ) · Rx(θ) · Rz(-φ)
  const cy = Math.cos(-psi / 2);
  const sy = Math.sin(-psi / 2);
  const cx = Math.cos(theta / 2);
  const sx = Math.sin(theta / 2);
  const cz = Math.cos(-phi / 2);
  const sz = Math.sin(-phi / 2);
  // (cy + sy j)(cx + sx i)(cz + sz k)
  const w1 = cy * cx;
  const x1 = cy * sx;
  const y1 = sy * cx;
  const z1 = -sy * sx;
  q.set(x1 * cz + y1 * sz, y1 * cz - x1 * sz, w1 * sz + z1 * cz, w1 * cz - z1 * sz);
  return q;
}
