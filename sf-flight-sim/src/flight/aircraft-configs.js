// Aircraft definitions for the flight model (owner: flight agent).
//
// Units: SI (m, kg, N, W, s, rad) unless the name says otherwise (…Deg, …Kt, vSpeeds in knots).
// Body frame (three.js): nose → −Z, up → +Y, right wing → +X, origin at the centre of gravity.
// All geometry below (gear, contact points, collision spheres, cockpit eye) uses that frame.
//
// Aerodynamic coefficients use the usual flight-dynamics conventions, but with *control* signs:
// every normalised surface deflection (−1..1) is positive in the direction of the matching
// control input: elevator + = nose up, aileron + = roll right, rudder + = nose right.
// So Cm_de > 0, Cl_da > 0, Cn_dr > 0 and adverse yaw Cn_da < 0.
// Angles of attack/sideslip in radians; rate derivatives use p̂ = p·b/2V, q̂ = q·c/2V, r̂ = r·b/2V.
//
// Fields read by other systems: id, name, description, wingspan, length, height, gearHeight,
// engine, engineCount, afterburner, retractableGear, vSpeeds, flapDetents, flapLabels,
// maxThrottleRate, cockpitEye, gear.wheels (strut positions for animation), mass.

const DEG = Math.PI / 180;

/** Cessna 172S Skyhawk — MTOW 1111 kg, 180 hp Lycoming IO-360, fixed tricycle gear. */
const c172 = {
  id: 'c172',
  name: 'Cessna 172 Skyhawk',
  description: 'The classic four-seat trainer: gentle, stable and forgiving, ideal for learning to fly around the Bay.',
  // --- geometry / visuals
  wingspan: 11.0,
  length: 8.28,
  height: 2.72,
  wingArea: 16.2,
  chord: 1.49, // mean aerodynamic chord
  gearHeight: 1.05, // CG above ground when parked
  cockpitEye: [-0.26, 0.66, -0.24], // pilot (left seat) eye position, body frame
  engine: 'piston',
  engineCount: 1,
  afterburner: false,
  retractableGear: false,
  // --- operating data (knots)
  vSpeeds: {
    stall: 40, // Vs0: full flaps (landing configuration)
    stallClean: 48, // Vs1: flaps up
    vr: 55,
    vx: 62,
    vy: 74,
    vref: 65,
    approach: 70,
    cruise: 120,
    vno: 129,
    vne: 163,
    vfe: 85,
  },
  flapDetents: [0, 10, 20, 30],
  flapLabels: ['0°', '10°', '20°', '30°'],
  spawnFlapMap: [0, 1, 2, 3], // spawn.flaps (0..3, C172-style notch) → detent index
  maxThrottleRate: 0.6, // throttle lever travel per second while R/F is held
  // --- mass properties
  mass: 1111,
  mtow: 1111,
  emptyMass: 767,
  inertia: { roll: 1285, pitch: 1825, yaw: 2667 }, // kg·m²
  // --- aerodynamics
  aero: {
    CL0: 0.35,
    CLa: 5.0,
    CLmax: 1.75,
    CLmin: -0.95,
    stallRoundDeg: 3, // width of the rounded top of the lift curve
    stallDecayDeg: 7, // how fast lift decays past the critical AoA
    CLq: 3.9,
    CLde: -0.12,
    CD0: 0.031, // includes the fixed gear
    oswald: 0.75,
    CDgear: 0,
    dragDivergenceMach: 0.6,
    waveDrag: 0.03,
    flapCL0: [0, 0.3, 0.56, 0.82],
    flapCLmax: [0, 0.28, 0.55, 0.8],
    flapCD: [0, 0.006, 0.02, 0.045],
    flapCm: [0, -0.01, -0.025, -0.04],
    CYb: -0.31,
    CYdr: -0.05,
    Clb: -0.089,
    Clp: -0.47,
    Clr: 0.1,
    Clda: 0.052,
    Cldr: 0.004,
    Cm0: 0.03,
    Cma: -1.0,
    Cmq: -18,
    Cmde: 0.5,
    stallCm: -0.08,
    stallRoll: 0.012,
    Cnb: 0.065,
    Cnr: -0.1,
    Cnp: -0.03,
    Cndr: 0.024,
    Cnda: -0.004,
    wingHeight: 0.9, // wing above CG (for ground effect)
  },
  // --- flight controls
  controls: {
    elevatorRate: 3.0, // normalised travel per second
    aileronRate: 3.0,
    rudderRate: 3.0,
    trimGain: 0.6, // full trim == this much elevator
    trimRate: 0.25,
    flapRateDeg: 4, // deg/s
    refSpeed: 50, // m/s, gain-scheduling reference for the assist
    assist: { roll: 1, yaw: 1 },
    fbw: null,
  },
  // --- powerplant: 180 hp, fixed-pitch prop
  powerplant: {
    type: 'piston',
    power: 134000, // W at sea level
    staticThrust: 2400, // N at full power, 0 kt
    propEfficiency: 0.82,
    idlePower: 0.04,
    idleRpm: 0.24, // fraction of 2700 rpm
    maxRpm: 2700,
    propDragArea: 0.12, // m², windmilling drag at idle
    spoolTime: 0.35,
    torqueRoll: 0.2, // fraction of the prop torque reaction left uncompensated
    pFactor: 0.035, // m, yaw lever arm of asymmetric blade loading
    thrustY: 0,
    thrustZ: -2.2,
  },
  // --- landing gear (tricycle, spring-steel mains)
  gear: {
    transitTime: 0,
    steerMaxDeg: 30,
    steerMinDeg: 6, // at/above steerFadeKt
    steerFadeKt: 45,
    brakeMu: 0.5,
    relaxationLength: 0.5,
    wheels: [
      { name: 'nose', x: 0, z: -1.21, staticCompression: 0.08, maxCompression: 0.2, steer: true, brake: false },
      { name: 'left', x: -1.2, z: 0.44, staticCompression: 0.05, maxCompression: 0.16, steer: false, brake: true },
      { name: 'right', x: 1.2, z: 0.44, staticCompression: 0.05, maxCompression: 0.16, steer: false, brake: true },
    ],
  },
  // --- extra ground contact points (crash / scrape detection)
  contacts: [
    { name: 'propeller', kind: 'prop', x: 0, y: -0.72, z: -2.35 },
    { name: 'cowling', kind: 'nose', x: 0, y: -0.55, z: -1.6 },
    { name: 'belly', kind: 'belly', x: 0, y: -0.55, z: 0.9 },
    { name: 'tail', kind: 'tail', x: 0, y: -0.08, z: 4.6 },
    { name: 'left wingtip', kind: 'wingtip', x: -5.5, y: 0.95, z: 0.2 },
    { name: 'right wingtip', kind: 'wingtip', x: 5.5, y: 0.95, z: 0.2 },
  ],
  // --- obstacle collision spheres (world.collide)
  collisionSpheres: [
    { x: 0, y: 0, z: -1.8, r: 1.0 },
    { x: 0, y: 0.1, z: 0.6, r: 1.1 },
    { x: 0, y: 0.3, z: 3.3, r: 0.9 },
    { x: -3.0, y: 0.95, z: 0.2, r: 1.2 },
    { x: 3.0, y: 0.95, z: 0.2, r: 1.2 },
    { x: -4.9, y: 0.95, z: 0.2, r: 0.7 },
    { x: 4.9, y: 0.95, z: 0.2, r: 0.7 },
  ],
};

