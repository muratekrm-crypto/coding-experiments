// Aircraft definitions for the flight model (owner: flight agent).
//
// Body frame (physics AND 3D models): nose → −Z, up → +Y, right wing → +X; origin = CG.
// Aerodynamic coefficients use the conventional stability-axis sign conventions, with the
// control inputs normalised to −1..1 and signed like the stick:
//   elevator +1 = nose up, aileron +1 = roll right, rudder +1 = nose right.
// So Cmde > 0, Clda > 0, Cndr > 0; adverse yaw Cnda < 0; dihedral Clb < 0; weathercock Cnb > 0.
//
// Numbers are realistic published / textbook values tuned so that the sim reproduces the
// POH / AFM figures that players notice: stall speeds, rotation speeds, take-off rolls,
// approach attitudes, roll rates.

const G = 9.80665;
const KT = 0.514444;
const RHO0 = 1.225;
const DEG = Math.PI / 180;

/** @typedef {{x:number,y:number,z:number}} V3 */

/** Left/right pairs of collision spheres from the right-hand (+x) ones. */
function mirror(right) {
  return right.flatMap((s) => [{ ...s, x: -s.x }, s]);
}

const C172 = {
  id: 'c172',
  name: 'Cessna 172S Skyhawk',
  shortName: 'C172',
  description: {
    tr: 'Dünyanın en çok üretilen uçağı: 180 hp pistonlu motor, yüksek kanat, sabit iniş takımı. Yavaş, affedici ve Körfez manzarası için ideal.',
    en: "The world's most-built aircraft: 180 hp piston engine, high wing, fixed gear. Slow, forgiving and perfect for sightseeing over the Bay.",
  },
  engine: 'piston',
  engineCount: 1,
  mass: 1111, // kg (typical solo + fuel; MTOW 1157 kg)
  wingArea: 16.2, // m²
  wingspan: 11.0, // m
  chord: 1.49, // m (MAC)
  length: 8.28,
  height: 2.72,
  inertia: { roll: 1285, pitch: 1825, yaw: 2667 }, // kg·m² (JSBSim c172 values)
  gearHeight: 1.15, // CG above ground at rest
  cockpitEye: [-0.28, 0.55, -0.15], // left seat, eye ~1.7 m above the ramp, under the wing
  vSpeeds: { vr: 55, vx: 62, vy: 74, vref: 61, vfe: 85, vno: 129, vne: 163, stall: 40, stallClean: 48, cruise: 110 },
  flapDetents: [0, 10, 20, 30],
  flapLabels: ['UP', '10°', '20°', 'FULL'],
  flapRate: 4, // deg/s (electric flaps)
  flapMap: [0, 1, 2, 3], // generic spawn notch 0..3 -> detent index
  retractableGear: false,
  gearRate: 0,
  speedbrake: false,
  lights: { nav: true, strobe: true, landing: true },
  engineSpec: {
    type: 'piston',
    power: 134000, // W (180 hp)
    staticThrust: 2650, // N at full power, standstill (fixed-pitch prop)
    thrustSlope: 19.5, // N per m/s of airspeed (fixed-pitch prop thrust lapse)
    idlePower: 0.04,
    windmillDrag: 0.2, // N/(m/s)² of windmilling-prop drag at idle
    rpmMax: 2700,
    rpmIdle: 0.25, // fraction of rpmMax
    rpmStatic: 0.89, // full throttle, standstill (≈2400 rpm)
    spoolUp: 0.35, // s
    spoolDown: 0.5,
    pFactor: 0.12, // m: left-yawing moment arm of the thrust (P-factor + slipstream) at standstill
    torqueRoll: 0.04, // m: left-rolling torque reaction arm at standstill
    rigSpeed: 56, // m/s (TAS) where fin offset + aileron rigging cancel them (≈ 110 kt cruise)
    thrustOffsetY: 0,
  },
  aero: {
    CL0: 0.30,
    CLa: 5.0, // per rad
    CLmax: 1.80, // clean, 1 g stall at 48 KIAS / 1111 kg
    CLmin: -1.0,
    stallWidth: 3, // deg of lift-curve rounding before the break
    postStall: 0.72, // CL after the break, × CLmax
    stallDrop: 4, // deg over which lift breaks
    fpLift: 1.0, // flat-plate lift amplitude at very high AoA
    stallPitch: 0.10, // nose-down pitch break at the stall
    stallRoll: 0.03, // wing-drop tendency (rolls toward the yaw)
    CLq: 3.9,
    CLde: -0.08,
    CD0: 0.028,
    e: 0.75,
    CDbeta: 0.3,
    CDgear: 0,
    CDspeedbrake: 0,
    mcrit: 0.6,
    waveK: 20,
    waveMax: 0.05,
    CYb: -0.39,
    CYdr: -0.10,
    Clb: -0.09,
    Clp: -0.48,
    Clr: 0.08,
    Clda: 0.065,
    Cldr: -0.004,
    Cm0: 0.02,
    Cma: -1.2, // static margin ≈ 0.24 MAC (mid CG)
    Cmq: -12.4,
    Cmad: -5.2, // alpha-dot (downwash lag) damping (JSBSim c172p)
    Cmde: 0.5,
    Cnb: 0.065,
    Cnp: -0.03,
    Cnr: -0.095,
    Cnda: -0.008,
    Cndr: 0.022,
    wingY: 0.9, // wing height above the CG (high wing) for ground effect
    groundEffectLift: 0.25, // lift gain at the ground (× (1 − φ), McCormick φ): the float in the flare
    flaps: {
      dCL0: [0, 0.38, 0.62, 0.78],
      dCLmax: [0, 0.44, 0.67, 0.79],
      dCD0: [0, 0.006, 0.018, 0.034],
      dCm: [0, -0.02, -0.035, -0.05],
    },
  },
  surfaces: { elevatorRate: 3, aileronRate: 3, rudderRate: 3, trimRate: 0.12, speedbrakeRate: 0 },
  assist: {
    qMax: 12, // deg/s pitch rate at full stick
    qMaxFlaps: 10, // … with flaps out
    // landing flare law (assist, see control-laws.js): engaged on a plausible final with the gear
    // down below about twice flareHeight (m) above the runway; in the zone (below flareHeight) the
    // released stick holds a sink rate inside a band — at most the flare profile flareTd +
    // h/flareTau (m/s), at least the settle profile flareFloat + (h − flareFloatH) / flareCeilTau
    // (≤ flareSettle) — and below flareHoldH holds off until the nose is up at flareAttitude
    // (deg): main wheels first. A held stick cannot climb (no balloon), raise the nose beyond
    // flarePitch (deg) or push the sink past the flare profile
    flareHeight: 12,
    flareTau: 3,
    flareTd: 0.3,
    flareFloat: 0.2, // a C172 floats just above the runway while the speed bleeds …
    flareFloatH: 0.4,
    flareCeilTau: 3,
    flareSettle: 1.5,
    flareAttitude: 5, // … and touches down nose-high on the main wheels
    flareHoldH: 1.2,
    flarePitch: 11,
    flareGain: 2, // short path lag (≈ 0.7 s): a tighter flight-path loop
    pMax: 50, // deg/s roll rate at full stick
    tauQ: 0.3,
    tauI: 1.4,
    tauP: 0.3,
    kTheta: 1.2,
    kPhi: 1.4,
    maxBank: 60,
    maxPitch: 25, // deg nose-up attitude limit with the assist on
    maxPitchDown: 30,
    rotRate: 5, // deg/s take-off rotation at full stick (assist): lift-off ≈ 1–2 s after Vr
    pivotKp: 3, // light, nose-heavy on the ground: the rotation needs firmer back pressure quickly
    pivotKi: 8,
    alphaMargin: 2.5, // deg below the stall AoA where the assist stops pulling
    nMax: 3.8,
    nMin: -1.5,
    kBeta: 2.0,
    kR: 1.6,
    yawAuthority: 0.5,
    kPsi: 0.8,
    kCross: 0.012, // rad of heading correction per metre off the captured line
    maxCrossCorr: 4,
  },
  gear: {
    wheels: [
      { name: 'nose', x: 0, z: -1.21, staticCompression: 0.08, steer: true, brake: false },
      { name: 'left', x: -1.27, z: 0.43, staticCompression: 0.06, steer: false, brake: true },
      { name: 'right', x: 1.27, z: 0.43, staticCompression: 0.06, steer: false, brake: true },
    ],
    maxCompression: 0.25,
    damping: 0.55,
    reboundDamping: 0.9,
    steerLow: 30, // deg nosewheel deflection at walking pace (pedals + a touch of brake)
    steerHigh: 10, // deg from the pedals alone (the POH's ±10°)
    steerFade: [1.5, 3.5], // m/s
    steerLatG: 0.3, // lateral-acceleration budget of the steering (it tips over at ≈ 0.6 g)
    corneringStiffness: 6, // lateral force per load per rad of slip
    relaxation: 0.45, // m
    rollMu: 0.016,
    brakeMu: 0.5,
    maxSinkRate: 4.0, // m/s touchdown limit ("Hard landing")
  },
  hardPoints: [
    { name: 'tail', x: 0, y: -0.08, z: 4.9, slam: 6, maxPen: 0.5 },
    { name: 'prop', x: 0, y: -0.86, z: -2.0, slam: 4, maxPen: 0.3 },
    { name: 'left wingtip', x: -5.5, y: 0.9, z: 0.2, slam: 3, maxPen: 0.3, wingtip: true },
    { name: 'right wingtip', x: 5.5, y: 0.9, z: 0.2, slam: 3, maxPen: 0.3, wingtip: true },
    { name: 'belly', x: 0, y: -0.75, z: 0.3, slam: 6, maxPen: 0.5, belly: true },
  ],
  // obstacle-collision spheres (body frame): fuselage, fin, and overlapping chains along the
  // wing and the horizontal tail, so a thin mast or cable finds no gap
  spheres: [
    { x: 0, y: 0, z: -1.6, r: 1.0 }, // engine, prop
    { x: 0, y: 0.2, z: 0.2, r: 1.2 }, // cabin
    { x: 0, y: 0.25, z: 2.6, r: 0.8 }, // aft fuselage
    { x: 0, y: 0.2, z: 4.2, r: 0.6 }, // tail cone
    { x: 0, y: 0.9, z: 5.5, r: 0.9 }, // fin
    ...mirror([
      { x: 1.3, y: 0.9, z: 0.2, r: 0.8 }, // wing (span ±5.5 m, chord 1.5 m)
      { x: 2.8, y: 0.9, z: 0.2, r: 0.85 },
      { x: 4.3, y: 0.9, z: 0.2, r: 0.8 },
      { x: 5.3, y: 0.9, z: 0.2, r: 0.5 },
      { x: 0.8, y: 0.05, z: 4.75, r: 0.6 }, // horizontal tail (span ±1.7 m)
      { x: 1.55, y: 0.05, z: 4.8, r: 0.5 },
    ]),
  ],
  takeoffTrim: 0.08, // hands-off (assist off) climb ≈ 65–70 KIAS at full power, flaps 10
  spawnSpeeds: { cruise: 100 }, // kt IAS for generic 'cruise' air spawns
};

