// Aircraft configurations: geometry, mass, aerodynamics, propulsion, landing gear, contact points
// and control-law data for the three flyable aircraft.
//
// Body frame (physics AND 3D models): nose -> -Z, up -> +Y, right wing -> +X, origin = CG (metres).
// Aerodynamic derivatives are per radian in the conventional aero sign convention:
//   δe > 0 = nose-up elevator (trailing edge up), δa > 0 = right-roll aileron, δr > 0 = nose-right rudder,
//   L (roll) > 0 = right wing down, M (pitch) > 0 = nose up, N (yaw) > 0 = nose right.
// Inertia is given in aero axes (Ixx roll, Iyy pitch, Izz yaw), kg·m².
// Speeds in vSpeeds are knots (indicated). Everything else is SI.

const deg = Math.PI / 180;

const C172 = {
  id: 'c172',
  name: 'Cessna 172S Skyhawk',
  description: {
    tr: 'Dünyanın en yaygın eğitim uçağı: yüksek kanat, 180 hp pistonlu motor, sabit iniş takımı. Yavaş ve affedici — Körfez üzerinde manzara turu için ideal.',
    en: "The world's most common trainer: high wing, 180 hp piston engine, fixed gear. Slow and forgiving — perfect for a sightseeing loop over the Bay.",
  },
  engine: 'piston',
  engineCount: 1,
  mass: 1111, // MTOW
  inertia: { Ixx: 1285, Iyy: 1825, Izz: 2667 },
  wingArea: 16.2,
  wingspan: 11.0,
  chord: 1.49, // mean aerodynamic chord
  length: 8.28,
  height: 2.72,
  gearHeight: 1.25, // CG above ground at rest
  cockpitEye: [-0.27, 0.5, 0.02], // left seat
  collisionRadius: 0.8,
  vSpeeds: { vr: 55, vref: 65, vne: 163, stall: 40, stallClean: 48, cruise: 120, vy: 74 },
  flapDetents: [0, 10, 20, 30],
  flapNames: ['0°', '10°', '20°', '30°'],
  spawnFlaps: [0, 1, 2, 3], // generic spawn notch 0..3 -> detent index
  flapRate: 4, // deg/s (electric flaps, ~7 s to 30°)
  retractableGear: false,
  gearTime: 0,
  hasSpeedbrake: false,
  takeoffTrim: 0.1,
  maxSinkRate: 4.0, // m/s at touchdown before "Hard landing"
  gLimit: 3.8,
  gLimitNeg: -1.52,
  aero: {
    CL0: 0.3, CLa: 5.1, CLq: 3.9, CLde: -0.35, CLmin: -1.0,
    stallRound: 0.035, stallDrop: 0.22, stallW1: 0.07, stallW2: 0.3, kfp: 1.05,
    CD0: 0.033, e: 0.73, CLminD: 0.15, CDsep: 1.3, CDbeta: 0.45, Mcrit: 0.6, CDwave: 0.05,
    Cm0: 0.045, Cma: -0.89, Cmq: -12.4, Cmde: 1.28, CmStall: -0.12,
    CYb: -0.31, CYdr: -0.19,
    Clb: -0.089, Clp: -0.47, Clr: 0.096, Clda: 0.178, Cldr: -0.0147,
    Cnb: 0.065, Cnp: -0.03, Cnr: -0.099, Cnda: -0.035, Cndr: 0.0657,
    stallRollDamping: 1.3,
    geLift: 0.25,
    CDgear: 0, CDsb: 0, CLsb: 0, Cmgear: 0, Cmsb: 0,
    flaps: {
      dCL0: [0, 0.3, 0.62, 0.9],
      clMax: [1.8, 2.02, 2.32, 2.6],
      dCD: [0, 0.006, 0.022, 0.048],
      dCm: [0, -0.01, -0.025, -0.04],
    },
  },
  controls: {
    elevatorMax: 25 * deg, aileronMax: 17.5 * deg, rudderMax: 16 * deg,
    elevatorRate: 4, aileronRate: 4, rudderRate: 4, // full travel per second (normalised units)
    trimRate: 0.12,
  },
  propulsion: {
    type: 'piston',
    powerW: 134000, // 180 hp
    staticThrust: 2250,
    propEfficiency: 0.85,
    propDiameter: 1.93,
    slipstreamTail: 0.5, // share of the propwash dynamic pressure the tail sees
    idlePower: 0.06,
    rpmIdle: 0.25, rpmStatic: 0.9, rpmMax: 2700, cruiseSpeed: 62, // engineRpm = fraction of 2700 rpm
    spoolTime: 0.3,
    torqueRig: 0.7, // aircraft rigged for no roll at 70 % power
    pFactor: 0.12, // m: thrust-line offset at high AoA (left yaw)
    swirl: 0.05, // m: slipstream swirl on the fin at low speed (left yaw)
    windmillDrag: 0.08,
    positions: [[0, 0, -1.85]],
  },
  gear: {
    wheels: [
      { name: 'nose', x: 0, y: -1.25, z: -1.25, radius: 0.19, steerable: true, brakes: false, compression: 0.07, stroke: 0.18 },
      { name: 'left', x: -1.27, y: -1.25, z: 0.4, radius: 0.24, steerable: false, brakes: true, compression: 0.05, stroke: 0.15 },
      { name: 'right', x: 1.27, y: -1.25, z: 0.4, radius: 0.24, steerable: false, brakes: true, compression: 0.05, stroke: 0.15 },
    ],
    steerMaxDeg: 25, steerHighSpeedDeg: 8, steerRate: 90,
    rollingResistance: 0.02, breakaway: 0.035, brakeMu: 0.5,
    cornering: 7, relaxation: 0.3, damping: 0.55,
  },
  hardPoints: [
    { name: 'prop', x: 0, y: -0.965, z: -1.85, kind: 'scrape', maxImpact: 3, reason: 'Prop strike' },
    { name: 'nose', x: 0, y: -0.55, z: -1.7, kind: 'crash', reason: 'Nose-first impact' },
    { name: 'tail', x: 0, y: -0.05, z: 4.9, kind: 'scrape', maxImpact: 6, reason: 'Tail strike' },
    { name: 'belly', x: 0, y: -0.7, z: 0.3, kind: 'belly' },
    { name: 'wingL', x: -5.5, y: 0.95, z: 0.2, kind: 'wingtip' },
    { name: 'wingR', x: 5.5, y: 0.95, z: 0.2, kind: 'wingtip' },
    { name: 'roof', x: 0, y: 1.05, z: 0, kind: 'crash', reason: 'Crashed inverted' },
    { name: 'fin', x: 0, y: 1.4, z: 5.6, kind: 'crash', reason: 'Crashed inverted' },
  ],
  laws: {
    fbw: false,
    qMax: 0.35, qRot: 0.12, pMax: 1.0,
    nMax: 3.5, nMin: -1.0,
    alphaMargin: 3 * deg, alphaMax: null,
    maxBank: 67 * deg, maxBankHold: 35 * deg,
    maxPitchUp: 30 * deg, maxPitchDown: -30 * deg,
    bwPitch: 3.5, bwRoll: 4.0, bwYaw: 1.6, kTheta: 1.0,
  },
};

