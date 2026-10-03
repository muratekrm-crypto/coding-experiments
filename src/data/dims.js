// Physical + visual dimensions per body archetype — THE shared contract between physics (src/sim) and car models (src/cars).
// SI units. Body frame / mesh frame: +Z forward, +X LEFT, +Y up; origin on the ground, centred between the axles (mid-wheelbase).
// Wheels: 0 = front-left (+x,+z)  1 = front-right (-x,+z)  2 = rear-left (+x,-z)  3 = rear-right (-x,-z).
//
//   length / width / height   overall body (height = roof, excluding wings)
//   wheelbase                 axle to axle
//   trackF / trackR           centre-to-centre of the tyres
//   wheelR  [front, rear]     loaded rolling radius (m)   tireW [front, rear] tread width (m)
//   frontOverhang             front axle to nose (m); rear overhang = length - wheelbase - frontOverhang
//   rideHeight                body underside to ground at rest (m)
//   mass / cgHeight / frontWeight    static mass (kg, incl. fuel), CoM height above ground, front axle weight fraction
//   Iyaw / Ipitch / Iroll     moments of inertia about CoM (kg m^2)
//   wingTop                   height of the highest wing element above ground (for visuals / aero), 0 if none
export const CAR_DIMS = {
  // Generic Gen-4 style Piston Cup stock car (Monte-Carlo-ish baseline)
  monte:    { length: 5.02, width: 1.92, height: 1.34, wheelbase: 2.79, trackF: 1.60, trackR: 1.60, wheelR: [0.355, 0.360], tireW: [0.30, 0.32], frontOverhang: 1.06, rideHeight: 0.10, mass: 1540, cgHeight: 0.46, frontWeight: 0.52, Iyaw: 2900, Ipitch: 2800, Iroll: 680, wingTop: 1.30 },
  gprix:    { length: 5.06, width: 1.92, height: 1.33, wheelbase: 2.79, trackF: 1.60, trackR: 1.60, wheelR: [0.355, 0.360], tireW: [0.30, 0.32], frontOverhang: 1.02, rideHeight: 0.10, mass: 1545, cgHeight: 0.46, frontWeight: 0.52, Iyaw: 2920, Ipitch: 2820, Iroll: 680, wingTop: 1.36 },
  taurus:   { length: 4.98, width: 1.92, height: 1.36, wheelbase: 2.79, trackF: 1.60, trackR: 1.60, wheelR: [0.355, 0.360], tireW: [0.30, 0.32], frontOverhang: 1.04, rideHeight: 0.10, mass: 1538, cgHeight: 0.47, frontWeight: 0.52, Iyaw: 2880, Ipitch: 2780, Iroll: 690, wingTop: 1.32 },
  intrepid: { length: 5.10, width: 1.94, height: 1.35, wheelbase: 2.80, trackF: 1.61, trackR: 1.61, wheelR: [0.355, 0.360], tireW: [0.30, 0.32], frontOverhang: 1.08, rideHeight: 0.10, mass: 1552, cgHeight: 0.46, frontWeight: 0.52, Iyaw: 2950, Ipitch: 2850, Iroll: 690, wingTop: 1.33 },
  // heroes / legend
  mcqueen:  { length: 4.96, width: 1.96, height: 1.27, wheelbase: 2.78, trackF: 1.64, trackR: 1.64, wheelR: [0.355, 0.360], tireW: [0.30, 0.33], frontOverhang: 1.10, rideHeight: 0.09, mass: 1495, cgHeight: 0.43, frontWeight: 0.505, Iyaw: 2750, Ipitch: 2650, Iroll: 650, wingTop: 1.34 },
  king:     { length: 5.44, width: 1.94, height: 1.36, wheelbase: 2.96, trackF: 1.62, trackR: 1.62, wheelR: [0.355, 0.360], tireW: [0.30, 0.32], frontOverhang: 1.40, rideHeight: 0.10, mass: 1610, cgHeight: 0.47, frontWeight: 0.53, Iyaw: 3350, Ipitch: 3250, Iroll: 700, wingTop: 1.66 },
  chick:    { length: 4.92, width: 1.90, height: 1.37, wheelbase: 2.74, trackF: 1.59, trackR: 1.59, wheelR: [0.355, 0.360], tireW: [0.30, 0.32], frontOverhang: 1.00, rideHeight: 0.10, mass: 1565, cgHeight: 0.48, frontWeight: 0.53, Iyaw: 2850, Ipitch: 2750, Iroll: 700, wingTop: 1.36 },
  doc:      { length: 5.02, width: 1.88, height: 1.52, wheelbase: 2.94, trackF: 1.52, trackR: 1.50, wheelR: [0.345, 0.345], tireW: [0.24, 0.25], frontOverhang: 0.98, rideHeight: 0.15, mass: 1700, cgHeight: 0.50, frontWeight: 0.54, Iyaw: 3300, Ipitch: 3200, Iroll: 760, wingTop: 0 },
};

export const ARCHETYPES = Object.keys(CAR_DIMS);
export function dimsFor(archetype) { return CAR_DIMS[archetype] || CAR_DIMS.monte; }
/** Derived geometry helpers (mesh frame). */
export function wheelPositions(d) {
  const zf = d.wheelbase / 2, zr = -d.wheelbase / 2;
  return [
    { x: d.trackF / 2, y: d.wheelR[0], z: zf, front: true, left: true, r: d.wheelR[0], w: d.tireW[0] },
    { x: -d.trackF / 2, y: d.wheelR[0], z: zf, front: true, left: false, r: d.wheelR[0], w: d.tireW[0] },
    { x: d.trackR / 2, y: d.wheelR[1], z: zr, front: false, left: true, r: d.wheelR[1], w: d.tireW[1] },
    { x: -d.trackR / 2, y: d.wheelR[1], z: zr, front: false, left: false, r: d.wheelR[1], w: d.tireW[1] },
  ];
}
export function noseZ(d) { return d.wheelbase / 2 + d.frontOverhang; }
export function tailZ(d) { return -(d.length - d.frontOverhang - d.wheelbase / 2); }