const B737 = {
  id: 'b737',
  name: 'Boeing 737-800',
  shortName: 'B737',
  description: {
    tr: 'Kısa-orta menzilin iş atı: 2 × 121 kN CFM56 turbofan, 68 tonluk kalkış ağırlığı, 0–40° flaplar ve hava freni. Ağır, kararlı ve gerçekçi motor gecikmesiyle.',
    en: 'The short/medium-haul workhorse: 2 × 121 kN CFM56 turbofans, 68 t take-off weight, flaps 0–40 and speedbrakes. Heavy, stable, with realistic engine spool lag.',
  },
  engine: 'jet',
  engineCount: 2,
  mass: 68000, // kg: typical domestic take-off weight (MTOW 79 t)
  wingArea: 124.6,
  wingspan: 35.8,
  chord: 4.17,
  length: 39.5,
  height: 12.5,
  inertia: { roll: 2.6e6, pitch: 4.2e6, yaw: 6.4e6 },
  gearHeight: 2.9,
  cockpitEye: [-0.53, 1.5, -16.0], // captain's seat
  // Vref = flaps-40 reference (1.23 × Vs); stall speeds = 1 g at 68 t (flaps 40 / clean)
  vSpeeds: { vr: 150, v2: 156, vref: 144, vfe: 162, vne: 340, mmo: 0.82, stall: 117, stallClean: 155, cruise: 280 },
  flapDetents: [0, 1, 5, 15, 30, 40],
  flapLabels: ['UP', '1', '5', '15', '30', '40'],
  flapRate: 3,
  flapMap: [0, 2, 3, 4],
  retractableGear: true,
  gearRate: 1 / 7, // full travel per second
  speedbrake: true,
  lights: { nav: true, strobe: true, landing: true, beacon: true },
  engineSpec: {
    type: 'jet',
    thrust: 121000, // N per engine (CFM56-7B27)
    idleN1: 0.2, // ground idle
    flightIdleN1: 0.26,
    approachIdleN1: 0.32, // flaps or gear out: quick spool-up for a go-around
    idleThrust: 0.03,
    spoolTau: 0.5, // s, first-order response to small lever changes
    spoolRateLo: 0.06, // N1/s max acceleration at idle …
    spoolRateHi: 0.5, // … and near full power: idle → take-off thrust ≈ 5 s
    spoolDownRate: 0.3, // N1/s max deceleration
    bypass: 'high',
    thrustOffsetY: -1.3, // under-wing engines: power adds nose-up pitch
  },
  aero: {
    CL0: 0.20,
    CLa: 5.5,
    CLmax: 1.37,
    CLmin: -0.8,
    stallWidth: 2.5,
    postStall: 0.65,
    stallDrop: 4,
    fpLift: 1.0,
    stallPitch: 0.12,
    stallRoll: 0.03,
    CLq: 5.0,
    CLde: -0.1,
    CD0: 0.020,
    e: 0.80,
    CDbeta: 0.4,
    CDgear: 0.022,
    CDspeedbrake: 0.040,
    groundSpoilerCL: -0.55,
    // transonic drag rise: critical Mach 0.70, divergence ≈ 0.79, ΔCD ≈ 0.02 by M 0.85 — full
    // thrust tops out near M 0.83 (above VMO/MMO, as in the real aircraft) instead of M 0.88
    mcrit: 0.7,
    waveK: 40,
    waveMax: 0.1,
    CYb: -0.9,
    CYdr: -0.15,
    Clb: -0.14,
    Clp: -0.45,
    Clr: 0.15,
    Clda: 0.045,
    Cldr: -0.006,
    Cm0: 0.03,
    Cma: -1.2,
    Cmq: -22,
    Cmad: -7,
    Cmde: 0.5, // full elevator ≈ 22° nose up
    Cnb: 0.13,
    Cnp: -0.04,
    Cnr: -0.20,
    Cnda: -0.005,
    Cndr: 0.075,
    wingY: -0.6,
    groundEffectLift: 0.25,
    flaps: {
      dCL0: [0, 0.10, 0.25, 0.42, 0.62, 0.75],
      dCLmax: [0, 0.25, 0.44, 0.65, 0.93, 1.05],
      dCD0: [0, 0.003, 0.010, 0.025, 0.060, 0.090], // landing config L/D ≈ 7.5: N1 ≈ 55 % on a 3° approach
      dCm: [0, -0.005, -0.015, -0.03, -0.05, -0.06],
    },
  },
  surfaces: { elevatorRate: 2.5, aileronRate: 2.5, rudderRate: 1.5, trimRate: 0.08, speedbrakeRate: 1.2 },
  // keyboard pitch authority in the air (a key is all-or-nothing): 70 % of the pitch rate, so a
  // tap is a small, precise attitude change on approach; a gamepad stick gets the full rate
  keyboard: { pitch: 0.7, roll: 1 },
  assist: {
    // °/s at full stick: an airliner pitches at 2–4°/s, and its slow, rate-limited elevator needs
    // ≈ 0.5 s to stop a rotation — at these rates a released pull stops within ≈ 2°
    qMax: 6,
    qMaxFlaps: 4, // °/s with flaps out: a flare is a short pull, not a balloon
    tauD: 0.15, // s: pitch-rate loop prediction (slow elevator)
    flareHeight: 22,
    flareTau: 2.8,
    flareTd: 0.9,
    flareFloat: 0.5, // an airliner is flown onto the runway (≈ 100–200 fpm), not floated
    flareFloatH: 0,
    flareCeilTau: 4,
    flareSettle: 3,
    flareAttitude: 3.5,
    flareHoldH: 2,
    flarePitch: 8, // tail strike ≈ 11.7°
    flareGain: 1.5,
    pMax: 22,
    tauQ: 0.3,
    tauI: 1.8,
    tauP: 0.45,
    kTheta: 0.9,
    kPhi: 1.0,
    maxBank: 45,
    maxPitch: 25,
    maxPitchDown: 20,
    rotRate: 2.5, // deg/s take-off rotation at full stick (assist): Boeing's 2–3°/s, lift-off ≈ 3–4 s after Vr
    alphaMargin: 2.0,
    nMax: 2.5,
    nMin: -1.0,
    kBeta: 1.5,
    kR: 1.2,
    yawAuthority: 0.5,
    kPsi: 0.7,
    kCross: 0.01,
    maxCrossCorr: 3,
  },
  gear: {
    wheels: [
      { name: 'nose', x: 0, z: -14.4, staticCompression: 0.15, steer: true, brake: false },
      { name: 'left', x: -2.86, z: 1.2, staticCompression: 0.2, steer: false, brake: true },
      { name: 'right', x: 2.86, z: 1.2, staticCompression: 0.2, steer: false, brake: true },
    ],
    maxCompression: 0.42,
    damping: 0.55,
    reboundDamping: 0.9,
    steerLow: 60, // tiller
    steerHigh: 7, // rudder pedals
    steerFade: [4, 25],
    steerLatG: 0.3,
    corneringStiffness: 6,
    relaxation: 0.9,
    rollMu: 0.015,
    brakeMu: 0.55,
    maxSinkRate: 4.0,
  },
  hardPoints: [
    { name: 'tail', x: 0, y: 0.02, z: 16.2, slam: 6, maxPen: 0.7 },
    { name: 'left engine', x: -4.9, y: -2.4, z: -1.5, slam: 4, maxPen: 0.4, belly: true },
    { name: 'right engine', x: 4.9, y: -2.4, z: -1.5, slam: 4, maxPen: 0.4, belly: true },
    { name: 'left wingtip', x: -17.9, y: 0.7, z: 4.5, slam: 3, maxPen: 0.4, wingtip: true },
    { name: 'right wingtip', x: 17.9, y: 0.7, z: 4.5, slam: 3, maxPen: 0.4, wingtip: true },
    { name: 'nose', x: 0, y: -1.1, z: -18.5, slam: 4, maxPen: 0.5 },
    { name: 'belly', x: 0, y: -1.7, z: 0, slam: 6, maxPen: 0.5, belly: true },
  ],
  // obstacle-collision spheres (body frame): fuselage, fin, and overlapping chains along the
  // swept wing (span ±17.9 m) and the horizontal stabiliser (span ±7.2 m)
  spheres: [
    { x: 0, y: 0.2, z: -16.5, r: 2.2 },
    { x: 0, y: 0.2, z: -10, r: 2.2 },
    { x: 0, y: 0.2, z: -3, r: 2.4 },
    { x: 0, y: 0.4, z: 5, r: 2.2 },
    { x: 0, y: 1.0, z: 12, r: 2.0 },
    { x: 0, y: 1.3, z: 16.2, r: 1.5 }, // tail cone
    { x: 0, y: 4.5, z: 17, r: 2.5 }, // fin
    { x: 0, y: 7.8, z: 19.3, r: 1.6 }, // fin tip
    ...mirror([
      { x: 3.4, y: -0.7, z: 0.6, r: 1.7 }, // wing root
      { x: 6, y: -0.4, z: 1.5, r: 2.3 },
      { x: 9, y: -0.1, z: 2.4, r: 1.4 },
      { x: 11.5, y: 0.1, z: 3.2, r: 1.7 },
      { x: 14.3, y: 0.4, z: 3.9, r: 1.2 },
      { x: 16.5, y: 0.6, z: 4.5, r: 1.2 },
      { x: 2.4, y: 1.1, z: 16.9, r: 1.4 }, // stabiliser
      { x: 4.5, y: 1.0, z: 17.3, r: 1.5 },
      { x: 6.6, y: 1.0, z: 18.3, r: 0.9 },
    ]),
  ],
  takeoffTrim: 0.05, // hands-off (assist off) ≈ V2 + 15 kt at take-off thrust, flaps 5 (the engines pitch up)
  spawnSpeeds: { cruise: 220 },
};