const B737 = {
  id: 'b737',
  name: 'Boeing 737-800',
  description: {
    tr: 'Dar gövdeli çift motorlu yolcu jeti (~68 t, 2 × 121 kN). Ağır ve yavaş tepki verir: gücü ve trimi önceden yönetin, flapları kademeli kullanın.',
    en: 'Narrow-body twin-engine airliner (~68 t, 2 × 121 kN). Heavy and deliberate: plan power and trim ahead, stage the flaps.',
  },
  engine: 'jet',
  engineCount: 2,
  mass: 70000,
  inertia: { Ixx: 1.35e6, Iyy: 3.9e6, Izz: 5.0e6 },
  wingArea: 124.6,
  wingspan: 35.8,
  chord: 3.96,
  length: 39.5,
  height: 12.5,
  gearHeight: 3.15,
  cockpitEye: [-0.52, 1.25, -14.35], // captain's seat
  collisionRadius: 2.0,
  vSpeeds: { vr: 150, vref: 142, vne: 340, stall: 115, stallClean: 150, cruise: 280 },
  flapDetents: [0, 1, 5, 15, 30, 40],
  flapNames: ['UP', '1', '5', '15', '30', '40'],
  spawnFlaps: [0, 2, 4, 5],
  flapRate: 3,
  retractableGear: true,
  gearTime: 8,
  hasSpeedbrake: true,
  takeoffTrim: 0.2,
  maxSinkRate: 4.0,
  gLimit: 2.5,
  gLimitNeg: -1.0,
  aero: {
    CL0: 0.22, CLa: 5.5, CLq: 6.0, CLde: -0.35, CLmin: -0.9,
    stallRound: 0.035, stallDrop: 0.25, stallW1: 0.07, stallW2: 0.3, kfp: 1.05,
    CD0: 0.02, e: 0.8, CLminD: 0.15, CDsep: 1.4, CDbeta: 0.6, Mcrit: 0.72, CDwave: 0.04,
    Cm0: 0.04, Cma: -1.8, Cmq: -28, Cmde: 1.6, CmStall: -0.15,
    CYb: -0.9, CYdr: -0.12,
    Clb: -0.18, Clp: -0.4, Clr: 0.15, Clda: 0.1, Cldr: -0.007,
    Cnb: 0.16, Cnp: -0.03, Cnr: -0.28, Cnda: -0.008, Cndr: 0.1,
    stallRollDamping: 1.3,
    geLift: 0.25,
    CDgear: 0.02, CDsb: 0.03, CLsb: -0.15, Cmgear: 0.0, Cmsb: 0.0,
    flaps: {
      dCL0: [0, 0.25, 0.42, 0.6, 0.85, 0.95],
      clMax: [1.5, 1.9, 2.08, 2.22, 2.42, 2.52],
      dCD: [0, 0.008, 0.018, 0.03, 0.065, 0.09],
      dCm: [0, -0.01, -0.03, -0.06, -0.1, -0.12],
    },
  },
  controls: {
    elevatorMax: 22 * deg, aileronMax: 20 * deg, rudderMax: 26 * deg,
    elevatorRate: 2.0, aileronRate: 2.2, rudderRate: 1.6,
    trimRate: 0.06,
  },
  propulsion: {
    type: 'jet',
    thrustMax: 121000, // per engine, sea-level static
    idleN: 0.22, idleThrust: 0.035, // engineRpm = N1 fraction
    spoolUp: 7.0, spoolDown: 4.0,
    lapseM: 0.85, lapseM2: 0.5,
    positions: [[-4.9, -1.0, -4.5], [4.9, -1.0, -4.5]],
  },
  gear: {
    wheels: [
      { name: 'nose', x: 0, y: -3.15, z: -14.4, radius: 0.34, steerable: true, brakes: false, compression: 0.12, stroke: 0.35 },
      { name: 'left', x: -2.86, y: -3.15, z: 1.2, radius: 0.56, steerable: false, brakes: true, compression: 0.18, stroke: 0.45 },
      { name: 'right', x: 2.86, y: -3.15, z: 1.2, radius: 0.56, steerable: false, brakes: true, compression: 0.18, stroke: 0.45 },
    ],
    steerMaxDeg: 60, steerHighSpeedDeg: 7, steerRate: 45,
    rollingResistance: 0.02, breakaway: 0.035, brakeMu: 0.55,
    cornering: 6, relaxation: 0.5, damping: 0.55,
  },
  hardPoints: [
    { name: 'tail', x: 0, y: -0.55, z: 14.5, kind: 'scrape', maxImpact: 6, reason: 'Tail strike' },
    { name: 'engineL', x: -4.9, y: -2.65, z: -5.5, kind: 'scrape', maxImpact: 3, maxSpeed: 90, reason: 'Engine pod struck the ground' },
    { name: 'engineR', x: 4.9, y: -2.65, z: -5.5, kind: 'scrape', maxImpact: 3, maxSpeed: 90, reason: 'Engine pod struck the ground' },
    { name: 'nose', x: 0, y: -1.3, z: -16.8, kind: 'crash', reason: 'Nose-first impact' },
    { name: 'belly', x: 0, y: -1.7, z: 0, kind: 'belly' },
    { name: 'wingL', x: -17.3, y: 0.3, z: 5.0, kind: 'wingtip' },
    { name: 'wingR', x: 17.3, y: 0.3, z: 5.0, kind: 'wingtip' },
    { name: 'roof', x: 0, y: 1.9, z: 0, kind: 'crash', reason: 'Crashed inverted' },
    { name: 'fin', x: 0, y: 9.3, z: 19.0, kind: 'crash', reason: 'Crashed inverted' },
  ],
  laws: {
    fbw: false,
    qMax: 0.1, qRot: 0.055, pMax: 0.3,
    nMax: 2.5, nMin: -1.0,
    alphaMargin: 3 * deg, alphaMax: null,
    maxBank: 67 * deg, maxBankHold: 33 * deg,
    maxPitchUp: 25 * deg, maxPitchDown: -20 * deg,
    bwPitch: 2.0, bwRoll: 2.5, bwYaw: 1.2, kTheta: 0.6,
  },
};

