// Coefficient build-up aerodynamics (stability axes). No allocations: the inputs are written into
// the aero object's own `inp` and every evaluation writes into its own `out` (passing doubles as
// call arguments or return values would box them on the heap in V8's optimised code).
//
// Lift: linear lift curve → rounded peak (CLmax at alphaPeak) → smooth break to a post-stall
// level → flat-plate behaviour at very high AoA. Flaps shift CL0 and CLmax per detent (linear
// interpolation between detents while the flaps travel). Drag: parasitic (+flaps, gear,
// speedbrake, sideslip) + transonic wave drag + induced (ground-effect reduced) + post-stall form
// drag. Moments: full static/dynamic stability and control derivatives incl. adverse yaw and the
// alpha-dot (downwash lag) pitch damping.

const DEG = Math.PI / 180;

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
 * Transonic wave drag ΔCD at a Mach number: Lock's fourth-power rise above the critical Mach
 * (k·(M − Mcrit)⁴; k = 20 gives dCD/dM = 0.1 at the drag-divergence Mach Mcrit + 0.11), softly
 * saturating at the supersonic plateau `max`.
 */
export function waveDrag(aero, mach) {
  if (!(mach > aero.mcrit)) return 0;
  const dm = mach - aero.mcrit;
  const x = (aero.waveK ?? 20) * dm * dm * dm * dm;
  const max = aero.waveMax ?? 0.05;
  return x / (1 + x / max);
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
  const mcrit = a.mcrit;
  const waveK = a.waveK ?? 20;
  const waveMax = a.waveMax ?? 0.05;
  const Cmad = a.Cmad ?? 0;
  const geLift = a.groundEffectLift ?? 0.1;
  const span = cfg.wingspan;

  // config values used per substep, as closure constants: the three aircraft configs have
  // different shapes, and polymorphic loads of numbers from them could box
  const _CD0 = a.CD0 ?? 0;
  const _CDbeta = a.CDbeta ?? 0;
  const _CDgear = a.CDgear ?? 0;
  const _CDspeedbrake = a.CDspeedbrake ?? 0;
  const _CLa = a.CLa ?? 0;
  const _CLde = a.CLde ?? 0;
  const _CLmin = a.CLmin ?? 0;
  const _CLq = a.CLq ?? 0;
  const _CYb = a.CYb ?? 0;
  const _CYdr = a.CYdr ?? 0;
  const _Clb = a.Clb ?? 0;
  const _Clda = a.Clda ?? 0;
  const _Cldr = a.Cldr ?? 0;
  const _Clp = a.Clp ?? 0;
  const _Clr = a.Clr ?? 0;
  const _Cm0 = a.Cm0 ?? 0;
  const _Cma = a.Cma ?? 0;
  const _Cmde = a.Cmde ?? 0;
  const _Cmq = a.Cmq ?? 0;
  const _Cnb = a.Cnb ?? 0;
  const _Cnda = a.Cnda ?? 0;
  const _Cndr = a.Cndr ?? 0;
  const _Cnp = a.Cnp ?? 0;
  const _Cnr = a.Cnr ?? 0;
  const _K = a.K ?? 0;
  const _fpLift = a.fpLift ?? 0;
  const _groundSpoilerCL = a.groundSpoilerCL ?? 0;
  const _postStall = a.postStall ?? 0;
  const _stallPitch = a.stallPitch ?? 0;
  const _stallRoll = a.stallRoll ?? 0;

  /** Inputs of evaluate() (written by the caller). */
  const inp = {
    alpha: 0, // rad
    beta: 0, // rad
    pHat: 0, // p·b/2V
    qHat: 0, // q·c/2V
    rHat: 0, // r·b/2V
    adHat: 0, // alpha-dot·c/2V
    de: 0, // elevator + trim (−1..1, + = nose up)
    da: 0, // aileron (+ = roll right)
    dr: 0, // rudder (+ = nose right)
    flap: 0, // flap angle (deg)
    gear: 1, // 0..1 extended
    sb: 0, // speedbrake 0..1
    mach: 0,
    hWing: 1e3, // wing height above the ground (m)
    spoiler: 0, // 0..1 ground lift dump
  };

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
    CLc: 0, // lift-curve value of the last evaluation (no control/rate terms)
    // per-flap-setting values cached by syncFlaps
    _flap: -1,
    _dCL0: 0,
    _dCLmax: 0,
    _dCD0: 0,
    _dCm: 0,
  };

  /** Updates the flap-dependent coefficients for inp.flap (cached: free when unchanged). */
  function syncFlaps() {
    const angle = inp.flap;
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

  /** Sets the flap angle (deg) and updates the flap-dependent coefficients. */
  function setFlaps(angle) {
    inp.flap = angle;
    syncFlaps();
  }

  /** Lift curve at inp.alpha → out.CLc and out.stallDepth. */
  function curve() {
    const alpha = inp.alpha;
    const CL0 = out.CL0;
    const CLa = _CLa;
    const aPos = out.alphaPeak;
    const aNeg = out.alphaPeakNeg;
    const a1 = aPos - 2 * w;
    const a1n = aNeg + 2 * w;
    if (alpha <= a1 && alpha >= a1n) {
      out.stallDepth = 0;
      out.CLc = CL0 + CLa * alpha;
      return;
    }
    if (alpha > a1 && alpha <= aPos) {
      const x = alpha - a1;
      out.stallDepth = 0;
      out.CLc = CL0 + CLa * a1 + CLa * (x - (x * x) / (4 * w));
      return;
    }
    if (alpha < a1n && alpha >= aNeg) {
      const x = a1n - alpha;
      out.stallDepth = 0;
      out.CLc = CL0 + CLa * a1n - CLa * (x - (x * x) / (4 * w));
      return;
    }
    const fp = _fpLift * Math.sin(2 * alpha);
    // beyond the peak: smooth drop to the post-stall level, then blend to flat-plate lift
    const pos = alpha > aPos;
    const d = pos ? alpha - aPos : aNeg - alpha;
    const peak = pos ? out.CLmax : _CLmin;
    let s1 = d / dropW;
    s1 = s1 <= 0 ? 0 : s1 >= 1 ? 1 : s1 * s1 * (3 - 2 * s1);
    let s2 = (d - dropW) / blendW;
    s2 = s2 <= 0 ? 0 : s2 >= 1 ? 1 : s2 * s2 * (3 - 2 * s2);
    const ps = peak - peak * (1 - _postStall) * s1;
    out.stallDepth = s1;
    out.CLc = ps + (fp - ps) * s2;
  }

  /** Lift curve CL(alpha) for the current flap setting (no control/rate terms). Not for hot loops. */
  function liftCurve(alpha) {
    const save = inp.alpha;
    inp.alpha = alpha;
    curve();
    inp.alpha = save;
    return out.CLc;
  }

  /** Computes all six coefficients from `inp` into `out`. */
  function evaluate() {
    syncFlaps();
    const alpha = inp.alpha;
    const beta = inp.beta;
    // ground effect (McCormick): induced drag factor phi, lift bonus close to the ground
    let phi = 1;
    const hWing = inp.hWing;
    if (hWing < span) {
      const r = (16 * (hWing > 0.3 ? hWing : 0.3)) / span;
      const r2 = r * r;
      phi = r2 / (1 + r2);
    }
    curve();
    let CL = out.CLc;
    const depth = out.stallDepth;
    CL *= 1 + geLift * (1 - phi);
    CL += _CLq * inp.qHat + _CLde * inp.de;
    const sb = inp.sb;
    if (sb > 0 && CL > 0) CL -= 0.06 * sb;
    if (inp.spoiler > 0 && _groundSpoilerCL) CL += _groundSpoilerCL * inp.spoiler;

    // drag
    const absA = alpha < 0 ? -alpha : alpha;
    const sinA = Math.sin(alpha);
    let CD = _CD0 + out._dCD0 + _CDgear * inp.gear + _CDspeedbrake * sb + _K * phi * CL * CL + _CDbeta * beta * beta;
    let fb = alpha >= 0 ? (absA - (out.alphaPeak - 2 * DEG)) / (12 * DEG) : (absA + out.alphaPeakNeg + 2 * DEG) / (12 * DEG);
    fb = fb <= 0 ? 0 : fb >= 1 ? 1 : fb * fb * (3 - 2 * fb);
    CD += 1.2 * sinA * sinA * fb;
    const mach = inp.mach;
    if (mach > mcrit) {
      const dm = mach - mcrit;
      const x = waveK * dm * dm * dm * dm;
      CD += x / (1 + x / waveMax);
    }

    // side force
    const dr = inp.dr;
    const CY = _CYb * beta + _CYdr * dr;

    // moments
    const pHat = inp.pHat;
    const rHat = inp.rHat;
    const da = inp.da;
    const Cl =
      _Clb * beta +
      _Clp * pHat * (1 - 0.8 * depth) +
      _Clr * rHat +
      _Clda * da * (1 - 0.5 * depth) +
      _Cldr * dr +
      _stallRoll * depth * Math.tanh(40 * rHat + 3 * beta);
    const Cm = _Cm0 + _Cma * sinA + _Cmq * inp.qHat + Cmad * inp.adHat + _Cmde * inp.de + out._dCm - _stallPitch * depth;
    const Cn = _Cnb * beta + _Cnp * pHat + _Cnr * rHat + _Cnda * da + _Cndr * dr;

    out.CL = CL;
    out.CD = CD;
    out.CY = CY;
    out.Cl = Cl;
    out.Cm = Cm;
    out.Cn = Cn;
  }

  /**
   * Convenience wrapper (tests, tools — not the hot loop): fills `inp` from the arguments and
   * evaluates. Returns `out`.
   */
  function compute(alpha, beta, pHat, qHat, rHat, de, da, dr, flapAngle, gear, sb, mach, hWing, groundSpoiler, adHat = 0) {
    inp.alpha = alpha;
    inp.beta = beta;
    inp.pHat = pHat;
    inp.qHat = qHat;
    inp.rHat = rHat;
    inp.adHat = adHat;
    inp.de = de;
    inp.da = da;
    inp.dr = dr;
    inp.flap = flapAngle;
    inp.gear = gear;
    inp.sb = sb;
    inp.mach = mach;
    inp.hWing = hWing;
    inp.spoiler = groundSpoiler;
    evaluate();
    return out;
  }

  setFlaps(0);
  return { inp, out, evaluate, compute, syncFlaps, setFlaps, liftCurve };
}