const FA18 = {
  id: 'fa18',
  name: 'F/A-18 Hornet',
  shortName: 'F/A-18',
  description: {
    tr: 'Çift motorlu, fly-by-wire kontrollü taşıyıcı jet: 2 × 79 kN art yakıcılı F404 motoru, saniyede ~220° yatış, g ve hücum açısı korumalı. Mavi-sarı gösteri tarzı boya şemasıyla.',
    en: 'Twin-engine fly-by-wire carrier jet: 2 × 79 kN afterburning F404s, ~220°/s roll rate, g and angle-of-attack protection. Wears a blue-and-gold display-team-style scheme.',
  },
  engine: 'jet',
  engineCount: 2,
  mass: 16000,
  wingArea: 37.2,
  wingspan: 12.3,
  chord: 3.51,
  length: 17.1,
  height: 4.66,
  inertia: { roll: 30900, pitch: 239700, yaw: 260000 }, // NASA F/A-18 HARV data
  gearHeight: 2.0,
  cockpitEye: [0, 1.35, -5.6],
  vSpeeds: { vr: 135, vref: 140, vfe: 250, vne: 700, mmo: 1.8, stall: 112, stallClean: 125, cruise: 350 },
  flapDetents: [0, 30, 45],
  flapLabels: ['AUTO', 'HALF', 'FULL'],
  flapRate: 15,
  flapMap: [0, 1, 2, 2],
  retractableGear: true,
  gearRate: 1 / 4,
  speedbrake: true,
  fbw: true,
  lights: { nav: true, strobe: true, landing: true, formation: true },
  engineSpec: {
    type: 'jet',
    thrust: 48900, // N per engine, military (dry)
    thrustWet: 79000, // N per engine with afterburner
    afterburner: true,
    abThreshold: 0.95, // throttle above this lights the afterburner
    idleN1: 0.2,
    idleThrust: 0.022, // ≈ 2 kN total: no creep on the brakes-off rolling resistance
    spoolTau: 0.35,
    spoolRateLo: 0.12, // low-bypass F404: idle → MIL ≈ 3 s
    spoolRateHi: 0.9,
    spoolDownRate: 0.5,
    bypass: 'low',
    thrustOffsetY: 0,
  },
  aero: {
    CL0: 0.05,
    CLa: 3.6,
    CLmax: 1.666, // vortex-lift peak near 34° AoA
    CLmin: -0.9,
    stallWidth: 8,
    postStall: 0.85,
    stallDrop: 6,
    fpLift: 1.0,
    stallPitch: 0.04,
    stallRoll: 0.015,
    CLq: 4.0,
    CLde: -0.1,
    CD0: 0.020,
    e: 0.75,
    CDbeta: 0.4,
    CDgear: 0.025,
    CDspeedbrake: 0.06,
    groundSpoilerCL: 0,
    // transonic drag rise (clean): divergence ≈ M 0.9, supersonic plateau ≈ +0.045 — dry
    // thrust tops out ≈ M 0.95 at sea level (no supercruise), the afterburner ≈ M 1.1
    mcrit: 0.8,
    waveK: 80,
    waveMax: 0.045,
    CYb: -0.7,
    CYdr: -0.10,
    Clb: -0.08,
    Clp: -0.25,
    Clr: 0.05,
    Clda: 0.045,
    Cldr: 0.004,
    Cm0: 0.0,
    Cma: -0.35,
    Cmq: -6,
    Cmad: -1.5,
    Cmde: 0.6,
    Cnb: 0.12,
    Cnp: -0.02,
    Cnr: -0.25,
    Cnda: -0.003,
    Cndr: 0.045,
    wingY: 0,
    groundEffectLift: 0.12, // low aspect ratio: little float
    flaps: {
      dCL0: [0, 0.45, 0.80],
      dCLmax: [0, 0.25, 0.41],
      dCD0: [0, 0.02, 0.05],
      dCm: [0, -0.02, -0.04],
    },
  },
  surfaces: { elevatorRate: 4, aileronRate: 5, rudderRate: 3, trimRate: 0.15, speedbrakeRate: 1.0 },
  // keyboard authority (a key is all-or-nothing): ≈ 90°/s of roll and 60 % of the pitch rate, so
  // a tap is a precise input; a gamepad stick still gets the full 220°/s
  keyboard: { pitch: 0.6, roll: 0.4 },
  assist: {
    qMax: 25,
    qMaxFlaps: 10, // °/s in the powered-approach (flaps HALF/FULL) mode
    tauD: 0.1,
    flareHeight: 20,
    // a short flare: the Hornet sheds ≈ 2 m/s² of speed at idle with the gear and flaps out, so
    // a long, soft one ends at the tail-strike attitude with nothing left to arrest the sink
    flareTau: 2.0,
    flareTd: 1.5,
    flareFloat: 1.0, // carrier jet: flown onto the runway with little flare (≈ 200–400 fpm)
    flareFloatH: 0,
    flareCeilTau: 4,
    flareSettle: 3,
    flareAttitude: 5,
    flareHoldH: 2,
    flarePitch: 12,
    flareGain: 2.0,
    tauRollLead: 0.2, // s: bank-hold capture lead (aileron travel + roll-mode lag at 200°/s)
    pMax: 220,
    tauQ: 0.15,
    tauI: 1.0,
    tauP: 0.12,
    kTheta: 1.6,
    kPhi: 2.0,
    maxBank: 67, // assist bank limit (released beyond it, the bank returns to it)
    rotRate: 8, // deg/s take-off rotation at full stick (FBW take-off/PA mode)
    alphaMargin: 4, // FBW AoA limiter ≈ 30°
    nMax: 7.5,
    nMin: -3.0,
    kBeta: 2.5,
    kR: 2.0,
    yawAuthority: 0.6,
    kPsi: 0.9,
    kCross: 0.012,
    maxCrossCorr: 4,
  },
  gear: {
    wheels: [
      { name: 'nose', x: 0, z: -4.6, staticCompression: 0.12, steer: true, brake: false },
      { name: 'left', x: -1.55, z: 0.8, staticCompression: 0.1, steer: false, brake: true },
      { name: 'right', x: 1.55, z: 0.8, staticCompression: 0.1, steer: false, brake: true },
    ],
    maxCompression: 0.45,
    damping: 0.55,
    reboundDamping: 0.9,
    steerLow: 75, // NWS high mode
    steerHigh: 16, // NWS low mode
    steerFade: [3, 12],
    steerLatG: 0.3,
    corneringStiffness: 6,
    relaxation: 0.6,
    rollMu: 0.016,
    brakeMu: 0.55,
    maxSinkRate: 6.0, // carrier gear: well above the 4 m/s of the civil aircraft
  },
  hardPoints: [
    { name: 'tail', x: 0, y: -0.6, z: 6.5, slam: 6, maxPen: 0.5 },
    { name: 'left wingtip', x: -6.15, y: -0.2, z: 1.8, slam: 3, maxPen: 0.3, wingtip: true },
    { name: 'right wingtip', x: 6.15, y: -0.2, z: 1.8, slam: 3, maxPen: 0.3, wingtip: true },
    { name: 'nose', x: 0, y: -0.5, z: -8.8, slam: 4, maxPen: 0.4 },
    { name: 'belly', x: 0, y: -1.0, z: 0.5, slam: 6, maxPen: 0.5, belly: true },
  ],
  // obstacle-collision spheres (body frame): fuselage, wings (span ±6.15 m), stabilators
  // (span ±3.3 m) and the twin fins
  spheres: [
    { x: 0, y: 0.2, z: -7, r: 1.3 },
    { x: 0, y: 0.3, z: -3, r: 1.6 },
    { x: 0, y: 0.2, z: 1.5, r: 1.8 },
    { x: 0, y: 0.6, z: 5.8, r: 1.6 },
    ...mirror([
      { x: 3.3, y: 0, z: 1.6, r: 1.5 }, // wing
      { x: 5.5, y: 0, z: 2.2, r: 0.9 },
      { x: 1.6, y: 0, z: 6.6, r: 0.8 }, // stabilator
      { x: 2.7, y: 0, z: 6.7, r: 0.8 },
      { x: 1.5, y: 1.9, z: 6.0, r: 0.9 }, // fin
    ]),
  ],
  takeoffTrim: 0.1,
  spawnSpeeds: { cruise: 300 },
};

