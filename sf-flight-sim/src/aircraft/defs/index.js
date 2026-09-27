// Shared aircraft definitions: GEOMETRY + key performance figures.
// Read by BOTH the flight model (aircraft/fdm, agent G1) and the 3D models (aircraft/models,
// agent G2). Geometry fields are FROZEN contract values (meters, body frame) — the FDM may add
// its own aerodynamic tables in its own files but must not change these numbers.
//
// BODY FRAME (model space, identical for FDM export and 3D model):
//   origin = center of gravity (CG)
//   +X = right wing (starboard), +Y = up, -Z = forward (nose points to -Z)
//   => identity quaternion = level, nose pointing North (-Z world).
// Wheel contact points are the bottom of the tyres with struts at static (loaded) compression.

export const AIRCRAFT_DEFS = {
  c172: {
    id: 'c172',
    name: 'Cessna 172S Skyhawk',
    short: 'C172',
    category: 'piston',
    geometry: {
      length: 8.28, span: 11.0, height: 2.72,
      noseZ: -2.30,              // spinner tip
      tailZ: 5.98,               // rudder trailing edge
      fuselageWidth: 1.12,       // cabin width
      fuselageHeight: 1.45,      // cabin height (floor to roof)
      cabinFloorY: -0.55,
      wing: { position: 'high', rootChord: 1.63, tipChord: 1.12, span: 11.0, dihedralDeg: 1.73, sweepDeg: 0,
              leadingEdgeZ: -0.42, rootY: 0.95, incidenceDeg: 1.5, washoutDeg: 3.0, strut: true,
              aileronSpan: [3.1, 5.3], flapSpan: [0.6, 3.1], chordFractionFlap: 0.30, chordFractionAileron: 0.25 },
      htail: { span: 3.45, rootChord: 1.25, tipChord: 0.85, z: 4.75, y: 0.28, elevatorChordFraction: 0.42 },
      vtail: { height: 1.55, rootChord: 1.55, tipChord: 0.75, z: 4.90, y: 0.45, sweepDeg: 35, rudderChordFraction: 0.40 },
      props: [{ position: [0, 0.02, -2.18], diameter: 1.905, blades: 2, spin: 1 }],  // spin +1 = clockwise seen from cockpit
      engines: [],
      gear: {
        retractable: false,
        nose:  { contact: [0, -1.12, -1.30], tireRadius: 0.19, steerable: true },
        mainL: { contact: [-1.27, -1.15, 0.36], tireRadius: 0.21 },
        mainR: { contact: [1.27, -1.15, 0.36], tireRadius: 0.21 },
      },
      eye: [-0.30, 0.52, -0.38],    // pilot eye point (left seat)
      lights: {
        navLeft: [-5.50, 0.98, -0.05], navRight: [5.50, 0.98, -0.05], navTail: [0, 0.62, 5.98],
        beacon: [0, 1.62, 5.30], strobeLeft: [-5.52, 0.98, 0.0], strobeRight: [5.52, 0.98, 0.0],
        landing: [-2.10, 0.92, -0.58],  // left wing leading edge
        taxi: [-2.30, 0.92, -0.58],
      },
    },
    mass: { typical: 1043, empty: 767, max: 1157, inertia: [1285, 1825, 2667] }, // inertia Ixx(roll) Iyy(pitch) Izz(yaw) kg·m² (body X-roll/Y-pitch/Z-yaw in aerospace sense)
    perf: { wingArea: 16.2, powerKW: 134, maxRpm: 2700, vs0Kt: 40, vs1Kt: 48, vrKt: 55, vyKt: 74, cruiseKt: 122, vneKt: 163, serviceCeilingFt: 14000 },
    flaps: { detents: [0, 0.333, 0.667, 1.0], anglesDeg: [0, 10, 20, 30], speedsKt: [163, 110, 85, 85] },
    livery: { base: '#f4f4f0', stripe1: '#1f3a6e', stripe2: '#c8102e', reg: 'N172SF' },
  },

  a320: {
    id: 'a320',
    name: 'Airbus A320neo',
    short: 'A320',
    category: 'jet',
    geometry: {
      length: 37.57, span: 35.80, height: 11.76,
      noseZ: -17.80, tailZ: 19.77,
      fuselageWidth: 3.95, fuselageHeight: 4.14,
      cabinFloorY: -0.70,
      wing: { position: 'low', rootChord: 6.10, tipChord: 1.50, span: 35.80, dihedralDeg: 5.1, sweepDeg: 25.0,
              leadingEdgeZ: -4.10, rootY: -1.45, incidenceDeg: 2.0, washoutDeg: 3.0, sharklets: true,
              aileronSpan: [11.8, 16.2], flapSpan: [2.2, 11.6], chordFractionFlap: 0.28, chordFractionAileron: 0.22,
              spoilerSpan: [4.5, 11.5] },
      htail: { span: 12.45, rootChord: 3.9, tipChord: 1.4, z: 15.40, y: 0.60, sweepDeg: 29, elevatorChordFraction: 0.30 },
      vtail: { height: 5.90, rootChord: 5.8, tipChord: 2.0, z: 14.80, y: 1.95, sweepDeg: 34, rudderChordFraction: 0.33 },
      props: [],
      engines: [
        { position: [-5.75, -2.25, -5.20], length: 4.6, diameter: 2.35, type: 'turbofan' },  // nacelle center
        { position: [5.75, -2.25, -5.20], length: 4.6, diameter: 2.35, type: 'turbofan' },
      ],
      gear: {
        retractable: true,
        nose:  { contact: [0, -3.85, -11.35], tireRadius: 0.38, steerable: true, twin: true },
        mainL: { contact: [-3.795, -3.90, 1.30], tireRadius: 0.58, twin: true },
        mainR: { contact: [3.795, -3.90, 1.30], tireRadius: 0.58, twin: true },
      },
      eye: [-0.55, 0.62, -15.30],   // captain eye point
      lights: {
        navLeft: [-17.70, -0.10, 2.60], navRight: [17.70, -0.10, 2.60], navTail: [0, 0.40, 19.75],
        beacon: [0, 2.10, 1.0], beaconBottom: [0, -2.10, 2.0],
        strobeLeft: [-17.72, -0.10, 2.9], strobeRight: [17.72, -0.10, 2.9], strobeTail: [0, 0.45, 19.77],
        landing: [-3.2, -1.95, -3.2], landingRight: [3.2, -1.95, -3.2], taxi: [0, -3.0, -11.35],
      },
    },
    mass: { typical: 64000, empty: 44300, max: 79000, inertia: [1.35e6, 3.10e6, 4.30e6] },
    perf: { wingArea: 122.6, thrustKN: 120.6, engines: 2, vrKt: 145, v2Kt: 150, vrefKt: 135, cruiseMach: 0.78, vmoKt: 350, mmo: 0.82, serviceCeilingFt: 39800 },
    flaps: { detents: [0, 0.25, 0.5, 0.75, 1.0], names: ['0', '1', '2', '3', 'FULL'], slatsDeg: [0, 18, 22, 22, 27], anglesDeg: [0, 10, 15, 20, 35], speedsKt: [350, 230, 200, 185, 177] },
    livery: { base: '#fbfbfb', tail: '#c8102e', accent: '#1f3a6e', belly: '#e9ecef', reg: 'N320SF', name: 'Golden Gate Air' },
  },

  f18: {
    id: 'f18',
    name: 'F/A-18E Super Hornet — Blue Angels',
    short: 'F/A-18',
    category: 'fighter',
    geometry: {
      length: 18.31, span: 13.62, height: 4.88,
      noseZ: -9.60, tailZ: 8.71,
      fuselageWidth: 2.2, fuselageHeight: 1.9,
      cabinFloorY: 0.2,
      wing: { position: 'mid', rootChord: 4.9, tipChord: 1.6, span: 13.62, dihedralDeg: -3.0, sweepDeg: 20.0,
              leadingEdgeZ: -1.20, rootY: 0.0, incidenceDeg: 0, washoutDeg: 0, lex: true,
              aileronSpan: [4.6, 6.2], flapSpan: [1.4, 4.6], chordFractionFlap: 0.28, chordFractionAileron: 0.25 },
      htail: { span: 6.9, rootChord: 2.6, tipChord: 1.0, z: 6.60, y: 0.05, sweepDeg: 40, allMoving: true },
      vtail: { twin: true, cantDeg: 20, xOffset: 1.55, height: 3.0, rootChord: 3.0, tipChord: 1.2, z: 5.60, y: 0.9, sweepDeg: 35, rudderChordFraction: 0.30 },
      props: [],
      engines: [
        { position: [-0.62, -0.05, 6.8], length: 4.0, diameter: 1.05, type: 'afterburning', nozzleZ: 8.65 },
        { position: [0.62, -0.05, 6.8], length: 4.0, diameter: 1.05, type: 'afterburning', nozzleZ: 8.65 },
      ],
      gear: {
        retractable: true,
        nose:  { contact: [0, -2.18, -5.30], tireRadius: 0.30, steerable: true, twin: true },
        mainL: { contact: [-1.62, -2.20, 0.35], tireRadius: 0.40 },
        mainR: { contact: [1.62, -2.20, 0.35], tireRadius: 0.40 },
      },
      eye: [0, 1.05, -5.55],
      lights: {
        navLeft: [-6.80, 0.02, 1.5], navRight: [6.80, 0.02, 1.5], navTail: [0, 3.2, 8.0],
        strobeLeft: [-6.82, 0.02, 1.6], strobeRight: [6.82, 0.02, 1.6],
        landing: [0, -1.4, -5.0], taxi: [0, -1.4, -5.0],
      },
    },
    mass: { typical: 21000, empty: 14552, max: 29937, inertia: [4.5e4, 2.3e5, 2.6e5] },
    perf: { wingArea: 46.45, thrustKNDry: 62.3, thrustKNAB: 97.9, engines: 2, vrKt: 145, vrefKt: 135, maxMach: 1.8, vmoKt: 700, serviceCeilingFt: 50000 },
    flaps: { detents: [0, 0.5, 1.0], names: ['AUTO', 'HALF', 'FULL'], anglesDeg: [0, 30, 40], speedsKt: [700, 250, 250] },
    livery: { base: '#12275a', accent: '#f6c21c', text: 'U.S. NAVY', number: '1' },
  },
};

export const AIRCRAFT_LIST = ['c172', 'a320', 'f18'];
