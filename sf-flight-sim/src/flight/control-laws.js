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
  // lateral-acceleration budget of the nosewheel steering (× g): a nosewheel angle δ at ground
  // speed V turns the aircraft at r = V·tanδ / wheelbase, i.e. V²·tanδ / wheelbase of lateral
  // acceleration — the tricycle tips over its nose–main-wheel line at ≈ 0.6 g (C172)
  const steerLatAcc = (gear.steerLatG ?? 0.3) * G;
  // with flaps out (approach / landing) full stick commands a gentler pitch rate: a keyboard
  // flare must not balloon, and an airliner pitches at 2–4°/s near the ground, not 10°/s
  const qMaxFlaps = (A.qMaxFlaps ?? A.qMax) * DEG;
  // attitude / bank hold capture lead (s): the airframe keeps rotating for about this long after
  // the stick is released (actuator travel + short-period / roll-mode lag); the hold captures the
  // attitude it will settle at instead of dragging it back
  const tauLead = A.tauLead ?? 0.3;
  const tauRollLead = A.tauRollLead ?? A.tauP;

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
    agl: 1e3, // wheels (gear bottom at rest) above the ground under the CG (m)
    gearDown: true, // gear down and locked
    flapK: 0, // 0 = flaps up … 1 = at or beyond the first flap detent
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
    qCmd: 0, // commanded pitch rate (rad/s)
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
    lineSnapped: false, // the held line is a runway centreline
    lineCheck: 0, // s until the next runway-line lookup
    pedalIdle: 10, // s since the pedals were last used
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
    s.lineSnapped = false;
    s.lineCheck = 0;
    s.pedalIdle = 10;
    s.rollInt = 0;
    s.rollHoldPrev = 1;
    s.lastAssist = null;
  }

  /**
   * Nosewheel steering limit (deg) for a ground speed (not for the hot loop): the speed-scheduled
   * table, capped by the lateral-acceleration budget.
   */
  function maxSteer(gs) {
    const [v0, v1] = gear.steerFade;
    const t = Math.min(Math.max((gs - v0) / (v1 - v0), 0), 1);
    const k = t * t * (3 - 2 * t);
    const table = gear.steerLow + (gear.steerHigh - gear.steerLow) * k;
    const v = Math.max(gs, 1);
    return Math.min(table, Math.atan((gear.wheelbase * steerLatAcc) / (v * v)) / DEG);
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
      // attitude reference management: while the stick is deflected the reference follows the
      // attitude the airframe will settle at once the stick is released (attitude + Euler pitch
      // rate × lead), so a released pull is held where it ends instead of being dragged back
      if (io.noseOnGround) {
        s.thetaRef = io.theta;
        wHold = 0;
      } else if (io.mainsOnGround && wHold > 0.99 && io.throttle < 0.4) {
        // landing roll / rejected take-off: lower the nose gently
        s.thetaRef = Math.max(s.thetaRef - 3 * DEG * h, Math.min(io.theta, 0));
      }
      // (arithmetic outside the branches: a first-time branch in the hot loop costs a deopt)
      const thetaLead = (io.q * cosPhi - io.r * sinPhi) * tauLead;
      const thetaTarget = io.theta + (io.noseOnGround ? 0 : thetaLead);
      // (with the assist the reference follows only while the STICK is deflected: beyond 70° of
      // bank the hold pauses, and resumes the same attitude once the bank is back)
      const wTrack = assist ? Math.min(Math.max(1 - Math.abs(stick) / 0.06, 0), 1) : wHold;
      s.thetaRef += (thetaTarget - s.thetaRef) * Math.min(Math.max((1 - wTrack) * h * 12, 0), 1);
      if (assist) s.thetaRef += io.trimIn * 1.5 * DEG * h; // trim keys nudge the held attitude
      // speed protection in hold mode: never let attitude hold bleed the speed into a stall.
      // Flare law: close to the ground with the gear down it fades to a gentle 0.3°/s (the AoA
      // protection still prevents the stall) — lowering the nose there slams the aircraft down
      if (airborne) {
        const vmin = 1.2 * io.vs1g;
        let rate = Math.min(Math.max((vmin - io.ias) / vmin, 0), 0.3) * 25 * DEG; // 0 above vmin
        const flareK = Math.min(Math.max((io.agl - 10) / 20, 0), 1);
        const gentle = Math.min(rate, 0.3 * DEG);
        rate = gentle + (rate - gentle) * (io.gearDown ? flareK : 1);
        // and it trades height for speed on a moderate path, never in a dive: no steeper than
        // −8°, −3.5° with the gear down below 60 m (the AoA protection covers the rest)
        const gammaMax = (io.gearDown && io.agl < 60 ? 3.5 : 8) * DEG;
        rate *= Math.min(Math.max((io.gamma + gammaMax) / (2 * DEG), 0), 1);
        s.thetaRef -= rate * h * wHold;
        // flare protection (assist, gear down, below 30 m, stick released): the hold does not let
        // the sink rate exceed 1 m/s + 0.2 m/s per metre of height — it raises the attitude (up
        // to 4°/s, AoA- and tail-strike-protected) instead of mushing onto the runway after a
        // ballooned keyboard flare. Pilots who fly the stick, or fly without the assist, flare
        // for themselves.
        const sinkExcess = -io.vy - (1 + 0.2 * io.agl);
        const flareProt = assist && io.gearDown && io.agl < 30 ? 1 : 0;
        s.thetaRef += Math.min(Math.max(sinkExcess, 0), 2) * 2 * DEG * flareProt * h * wHold;
      }
      s.thetaRef = Math.min(Math.max(s.thetaRef, -60 * DEG), 60 * DEG);
      // full stick = qMax (gentler with flaps out), but never more than the load-factor limit
      // allows at this speed (C*-like: crisp at approach speeds, no over-g at cruise)
      const qMaxNow = qMax + (qMaxFlaps - qMax) * io.flapK;
      let qFull = Math.min(qMaxNow, ((A_nMax - 1) * G) / Vc);
      let qHoldMax = 0.5 * qMaxNow;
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
        // AoA protection (assist + FBW): stop pulling short of the stall. In the lift plane the
        // flight path rotates at g (n − cos γ cos φ) / V (alpha_dot = q − that rate); feeding it
        // forward holds the AoA at the limit in a steep turn as well as on a path curving down at
        // low speed. A pull-up's positive path rate is fed forward at 85 % (a little margin for
        // the pitch lag).
        let pathRate = (G * (io.nLoad - Math.cos(io.gamma) * cosPhi)) / Vc;
        pathRate -= 0.15 * Math.max(pathRate, 0);
        qCmd = Math.min(qCmd, pathRate + 2.0 * (alphaProt - io.alpha));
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
      io.qCmd = qCmd;
      const elev = Kff * qCmd + Kp * e;
      if (airborne || !io.noseOnGround || pulling) {
        let dT = ((pivot ? pivotKi : 1) * Kp * e * h) / A_tauI;
        // in the air the integrator is the trim: while the stick is deflected it integrates only
        // a steady tracking error, not the transient of the pull (conditional integration: no
        // wind-up that keeps the nose pitching after the release); holding an attitude it keeps
        // at least half its rate, so a persistent error (low speed, flaps) is always trimmed out
        if (airborne) {
          const ae = e < 0 ? -e : e;
          const wE = Math.min(Math.max(2 - ae / (2 * DEG), 0), 1);
          const wMin = 0.5 * wHold;
          dT *= wE > wMin ? wE : wMin;
        }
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
      const phiStop = io.phi + io.p * tauRollLead;
      if (wHold >= 1 && s.rollHoldPrev < 1) {
        // released: hold the bank the roll will stop at (bank + roll rate × roll-mode lag; wings
        // level if nearly level), within the bank limit
        s.phiRef = Math.abs(phiStop) < 7 * DEG ? 0 : Math.min(Math.max(phiStop, -A_maxBank * DEG), A_maxBank * DEG);
      }
      s.rollHoldPrev = wHold;
      s.phiRef += (io.phi - s.phiRef) * Math.min(Math.max((1 - wHold) * h * 12, 0), 1);
      if (io.onGround) s.phiRef = 0;
      let pHold = 0;
      // (not beyond 135° of bank: at the top of a loop the bank reads 180° and is left alone)
      if (wHold > 0 && Math.abs(s.phiRef) <= A_maxBank * DEG + 1e-6 && absPhi < 135 * DEG) {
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
    // speed-scheduled nosewheel limit, capped by the lateral-acceleration budget (maxSteer() inlined)
    let ts = (gs - steerV0) / (steerV1 - steerV0);
    ts = ts < 0 ? 0 : ts > 1 ? 1 : ts;
    let steerMax = (gear_steerLow + (gear_steerHigh - gear_steerLow) * ts * ts * (3 - 2 * ts)) * DEG;
    const gsB = gs > 1 ? gs : 1;
    const steerBudget = Math.atan((gear_wheelbase * steerLatAcc) / (gsB * gsB));
    if (steerBudget < steerMax) steerMax = steerBudget;
    io.steerMax = steerMax;
    if (Math.abs(io.yawIn) < 0.05) s.pedalIdle += h;
    else s.pedalIdle = 0;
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
        // capture: while yawing, the heading the turn will stop at (heading + yaw rate × lead:
        // a pedal turn off the runway is kept, not undone); otherwise the ground track when
        // rolling (a crabbed touchdown keeps rolling straight down the runway, not off its edge)
        s.headingHold = true;
        s.lineSnapped = false;
        s.lineCheck = 0;
        const psiTrack = gs > 5 ? io.trackPsi : io.psi;
        const wYaw = Math.min(Math.max((Math.abs(io.r) - 1 * DEG) / (2 * DEG), 0), 1);
        s.psiRef = wrap(psiTrack + wYaw * wrap(io.psi + io.r * 0.5 - psiTrack));
        s.lineX = io.posX;
        s.lineZ = io.posZ;
      }
      // snap to the runway centreline when rolling at take-off / landing speed along a runway
      // (within 20°), or lined up with one (within 5°) with the pedals untouched for 3 s — never
      // while the pilot is steering off it at taxi speed (looked up twice a second at most)
      if (!s.lineSnapped && io.lineProvider) {
        s.lineCheck -= h;
        const fast = gs > 25;
        if (s.lineCheck <= 0 && (fast || s.pedalIdle > 3)) {
          s.lineCheck = 0.5;
          const line = io.lineProvider(io.posX, io.posZ, s.psiRef, fast ? 20 * DEG : 5 * DEG);
          if (line) {
            s.psiRef = line.psi;
            s.lineX = line.x;
            s.lineZ = line.z;
            s.lineSnapped = true;
          }
        }
      }
      // the line itself is only steered back to at speed (crosswind drift on the take-off or
      // landing roll); at taxi speeds the hold keeps the heading
      const cross = (io.posX - s.lineX) * Math.cos(s.psiRef) + (io.posZ - s.lineZ) * Math.sin(s.psiRef);
      const kLine = Math.min(Math.max((gs - 10) / 5, 0), 1);
      const corr = kLine * Math.min(Math.max(cross * A_kCross, -A_maxCrossCorr * DEG), A_maxCrossCorr * DEG);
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
