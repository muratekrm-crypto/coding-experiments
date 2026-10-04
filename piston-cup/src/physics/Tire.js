// Tyre model: normalised Pacejka "Magic Formula" with combined slip (similarity method / friction ellipse),
// load sensitivity, transient relaxation (deflection states), temperature bell curve and wear.
// Pure maths, allocation-free hot path. One TireModel instance is shared by all wheels of an axle/car spec.
//
// Slip conventions (wheel frame on the ground plane: f = rolling direction, l = N x f = wheel's left):
//   kappa (slip ratio)  = (omega*r - Vx)/|Vx|  (+ = driving / wheelspin, - = braking / locking)
//   tanAlpha            =  Vy/|Vx|             (+ = contact patch moving to the wheel's left)
//   Fx (+ = forward), Fy = -sign(Vy)…           (lateral force opposes the lateral slip)
// Both slips are produced by first-order *deflection* states (relaxation lengths sigma_x, sigma_y), which keeps the
// model well-posed at standstill (the tyre then behaves as a damped spring: a parked car stays parked on a banking).

import { clamp } from './math.js';

// Find B so that the peak of sin(C atan(Bs - E(Bs - atan Bs))) is at s = 1.
export function solveMagicB(C, E) {
  const phi = Math.tan(Math.PI / (2 * C));
  let lo = 0, hi = 60;
  for (let i = 0; i < 80; i++) {
    const x = 0.5 * (lo + hi);
    if (x - E * (x - Math.atan(x)) < phi) lo = x; else hi = x;
  }
  return 0.5 * (lo + hi);
}

export class TireModel {
  // p: spec.tire (see spec.js)
  constructor(p) {
    this.p = p;
    this.C = p.C; this.E = p.E;
    this.B = solveMagicB(p.C, p.E);
    this.BC = this.B * this.C;
    this.Fz0 = p.Fz0;
    this.tanAp0 = Math.tan(p.slipAnglePeak);
    this.kp0 = p.slipRatioPeak;
  }

  // normalised curve, f(1) = 1
  shape(s) {
    const Bs = this.B * s;
    return Math.sin(this.C * Math.atan(Bs - this.E * (Bs - Math.atan(Bs))));
  }

  // f(s)/s, finite at s -> 0
  shapeOverS(s) {
    if (s < 1e-5) return this.BC;
    return this.shape(s) / s;
  }

  // Load-sensitive friction coefficient multiplier (1 at Fz0), linear Pacejka pDy2-style with clamps.
  loadFactor(Fz) {
    return clamp(1 - this.p.loadSens * (Fz / this.Fz0 - 1), 0.55, 1.3);
  }

  // Peak slip angle grows a little with load.
  tanAlphaPeak(Fz) {
    return this.tanAp0 * clamp(1 + this.p.peakSlipLoad * (Fz / this.Fz0 - 1), 0.7, 1.6);
  }

  kappaPeak(Fz) {
    return this.kp0 * clamp(1 + 0.5 * this.p.peakSlipLoad * (Fz / this.Fz0 - 1), 0.75, 1.4);
  }

  // Grip vs carcass temperature: bell around tempOpt (min tempMinGrip far away).
  tempFactor(T) {
    const d = (T - this.p.tempOpt) / this.p.tempWidth;
    return 1 - (1 - this.p.tempMinGrip) * (1 - Math.exp(-d * d));
  }

  // Grip vs remaining tread (1 = new, 0 = worn out).
  wearFactor(w) {
    const worn = 1 - clamp(w, 0, 1);
    return 1 - this.p.wearGripLoss * worn * (0.6 + 0.4 * worn);
  }
}