/**
 * Derives the physics parameters the sim needs from the readable spec above: strut springs and
 * dampers from the static load split, wheel positions from gearHeight, induced-drag factor, stall
 * speeds per flap detent, reach of the contact points.
 */
function finalize(c) {
  const W = c.mass * G;
  const g = c.gear;
  const nose = g.wheels.filter((w) => w.steer);
  const mains = g.wheels.filter((w) => !w.steer);
  const zN = nose.reduce((s, w) => s + w.z, 0) / Math.max(nose.length, 1);
  const zM = mains.reduce((s, w) => s + w.z, 0) / Math.max(mains.length, 1);
  const noseFrac = nose.length ? zM / (zM - zN) : 0;
  g.wheelbase = zM - zN;
  for (const w of g.wheels) {
    const frac = w.steer ? noseFrac / nose.length : (1 - noseFrac) / mains.length;
    w.staticLoad = W * frac; // N
    w.k = w.staticLoad / w.staticCompression; // N/m
    const mEff = w.staticLoad / G;
    w.c = 2 * g.damping * Math.sqrt(w.k * mEff);
    w.cRebound = 2 * g.reboundDamping * Math.sqrt(w.k * mEff);
    // tyre bottom with the strut fully extended (static compression puts the CG at gearHeight)
    w.y = -(c.gearHeight + w.staticCompression);
  }
  const a = c.aero;
  a.AR = (c.wingspan * c.wingspan) / c.wingArea;
  a.K = 1 / (Math.PI * a.e * a.AR);
  const stallKt = (clmax) => Math.sqrt((2 * W) / (RHO0 * c.wingArea * clmax)) / KT;
  c.stallSpeeds = c.flapDetents.map((_, i) => +stallKt(a.CLmax + a.flaps.dCLmax[i]).toFixed(1));
  let reach = 0;
  for (const p of [...g.wheels, ...c.hardPoints]) reach = Math.max(reach, Math.hypot(p.x, p.y, p.z));
  c.reach = reach;
  // tail-strike geometry: pitch attitude at which the tail hard point touches the ground with the
  // main struts fully extended (pivoting about the main tyres), and the tail's arm behind them
  const tail = c.hardPoints.find((p) => p.name === 'tail');
  const mainY = mains.reduce((s, w) => s + w.y, 0) / Math.max(mains.length, 1);
  if (tail && mains.length) {
    c.tailArm = tail.z - zM; // m behind the main wheels
    c.tailStrikeDeg = (Math.atan2(tail.y - mainY, tail.z - zM) * 180) / Math.PI;
  } else {
    c.tailArm = 0;
    c.tailStrikeDeg = 90;
  }
  // minimum dynamic pressure used for gain scheduling (≈ 0.7 × clean stall speed)
  const vsClean = stallKt(a.CLmax) * KT;
  c.assist.qbarMin = 0.5 * RHO0 * (0.7 * vsClean) ** 2;
  c.assist.vMin = 0.7 * vsClean;
  c.mtow = c.mass;
  return Object.freeze(c);
}

/** All player aircraft, keyed by id. */
export const AIRCRAFT = Object.freeze({
  c172: finalize(C172),
  b737: finalize(B737),
  fa18: finalize(FA18),
});

export const CONSTANTS = Object.freeze({ G, KT, RHO0, DEG });
