// Shared car dimensions. EVERY module (physics, 3D models, collisions, camera) reads these – do not hard-code your own.
//
// Car local frame: origin at mid-wheelbase on the ground plane under the static ride height (bottom of the tyres),
//   +Z = forward, +Y = up, +X = LEFT side of the car (right-handed: X = Y x Z).  So the right-hand side is -X.
//   Front axle at z = +wheelbase/2, rear axle at z = -wheelbase/2. Wheel order everywhere: [FL, FR, RL, RR].
//   FL = (+track/2, r, +wb/2), FR = (-track/2, r, +wb/2), RL = (+track/2, r, -wb/2), RR = (-track/2, r, -wb/2).

export const CAR = {
  wheelbase: 2.79,       // Gen-6/Next-Gen Cup style (110 in)
  trackFront: 1.66,      // 65 in – tyre outer faces line up with the body sides (BODY.width 1.94 m)
  trackRear: 1.66,
  wheelRadius: 0.355,    // 28 in tall tyre
  tireWidth: 0.30,
  rimRadius: 0.228,      // 18 in rim -> visible sidewall
  rideHeight: 0.095,     // floor to ground, static
};

// Body envelopes per body archetype (metres). `length` = bumper to bumper (front overhang is +z side).
//   frontOverhang/rearOverhang are measured from the axle centres. Collision uses a rounded box length x width.
export const BODY = {
  mcqueen:   { length: 4.80, width: 1.96, height: 1.22, frontOverhang: 1.05, rearOverhang: 0.96 }, // sleek, low, curvy hybrid
  superbird: { length: 5.30, width: 1.96, height: 1.36, frontOverhang: 1.45, rearOverhang: 1.06, wingHeight: 1.62 }, // nose cone + tall wing
  hicks:     { length: 4.95, width: 1.95, height: 1.30, frontOverhang: 1.12, rearOverhang: 1.04 }, // boxy 80s coupe
  stock:     { length: 4.92, width: 1.94, height: 1.30, frontOverhang: 1.08, rearOverhang: 1.05 }, // generic Piston Cup stock car
  stockCoupe:{ length: 4.88, width: 1.94, height: 1.27, frontOverhang: 1.06, rearOverhang: 1.03 }, // lower roofed generic
};

export const KPH = 3.6, MPH = 2.2369362920544;
