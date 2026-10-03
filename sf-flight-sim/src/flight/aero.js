// Coefficient build-up aerodynamics (stability axes). Pure functions over a config — no
// allocations: every call writes into the aero object's own `out`.
//
// Lift: linear lift curve → rounded peak (CLmax at alphaPeak) → smooth break to a post-stall
// level → flat-plate behaviour at very high AoA. Flaps shift CL0 and CLmax per detent (linear
// interpolation between detents while the flaps travel). Drag: parasitic (+flaps, gear,
// speedbrake, sideslip, wave drag) + induced (ground-effect reduced) + post-stall form drag.
// Moments: full static/dynamic stability and control derivatives incl. adverse yaw.

const DEG = Math.PI / 180;

function smooth01(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return x * x * (3 - 2 * x);
}

function interp(table, detents, angle) {
  const n = detents.length;
  if (angle <= detents[0]) return table[0];
  for (let i = 1; i < n; i++) {
    if (angle <= detents[i]) {
      const t = (angle - detents[i - 1]) / (detents[i] - detents[i - 1]);
      return table[i - 1] + (table[i] - table[i - 1]) * t;
    }
  }
  return table[n - 1];
}

/**
 * @param {object} cfg aircraft config
 */
export function createAero(cfg) {
  const a = cfg.aero;
  const det = cfg.flapDetents;
  const fl = a.flaps;
  const w = a.stallWidth * DEG; // half-width of the rounding zone
  const dropW = (a.stallDrop ?? 4) * DEG;
  const blendW = 15 * DEG;

  const out = {
    CL: 0,
    CD: 0,
    CY: 0,
    Cl: 0,
    Cm: 0,
    Cn: 0,
    alphaPeak: 0, // AoA of CLmax at the current flap setting (rad)
    alphaPeakNeg: 0,
    CLmax: 0,
    stallDepth: 0, // 0 … 1 how far past the break
    CL0: 0,
    // per-flap-setting values cached by setFlaps
    _flap: -1,
    _dCL0: 0,
    _dCLmax: 0,
    _dCD0: 0,
    _dCm: 0,
  };

  function setFlaps(angle) {
    if (angle === out._flap) return;
    out._flap = angle;
    out._dCL0 = interp(fl.dCL0, det, angle);
    out._dCLmax = interp(fl.dCLmax, det, angle);
    out._dCD0 = interp(fl.dCD0, det, angle);
    out._dCm = interp(fl.dCm, det, angle);
    out.CL0 = a.CL0 + out._dCL0;
    out.CLmax = a.CLmax + out._dCLmax;
    out.alphaPeak = (out.CLmax - out.CL0) / a.CLa + w;
    out.alphaPeakNeg = (a.CLmin - out.CL0) / a.CLa - w;
  }

  /** Lift curve CL(alpha) for the current flap setting (no control/rate terms). */
  function liftCurve(alpha) {
    const CL0 = out.CL0;
    const CLa = a.CLa;
    const aPos = out.alphaPeak;
    const aNeg = out.alphaPeakNeg;
    const a1 = aPos - 2 * w;
    const a1n = aNeg + 2 * w;
    const fp = a.fpLift * Math.sin(2 * alpha);
    if (alpha <= a1 && alpha >= a1n) {
      out.stallDepth = 0;
      return CL0 + CLa * alpha;
    }
    if (alpha > a1 && alpha <= aPos) {
      const x = alpha - a1;
      out.stallDepth = 0;
      return CL0 + CLa * a1 + CLa * (x - (x * x) / (4 * w));
    }
    if (alpha < a1n && alpha >= aNeg) {
      const x = a1n - alpha;
      out.stallDepth = 0;
      return CL0 + CLa * a1n - CLa * (x - (x * x) / (4 * w));
    }
    if (alpha > aPos) {
      const d = alpha - aPos;
      const CLmax = out.CLmax;
      const ps = CLmax - CLmax * (1 - a.postStall) * smooth01(d / dropW);
      const b = smooth01((d - dropW) / blendW);
      out.stallDepth = smooth01(d / dropW);
      return ps + (fp - ps) * b;
    }
    // alpha < aNeg
    const d = aNeg - alpha;
    const CLmin = a.CLmin;
    const ps = CLmin - CLmin * (1 - a.postStall) * smooth01(d / dropW);
    const b = smooth01((d - dropW) / blendW);
    out.stallDepth = smooth01(d / dropW);
    return ps + (fp - ps) * b;
  }

  /**
   * Computes all six coefficients into `out`.
   * @param {number} alpha rad
   * @param {number} beta rad
   * @param {number} pHat normalised roll rate p·b/2V
   * @param {number} qHat normalised pitch rate q·c/2V
   * @param {number} rHat normalised yaw rate r·b/2V
   * @param {number} de elevator + trim (−1..1, + = nose up)
   * @param {number} da aileron (+ = roll right)
   * @param {number} dr rudder (+ = nose right)
   * @param {number} flapAngle deg
   * @param {number} gear 0..1 extended
   * @param {number} sb speedbrake 0..1
   * @param {number} mach
   * @param {number} hWing wing height above ground (m), Infinity when high
   * @param {number} groundSpoiler 0..1 lift-dump factor (on the ground)
   */
  function compute(alpha, beta, pHat, qHat, rHat, de, da, dr, flapAngle, gear, sb, mach, hWing, groundSpoiler) {
    setFlaps(flapAngle);
    // ground effect (McCormick): induced drag factor phi, lift bonus close to the ground
    let phi = 1;
    if (hWing < cfg.wingspan) {
      const r = (16 * Math.max(hWing, 0.3)) / cfg.wingspan;
      const r2 = r * r;
      phi = r2 / (1 + r2);
    }
    let CL = liftCurve(alpha);
    const depth = out.stallDepth;
    CL *= 1 + (a.groundEffectLift ?? 0.1) * (1 - phi);
    CL += a.CLq * qHat + a.CLde * de;
    if (sb > 0) CL -= 0.06 * sb * (CL > 0 ? 1 : 0);
    if (groundSpoiler > 0 && a.groundSpoilerCL) CL += a.groundSpoilerCL * groundSpoiler;

    // drag
    const absA = alpha < 0 ? -alpha : alpha;
    const sinA = Math.sin(alpha);
    let CD = a.CD0 + out._dCD0 + a.CDgear * gear + a.CDspeedbrake * sb + a.K * phi * CL * CL + a.CDbeta * beta * beta;
    const formBlend = alpha >= 0 ? smooth01((absA - (out.alphaPeak - 2 * DEG)) / (12 * DEG)) : smooth01((absA + out.alphaPeakNeg + 2 * DEG) / (12 * DEG));
    CD += 1.2 * sinA * sinA * formBlend;
    if (mach > a.mcrit) {
      const dm = mach - a.mcrit;
      CD += dm > 0.25 ? 0.05 + (dm - 0.25) * 0.02 : 20 * dm * dm * dm * dm + 0.6 * dm * dm * dm;
    }

    // side force
    const CY = a.CYb * beta + a.CYdr * dr;

    // moments
    const Cl =
      a.Clb * beta +
      a.Clp * pHat * (1 - 0.8 * depth) +
      a.Clr * rHat +
      a.Clda * da * (1 - 0.5 * depth) +
      a.Cldr * dr +
      a.stallRoll * depth * Math.tanh(40 * rHat + 3 * beta);
    const Cm = a.Cm0 + a.Cma * Math.sin(alpha) + a.Cmq * qHat + a.Cmde * de + out._dCm - a.stallPitch * depth;
    const Cn = a.Cnb * beta + a.Cnp * pHat + a.Cnr * rHat + a.Cnda * da + a.Cndr * dr;

    out.CL = CL;
    out.CD = CD;
    out.CY = CY;
    out.Cl = Cl;
    out.Cm = Cm;
    out.Cn = Cn;
    return out;
  }

  setFlaps(0);
  return { out, compute, setFlaps, liftCurve };
}
