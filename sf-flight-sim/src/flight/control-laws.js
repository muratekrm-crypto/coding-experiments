// Flight control laws: direct (assist off), flight assist (rate command / attitude + bank hold,
// auto-trim, AoA/g/speed protection, yaw damper + turn coordination, runway heading/track hold on
// the ground) and the Hornet's fly-by-wire limits (always on). Gains are scheduled from the
// aircraft's own control derivatives and the current dynamic pressure, so one law flies a 1 t
// Cessna and a 65 t airliner. Zero allocations.

const DEG = Math.PI / 180;
const G = 9.80665;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
};

/**
 * Creates the control-law state machine for one aircraft.
 * The caller fills `io` (inputs) every substep and reads the surface commands back from it.
 */
export function createControlLaws(cfg) {
  const A = cfg.assist;
  const a = cfg.aero;
  const S = cfg.wingArea;
  const b = cfg.wingspan;
  const c = cfg.chord;
  const m = cfg.mass;
  const I = cfg.inertia;
  const gear = cfg.gear;
  const fbw = !!cfg.fbw;
  const qMax = A.qMax * DEG;
  const pMaxCfg = A.pMax * DEG;

  const io = {
    // inputs
    pitchIn: 0,
    rollIn: 0,
    yawIn: 0,
    trimIn: 0,
    assist: true,
    theta: 0,
    phi: 0,
    psi: 0,
    p: 0,
    q: 0,
    r: 0,
    alpha: 0,
    beta: 0,
    V: 0,
    gamma: 0, // flight-path angle (rad)
    ias: 0,
    qbar: 0,
    onGround: false,
    mainsOnGround: false,
    noseOnGround: false,
    throttle: 0,
    groundSpeed: 0,
    trackPsi: 0, // ground track (rad, heading convention)
    /** optional (x, z, psi) => {psi, x, z} | null: runway centreline to hold on the ground */
    lineProvider: null,
    posX: 0,
    posZ: 0,
    alphaPeak: 0.3,
    vs1g: 30,
    nLoad: 1,
    // in/out
    trim: 0,
    // outputs
    elevator: 0,
    aileron: 0,
    rudder: 0,
    steer: 0,
    // diagnostics
    mode: 'direct',
    thetaRef: 0,
    phiRef: 0,
    headingHold: false,
  };

  const s = {
    thetaRef: 0,
    phiRef: 0,
    psiRef: 0,
    lineX: 0,
    lineZ: 0,
    headingHold: false,
    rollInt: 0,
    rollHoldPrev: 1,
    lastAssist: null,
  };

  function reset(theta, phi, psi, x, z) {
    s.thetaRef = theta;
    s.phiRef = Math.abs(phi) < 7 * DEG ? 0 : phi;
    s.psiRef = psi;
    s.lineX = x;
    s.lineZ = z;
    s.headingHold = false;
    s.rollInt = 0;
    s.rollHoldPrev = 1;
    s.lastAssist = null;
  }

  /** Nosewheel steering limit (deg) for a ground speed (speed-scheduled). */
  function maxSteer(gs) {
    const [v0, v1] = gear.steerFade;
    const t = clamp((gs - v0) / (v1 - v0), 0, 1);
    const k = t * t * (3 - 2 * t);
    return gear.steerLow + (gear.steerHigh - gear.steerLow) * k;
  }

  function update(h) {
    const assist = io.assist;
    if (s.lastAssist !== assist) {
      // bumpless switch: capture the current attitude
      s.thetaRef = io.theta;
      s.phiRef = io.phi;
      s.rollInt = 0;
      s.headingHold = false;
      s.lastAssist = assist;
    }
    const airborne = !io.onGround;
    const qbarEff = Math.max(io.qbar, A.qbarMin);
    const Vc = Math.max(io.V, A.vMin);
    const cosPhi = Math.cos(io.phi);
    const sinPhi = Math.sin(io.phi);
    const absPhi = Math.abs(io.phi);
    const alphaProt = io.alphaPeak - A.alphaMargin * DEG;

    // ------------------------------------------------------------------ pitch
    const lawPitch = assist || fbw;
    if (lawPitch) {
      const stick = io.pitchIn;
      const holdOK = assist && absPhi < 70 * DEG;
      let wHold = holdOK ? clamp(1 - Math.abs(stick) / 0.06, 0, 1) : 0;
      // attitude reference management
      if (io.noseOnGround) {
        s.thetaRef = io.theta;
        wHold = 0;
      } else if (io.mainsOnGround && wHold > 0.99 && io.throttle < 0.4) {
        // landing roll / rejected take-off: lower the nose gently
        s.thetaRef = Math.max(s.thetaRef - 3 * DEG * h, Math.min(io.theta, 0));
      }
      s.thetaRef += (io.theta - s.thetaRef) * clamp((1 - wHold) * h * 12, 0, 1);
      if (assist) s.thetaRef += io.trimIn * 1.5 * DEG * h; // trim keys nudge the held attitude
      // speed protection in hold mode: never let attitude hold bleed the speed into a stall
      if (airborne && wHold > 0) {
        const vmin = 1.2 * io.vs1g;
        if (io.ias < vmin) s.thetaRef -= clamp((vmin - io.ias) / vmin, 0, 0.3) * 25 * DEG * h * wHold;
      }
      s.thetaRef = clamp(s.thetaRef, -60 * DEG, 60 * DEG);
      let thetaDot = 0;
      if (wHold > 0) thetaDot = wHold * clamp(A.kTheta * (s.thetaRef - io.theta), -0.5 * qMax, 0.5 * qMax);
      // full stick = qMax, but never more than the load-factor limit allows at this speed
      // (C*-like: crisp at approach speeds, no over-g at cruise)
      const qFull = Math.min(qMax, ((A.nMax - 1) * G) / Vc);
      let qCmd = stick * qFull + thetaDot * cosPhi;
      if (airborne && holdOK) qCmd += ((G * sinPhi * sinPhi) / Math.max(cosPhi, 0.34) / Vc) * Math.cos(io.theta);
      if (airborne) {
        // attitude envelope (assist only; the Hornet's FBW has none): an airliner-style pitch
        // limit keeps a held-back stick from zooming the aircraft into a ballistic, low-energy
        // arc where nothing can hold the AoA any more
        if (assist && A.maxPitch) {
          const lim = A.maxPitch * DEG;
          if (io.theta > lim - 5 * DEG) qCmd = Math.min(qCmd, A.kTheta * (lim - io.theta));
          const limDn = -(A.maxPitchDown ?? 30) * DEG;
          if (io.theta < limDn + 5 * DEG) qCmd = Math.max(qCmd, A.kTheta * (limDn - io.theta));
        }
        // AoA protection (assist + FBW): stop pulling short of the stall. The flight path itself
        // rotates at gammaDot = g (n cos phi - cos gamma) / V; feeding that forward holds the AoA
        // even while the path is curving down at low speed (alpha_dot = q - gammaDot).
        const gammaDot = (G * (io.nLoad * cosPhi - Math.cos(io.gamma))) / Vc;
        qCmd = Math.min(qCmd, Math.min(gammaDot, 0) + 2.0 * (alphaProt - io.alpha));
        // load-factor protection
        if (io.nLoad > A.nMax) qCmd = Math.min(qCmd, -(io.nLoad - A.nMax) * 0.15);
        if (io.nLoad < A.nMin) qCmd = Math.max(qCmd, (A.nMin - io.nLoad) * 0.15);
      }
      // inner pitch-rate loop: model-based feed-forward + PI (the integrator IS the trim)
      const Mde = (qbarEff * S * c * a.Cmde) / I.pitch;
      const Kp = 1 / (Mde * A.tauQ);
      const Kff = -((a.Cmq * c) / (2 * Vc) + (a.Cma * m * Vc) / (qbarEff * S * a.CLa)) / a.Cmde;
      const e = qCmd - io.q;
      const elev = Kff * qCmd + Kp * e;
      if (airborne || !io.noseOnGround) {
        let dT = (Kp / A.tauI) * e * h;
        if (dT > 0 && io.alpha > alphaProt - 1 * DEG) dT = 0; // never trim into a stall
        if ((dT > 0 && elev > 1) || (dT < 0 && elev < -1)) dT *= 0.2; // anti-windup
        io.trim = clamp(io.trim + dT, -1, 1);
      } else {
        // rolling on all wheels: the auto-trim resets toward take-off trim (ready for the next
        // take-off or a touch-and-go, never left full nose-up after a flare)
        const t0 = cfg.takeoffTrim ?? 0;
        io.trim += clamp(t0 - io.trim, -0.15 * h, 0.15 * h);
      }
      io.elevator = clamp(elev, -1, 1);
      io.mode = assist ? 'assist' : 'fbw';
    } else {
      io.elevator = clamp(io.pitchIn, -1, 1);
      io.trim = clamp(io.trim + io.trimIn * cfg.surfaces.trimRate * h, -1, 1);
      io.mode = 'direct';
    }

    // ------------------------------------------------------------------ roll
    if (assist || fbw) {
      const Lda = (qbarEff * S * b * a.Clda) / I.roll;
      const Lp = (qbarEff * S * b * a.Clp * (b / (2 * Vc))) / I.roll; // < 0
      const pAch = -Lda / Lp;
      const pMax = Math.min(pMaxCfg, 0.85 * pAch);
      const stick = io.rollIn;
      let wHold = assist ? clamp(1 - Math.abs(stick) / 0.06, 0, 1) : 0;
      if (wHold >= 1 && s.rollHoldPrev < 1) {
        // released: hold this bank (wings level if nearly level), within the bank limit
        s.phiRef = Math.abs(io.phi) < 7 * DEG ? 0 : clamp(io.phi, -A.maxBank * DEG, A.maxBank * DEG);
      }
      s.rollHoldPrev = wHold;
      s.phiRef += (io.phi - s.phiRef) * clamp((1 - wHold) * h * 12, 0, 1);
      if (io.onGround) s.phiRef = 0;
      let pHold = 0;
      if (wHold > 0 && Math.abs(s.phiRef) <= A.maxBank * DEG + 1e-6 && absPhi < 100 * DEG) {
        pHold = clamp(A.kPhi * wrapPi(s.phiRef - io.phi), -0.5 * pMax, 0.5 * pMax);
      }
      const pCmd = stick * pMax + wHold * pHold;
      const e = pCmd - io.p;
      const Kp = 1 / (Lda * A.tauP);
      if (airborne) s.rollInt = clamp(s.rollInt + (Kp / 1.5) * e * h, -0.4, 0.4);
      else s.rollInt *= 1 - Math.min(1, 2 * h);
      io.aileron = clamp(pCmd / pAch + Kp * e + s.rollInt, -1, 1);
    } else {
      io.aileron = clamp(io.rollIn, -1, 1);
    }

    // ------------------------------------------------------------------ yaw + steering
    const Ndr = (qbarEff * S * b * a.Cndr) / I.yaw;
    const gs = io.groundSpeed;
    const steerMax = maxSteer(gs) * DEG;
    if (airborne) {
      s.headingHold = false;
      if (assist || fbw) {
        const rCoord = (G * sinPhi * Math.cos(io.theta)) / Vc;
        const yawAcc = A.kBeta * io.beta + A.kR * (rCoord - io.r);
        const yd = clamp(yawAcc / Ndr, -A.yawAuthority, A.yawAuthority);
        io.rudder = clamp(io.yawIn + yd, -1, 1);
      } else {
        io.rudder = clamp(io.yawIn, -1, 1);
      }
      io.steer = clamp(io.yawIn, -1, 1);
    } else if (assist && Math.abs(io.yawIn) < 0.05) {
      // runway heading hold: keep the heading (and the line) captured when the pedals were released
      if (!s.headingHold) {
        // capture: the ground track when rolling (a crabbed touchdown keeps rolling straight down
        // the runway, not off its edge), snapped to the runway centreline when aligned with one
        s.headingHold = true;
        s.psiRef = gs > 5 ? io.trackPsi : io.psi;
        s.lineX = io.posX;
        s.lineZ = io.posZ;
        const line = io.lineProvider ? io.lineProvider(io.posX, io.posZ, s.psiRef) : null;
        if (line) {
          s.psiRef = line.psi;
          s.lineX = line.x;
          s.lineZ = line.z;
        }
      }
      const cross = (io.posX - s.lineX) * Math.cos(s.psiRef) + (io.posZ - s.lineZ) * Math.sin(s.psiRef);
      const corr = gs > 2 ? clamp(cross * A.kCross, -A.maxCrossCorr * DEG, A.maxCrossCorr * DEG) : 0;
      const ePsi = wrapPi(s.psiRef - corr - io.psi);
      const rDes = clamp(A.kPsi * ePsi, -0.25, 0.25);
      const steerAngle = Math.atan((rDes * gear.wheelbase) / Math.max(gs, 2)) + 0.6 * (rDes - io.r);
      io.steer = clamp(steerAngle / steerMax, -1, 1);
      const yawAcc = 2.5 * (rDes - io.r);
      io.rudder = clamp(yawAcc / Ndr, -1, 1);
    } else {
      s.headingHold = false;
      io.steer = clamp(io.yawIn, -1, 1);
      io.rudder = clamp(io.yawIn, -1, 1);
    }
    io.steerAngle = io.steer * steerMax;
    io.thetaRef = s.thetaRef;
    io.phiRef = s.phiRef;
    io.headingHold = s.headingHold;
  }

  return { io, reset, update, maxSteer };
}
