// Aerodynamic coefficient build-up (conventional aero axes; see aircraft-configs.js for signs).
//
//   CL = stall-curve(α; flaps) · ground-effect + CLq·q̂ + CLδe·δe
//   CD = CD0 + ΔCD_flaps + gear + speedbrake + k·(CL−CLminD)²·φge + separated-flow + sideslip + wave
//   CY = CYβ·β + CYδr·δr
//   Cl = Clβ·β + Clp·p̂ + Clr·r̂ + Clδa·δa + Clδr·δr      (roll damping fades → autorotation when stalled)
//   Cm = Cm0 + ΔCm_flaps + Cmα·sin α + Cmq·q̂ + Cmδe·δe + nose-down stall break
//   Cn = Cnβ·sin β + Cnp·p̂ + Cnr·r̂ + Cnδa·δa (adverse yaw) + Cnδr·δr
//
// The lift curve is linear up to a rounded peak at exactly clMax, then breaks (stallDrop over stallW1)
// and blends into flat-plate lift kfp·sin 2α over stallW2 — smooth and C¹ everywhere, valid at any α.

const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** α of the lift peak (rad) for a given zero-α lift and CLmax. */
export function alphaPeak(A, cl0, clMax) {
  return (clMax - cl0) / A.CLa + A.stallRound;
}

/**
 * Lift coefficient of the wing-body for angle of attack `al` (rad).
 * @returns {number}
 */
export function liftCurve(A, al, cl0, clMax) {
  const cla = A.CLa;
  const d = A.stallRound;
  const aPk = (clMax - cl0) / cla + d;
  const aNk = (A.CLmin - cl0) / cla - d;
  if (al >= aPk) {
    const t = al - aPk;
    const c1 = clMax * (1 - A.stallDrop * smooth(t / A.stallW1));
    return c1 + (A.kfp * Math.sin(2 * al) - c1) * smooth((t - A.stallW1) / A.stallW2);
  }
  if (al > aPk - 2 * d) {
    const e = aPk - al;
    return clMax - (cla / (4 * d)) * e * e;
  }
  if (al >= aNk + 2 * d) return cl0 + cla * al;
  if (al > aNk) {
    const e = al - aNk;
    return A.CLmin + (cla / (4 * d)) * e * e;
  }
  const t = aNk - al;
  const c1 = A.CLmin * (1 - A.stallDrop * smooth(t / A.stallW1));
  return c1 + (A.kfp * Math.sin(2 * al) - c1) * smooth((t - A.stallW1) / A.stallW2);
}

/**
 * liftCurve for the hot path: reads s.alpha, s.cl0, s.clMaxEff and writes s.CLw (struct in and out:
 * the function is too big to be inlined, and boxed double arguments / returns would be garbage).
 */
function liftInto(A, s) {
  const al = s.alpha;
  const cl0 = s.cl0;
  const clMax = s.clMaxEff;
  const cla = A.CLa;
  const d = A.stallRound;
  const aPk = (clMax - cl0) / cla + d;
  const aNk = (A.CLmin - cl0) / cla - d;
  if (al >= aPk || al <= aNk) {
    // post-stall: break by stallDrop over stallW1, then blend into flat-plate lift over stallW2
    const pos = al >= aPk;
    const t = pos ? al - aPk : aNk - al;
    const peak = pos ? clMax : A.CLmin;
    const u = Math.min(1, t / A.stallW1);
    const c1 = peak * (1 - A.stallDrop * u * u * (3 - 2 * u));
    const v = Math.max(0, Math.min(1, (t - A.stallW1) / A.stallW2));
    s.CLw = c1 + (A.kfp * Math.sin(2 * al) - c1) * v * v * (3 - 2 * v);
  } else if (al > aPk - 2 * d) {
    const e = aPk - al;
    s.CLw = clMax - (cla / (4 * d)) * e * e;
  } else if (al < aNk + 2 * d) {
    const e = al - aNk;
    s.CLw = A.CLmin + (cla / (4 * d)) * e * e;
  } else {
    s.CLw = cl0 + cla * al;
  }
}

/**
 * Full coefficient set.
 * @param {object} A aero config
 * @param {object} s inputs: alpha, beta (rad), phat, qhat, rhat (non-dimensional rates),
 *   de, da, dr (rad), tailq (≥1: prop-wash dynamic-pressure ratio on the tail controls),
 *   dCL0, clMax, dCD, dCm (flap increments), gear (0..1), sb (speedbrake 0..1),
 *   ge (ground-effect induced-drag factor φ, 1 = none), mach
 * @param {object} o outputs: CL, CD, CY, Cl, Cm, Cn, aPk, aNk, stall (0..1 separated-flow fraction)
 */
export function aeroCoefficients(A, s, o) {
  const al = s.alpha;
  const be = s.beta;
  const cl0 = A.CL0 + s.dCL0 + A.CLsb * s.sb;
  const clMax = s.clMax + A.CLsb * s.sb;
  const d = A.stallRound;
  const aPk = (clMax - cl0) / A.CLa + d;
  const aNk = (A.CLmin - cl0) / A.CLa - d;
  const w = A.stallW1 + d;
  const sp = smooth((al - aPk + d) / w);
  const sn = smooth((aNk + d - al) / w);
  const stall = sp > sn ? sp : sn;

  s.cl0 = cl0;
  s.clMaxEff = clMax;
  liftInto(A, s);
  let CL = s.CLw * (1 + A.geLift * (1 - s.ge));
  CL += A.CLq * s.qhat + A.CLde * s.de * s.tailq;

  const sa = Math.sin(al);
  const sbt = Math.sin(be);
  const cli = CL - A.CLminD;
  let CD =
    A.CD0 + s.dCD + A.CDgear * s.gear + A.CDsb * s.sb + A.k * cli * cli * s.ge + A.CDsep * sa * sa * stall + A.CDbeta * sbt * sbt;
  const m = s.mach;
  if (m > A.Mcrit) {
    const t = (m - A.Mcrit) / (1.05 - A.Mcrit);
    CD += A.CDwave * smooth(t);
  }

  const rd = 1 - A.stallRollDamping * stall;
  o.CL = CL;
  o.CD = CD;
  o.CY = A.CYb * be + A.CYdr * s.dr * s.tailq;
  o.Cl = A.Clb * be * (1 + stall) + A.Clp * s.phat * rd + A.Clr * s.rhat + A.Clda * s.da * (1 - 0.5 * stall) + A.Cldr * s.dr * s.tailq;
  o.Cm =
    A.Cm0 + s.dCm + A.Cma * sa + A.Cmq * s.qhat + A.Cmde * s.de * s.tailq + A.CmStall * stall + A.Cmgear * s.gear + A.Cmsb * s.sb;
  o.Cn = A.Cnb * sbt + A.Cnp * s.phat + A.Cnr * s.rhat + A.Cnda * s.da + A.Cndr * s.dr * s.tailq;
  o.aPk = aPk;
  o.aNk = aNk;
  o.stall = stall;
  return o;
}

/** McCormick ground-effect factor on induced drag for wing height h above ground, span b. */
export function groundEffectFactor(h, b) {
  if (!(h < b * 1.5)) return 1;
  const r = (16 * (h > 0.05 ? h : 0.05)) / b;
  return (r * r) / (1 + r * r);
}
