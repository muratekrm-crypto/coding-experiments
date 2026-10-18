// Flight control laws: direct (assist off), flight assist (rate command / attitude + bank hold,
// auto-trim, AoA/g/speed protection, yaw damper + turn coordination, landing flare law, runway
// heading/track hold on the ground) and the Hornet's fly-by-wire limits (always on). Gains are
// scheduled from the aircraft's own control derivatives and the current dynamic pressure, so one
// law flies a 1 t Cessna and a 65 t airliner. Zero allocations: inputs and outputs live in `io`, limits are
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
  // bank hold capture lead (s): the airframe keeps rolling for about this long after the stick is
  // released (aileron travel + roll-mode lag); the hold captures the bank it will settle at
  // instead of dragging it back
  const tauRollLead = A.tauRollLead ?? A.tauP;
  // pitch-rate loop prediction horizon (s): the loop acts on the rate expected this far ahead
  // (rate + pitch acceleration × horizon), so a slow, rate-limited elevator is taken off before
  // the pitch rate overshoots — a released keyboard pull stops instead of coasting on
  const tauD = A.tauD ?? 0;
  // landing flare law (assist): zone height, flare profile (time constant, touchdown sink), settle
  // profile (float sink near the ground, float height, time constant, cap), hold-off (touchdown
  // attitude, height), landing attitude cap — see the pitch law below
  const flareH = A.flareHeight ?? 15;
  const flareTau = A.flareTau ?? 2.5;
  const flareTd = A.flareTd ?? 0.8;
  const flareFloat = A.flareFloat ?? 0.5 * flareTd;
  const flareFloatH = A.flareFloatH ?? 0;
  const flareCeilTau = A.flareCeilTau ?? 4;
  const flareSettle = A.flareSettle ?? 2.5;
  const flareAtt = (A.flareAttitude ?? 0) * DEG;
  const flareHoldH = A.flareHoldH ?? 2;
  const flarePitch = (A.flarePitch ?? 10) * DEG;
  // … raised to 2° short of the tail strike when the sink runs ahead of the flare profile (the
  // tail-strike protection still guards the tail close to the runway)
  const flarePitchMax = Math.max(flarePitch, ((cfg.tailStrikeDeg ?? 90) - 2) * DEG);
  const flarePred = A.flarePred ?? 0.8; // × path lag: height prediction horizon of the profile
  const flareZeta = A.flareZeta ?? 0.8; // damping of the flight-path loop
  const flareGain = A.flareGain ?? 1; // flight-path loop gain (1/s)
  // approach band above the zone (× flareHeight above the runway): on final to a runway end the
  // law arms this high (plus half the flare height, so a flare started just above the band is
  // caught too) — only to protect there: no balloon, never a forced sink under a held stick
  const flarePreH = (A.flarePre ?? 2) * flareH;
  const flareArmH = flarePreH + 0.5 * flareH;
  // the time the flare profile takes from the zone top (s): the speed it bleeds at idle is the
  // energy the approach band has to keep (see the pitch law)
  const tFlZone = flareTau * Math.log(1 + flareH / (flareTd * flareTau));
  // … and the speed the released stick keeps through the band at idle: a little above the
  // approach speed (IAS, m/s; see the pitch law)
  const vKeepRef = ((cfg.vSpeeds?.vref ?? 0) + 6) * 0.514444;
  // the released stick keeps at least this descent through the band (tan of the path angle over
  // the ground: the glide path): a flare started early resumes the approach instead of floating
  // level and bleeding the speed the real flare needs
  const tanBand = Math.tan((A.flareBandPath ?? 2.5) * DEG);
  // landing plausibility: the law may force a sink (the settle profile, the released stick's
  // sink-rate hold, the landing attitude cap) only where that ends on the runway — over the
  // pavement, or on a path of at least ≈ 2° to the touchdown zone (landTdz m past the threshold)
  // of the runway end being approached. Lower than that (a dragged-in final over the Bay, a low
  // pass over the approach lights) it is not a landing yet: the law then constrains nothing but a
  // push toward the surface (the flare profile)
  const landTdz = A.landTdz ?? 120;
  const tanLand0 = Math.tan((A.landPath0 ?? 1.5) * DEG);
  const tanLandW = Math.tan((A.landPath1 ?? 2.5) * DEG) - tanLand0;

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
    paved: false, // runway pavement under the CG (the landing flare law may force a sink there)
    approach: false, // aligned with a runway end, on its final-approach funnel or over it (the flare law's site)
    rwyOk: false, // a runway end is being approached (the fields below are valid)
    rwyAlong: 0, // distance past its threshold (m, < 0 before it)
    rwyHgt: 0, // wheels (gear bottom at rest) above its pavement (m)
    accAir: 0, // aero + thrust acceleration along the air path (m/s², no gravity): < 0 = the aircraft would slow down flying level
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
    flare: 0, // flare law weight (0 = off … 1 = holding the sink-rate reference)
    vyRef: 0, // flare law: sink-rate reference (m/s)
    vyFloor: 0, // flare law: flare profile (most sink allowed, m/s)
    vyCeil: 0, // flare law: settle profile (least sink allowed, m/s)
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
    qPrev: 0,
    qDot: 0, // filtered pitch acceleration (rad/s²)
    pitchStop: 0, // s left of the post-release pitch stop (rate command 0 before the attitude is captured)
    flareArmed: false, // descending through the flare zone in the landing configuration
    flareT: 0, // s since the flare law armed
    vyRef: 0, // flare law: held vertical speed (m/s)
    vyRefDot: 0, // its rate of change (m/s², filtered): feed-forward of the profile
    vPrev: 0, // airspeed of the previous step (m/s)
    vyCeilPrev: 0, // settle profile of the previous step (m/s)
    ceilRate: 0, // its rate (m/s², filtered)
    vDot: 0, // airspeed rate (m/s², filtered)
    tdTheta: 0, // pitch attitude at the last touchdown (rad)
    accF: 0, // io.accAir, filtered (m/s²)
    kHeld: 0, // weight of the energy floor under a held stick (rate limited)
    pullT: 0, // s the stick has been held aft, level, on sustainable power while armed (a low pass)
    rudInt: 0, // ground heading hold: integral rudder trim (rudder units)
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
    s.qPrev = 0;
    s.qDot = 0;
    s.pitchStop = 0;
    s.flareArmed = false;
    s.flareT = 0;
    s.vyRef = 0;
    s.vyRefDot = 0;
    s.vPrev = 0;
    s.vDot = 0;
    s.vyCeilPrev = 0;
    s.ceilRate = 0;
    s.tdTheta = theta;
    s.accF = 0;
    s.kHeld = 0;
    s.pullT = 0;
    s.rudInt = 0;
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
    // pitch acceleration (filtered finite difference of the body pitch rate)
    s.qDot += ((io.q - s.qPrev) / h - s.qDot) * 0.25;
    s.qPrev = io.q;

    // ------------------------------------------------------------------ pitch
    const lawPitch = assist || fbw;
    if (lawPitch) {
      const stick = io.pitchIn;
      const holdOK = assist && absPhi < 70 * DEG;
      let wHold = holdOK ? Math.min(Math.max(1 - Math.abs(stick) / 0.06, 0), 1) : 0;
      // attitude reference management (rate command, attitude hold): while the stick is deflected
      // the reference follows the attitude; once it is released the law first stops the rotation
      // (pitch-rate command 0, the reference still following) and captures the attitude where the
      // rotation has stopped — a released pull neither coasts on nor is dragged back
      if (io.noseOnGround) {
        s.thetaRef = io.theta;
        wHold = 0;
      } else if (io.mainsOnGround && wHold > 0.99 && io.throttle < 0.4) {
        // landing roll / rejected take-off: lower the nose gently
        s.thetaRef = Math.max(s.thetaRef - 3 * DEG * h, Math.min(io.theta, 0));
      }
      // (arithmetic outside the branches: a first-time branch in the hot loop costs a deopt)
      const thetaRate = io.q * cosPhi - io.r * sinPhi; // Euler pitch rate
      // (with the assist the reference follows only while the STICK is deflected: beyond 70° of
      // bank the hold pauses, and resumes the same attitude once the bank is back)
      const wTrack = assist ? Math.min(Math.max(1 - Math.abs(stick) / 0.06, 0), 1) : wHold;
      s.thetaRef += (io.theta - s.thetaRef) * Math.min(Math.max((1 - wTrack) * h * 12, 0), 1);
      if (wTrack < 1 || !airborne) s.pitchStop = airborne ? 1.5 : 0;
      else if (s.pitchStop > 0) {
        // released: stop the rotation (at most 1.5 s), then hold the attitude it stopped at
        s.pitchStop = (thetaRate < 0 ? -thetaRate : thetaRate) < 0.3 * DEG ? 0 : s.pitchStop - h;
        s.thetaRef = io.theta;
      }
      if (assist) s.thetaRef += io.trimIn * 1.5 * DEG * h; // trim keys nudge the held attitude
      // low-speed AoA cap (released stick, below ≈ 1.2 Vs, above the flare zone with the gear down):
      // weight of the bound applied with the AoA protection below
      const kSP = airborne && assist ? wHold * Math.min(Math.max((1.2 * io.vs1g - io.ias) / (0.05 * io.vs1g), 0), 1) * (io.gearDown ? Math.min(Math.max((io.agl - 0.5 * flareH) / (0.5 * flareH), 0), 1) : 1) : 0;
      // speed protection in hold mode: never let attitude hold bleed the speed into a stall —
      // fully effective down to the flare zone (a flare started too high must not leave the
      // aircraft hanging nose-high at idle). Inside the zone with the gear down it fades to a
      // gentle 0.3°/s by half the zone height (the flare law and the AoA protection take over
      // there — lowering the nose close to the runway slams the aircraft down)
      if (airborne) {
        const vmin = 1.2 * io.vs1g;
        let rate = Math.min(Math.max((vmin - io.ias) / vmin, 0), 0.3) * 25 * DEG; // 0 above vmin
        const fadeK = Math.min(Math.max((io.agl - 0.5 * flareH) / (0.5 * flareH), 0), 1);
        const gentle = Math.min(rate, 0.3 * DEG);
        rate = gentle + (rate - gentle) * (io.gearDown ? fadeK : 1);
        // and it trades height for speed on a moderate path, never in a dive: no steeper than
        // −8°; with the gear down −5° below 60 m and −3.5° in the flare zone (the AoA protection
        // covers the rest) — except when really slow above the zone (below ≈ 1.15 Vs): a
        // mush at the AoA limit sinks steeply BECAUSE it is slow, and only the speed regained
        // there can flare it later (fading out toward the zone)
        const gammaMax = (io.gearDown && io.agl < 60 ? (io.agl < flareH ? 3.5 : 5) : 8) * DEG;
        const wGamma = Math.min(Math.max((io.gamma + gammaMax) / (2 * DEG), 0), 1);
        const wSlow = Math.min(Math.max((1.17 * io.vs1g - io.ias) / (0.04 * io.vs1g), 0), 1) * Math.min(Math.max((io.agl - flareH) / (0.5 * flareH), 0), 1);
        rate *= wGamma > wSlow ? wGamma : wSlow;
        s.thetaRef -= rate * h * wHold;
      }
      // ---- landing flare law (assist) -------------------------------------------------------
      // 1. ENGAGES only in a clearly landing-like situation: the gear down and locked, descending
      //    (a path of ≈ 1° or steeper) at less than go-around power, aligned with a runway end
      //    (track within ≈ 25°) inside its final-approach funnel or over its pavement, with a
      //    landing there plausible (kLand: over the runway, or on a path of ≥ 2° to its touchdown
      //    zone), lower than about twice the flare height above that runway (flareArmH: the band
      //    plus half the flare height, so a flare started just above the band is caught), with the
      //    wings within 15° of level (a wing-low crosswind flare is a landing, a turn is not).
      //    It lets go on a go-around (throttle beyond 0.85), the gear coming up, leaving the funnel
      //    (turning away), climbing 15 m above the band, slowing to taxi speed on the runway, or a
      //    low pass (the stick held aft for 1.5 s, level, on sustainable power); where the landing
      //    stops being plausible (a final dragged in low over the water) it forces nothing (2.).
      //    Banking fades it out between 15° and 30° (kBank): a turn or a side-step is the pilot's,
      //    never held down. Its loops act on the VERTICAL flight path (γ̇ = g (n cos φ − cos γ) / V,
      //    the correction ÷ cos φ, on top of the turn's own pitch rate), so a bank never reads as
      //    a climb to be stopped.
      //    A bounce or a stick held through the touchdown stays under it (no take-off at idle).
      // 2. It forces a sink only where that ends on the runway: every forcing part (the released
      //    stick's sink-rate hold, the ceiling, the attitude cap) is weighted by kLand — never into
      //    the water or the ground short of the runway.
      // 3. A keyboard flare (S held for a while, then released) becomes a safe touchdown: no climb
      //    (no balloon), no attitude beyond flarePitch (short of the tail strike; up to 2° short of
      //    it while sinking faster than the flare profile allows), no push into a sink faster than
      //    the flare profile + 1 m/s; the released stick holds a SINK RATE between the flare profile
      //    (flareTd + h/τ: a hands-off approach flares itself) and a least sink — a 2.5° descent in
      //    the approach band (an early flare resumes the approach), the settle profile in the zone
      //    (a ballooned or held-off flare settles back onto the runway) — trading height for the
      //    speed the flare needs at idle, and low down it holds off (the nose comes up, the main
      //    wheels touch first). On the wheels the touchdown attitude is not exceeded.
      // 4. The pilot keeps the authority asked for: power fades the envelope out from 0.65 to 0.85
      //    throttle (a go-around is never fought); on SUSTAINABLE power (the engines cover the
      //    drag flying level — the aero + thrust acceleration along the air path) nothing is
      //    settled: the released stick levels off, a held one may hold level. With the power on
      //    (above idle, keeping the speed for 16 s or more flying level) a held stick levels off
      //    anywhere: a pilot holding a low height with the stick is not landed. At idle a held
      //    stick stops the descent at the top of the band and slows it lower down (its least sink
      //    eases to the settle profile's by the zone top), while the speed the flare needs lasts
      //    (then the nose eases down, gently: never below 0.85 g — see the energy note below); in
      //    the zone it flares down the settle profile (a float there at idle only bleeds the speed
      //    the touchdown needs). Never a climb (no balloon). Pilots who fly without the assist
      //    flare for themselves.
      // (Branch-free: a first-time branch in the hot loop costs a deopt.)
      const vyGate = Vc * 0.02 > 0.5 ? -0.02 * Vc : -0.5; // descending on a ≈ 1.1° path or steeper
      const hRwy = io.rwyOk ? io.rwyHgt : io.agl; // wheels above the runway being approached
      const site = io.approach;
      // landing plausibility (see landTdz): 1 over the runway or on a path of ≥ 2.5° to its
      // touchdown zone, 0 below 1.5° (or with no runway end ahead) — a dragged-in final over the
      // water, a pass low over the approach lights is not a landing yet
      const dTdz = landTdz - io.rwyAlong;
      const gpTan = dTdz > 1 ? io.rwyHgt / dTdz : 1;
      let kLand = io.rwyOk ? Math.min(Math.max((gpTan - tanLand0) / tanLandW, 0), 1) : 0;
      kLand = io.paved ? 1 : kLand;
      const arm = assist && airborne && io.gearDown && site && kLand > 0.5 && hRwy < flareArmH && io.vy < vyGate && io.throttle < 0.7 && io.airTime > 1.5 && absPhi < 15 * DEG;
      // sustainable power: no more than 0.05 m/s² of deceleration flying level in free air (none
      // from 0.2 m/s²: a landing at idle or at approach power — a 2–3° path costs 0.35–0.5 m/s²),
      // or a speed margin above 1.1 Vs that lasts 90 s at the current deceleration (a low pass
      // entered with a dive still bleeds its extra speed); at least 1.1 Vs
      s.accF += (io.accAir - s.accF) * Math.min(2 * h, 1);
      const vMargin = io.ias - 1.1 * io.vs1g;
      const decel = -s.accF > 0.01 ? -s.accF : 0.01;
      const kDecel = Math.min(Math.max((0.2 + s.accF) / 0.15, 0), 1);
      const kTime = Math.min(Math.max((vMargin / decel - 45) / 45, 0), 1);
      const kSust = (kDecel > kTime ? kDecel : kTime) * Math.min(Math.max(vMargin / (0.05 * io.vs1g), 0), 1);
      s.pullT = s.flareArmed && airborne && stick > 0.1 && io.vy > -0.3 && kSust > 0.5 ? s.pullT + h : 0;
      const disarm = !assist || !io.gearDown || hRwy > flarePreH + 15 || io.throttle > 0.85 || (!airborne && io.groundSpeed < 15) || s.pullT > 1.5 || !site;
      s.flareArmed = (s.flareArmed || arm) && !disarm;
      s.pullT = s.flareArmed ? s.pullT : 0;
      s.flareT = s.flareArmed ? s.flareT + h : 0;
      s.tdTheta = airborne ? io.theta : s.tdTheta; // on the wheels: the attitude at the touchdown
      const kPow = Math.min(Math.max((0.85 - io.throttle) / 0.2, 0), 1);
      const wZone = Math.min(Math.max((flareH - io.agl) / (0.2 * flareH), 0), 1);
      const armedAir = s.flareArmed && airborne;
      // the released stick's sink-rate hold and the envelope's ceiling and attitude cap act where
      // the landing is plausible (faded in over half a second); its floor (no push into the
      // surface) wherever armed — all of it only with the wings near level (faded out between
      // 15° and 30° of bank: a turn away or a side-step is flown by the pilot)
      const kBank = Math.min(Math.max((30 * DEG - absPhi) / (15 * DEG), 0), 1);
      const wF = armedAir ? kPow * kLand * kBank : 0;
      const wEnv = armedAir ? kPow * Math.min(s.flareT * 2, 1) * kBank : 0;
      const wCeil = wEnv * kLand;
      const aft = Math.min(Math.max((stick - 0.03) / 0.05, 0), 1);
      // flight-path loop: the path follows the attitude with the lag T = m V / (q̄ S CLα) (≈ 0.7 s
      // for the Cessna, 2–2.6 s for the jets at approach speed); with a unit gain on the path
      // error and path-rate damping kD the loop is damped at flareZeta.
      // It controls the VERTICAL path: γ̇ = g (n cos φ − cos γ) / V (the lift-plane rate below
      // also holds the turn — in a level 30° turn it reads ≈ 2°/s of "climb"). In a bank an AoA
      // change moves the vertical path only cos φ as much, so the loop's pitch-rate correction is
      // divided by cos φ and added to the pitch rate of the turn itself (turnQ: q = θ̇ cos φ +
      // ψ̇ cos θ sin φ with the coordinated turn rate ψ̇ = g tan φ / V); its bounds below get the
      // same, so a level turn is never capped below the pitch rate it needs
      const pathRaw = (G * (io.nLoad - Math.cos(io.gamma) * cosPhi)) / Vc; // lift-plane path rate (rad/s)
      const pathV = (G * (io.nLoad * cosPhi - Math.cos(io.gamma))) / Vc; // vertical path rate (rad/s)
      const cosPhiV = cosPhi > 0.5 ? cosPhi : 0.5;
      const turnQ = airborne ? ((G * sinPhi * sinPhi) / Math.max(cosPhi, 0.34) / Vc) * Math.cos(io.theta) : 0;
      const tPath = (m * Vc) / (qbarEff * S * a_CLa);
      const kD = Math.max(2 * flareZeta * Math.sqrt(flareGain * tPath) - 1, 0);
      // flare profile (the most sink allowed, m/s, up = +) over the height predicted one path lag
      // ahead (a jet sinking at 4 m/s is 2 s from the runway at 8 m: the profile has to see that
      // coming), and the settle profile (the least sink: float only just above the runway)
      let aglF = io.agl + (io.vy < 0 ? io.vy : 0) * flarePred * tPath;
      aglF = aglF > 0 ? aglF : 0;
      const vyFloor = -(flareTd + aglF / flareTau);
      // landing attitude cap: flarePitch, up to 2° short of the tail strike while the sink runs
      // more than the flare profile allows (the sink must be arrested, the tail protection
      // guards the tail)
      const kSink = Math.min(Math.max(vyFloor - io.vy, 0), 1);
      const pitchCap = flarePitch + (flarePitchMax - flarePitch) * kSink;
      // settle profile (the least sink in the zone): the float just above the runway, rising with
      // the height to flareSettle — always 0.5 m/s of room above the flare profile (a held stick
      // flares softer than the auto-flare), never less sink than the float
      let sinkC = flareFloat + Math.max(io.agl - flareFloatH, 0) / flareCeilTau;
      sinkC = sinkC < flareSettle ? sinkC : flareSettle;
      let vyCeil = Math.min(vyFloor + 0.5, -flareFloat);
      vyCeil = vyCeil > -sinkC ? vyCeil : -sinkC;
      // above the zone (the approach band): a held stick may level off at the top of the band,
      // never climb; lower down its least sink eases toward the settle profile's (flareSettle at
      // the zone top: no float just above the zone at idle — with the power on it may level off
      // anywhere, see kLvl below); the released stick keeps at least a 2.5° descent over the
      // ground. The settle profile proper blends in over the top fifth of the zone
      const preK = Math.min(Math.max((flarePreH - io.agl) / (flarePreH - flareH), 0), 1);
      const vyHeldB = -flareSettle * preK;
      let vyRelB = -io.groundSpeed * tanBand;
      vyRelB = vyRelB < vyHeldB ? vyRelB : vyHeldB;
      const vyBand = vyRelB + (vyHeldB - vyRelB) * aft;
      vyCeil = vyBand + (vyCeil - vyBand) * wZone;
      // energy (above the zone, short of sustainable power): an idle landing bleeds speed, and the
      // flare needs it. The released stick never lets the speed the aircraft will reach the zone
      // top with fall below vKeep — its speed now, or a little above the approach speed when
      // faster (Vref + 6 kt, at most 1.35 Vs: a light aircraft's Vref is far above what its flare
      // needs): it descends at least as steeply as
      //   −vy = decel · hBand / (ias − vKeep + g hBand / V)
      // (a jet at idle trades height for speed at once — its approach speed is the speed its
      // flare needs; an idle Cessna levelled off 15 m above its zone resumes ≈ 4–6°). A held stick
      // levels off as long as the speed lasts: once the speed, a path lag ahead, is within 2 % of
      // what the flare needs from the zone top,
      //   vZone = 1.12 Vs + decel · tFl − g flareH / V,   tFl = flareTau ln(1 + flareH / (flareTd flareTau))
      // (tFl: the time the flare profile takes from the zone top), its ceiling eases into the same
      // descent over ≈ 1 s, the push never below 0.85 g — at approach power that takes many
      // seconds; at idle a Cessna has about five, a jet one or none. Not in the last quarter of the
      // zone height above the zone, where a push would only carry a sink into the flare.
      const decelF = s.accF < 0 ? -s.accF : 0;
      const hBand = io.agl - flareH > 0 ? io.agl - flareH : 0;
      let vKeep = vKeepRef < 1.35 * io.vs1g ? vKeepRef : 1.35 * io.vs1g;
      vKeep = vKeep < io.ias ? vKeep : io.ias;
      const eB = io.ias - vKeep + (G * hBand) / Vc;
      // (no steeper than the flare profile + 0.5 m/s nor ≈ 11°)
      let vyBmax = vyFloor + 0.5;
      vyBmax = vyBmax > -0.2 * Vc ? vyBmax : -0.2 * Vc;
      let vyB = eB > 0.05 ? (-decelF * hBand) / eB : vyBmax;
      vyB = vyB > vyBmax ? vyB : vyBmax;
      const vZone = 1.12 * io.vs1g + decelF * (tFlZone + tPath) - (G * flareH) / Vc;
      let kHeld = Math.min(Math.max((vZone + 0.02 * io.vs1g - io.ias) / (0.04 * io.vs1g), 0), 1) * Math.min(Math.max(hBand / (0.25 * flareH), 0), 1);
      // (building up over ≈ 1 s — the nose comes down gently, not in a bunt — and off at once)
      kHeld = kHeld < s.kHeld + h ? kHeld : s.kHeld + h;
      s.kHeld = armedAir ? kHeld : 0;
      const kB = armedAir ? (1 - wZone) * (1 - kSust) * (1 - aft + aft * kHeld) : 0;
      vyCeil += ((vyB < vyCeil ? vyB : vyCeil) - vyCeil) * kB;
      // in the zone, short of the speed the flare profile still needs from this height,
      //   vNeed(h) = 1.12 Vs + decel · tFl(h) − g h / V,   tFl(h) = flareTau ln(1 + h / (flareTd flareTau)),
      // the released stick descends to keep the speed (the idle glide, V · decel / g), never
      // steeper than the flare profile + 0.5 m/s (a held stick at idle flies the settle profile)
      const hZ = io.agl > 0 ? (io.agl < flareH ? io.agl : flareH) : 0;
      const vNeed = 1.12 * io.vs1g + decelF * flareTau * Math.log(1 + hZ / (flareTd * flareTau)) - (G * hZ) / Vc;
      const kZ = armedAir ? Math.min(Math.max((vNeed + 0.02 * io.vs1g - io.ias) / (0.06 * io.vs1g), 0), 1) * wZone * (1 - aft) * (1 - kSust) : 0;
      let vyZ = (-Vc * decelF) / G;
      vyZ = vyZ > vyFloor + 0.5 ? vyZ : vyFloor + 0.5;
      vyCeil += ((vyZ < vyCeil ? vyZ : vyCeil) - vyCeil) * kZ;
      // sustainable power (a low pass): level flight, +0.3 m/s of climb at most (no balloon)
      vyCeil += (0.3 - vyCeil) * kSust;
      // … and a stick held back (clearly: 0.1–0.2 aft, not a trim input on the glide path) levels
      // off (no climb) with the power on, as long as it keeps the speed: above idle, with a margin
      // above 1.1 Vs that lasts 16 s flying level (from 8 s) — holding the stick back with the
      // power on is a level-off, not a landing (a pilot holding a low height with the stick and
      // the speed with the throttle is never put on the runway); at idle it flares
      let kLvl = Math.min(Math.max((stick - 0.1) / 0.1, 0), 1) * Math.min(Math.max((vMargin / decel - 8) / 8, 0), 1) * Math.min(Math.max(vMargin / (0.05 * io.vs1g), 0), 1);
      kLvl *= Math.min(io.throttle / 0.15, 1);
      vyCeil -= (vyCeil < 0 ? vyCeil : 0) * kLvl;
      // hold-off: low with the nose still below the touchdown attitude, the settle profile eases
      // to a near-level float — the speed bleeds, the nose comes up, the main wheels touch first
      // (full settle from +1.5°; below +0.3° a float that holds the wheels ≈ 0.3 m up, clear of
      // the nosewheel: a tricycle's nosewheel hangs lower than the mains below ≈ +0.7°, so a
      // fast, powered arrival — a Cessna with full flaps flies level nose-down above ≈ 62 kt —
      // floats until the speed has bled instead of being settled onto its nosewheel; on
      // sustainable power it holds level)
      const kHold = Math.min(Math.max((flareHoldH - io.agl) / (0.5 * flareHoldH), 0), 1) * Math.min(Math.max((flareAtt - io.theta) / (2 * DEG), 0), 1);
      // (not after a bounce: the aircraft is put back on the runway)
      const kNoseUp = Math.min(Math.max((io.theta - 0.3 * DEG) / (1.2 * DEG), 0), 1);
      const kBounce = Math.min(Math.max(1.5 - io.airTime, 0), 1);
      const kUp = kNoseUp > kBounce ? kNoseUp : kBounce;
      let vyFloat = 0.6 * (0.3 + gear_wheelbase * (io.theta < 0 ? -io.theta : 0) - io.agl);
      vyFloat = vyFloat > 0.3 ? 0.3 : vyFloat < -flareFloat ? -flareFloat : vyFloat;
      const vyHold = -0.4 * flareFloat * kUp * (1 - kSust) + vyFloat * (1 - kUp);
      vyCeil += (vyHold - vyCeil) * kHold;
      // (its rate is fed forward too: it slides up as the runway nears)
      let ceilRate = (vyCeil - s.vyCeilPrev) / h;
      s.vyCeilPrev = vyCeil;
      ceilRate = ceilRate > 1 ? 1 : ceilRate < -1 ? -1 : ceilRate;
      s.ceilRate += (ceilRate - s.ceilRate) * Math.min(10 * h, 1);
      const qPathDamp = -kD * pathV;
      // held sink rate: follows the actual one (with 0.4 s of lead) while the stick is deflected
      // or outside the zone; eases up to the settle profile in the hold-off; always inside the
      // band (the flare profile wins if they cross)
      const vyNext = io.vy + Vc * pathV * 0.4;
      const holding = wF > 0 && wTrack >= 1;
      const vyRef0 = s.vyRef;
      s.vyRef = holding ? s.vyRef : vyNext;
      s.vyRef += (vyCeil - s.vyRef) * Math.min(kHold * 3 * h, 1);
      // on sustainable power the released stick levels off (a low pass is flown, not landed —
      // to land, close the throttle): the reference eases to 0 within a few seconds
      s.vyRef -= s.vyRef * Math.min(kSust * 0.7 * h, 1);
      s.vyRef = Math.max(Math.min(s.vyRef, vyCeil), vyFloor);
      // the reference's rate (the profile sliding up as the runway nears) is fed forward: the
      // path lags the attitude, and a loop on the error alone would trail the profile by ~0.5 m/s
      let vyDot = holding ? (s.vyRef - vyRef0) / h : 0;
      vyDot = vyDot > 1 ? 1 : vyDot < -1 ? -1 : vyDot;
      s.vyRefDot += (vyDot - s.vyRefDot) * Math.min(10 * h, 1);
      // … and so is the AoA a bleeding speed asks for: holding a path while slowing down needs
      // α̇ = −2 (V̇/V) CL / CLα (nose up only; 0.3 s filter against gusts)
      let vDot = (io.V - s.vPrev) / h;
      s.vPrev = io.V;
      vDot = vDot > 5 ? 5 : vDot < -5 ? -5 : vDot;
      s.vDot += (vDot - s.vDot) * Math.min(3.3 * h, 1);
      let aDotNeed = ((-2 * s.vDot) / Vc) * ((io.nLoad * m * G) / (qbarEff * S * a_CLa));
      aDotNeed = aDotNeed < 0 ? 0 : aDotNeed > 3 * DEG ? 3 * DEG : aDotNeed;
      // (not on sustainable power: the speed does not bleed there, and the feed-forward of gusts
      // — nose up only — would make a level pass creep upward)
      aDotNeed *= 1 - kSust;
      // (only while the path has to be held or raised: floating above the reference, e.g. in
      // ground effect, the path should steepen — no feed-forward then)
      const ffRef = Math.min(Math.max(1 + (s.vyRef - io.vy) / 0.3, 0), 1);
      const ffCeil = Math.min(Math.max(1 + (vyCeil - io.vy) / 0.3, 0), 1);
      // the attitude reference follows the attitude while the sink-rate hold flies (bumpless
      // hand-back on a go-around or a disarm) and while the low-speed AoA cap holds the nose down
      const wFollow = wF > kSP ? wF : kSP;
      s.thetaRef += (io.theta - s.thetaRef) * Math.min(wFollow * h * 12, 1);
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
      // (body pitch rate: the attitude hold's Euler rate × cos φ; the flare loop's vertical-path
      // correction ÷ cos φ — see turnQ — both on top of the turn's own pitch rate)
      let qHold = 0;
      if (wHold > 0) {
        const tdAtt = Math.min(Math.max(A_kTheta * (s.thetaRef - io.theta), -qHoldMax), qHoldMax);
        const tdFlare = Math.min(Math.max((flareGain * (s.vyRef - io.vy) + s.vyRefDot) / Vc + qPathDamp + aDotNeed * ffRef, -qHoldMax), qHoldMax);
        qHold = wHold * (tdAtt * cosPhi + (tdFlare / cosPhiV - tdAtt * cosPhi) * wF);
      }
      let qCmd = stick * qFull + qHold;
      if (airborne && holdOK) qCmd += turnQ;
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
        // flare envelope (armed): no climb above the ceiling (level flight under a held stick in
        // the approach band, the settle profile in the zone — a held stick flares down it and
        // floats only just above the runway), the landing attitude cap, and a push cannot sink
        // faster than the flare profile + 1 m/s
        // (with the same feed-forwards as the sink-rate hold, so the bounds never trail a flare
        // that converges on them)
        // The ceiling never pushes below 0.6 g — 0.85 g under a held stick: the push stops at the
        // AoA of that load factor (tPath g / V is the AoA per g) — a balloon is stopped, not
        // bunted over, and a held stick is eased, not overpowered
        // (vertical-path bounds: the correction ÷ cos φ on top of the turn's pitch rate turnQ; the
        // push limit in the lift plane, its load factor ÷ cos φ — the same vertical 0.6 / 0.85 g)
        const off = (1 - wEnv) * 10;
        let qCeil = turnQ + ((flareGain * (vyCeil - io.vy) + s.ceilRate) / Vc + qPathDamp + aDotNeed * ffCeil) / cosPhiV;
        const qPush = pathRaw - (2 * (io.nLoad - (0.6 + 0.25 * aft) / cosPhiV) * tPath * G) / Vc;
        qCeil = qCeil > qPush ? qCeil : qPush;
        qCmd = Math.min(qCmd, qCeil + (1 - wCeil) * 10);
        qCmd = Math.min(qCmd, turnQ + A_kTheta * (pitchCap - io.theta) * cosPhi + (1 - wCeil) * 10);
        qCmd = Math.max(qCmd, turnQ + ((flareGain * (vyFloor - 1 - io.vy)) / Vc + qPathDamp + aDotNeed) / cosPhiV - off);
        // AoA protection (assist + FBW): stop pulling short of the stall. In the lift plane the
        // flight path rotates at g (n − cos γ cos φ) / V (alpha_dot = q − that rate); feeding it
        // forward holds the AoA at the limit in a steep turn as well as on a path curving down at
        // low speed. A pull-up's positive path rate is fed forward at 85 % (a little margin for
        // the pitch lag).
        let pathRate = (G * (io.nLoad - Math.cos(io.gamma) * cosPhi)) / Vc;
        pathRate -= 0.15 * Math.max(pathRate, 0);
        qCmd = Math.min(qCmd, pathRate + 2.0 * (alphaProt - io.alpha));
        // low-speed protection (released stick, see kSP): no more than the AoA of 1.25 Vs in level
        // flight. Lowering the attitude alone does not bring the speed back behind the drag curve
        // — the path follows the nose down at the same AoA, a mush — only a lower AoA does
        const clmaxNow = (2 * m * G) / (1.225 * S * io.vs1g * io.vs1g);
        const alphaSP = io.alphaPeak - (0.36 * clmaxNow) / a_CLa;
        qCmd = Math.min(qCmd, pathRate + 2.0 * (alphaSP - io.alpha) + (1 - kSP) * 10);
        // load-factor protection
        if (io.nLoad > A_nMax) qCmd = Math.min(qCmd, -(io.nLoad - A_nMax) * 0.15);
        if (io.nLoad < A_nMin) qCmd = Math.max(qCmd, (A_nMin - io.nLoad) * 0.15);
      }
      // the flare law's attitude cap also holds on the wheels, at the touchdown attitude: a stick
      // held back after the touchdown keeps the nose up (aerodynamic braking) without rotating
      // into a new lift-off at landing speed
      // (in the air only where a landing is plausible, like the cap above)
      const kArmed = s.flareArmed ? kPow * (airborne ? kLand * kBank : 1) : 0;
      const tdCap = s.tdTheta + 0.5 * DEG;
      const capNow = airborne || tdCap > pitchCap ? pitchCap : tdCap;
      qCmd = Math.min(qCmd, turnQ + A_kTheta * (capNow - io.theta) * cosPhi + (1 - kArmed) * 10);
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
      io.flare = s.flareArmed ? (wF > wEnv ? wF : wEnv) : 0;
      io.vyRef = s.vyRef;
      io.vyFloor = vyFloor;
      io.vyCeil = vyCeil;
      // (in the air: proportional action on the predicted rate; the wheels' rotation is tuned without)
      const elev = Kff * qCmd + Kp * (e - (airborne ? tauD * s.qDot : 0));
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
          // in the flare the trim has to follow an AoA that rises with the bleeding speed:
          // integrate three times faster there, and feed the static-stability moment of that AoA
          // rise forward (ΔCm = Cmα Δα, balanced by the elevator)
          dT *= 1 + 2 * wF;
          dT += (-a_Cma / a_Cmde) * aDotNeed * ffRef * h * wF;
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
      // the ground hold's rudder trim (below) fades out over half a second after lift-off
      s.rudInt -= s.rudInt * Math.min(2 * h, 1);
      if (assist || fbw) {
        const rCoord = (G * sinPhi * Math.cos(io.theta)) / Vc;
        const yawAcc = A_kBeta * io.beta + A_kR * (rCoord - io.r);
        const yd = Math.min(Math.max(yawAcc / Ndr, -A_yawAuthority), A_yawAuthority);
        io.rudder = Math.min(Math.max(io.yawIn + yd + s.rudInt, -1), 1);
      } else {
        io.rudder = Math.min(Math.max(io.yawIn, -1), 1);
      }
      io.steer = Math.min(Math.max(io.yawIn, -1), 1);
    } else if (assist && Math.abs(io.yawIn) < 0.05) {
      // runway heading hold: keep the heading (and the line) captured when the pedals were released
      if (!s.headingHold) {
        // capture: while yawing, the heading just ahead (heading + yaw rate × 0.1 s: the hold
        // then counter-steers and stops the turn within a few degrees — a pedal turn off the
        // runway is kept, not undone); otherwise the ground track when rolling (a crabbed
        // touchdown keeps rolling straight down the runway, not off its edge)
        s.headingHold = true;
        s.lineSnapped = false;
        s.lineCheck = 0;
        const psiTrack = gs > 5 ? io.trackPsi : io.psi;
        const wYaw = Math.min(Math.max((Math.abs(io.r) - 1 * DEG) / (2 * DEG), 0), 1);
        s.psiRef = wrap(psiTrack + wYaw * wrap(io.psi + io.r * 0.1 - psiTrack));
        s.lineX = io.posX;
        s.lineZ = io.posZ;
        s.rudInt = 0;
      }
      // snap to the runway centreline when rolling at take-off / landing speed along a runway
      // (within 20°), when take-off power is set on a runway within 15° of its heading (take-off
      // intent: a slightly misaligned line-up is straightened at once, not after 25 m/s), or
      // lined up with one (within 5°) with the pedals untouched for 3 s — never while the pilot
      // is steering off it at taxi power (looked up twice a second at most)
      const takeoff = io.throttle > 0.6 && s.pedalIdle > 0.3;
      if (!s.lineSnapped && io.lineProvider) {
        s.lineCheck -= h;
        const fast = gs > 25;
        if (s.lineCheck <= 0 && (fast || takeoff || s.pedalIdle > 3)) {
          s.lineCheck = 0.5;
          const line = io.lineProvider(io.posX, io.posZ, s.psiRef, (fast ? 20 : takeoff ? 15 : 5) * DEG);
          if (line) {
            s.psiRef = line.psi;
            s.lineX = line.x;
            s.lineZ = line.z;
            s.lineSnapped = true;
          }
        }
      }
      // the line itself is only steered back to at speed (crosswind drift on the take-off or
      // landing roll; from 5 m/s with take-off power); at taxi speeds the hold keeps the heading
      const cross = (io.posX - s.lineX) * Math.cos(s.psiRef) + (io.posZ - s.lineZ) * Math.sin(s.psiRef);
      const kLine = Math.min(Math.max((gs - (io.throttle > 0.6 ? 5 : 10)) / 5, 0), 1);
      const corr = kLine * Math.min(Math.max(cross * A_kCross, -A_maxCrossCorr * DEG), A_maxCrossCorr * DEG);
      const ePsi = wrap(s.psiRef - corr - io.psi);
      const rDes = Math.min(Math.max(A_kPsi * ePsi, -0.25), 0.25);
      const steerAngle = Math.atan((rDes * gear_wheelbase) / Math.max(gs, 2)) + 0.6 * (rDes - io.r);
      io.steer = Math.min(Math.max(steerAngle / steerMax, -1), 1);
      const eR = rDes - io.r;
      const rudP = (2.5 * eR) / Ndr;
      // … plus an integral at speed (rudder units, τ 1.5 s): the steady weathercock moment of a
      // crosswind and the propeller's P-factor are trimmed out instead of leaving the heading
      // several degrees into the wind (the nosewheel's steering budget is a fraction of a degree
      // at take-off speed); never wound further into a saturated rudder
      const kInt = Math.min(Math.max((gs - 10) / 5, 0), 1);
      let ri = s.rudInt + ((kInt * 2.5 * eR) / (1.5 * Ndr)) * h;
      ri = ri > 0.8 ? 0.8 : ri < -0.8 ? -0.8 : ri;
      const sat = (rudP + ri > 1 && ri > s.rudInt) || (rudP + ri < -1 && ri < s.rudInt);
      s.rudInt = sat ? s.rudInt : ri;
      io.rudder = Math.min(Math.max(rudP + s.rudInt, -1), 1);
    } else {
      s.headingHold = false;
      s.rudInt = 0;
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