/** Boeing 737-800 class airliner at a typical loaded take-off weight (70 t), 2 × CFM56-7B27. */
const b737 = {
  id: 'b737',
  name: 'Boeing 737-800',
  description: 'A twin-engine narrow-body airliner: heavy, stable and powerful, it needs long runways and careful energy management.',
  wingspan: 35.8,
  length: 39.5,
  height: 12.5,
  wingArea: 124.6,
  chord: 3.96,
  gearHeight: 3.0,
  cockpitEye: [-0.53, 1.5, -15.7],
  engine: 'jet',
  engineCount: 2,
  afterburner: false,
  retractableGear: true,
  vSpeeds: {
    stall: 110, // Vs0: flaps 40
    stallClean: 152, // Vs1: flaps up, 70 t
    vr: 145,
    v2: 152,
    vref: 140,
    approach: 145,
    cruise: 280, // below 10,000 ft over the Bay
    vmo: 340,
    vne: 340,
    vfe: [340, 250, 250, 200, 175, 162],
  },
  flapDetents: [0, 1, 5, 15, 30, 40],
  flapLabels: ['UP', '1', '5', '15', '30', '40'],
  spawnFlapMap: [0, 2, 3, 4],
  maxThrottleRate: 0.35,
  mass: 70000, // OEW 41.4 t + ~160 passengers & bags + fuel for a 3 h trip
  mtow: 79010,
  emptyMass: 41413,
  inertia: { roll: 1.1e6, pitch: 2.7e6, yaw: 3.7e6 },
  aero: {
    CL0: 0.22,
    CLa: 5.3,
    CLmax: 1.45,
    CLmin: -0.8,
    stallRoundDeg: 3,
    stallDecayDeg: 6,
    CLq: 5.0,
    CLde: -0.15,
    CD0: 0.023,
    oswald: 0.8,
    CDgear: 0.018,
    dragDivergenceMach: 0.78,
    waveDrag: 0.045,
    flapCL0: [0, 0.05, 0.22, 0.42, 0.68, 0.85],
    flapCLmax: [0, 0.5, 0.65, 0.85, 1.15, 1.3], // slats extend from flaps 1
    flapCD: [0, 0.01, 0.018, 0.03, 0.058, 0.085], // slats add drag from flaps 1
    flapCm: [0, 0, -0.02, -0.04, -0.07, -0.09],
    CYb: -0.85,
    CYdr: -0.09,
    Clb: -0.17,
    Clp: -0.42,
    Clr: 0.18,
    Clda: 0.035,
    Cldr: 0.005,
    Cm0: 0.05,
    Cma: -1.4,
    Cmq: -28,
    Cmde: 0.45,
    stallCm: -0.2,
    stallRoll: 0.01,
    Cnb: 0.16,
    Cnr: -0.3,
    Cnp: -0.04,
    Cndr: 0.06,
    Cnda: -0.004,
    wingHeight: -0.9,
  },
  controls: {
    elevatorRate: 1.8,
    aileronRate: 2.0,
    rudderRate: 1.5,
    trimGain: 1.0, // stabiliser trim
    rudderLimitKt: 150, // rudder pressure limiter: travel ∝ (150 kt / V)² above 150 kt
    trimRate: 0.12,
    flapRateDeg: 3,
    refSpeed: 110,
    assist: { roll: 1, yaw: 1 },
    fbw: null,
  },
  powerplant: {
    type: 'jet',
    thrust: 121000, // N per engine, sea-level static (rated, uninstalled)
    installedFactor: 0.92, // bleed air for packs + installation losses
    abThrust: 0,
    idleN1: 0.22,
    idleThrust: 0.035,
    spoolUpLow: 4.5, // s time constant near idle (idle → TOGA ≈ 6–7 s)
    spoolUpHigh: 1.6,
    spoolDown: 2.0,
    lapseDensity: 0.75,
    lapseM1: 1.1,
    lapseM2: 0.75,
    thrustY: -1.3, // engines below CG: adding power pitches the nose up
    thrustZ: -3,
  },
  gear: {
    transitTime: 7,
    steerMaxDeg: 40,
    steerMinDeg: 5,
    steerFadeKt: 40,
    brakeMu: 0.5,
    relaxationLength: 0.8,
    wheels: [
      { name: 'nose', x: 0, z: -14.0, staticCompression: 0.22, maxCompression: 0.45, steer: true, brake: false },
      { name: 'left', x: -2.86, z: 1.25, staticCompression: 0.25, maxCompression: 0.5, steer: false, brake: true },
      { name: 'right', x: 2.86, z: 1.25, staticCompression: 0.25, maxCompression: 0.5, steer: false, brake: true },
    ],
  },
  contacts: [
    { name: 'nose', kind: 'nose', x: 0, y: -1.3, z: -18.5 },
    { name: 'belly', kind: 'belly', x: 0, y: -1.95, z: 0 },
    { name: 'aft fuselage', kind: 'tail', x: 0, y: 0.72, z: 19.5 },
    { name: 'left engine', kind: 'engine', x: -4.9, y: -2.5, z: -3.5 },
    { name: 'right engine', kind: 'engine', x: 4.9, y: -2.5, z: -3.5 },
    { name: 'left wingtip', kind: 'wingtip', x: -17.9, y: 0.9, z: 4.5 },
    { name: 'right wingtip', kind: 'wingtip', x: 17.9, y: 0.9, z: 4.5 },
  ],
  collisionSpheres: [
    { x: 0, y: 0, z: -16.5, r: 2.2 },
    { x: 0, y: 0, z: -8, r: 2.2 },
    { x: 0, y: 0, z: 0, r: 2.3 },
    { x: 0, y: 0, z: 8, r: 2.2 },
    { x: 0, y: 0.6, z: 16, r: 2.0 },
    { x: 0, y: 6.0, z: 17.5, r: 2.5 },
    { x: -6.5, y: -0.9, z: 1, r: 2.6 },
    { x: 6.5, y: -0.9, z: 1, r: 2.6 },
    { x: -11.5, y: -0.3, z: 3, r: 2.0 },
    { x: 11.5, y: -0.3, z: 3, r: 2.0 },
    { x: -16, y: 0.5, z: 4.2, r: 1.5 },
    { x: 16, y: 0.5, z: 4.2, r: 1.5 },
  ],
};

