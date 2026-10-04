// Flight control laws: direct (assist off), flight assist (rate command / attitude + bank hold,
// auto-trim, AoA/g/speed protection, yaw damper + turn coordination, runway heading/track hold on
// the ground) and the Hornet's fly-by-wire limits (always on). Gains are scheduled from the
// aircraft's own control derivatives and the current dynamic pressure, so one law flies a 1 t
// Cessna and a 65 t airliner. Zero allocations: inputs and outputs live in `io`, limits are
// written with Math.min/max (compiled inline; a helper returning a number could box it).

const DEG = Math.PI / 180;
const G = 9.80665;
const TWO_PI = 2 * Math.PI;

/** Angle wrapped to [−π, π] (tiny, inlined by the optimiser). */
const wrap = (x) => x - TWO_PI * Math.round(x / TWO_PI);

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
  // take-off rotation: full stick commands this pitch rate while the wheels roll (and blends to
  // the in-flight law over the first seconds after lift-off)
  const rotRate = (A.rotRate ?? 5) * DEG;
  // tail-strike protection: the tail's arm behind the main wheels and the clearance to keep
  // (≈ 2° of pitch short of the strike)
  const tailArm = cfg.tailArm > 0 ? cfg.tailArm : 0;
  const tailClear = tailArm * Math.sin(2 * DEG);
  const kTail = A.kTail ?? 1.5;
  // pitch loop gains while pivoting on the main wheels (× the in-flight P gain and integral rate)
  const pivotKp = A.pivotKp ?? 2;
  const pivotKi = A.pivotKi ?? 3;
  const steerV0 = gear.steerFade[0];
  const steerV1 = gear.steerFade[1];

  // config values used per substep, as closure constants (the configs differ in shape between
  // aircraft: polymorphic loads of numbers from them could box)
  const A_alphaMargin = A.alphaMargin;
  const A_kBeta = A.kBeta;
  const A_kCross = A.kCross;
  const A_kPhi = A.kPhi;
  const A_kPsi = A.kPsi;
  const A_kR = A.kR;
  const A_kTheta = A.kTheta;
  const A_maxBank = A.maxBank;
  const A_maxCrossCorr = A.maxCrossCorr;
  const A_maxPitch = A.maxPitch;
  const A_maxPitchDown = A.maxPitchDown;
  const A_nMax = A.nMax;
  const A_nMin = A.nMin;
  const A_qbarMin = A.qbarMin;
  const A_tauI = A.tauI;
  const A_tauP = A.tauP;
  const A_tauQ = A.tauQ;
  const A_vMin = A.vMin;
  const A_yawAuthority = A.yawAuthority;
  const a_CLa = a.CLa;
  const a_Clda = a.Clda;
  const a_Clp = a.Clp;
  const a_Cma = a.Cma;
  const a_Cmde = a.Cmde;
  const a_Cmq = a.Cmq;
  const a_Cmad = a.Cmad ?? 0;
  const a_Cndr = a.Cndr;
  const I_pitch = I.pitch;
  const I_roll = I.roll;
  const I_yaw = I.yaw;
  const gear_steerHigh = gear.steerHigh;
  const gear_steerLow = gear.steerLow;
  const gear_wheelbase = gear.wheelbase;
  const trimRate = cfg.surfaces.trimRate;
  const takeoffTrim = cfg.takeoffTrim ?? 0;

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
    vy: 0, // CG vertical speed (m/s, world)
    airTime: 0, // s since the last ground contact (0 on the ground)
    tailAGL: 1e3, // tail hard point height above the ground (m)
    // in/out
    h: 1 / 240, // step length (s)
    trim: 0,
    // outputs
    elevator: 0,
    aileron: 0,
    rudder: 0,
    steer: 0,
    steerAngle: 0, // nosewheel angle (rad)
    steerMax: 0, // speed-scheduled nosewheel limit (rad)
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

  /** Nosewheel steering limit (deg) for a ground speed (speed-scheduled; not for the hot loop). */
  function maxSteer(gs) {
    const [v0, v1] = gear.steerFade;
    const t = Math.min(Math.max((gs - v0) / (v1 - v0), 0), 1);
    const k = t * t * (3 - 2 * t);
    return gear.steerLow + (gear.steerHigh - gear.steerLow) * k;
  }

  function update() {
    const h = io.h;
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
    const qbarEff = Math.max(io.qbar, A_qbarMin);
    const Vc = Math.max(io.V, A_vMin);
    const cosPhi = Math.cos(io.phi);
    const sinPhi = Math.sin(io.phi);
    const absPhi = Math.abs(io.phi);
    const alphaProt = io.alphaPeak - A_alphaMargin * DEG;

    // ------------------------------------------------------------------ pitch
    const lawPitch = assist || fbw;
    if (lawPitch) {
      const stick = io.pitchIn;
      const holdOK = assist && absPhi < 70 * DEG;
      let wHold = holdOK ? Math.min(Math.max(1 - Math.abs(stick) / 0.06, 0), 1) : 0;
      // attitude reference management
      if (io.noseOnGround) {
        s.thetaRef = io.theta;
        wHold = 0;
      } else if (io.mainsOnGround && wHold > 0.99 && io.throttle < 0.4) {
        // landing roll / rejected take-off: lower the nose gently
        s.thetaRef = Math.max(s.thetaRef - 3 * DEG * h, Math.min(io.theta, 0));
      }
      s.thetaRef += (io.theta - s.thetaRef) * Math.min(Math.max((1 - wHold) * h * 12, 0), 1);
      if (assist) s.thetaRef += io.trimIn * 1.5 * DEG * h; // trim keys nudge the held attitude
      // speed protection in hold mode: never let attitude hold bleed the speed into a stall
      if (airborne && wHold > 0) {
        const vmin = 1.2 * io.vs1g;
        if (io.ias < vmin) s.thetaRef -= Math.min(Math.max((vmin - io.ias) / vmin, 0), 0.3) * 25 * DEG * h * wHold;
      }
      s.thetaRef = Math.min(Math.max(s.thetaRef, -60 * DEG), 60 * DEG);
      // full stick = qMax, but never more than the load-factor limit allows at this speed
      // (C*-like: crisp at approach speeds, no over-g at cruise)
      let qFull = Math.min(qMax, ((A_nMax - 1) * G) / Vc);
      let qHoldMax = 0.5 * qMax;
      // take-off rotation: on the wheels the stick commands a type-specific rotation rate (a 737
      // rotates at 2–3°/s and lifts off 3–4 s after Vr, not in one second); the in-flight law
      // blends back in between 1 and 3 s after lift-off
      const rotBlend = io.onGround ? 0 : Math.min(Math.max((io.airTime - 1) / 2, 0), 1);
      if (rotBlend < 1) {
        if (qFull > rotRate) qFull = rotRate + (qFull - rotRate) * rotBlend;
        if (qHoldMax > rotRate) qHoldMax = rotRate + (qHoldMax - rotRate) * rotBlend;
      }
      let thetaDot = 0;
      if (wHold > 0) thetaDot = wHold * Math.min(Math.max(A_kTheta * (s.thetaRef - io.theta), -qHoldMax), qHoldMax);
      let qCmd = stick * qFull + thetaDot * cosPhi;
      if (airborne && holdOK) qCmd += ((G * sinPhi * sinPhi) / Math.max(cosPhi, 0.34) / Vc) * Math.cos(io.theta);
      if (airborne) {
        // attitude envelope (assist only; the Hornet's FBW has none): an airliner-style pitch
        // limit keeps a held-back stick from zooming the aircraft into a ballistic, low-energy
        // arc where nothing can hold the AoA any more
        if (assist && A_maxPitch) {
          const lim = A_maxPitch * DEG;
          if (io.theta > lim - 5 * DEG) qCmd = Math.min(qCmd, A_kTheta * (lim - io.theta));
          const limDn = -(A_maxPitchDown ?? 30) * DEG;
          if (io.theta < limDn + 5 * DEG) qCmd = Math.max(qCmd, A_kTheta * (limDn - io.theta));
        }
        // AoA protection (assist + FBW): stop pulling short of the stall. The flight path itself
        // rotates at gammaDot = g (n cos phi - cos gamma) / V; feeding that forward holds the AoA
        // even while the path is curving down at low speed (alpha_dot = q - gammaDot).
        const gammaDot = (G * (io.nLoad * cosPhi - Math.cos(io.gamma))) / Vc;
        qCmd = Math.min(qCmd, Math.min(gammaDot, 0) + 2.0 * (alphaProt - io.alpha));
        // load-factor protection
        if (io.nLoad > A_nMax) qCmd = Math.min(qCmd, -(io.nLoad - A_nMax) * 0.15);
        if (io.nLoad < A_nMin) qCmd = Math.max(qCmd, (A_nMin - io.nLoad) * 0.15);
      }
      // tail-strike protection (assist + FBW), on the runway and close to it: pitching up at q
      // lowers the tail at ≈ q·tailArm, climbing raises it — never let it reach the ground
      if (tailArm > 0 && io.tailAGL < 2 * tailArm) {
        const qTail = ((io.vy > 0 ? io.vy : 0) + kTail * (io.tailAGL - tailClear)) / tailArm;
        if (qCmd > qTail) qCmd = qTail;
      }
      // inner pitch-rate loop: model-based feed-forward + PI (the integrator IS the trim)
      const Mde = (qbarEff * S * c * a_Cmde) / I_pitch;
      // pivoting on the main wheels the airframe is statically UNSTABLE in pitch (every degree of
      // rotation adds lift, which unloads the mains behind the CG and with them their nose-down
      // moment): a stiffer, faster-integrating loop holds the rotation rate
      // (also while the stick is pulled with the nosewheel still loaded: the integrator then
      // builds the back pressure that lifts the nose)
      const pulling = io.noseOnGround && stick > 0.02;
      const pivot = io.mainsOnGround && (!io.noseOnGround || pulling);
      const Kp = (pivot ? pivotKp : 1) / (Mde * A_tauQ);
      // feed-forward: pitch damping + the AoA a curving flight path builds up (steady pull-up).
      // Pivoting on the main wheels the path does not curve, so only the damping term applies
      // (with the AoA term the rotation overshoots its commanded rate by half).
      // (on the wheels the AoA changes with the pitch, so the alpha-dot damping adds to Cmq)
      const Kff = io.mainsOnGround
        ? -(((a_Cmq + a_Cmad) * c) / (2 * Vc)) / a_Cmde
        : -((a_Cmq * c) / (2 * Vc) + (a_Cma * m * Vc) / (qbarEff * S * a_CLa)) / a_Cmde;
      const e = qCmd - io.q;
      const elev = Kff * qCmd + Kp * e;
      if (airborne || !io.noseOnGround || pulling) {
        let dT = ((pivot ? pivotKi : 1) * Kp * e * h) / A_tauI;
        if (dT > 0 && io.alpha > alphaProt - 1 * DEG) dT = 0; // never trim into a stall
        if ((dT > 0 && elev > 1) || (dT < 0 && elev < -1)) dT *= 0.2; // anti-windup
        io.trim = Math.min(Math.max(io.trim + dT, -1), 1);
      } else {
        // rolling on all wheels: the auto-trim resets toward take-off trim (ready for the next
        // take-off or a touch-and-go, never left full nose-up after a flare)
        const t0 = takeoffTrim;
        io.trim += Math.min(Math.max(t0 - io.trim, -0.15 * h), 0.15 * h);
      }
      io.elevator = Math.min(Math.max(elev, -1), 1);
      io.mode = assist ? 'assist' : 'fbw';
    } else {
      io.elevator = Math.min(Math.max(io.pitchIn, -1), 1);
      io.trim = Math.min(Math.max(io.trim + io.trimIn * trimRate * h, -1), 1);
      io.mode = 'direct';
    }

    // ------------------------------------------------------------------ roll
    if (assist || fbw) {
      const Lda = (qbarEff * S * b * a_Clda) / I_roll;
      const Lp = (qbarEff * S * b * a_Clp * (b / (2 * Vc))) / I_roll; // < 0
      const pAch = -Lda / Lp;
      const pMax = Math.min(pMaxCfg, 0.85 * pAch);
      const stick = io.rollIn;
      let wHold = assist ? Math.min(Math.max(1 - Math.abs(stick) / 0.06, 0), 1) : 0;
      if (wHold >= 1 && s.rollHoldPrev < 1) {
        // released: hold this bank (wings level if nearly level), within the bank limit
        s.phiRef = Math.abs(io.phi) < 7 * DEG ? 0 : Math.min(Math.max(io.phi, -A_maxBank * DEG), A_maxBank * DEG);
      }
      s.rollHoldPrev = wHold;
      s.phiRef += (io.phi - s.phiRef) * Math.min(Math.max((1 - wHold) * h * 12, 0), 1);
      if (io.onGround) s.phiRef = 0;
      let pHold = 0;
      if (wHold > 0 && Math.abs(s.phiRef) <= A_maxBank * DEG + 1e-6 && absPhi < 100 * DEG) {
        pHold = Math.min(Math.max(A_kPhi * wrap(s.phiRef - io.phi), -0.5 * pMax), 0.5 * pMax);
      }
      const pCmd = stick * pMax + wHold * pHold;
      const e = pCmd - io.p;
      const Kp = 1 / (Lda * A_tauP);
      if (airborne) s.rollInt = Math.min(Math.max(s.rollInt + (Kp / 1.5) * e * h, -0.4), 0.4);
      else s.rollInt *= 1 - Math.min(1, 2 * h);
      io.aileron = Math.min(Math.max(pCmd / pAch + Kp * e + s.rollInt, -1), 1);
    } else {
      io.aileron = Math.min(Math.max(io.rollIn, -1), 1);
    }

    // ------------------------------------------------------------------ yaw + steering
    const Ndr = (qbarEff * S * b * a_Cndr) / I_yaw;
    const gs = io.groundSpeed;
    // speed-scheduled nosewheel limit (maxSteer() inlined)
    let ts = (gs - steerV0) / (steerV1 - steerV0);
    ts = ts < 0 ? 0 : ts > 1 ? 1 : ts;
    const steerMax = (gear_steerLow + (gear_steerHigh - gear_steerLow) * ts * ts * (3 - 2 * ts)) * DEG;
    io.steerMax = steerMax;
    if (airborne) {
      s.headingHold = false;
      if (assist || fbw) {
        const rCoord = (G * sinPhi * Math.cos(io.theta)) / Vc;
        const yawAcc = A_kBeta * io.beta + A_kR * (rCoord - io.r);
        const yd = Math.min(Math.max(yawAcc / Ndr, -A_yawAuthority), A_yawAuthority);
        io.rudder = Math.min(Math.max(io.yawIn + yd, -1), 1);
      } else {
        io.rudder = Math.min(Math.max(io.yawIn, -1), 1);
      }
      io.steer = Math.min(Math.max(io.yawIn, -1), 1);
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
      const corr = gs > 2 ? Math.min(Math.max(cross * A_kCross, -A_maxCrossCorr * DEG), A_maxCrossCorr * DEG) : 0;
      const ePsi = wrap(s.psiRef - corr - io.psi);
      const rDes = Math.min(Math.max(A_kPsi * ePsi, -0.25), 0.25);
      const steerAngle = Math.atan((rDes * gear_wheelbase) / Math.max(gs, 2)) + 0.6 * (rDes - io.r);
      io.steer = Math.min(Math.max(steerAngle / steerMax, -1), 1);
      const yawAcc = 2.5 * (rDes - io.r);
      io.rudder = Math.min(Math.max(yawAcc / Ndr, -1), 1);
    } else {
      s.headingHold = false;
      io.steer = Math.min(Math.max(io.yawIn, -1), 1);
      io.rudder = Math.min(Math.max(io.yawIn, -1), 1);
    }
    io.steerAngle = io.steer * steerMax;
    io.thetaRef = s.thetaRef;
    io.phiRef = s.phiRef;
    io.headingHold = s.headingHold;
  }

  return { io, reset, update, maxSteer };
}