const FA18 = {
  id: 'fa18',
  name: 'F/A-18 Hornet',
  description: {
    tr: 'Blue Angels tarzı gösteri boyasında çift motorlu, fly-by-wire kontrollü avcı (~16 t, art yakıcılı 2 × 79 kN). %95 gazın üzerinde art yakıcı devreye girer; g ve hücum açısı sınırlayıcıları sizi korur.',
    en: 'Twin-engine fly-by-wire fighter in a Blue Angels-style display scheme (~16 t, 2 × 79 kN with afterburner). Afterburner lights above 95 % throttle; g and AoA limiters keep you safe.',
  },
  engine: 'jet',
  engineCount: 2,
  mass: 16000,
  inertia: { Ixx: 31000, Iyy: 205000, Izz: 230000 },
  wingArea: 37.2,
  wingspan: 12.3,
  chord: 3.51,
  length: 17.1,
  height: 4.66,
  gearHeight: 1.67,
  cockpitEye: [0, 1.07, -5.0],
  collisionRadius: 1.1,
  vSpeeds: { vr: 140, vref: 135, vne: 750, stall: 105, stallClean: 120, cruise: 450 },
  flapDetents: [0, 30, 45],
  flapNames: ['AUTO', 'HALF', 'FULL'],
  spawnFlaps: [0, 1, 2, 2],
  flapRate: 10,
  retractableGear: true,
  gearTime: 5,
  hasSpeedbrake: true,
  takeoffTrim: 0.1,
  maxSinkRate: 5.0, // carrier gear
  gLimit: 7.5,
  gLimitNeg: -3.0,
  aero: {
    CL0: 0.1, CLa: 3.6, CLq: 3.0, CLde: -0.45, CLmin: -1.1,
    stallRound: 0.05, stallDrop: 0.12, stallW1: 0.1, stallW2: 0.35, kfp: 1.1,
    CD0: 0.024, e: 0.78, CLminD: 0.1, CDsep: 1.4, CDbeta: 0.5, Mcrit: 0.85, CDwave: 0.035,
    Cm0: 0.02, Cma: -0.35, Cmq: -5.5, Cmde: 0.95, CmStall: -0.05,
    CYb: -0.75, CYdr: -0.13,
    Clb: -0.1, Clp: -0.28, Clr: 0.08, Clda: 0.11, Cldr: -0.01,
    Cnb: 0.12, Cnp: -0.01, Cnr: -0.3, Cnda: -0.004, Cndr: 0.08,
    stallRollDamping: 0.5,
    geLift: 0.2,
    CDgear: 0.022, CDsb: 0.05, CLsb: 0, Cmgear: 0, Cmsb: 0,
    flaps: {
      dCL0: [0, 0.5, 0.8],
      clMax: [1.85, 2.15, 2.35],
      dCD: [0, 0.035, 0.07],
      dCm: [0, -0.02, -0.04],
    },
  },
  controls: {
    elevatorMax: 24 * deg, aileronMax: 25 * deg, rudderMax: 30 * deg,
    elevatorRate: 5, aileronRate: 5, rudderRate: 4,
    trimRate: 0.12,
  },
  propulsion: {
    type: 'jet',
    thrustMax: 49000, // per engine, military (dry)
    thrustAB: 79000, // per engine, max afterburner
    abThreshold: 0.95,
    idleN: 0.28, idleThrust: 0.03, // engineRpm = N1 fraction
    spoolUp: 3.0, spoolDown: 2.5,
    lapseM: 0.2, lapseM2: 0.4,
    positions: [[-0.55, -0.1, 6.0], [0.55, -0.1, 6.0]],
  },
  gear: {
    wheels: [
      { name: 'nose', x: 0, y: -1.67, z: -4.9, radius: 0.28, steerable: true, brakes: false, compression: 0.1, stroke: 0.3 },
      { name: 'left', x: -1.555, y: -1.67, z: 0.5, radius: 0.38, steerable: false, brakes: true, compression: 0.15, stroke: 0.4 },
      { name: 'right', x: 1.555, y: -1.67, z: 0.5, radius: 0.38, steerable: false, brakes: true, compression: 0.15, stroke: 0.4 },
    ],
    steerMaxDeg: 45, steerHighSpeedDeg: 12, steerRate: 60,
    rollingResistance: 0.018, breakaway: 0.035, brakeMu: 0.5,
    cornering: 6, relaxation: 0.4, damping: 0.55,
  },
  hardPoints: [
    { name: 'tail', x: 0, y: -0.37, z: 6.6, kind: 'scrape', maxImpact: 6, reason: 'Tail strike' },
    { name: 'nose', x: 0, y: -0.17, z: -9.8, kind: 'crash', reason: 'Nose-first impact' },
    { name: 'belly', x: 0, y: -0.77, z: 0, kind: 'belly' },
    { name: 'wingL', x: -6.15, y: 0.03, z: 1.8, kind: 'wingtip' },
    { name: 'wingR', x: 6.15, y: 0.03, z: 1.8, kind: 'wingtip' },
    { name: 'roof', x: 0, y: 1.43, z: -4.0, kind: 'crash', reason: 'Crashed inverted' },
    { name: 'fin', x: 0, y: 2.98, z: 6.2, kind: 'crash', reason: 'Crashed inverted' },
  ],
  laws: {
    fbw: true,
    qMax: 0.45, qRot: 0.14, pMax: 220 * deg,
    nMax: 7.5, nMin: -3.0,
    alphaMargin: 2 * deg, alphaMax: 30 * deg,
    maxBank: null, maxBankHold: null,
    maxPitchUp: null, maxPitchDown: null,
    bwPitch: 5.0, bwRoll: 8.0, bwYaw: 2.0, kTheta: 1.2,
  },
};

/** Fills in derived quantities (aspect ratio, induced-drag factor, tail-strike attitude). */
function finalize(cfg) {
  const a = cfg.aero;
  cfg.aspectRatio = (cfg.wingspan * cfg.wingspan) / cfg.wingArea;
  a.k = 1 / (Math.PI * a.e * cfg.aspectRatio);
  // pitch attitude at which the tail touches with the main gear on the ground (rest geometry)
  const tail = cfg.hardPoints.find((p) => p.name === 'tail');
  const mains = cfg.gear.wheels.filter((w) => !w.steerable);
  const mz = mains.reduce((s, w) => s + w.z, 0) / mains.length;
  cfg.tailStrikeDeg = tail ? (Math.atan2(tail.y - mains[0].y, tail.z - mz) * 180) / Math.PI : 20;
  return Object.freeze(cfg);
}

/** The flyable aircraft, keyed by id. */
export const AIRCRAFT = Object.freeze({
  c172: finalize(C172),
  b737: finalize(B737),
  fa18: finalize(FA18),
});