/** McDonnell Douglas F/A-18 Hornet in Blue Angels trim, ~16 t, 2 × F404 with afterburner, fly-by-wire. */
const fa18 = {
  id: 'fa18',
  name: 'F/A-18 Hornet',
  description: 'A Blue Angels–style twin-engine fighter with fly-by-wire controls, huge roll rate and afterburner for air-show flying over the Golden Gate.',
  wingspan: 12.3,
  length: 17.1,
  height: 4.66,
  wingArea: 37.2,
  chord: 3.51,
  gearHeight: 1.85,
  cockpitEye: [0, 1.13, -4.12],
  engine: 'jet',
  engineCount: 2,
  afterburner: true,
  retractableGear: true,
  vSpeeds: {
    stall: 112, // full flaps
    stallClean: 125,
    vr: 140,
    vref: 140,
    approach: 145,
    cruise: 420,
    vne: 700,
    vfe: 250,
  },
  flapDetents: [0, 30, 45],
  flapLabels: ['AUTO', 'HALF', 'FULL'],
  spawnFlapMap: [0, 1, 1, 2],
  maxThrottleRate: 0.6,
  mass: 16000,
  mtow: 23400,
  emptyMass: 10400,
  inertia: { roll: 31000, pitch: 205000, yaw: 230000 },
  aero: {
    CL0: 0.05,
    CLa: 4.5,
    CLmax: 1.7,
    CLmin: -0.9,
    stallRoundDeg: 7,
    stallDecayDeg: 10,
    CLq: 3.0,
    CLde: -0.2,
    CD0: 0.021,
    oswald: 0.72,
    CDgear: 0.02,
    dragDivergenceMach: 0.9,
    waveDrag: 0.05,
    flapCL0: [0, 0.35, 0.55],
    flapCLmax: [0, 0.2, 0.3],
    flapCD: [0, 0.025, 0.06],
    flapCm: [0, -0.02, -0.04],
    CYb: -0.7,
    CYdr: -0.08,
    Clb: -0.08,
    Clp: -0.28,
    Clr: 0.08,
    Clda: 0.055,
    Cldr: 0.008,
    Cm0: 0.0,
    Cma: -0.35,
    Cmq: -5.5,
    Cmde: 0.7,
    stallCm: -0.15,
    stallRoll: 0.01,
    Cnb: 0.12,
    Cnr: -0.25,
    Cnp: -0.02,
    Cndr: 0.045,
    Cnda: -0.003,
    wingHeight: 0,
  },
  controls: {
    elevatorRate: 3.5,
    aileronRate: 5.0,
    rudderRate: 3.0,
    trimGain: 0.3,
    trimRate: 0.25,
    rudderLimitKt: 180,
    flapRateDeg: 20,
    refSpeed: 150,
    assist: { roll: 1, yaw: 1 },
    // fly-by-wire: pitch-rate command / attitude hold, roll-rate command / bank hold, g & AoA limiter
    fbw: {
      qMax: 0.42, // rad/s max commanded pitch rate
      nMax: 7.5, // g
      nMin: -3.0,
      alphaMax: 24 * DEG,
      pMax: 220 * DEG, // max commanded roll rate
    },
  },
  powerplant: {
    type: 'jet',
    thrust: 48900, // N per engine, military (dry) power
    abThrust: 79200, // N per engine, max afterburner
    idleN1: 0.28,
    idleThrust: 0.03,
    spoolUpLow: 2.0,
    spoolUpHigh: 0.8,
    spoolDown: 1.3,
    abTime: 0.6,
    lapseDensity: 0.85,
    lapseM1: 0.35,
    lapseM2: 0.45,
    thrustY: 0,
    thrustZ: 7,
  },
  gear: {
    transitTime: 5,
    steerMaxDeg: 30,
    steerMinDeg: 6,
    steerFadeKt: 40,
    brakeMu: 0.55,
    relaxationLength: 0.4,
    wheels: [
      { name: 'nose', x: 0, z: -4.8, staticCompression: 0.18, maxCompression: 0.4, steer: true, brake: false },
      { name: 'left', x: -1.55, z: 0.6, staticCompression: 0.16, maxCompression: 0.36, steer: false, brake: true },
      { name: 'right', x: 1.55, z: 0.6, staticCompression: 0.16, maxCompression: 0.36, steer: false, brake: true },
    ],
  },
  contacts: [
    { name: 'nose', kind: 'nose', x: 0, y: -0.45, z: -8.3 },
    { name: 'belly', kind: 'belly', x: 0, y: -1.05, z: 0 },
    { name: 'nozzles', kind: 'tail', x: 0, y: -0.5, z: 6.6 },
    { name: 'left wingtip', kind: 'wingtip', x: -6.15, y: -0.1, z: 1.6 },
    { name: 'right wingtip', kind: 'wingtip', x: 6.15, y: -0.1, z: 1.6 },
  ],
  collisionSpheres: [
    { x: 0, y: 0, z: -6.5, r: 1.1 },
    { x: 0, y: 0, z: -2.5, r: 1.4 },
    { x: 0, y: 0, z: 1.5, r: 1.5 },
    { x: 0, y: 0, z: 5.5, r: 1.4 },
    { x: 0, y: 2.2, z: 6.5, r: 1.4 },
    { x: -3.3, y: -0.1, z: 1.2, r: 1.6 },
    { x: 3.3, y: -0.1, z: 1.2, r: 1.6 },
    { x: -5.6, y: -0.1, z: 1.6, r: 0.8 },
    { x: 5.6, y: -0.1, z: 1.6, r: 0.8 },
  ],
};

export const AIRCRAFT = Object.freeze({ c172, b737, fa18 });
