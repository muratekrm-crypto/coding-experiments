// buildSpec(perf, archetype) -> complete SI parameter set for one car (all tunables live here).
// estimate(spec) -> Estimator: allocation-free analytic limits (corner speed, accel, braking, steering) shared by
//                   the AI planner and by Vehicle (which feeds it the live mass / tyre / damage state).
//
// Baseline: a Piston Cup / NASCAR Cup-style stock car. 358 ci "750 hp-class" V8 run with the tapered spacer
// (~465 hp at the crank, LAIS superspeedway package), ~1,500 kg with driver and fuel, CG 0.50 m, 52/48 F/R, 2.79 m wheelbase,
// 4-speed + reverse, spool-like clutch-type LSD, radial racing slicks. See docs/PHYSICS.md for the parameter table.
import { CAR, BODY } from '../data/dims.js';
import { GRAVITY, RPM, clamp } from './math.js';
import { EngineCurve, overallRatio, computeShiftPoints } from './Powertrain.js';

const DEG = Math.PI / 180;

// ------------------------------------------------------------------------------------------- baseline
export const BASELINE = {
  massDry: 1450,          // kg, car + driver, no fuel
  fuelCapacity: 55,       // kg (~20 US gal of race fuel)
  cgHeight: 0.50,
  frontWeight: 0.52,
  inertia: { pitch: 2450, yaw: 2650, roll: 560 },   // kg m^2 at massRef
  susp: {
    springF: 140000, springR: 120000,  // N/m at the wheel
    droopF: 0.060, droopR: 0.070,      // available droop travel below static (m)
    bumpRatio: 0.32, reboundRatio: 0.62, // fraction of critical damping
    dampKnee: 0.12,                    // m/s, digressive above
    arbF: 230000, arbR: 58000,         // N/m of left-right travel difference (1.66 m track; stable limit understeer)
    bumpGapF: 0.040, bumpGapR: 0.055,  // compression from static at which the bump stops engage
    bumpStopK: 260000, bumpStopK2: 1.2e7, // N/m and N/m^2 (progressive rubber stop)
    rcF: 0.06, rcR: 0.22,              // roll-centre heights (m)
  },
  tire: {
    mu: 1.66, muX: 1.72,               // peak friction at Fz0 (lateral / longitudinal)
    Fz0: 4000, loadSens: 0.12,         // dmu/mu per unit of (Fz/Fz0 - 1)
    slipAnglePeak: 6.0 * DEG, slipRatioPeak: 0.09, peakSlipLoad: 0.18,
    C: 1.45, E: 0.3,                   // Magic Formula shape (f(1)=1 peak, slides keep ~80-85 %)
    relaxLat: 0.35, relaxLong: 0.12,   // relaxation lengths (m)
    lowSpeedDamp: 0.05,                // s, extra deflection damping below ~4 m/s
    slideFade: 0.28,                   // friction lost at high sliding speed (fully sliding patch)
    rollingResistance: 0.013,
    wheelInertia: 1.35,                // kg m^2 (wheel + tyre + rotor + hub)
    tempOpt: 95, tempWidth: 45, tempMinGrip: 0.82, tempAmbient: 32, tempStart: 75, tempNew: 70,
    heatCapacity: 9000,                // J/K, effective surface/carcass layer
    heatSlip: 0.10, heatRoll: 0.6,      // fraction of slip power / rolling-loss power that heats the tyre
    coolBase: 25, coolSpeed: 8.5,      // W/K + W/K per sqrt(m/s)
    wearSlip: 1.4e-8,                  // wear per J of slip energy
    wearRoll: 1.0e-10,                 // wear per N*m rolled (abrasion baseline)
    wearGripLoss: 0.15,                // grip lost when wear = 1 (fully worn set)
    gripFront: 1.0, gripRear: 1.0,
  },
  steer: { lock: 0.33, ackermann: 0.25, rate: 3.2, assistMargin: 0.9, minAssist: 0.04 },
  brakes: { maxTorque: 5200, bias: 0.64, handbrakeTorque: 2600, lag: 0.05 },
  engine: {
    // unrestricted 750-hp-class curve (rpm, Nm net at the flywheel)
    curve: [[1000, 330], [2000, 420], [3000, 515], [4000, 595], [5000, 655], [6000, 698], [6500, 708],
      [7000, 704], [7500, 690], [8000, 666], [8500, 628], [9000, 580], [9500, 505]],
    restrictor: 0.62, restrictorStart: 2600, restrictorFull: 6800,   // tapered spacer (1 = unrestricted 750 hp) -> ~465 hp
    powerMul: 1,
    idleRpm: 1000, limitRpm: 9000, maxRpm: 9500,
    inertia: 0.16,                       // kg m^2 crank + flywheel + clutch
    friction: [18, 6, 1.25],             // Nm: c0 + c1*krpm + c2*krpm^2 (closed throttle)
    bsfc: 6.7e-8,                        // kg of fuel per J of crank work (0.24 kg/kWh; ~0.9 kg per 2-mile lap)
  },
  gearbox: {
    ratios: [2.25, 1.62, 1.27, 1.00], reverse: -2.90, final: 3.50,
    shiftTime: 0.22, efficiency: 0.90, clutchTorque: 1050, launchRpm: 4300,
  },
  diff: { preload: 140, powerRamp: 0.45, coastRamp: 0.25 },
  aero: {
    rho: 1.2, CdA: 0.655, ClA: 1.60, balance: 0.43,   // balance = front share of downforce
    cpHeight: 0.55, heightSensF: 0.35, heightSensR: 0.20, yawDrag: 1.8,
  },
};

function deepClone(o) { return JSON.parse(JSON.stringify(o)); }

// ------------------------------------------------------------------------------------------- buildSpec
export function buildSpec(perf = {}, archetype = 'stock', _noRating = false) {
  const P = { power: 1, mass: 1, grip: 1, drag: 1, downforce: 1, brake: 1, agility: 1, stability: 1, ...perf };
  const B = deepClone(BASELINE);
  const body = { ...(BODY[archetype] || BODY.stock) };

  const spec = {
    archetype, perf: P, body,
    geometry: { wheelbase: CAR.wheelbase, trackFront: CAR.trackFront, trackRear: CAR.trackRear, wheelRadius: CAR.wheelRadius, rideHeight: CAR.rideHeight, tireWidth: CAR.tireWidth },
    massDry: B.massDry * P.mass,
    fuelCapacity: B.fuelCapacity,
    fuelStart: B.fuelCapacity,
    cgHeight: B.cgHeight * (1 + 0.15 * (1 - P.stability)) * (archetype === 'superbird' ? 1.02 : 1),
    frontWeight: B.frontWeight,
    susp: B.susp, tire: B.tire, steer: B.steer, brakes: B.brakes, engine: B.engine, gearbox: B.gearbox, diff: B.diff, aero: B.aero,
  };
  spec.massRef = spec.massDry + spec.fuelStart;
  const mr = spec.massRef / (BASELINE.massDry + BASELINE.fuelCapacity);
  // agility: lower yaw inertia, quicker rack, front-biased grip; stability: rear grip, softer rear bar, rearward aero
  const ag = P.agility, st = P.stability;
  spec.inertia = {
    pitch: B.inertia.pitch * mr,
    yaw: B.inertia.yaw * mr * Math.pow(1 / ag, 1.4) * Math.pow(st, 0.3),
    roll: B.inertia.roll * mr,
  };
  spec.tire.mu *= P.grip; spec.tire.muX *= P.grip;
  spec.tire.gripFront = 1 + 0.35 * (ag - 1) - 0.05 * (st - 1);
  spec.tire.gripRear = 1 - 0.15 * (ag - 1) + 0.25 * (st - 1);
  spec.steer.lock *= Math.sqrt(ag); spec.steer.rate *= ag;
  spec.susp.arbR *= clamp(1 - 2.5 * (st - 1), 0.5, 1.5);
  spec.aero.balance = clamp(B.aero.balance - 0.10 * (st - 1) + 0.06 * (ag - 1), 0.36, 0.5);
  spec.engine.powerMul = P.power;
  spec.brakes.maxTorque *= P.brake;
  spec.aero.CdA *= P.drag;
  spec.aero.ClA *= P.downforce;
  if (archetype === 'superbird') spec.aero.cpHeight = 0.62;

  // derived numbers
  const curve = new EngineCurve(spec.engine);
  spec.engine.peakPower = curve.peakPower;           // W at the crank (restricted)
  spec.engine.peakPowerHp = curve.peakPower / 745.7;
  spec.engine.peakPowerRpm = curve.peakPowerRpm;
  spec.engine.peakTorque = curve.peakTorque;
  spec.engine.nominalHp = 750 * P.power;            // unrestricted class rating
  const sp = computeShiftPoints(spec.gearbox, curve, spec.engine.limitRpm);
  spec.gearbox.upRpm = sp.up; spec.gearbox.downRpm = sp.down;
  spec.power = curve.peakPower;
  spec.mass = spec.massRef;
  spec.drag = spec.aero.CdA; spec.downforce = spec.aero.ClA;
  // fuel hint: flat-out consumption per lap of the 2-mile oval (~40 s near peak power all the way round)
  spec.fuelPerLap = spec.engine.bsfc * curve.peakPower * 0.97 * 40;
  if (!_noRating) spec.rating = ratingsFor(spec);
  return spec;
}

// ------------------------------------------------------------------------------------------- estimator
export class Estimator {
  constructor(spec) {
    this.spec = spec;
    const g = spec.geometry;
    this.L = g.wheelbase;
    this.wheelbase = g.wheelbase;
    this.r = g.wheelRadius;
    this.h = spec.cgHeight;
    this.tf = g.trackFront; this.tr = g.trackRear;
    this.wf = spec.frontWeight;
    this.a = this.L * (1 - this.wf);   // CG -> front axle
    this.b = this.L * this.wf;         // CG -> rear axle
    const s = spec.susp;
    // roll stiffness share (springs + bars) -> lateral load transfer distribution
    const kf = 0.5 * s.springF * this.tf * this.tf + s.arbF * this.tf * this.tf;
    const kr = 0.5 * s.springR * this.tr * this.tr + s.arbR * this.tr * this.tr;
    this.rsF = kf / (kf + kr);
    this.curve = new EngineCurve(spec.engine);
    this.ratios = spec.gearbox.ratios;
    this.final = spec.gearbox.final;
    const t = spec.tire;
    this.Fz0 = t.Fz0; this.ls = t.loadSens;
    this.tanAp = Math.tan(t.slipAnglePeak);
    // live-state multipliers (Vehicle updates these)
    this.mass = spec.massRef;
    this.gripF = 1; this.gripR = 1; this.dragMul = 1; this.dfFMul = 1; this.dfRMul = 1; this.powerMul = 1;
    this.topSpeed = this._solveTop();
    this.understeerGradient = this._usg();
  }

  setState(mass, gripF, gripR, dragMul, dfFMul, dfRMul, powerMul) {
    this.mass = mass; this.gripF = gripF; this.gripR = gripR; this.dragMul = dragMul;
    this.dfFMul = dfFMul; this.dfRMul = dfRMul; this.powerMul = powerMul;
  }

  _mu(Fz) { return clamp(1 - this.ls * (Fz / this.Fz0 - 1), 0.55, 1.3); }
  _cap(Fz) { return Fz > 0 ? this._mu(Fz) * Fz : 0; }

  // Lateral-capacity margin (N) of the weaker axle for a steady turn; >= 0 means feasible.
  _cornerMargin(v, k, cb, sb) {
    const sp = this.spec, m = this.mass, ae = sp.aero, t = sp.tire;
    const acc = v * v * k;
    const Fneed = m * (acc * cb - GRAVITY * sb);
    const Np = m * (GRAVITY * cb + acc * sb);
    if (Np <= 0) return -1;
    const q = 0.5 * ae.rho * v * v;
    const Df = q * ae.ClA * ae.balance * this.dfFMul, Dr = q * ae.ClA * (1 - ae.balance) * this.dfRMul;
    const Nf = Np * this.wf + Df, Nr = Np * (1 - this.wf) + Dr;
    const LT = Math.abs(Fneed) * this.h;
    // lateral load transfer per axle (the inside wheel cannot go below zero load)
    const dF = Math.min(LT * this.rsF / this.tf, 0.5 * Nf), dR = Math.min(LT * (1 - this.rsF) / this.tr, 0.5 * Nr);
    const capF = t.mu * t.gripFront * this.gripF * (this._cap(0.5 * Nf + dF) + this._cap(0.5 * Nf - dF));
    let capR = t.mu * t.gripRear * this.gripR * (this._cap(0.5 * Nr + dR) + this._cap(0.5 * Nr - dR));
    // rear tyres must also deliver the drive force that holds the speed (aero + rolling + cornering drag)
    const Fx = q * ae.CdA * this.dragMul + t.rollingResistance * (Nf + Nr) + 0.03 * Math.abs(Fneed);
    const capRx = capR * t.muX / t.mu;
    const u = Fx / Math.max(1, capRx);
    capR *= u < 1 ? Math.sqrt(1 - u * u) : 0;
    const Ff = Math.abs(Fneed) * this.b / this.L, Fr = Math.abs(Fneed) * this.a / this.L;
    return Math.min(capF - Ff, capR - Fr);
  }

  // Max steady-state speed (m/s) on a circular path of curvature |k| (1/m) on a surface banked by `bank` (rad,
  // + = normal tilted toward the corner centre). True limit, no safety margin.
  maxCornerSpeed(k, bank = 0) {
    k = Math.abs(k);
    if (k < 1e-6) return 200;
    const cb = Math.cos(bank), sb = Math.sin(bank);
    let lo = 0;
    if (sb > 0) lo = Math.sqrt(GRAVITY * sb / (cb * k)) * 0.999;   // neutral speed: tyres carry no lateral load
    if (this._cornerMargin(lo, k, cb, sb) < 0) {
      // even the neutral speed fails (very steep adverse banking): search downward
      let a = 0, b = lo;
      for (let i = 0; i < 30; i++) { const mid = 0.5 * (a + b); if (this._cornerMargin(mid, k, cb, sb) >= 0) a = mid; else b = mid; }
      return a;
    }
    let hi = 160;
    if (this._cornerMargin(hi, k, cb, sb) >= 0) return hi;
    for (let i = 0; i < 34; i++) {
      const mid = 0.5 * (lo + hi);
      if (this._cornerMargin(mid, k, cb, sb) >= 0) lo = mid; else hi = mid;
    }
    return lo;
  }

  // Max horizontal lateral acceleration (m/s^2) at speed v on a surface banked by `bank` (toward the turn centre).
  maxLateralAccel(v, bank = 0) {
    v = Math.max(1, Math.abs(v));
    const cb = Math.cos(bank), sb = Math.sin(bank);
    // bisection on lateral acceleration (curvature = a/v^2)
    let lo = 0, hi = 80;
    if (sb > 0) lo = GRAVITY * sb / cb;
    if (this._cornerMargin(v, lo / (v * v), cb, sb) < 0) return lo;
    for (let i = 0; i < 30; i++) {
      const mid = 0.5 * (lo + hi);
      if (this._cornerMargin(v, mid / (v * v), cb, sb) >= 0) lo = mid; else hi = mid;
    }
    return lo;
  }

  // Wheel force available from the engine at speed v (best gear, full throttle), N.
  _engineForce(v) {
    const sp = this.spec, r = this.r, eta = sp.gearbox.efficiency, lim = sp.engine.limitRpm;
    let best = 0;
    for (let g = 0; g < this.ratios.length; g++) {
      const G = this.ratios[g] * this.final;
      let rpm = Math.abs(v) / r * G * RPM;
      if (rpm > lim) continue;
      let T;
      if (rpm < sp.gearbox.launchRpm && g === 0) T = Math.min(this.curve.torque(sp.gearbox.launchRpm), sp.gearbox.clutchTorque);
      else T = this.curve.torque(Math.max(rpm, sp.engine.idleRpm));
      const F = T * this.powerMul * G * eta / r;
      if (F > best) best = F;
    }
    return best;
  }

  // Best full-throttle forward acceleration on flat ground (m/s^2) incl. drag, rolling, driveline, traction.
  accelAt(v) {
    const sp = this.spec, m = this.mass, ae = sp.aero, t = sp.tire;
    const q = 0.5 * ae.rho * v * v;
    const D = q * ae.ClA * (ae.balance * this.dfFMul + (1 - ae.balance) * this.dfRMul);
    const Dr = q * ae.ClA * (1 - ae.balance) * this.dfRMul;
    const Fe = this._engineForce(v);
    const Wr = m * GRAVITY * (1 - this.wf) + Dr;
    const mux = t.muX * t.gripRear * this.gripR * this._mu(0.5 * Wr);
    const Ftr = mux * Wr / Math.max(0.2, 1 - mux * this.h / this.L);
    const F = Math.min(Fe, Ftr * 0.97);
    const drag = q * ae.CdA * this.dragMul + t.rollingResistance * (m * GRAVITY + D);
    // rotating inertia (wheels + engine in a mid gear)
    const G = this.ratios[1] * this.final;
    const mEff = m + (4 * t.wheelInertia + sp.engine.inertia * G * G) / (this.r * this.r);
    return (F - drag) / mEff;
  }

  // Best (ABS-limited) braking deceleration (positive m/s^2) at speed v on flat ground, incl. drag + downforce.
  brakeAt(v) {
    const sp = this.spec, m = this.mass, ae = sp.aero, t = sp.tire, br = sp.brakes;
    const q = 0.5 * ae.rho * v * v;
    const Df = q * ae.ClA * ae.balance * this.dfFMul, Dr = q * ae.ClA * (1 - ae.balance) * this.dfRMul;
    const drag = q * ae.CdA * this.dragMul;
    let a = 9;
    for (let it = 0; it < 3; it++) {
      const tr = m * a * this.h / this.L;
      const Nf = m * GRAVITY * this.wf + Df + tr, Nr = Math.max(0, m * GRAVITY * (1 - this.wf) + Dr - tr);
      const gf = t.muX * t.gripFront * this.gripF * this._mu(0.5 * Nf) * Nf * 0.96;
      const gr = t.muX * t.gripRear * this.gripR * this._mu(0.5 * Nr) * Nr * 0.96;
      const Ff = Math.min(gf, br.maxTorque * br.bias / this.r), Fr = Math.min(gr, br.maxTorque * (1 - br.bias) / this.r);
      a = (Ff + Fr + drag + t.rollingResistance * (m * GRAVITY + Df + Dr)) / (m + 4 * t.wheelInertia / (this.r * this.r));
    }
    return a;
  }

  // Assisted (speed-sensitive) steering limit: enough wheel angle for the grip limit plus a slip-angle margin.
  maxSteerAngle(v) {
    const st = this.spec.steer;
    v = Math.abs(v);
    if (v < 8) return st.lock;
    const aLat = this.maxLateralAccel(v, 0);
    return clamp(this.L * aLat / (v * v) + st.assistMargin * this.spec.tire.slipAnglePeak, st.minAssist, st.lock);
  }

  _solveTop() {
    let v = 30;
    for (; v < 150; v += 0.25) if (this.accelAt(v) <= 0) break;
    let lo = v - 0.25, hi = v;
    for (let i = 0; i < 20; i++) { const mid = 0.5 * (lo + hi); if (this.accelAt(mid) > 0) lo = mid; else hi = mid; }
    return lo;
  }

  // Linear-range understeer gradient (rad of steer per m/s^2 of lateral acceleration), incl. a load-transfer term.
  _usg() {
    const sp = this.spec, t = sp.tire, m = this.mass;
    const BC = 3.2;   // initial slope of the normalised curve (Tire.js C=1.45,E=0.3)
    const Fzf = 0.5 * m * GRAVITY * this.wf, Fzr = 0.5 * m * GRAVITY * (1 - this.wf);
    const Cf = 2 * t.mu * t.gripFront * Fzf * BC / this.tanAp;
    const Cr = 2 * t.mu * t.gripRear * Fzr * BC / this.tanAp;
    const lin = m * (this.b / (this.L * Cf) - this.a / (this.L * Cr));
    // front-biased roll stiffness costs front grip as lateral g builds -> extra understeer (fitted on the skidpad)
    return lin + 0.0018 * (this.rsF - 0.5) + 0.0006;
  }
}

export function estimate(spec) { return new Estimator(spec); }

// ------------------------------------------------------------------------------------------- ratings
let _base = null;
function rawScores(spec) {
  const est = new Estimator(spec);
  const vTop = est.topSpeed;
  // 0-100 mph point-mass integration with 0.13 s shift gaps
  let v = 0, t = 0; const dt = 0.01, target = 44.704;
  while (v < target && t < 30) { v += est.accelAt(v) * dt; t += dt; }
  const t100 = t + spec.gearbox.shiftTime;
  const aLat = est.maxLateralAccel(45, 0);
  const dec = est.brakeAt(26.8);
  return { vTop, t100, aLat, dec };
}
function ratingsFor(spec) {
  if (!_base) _base = rawScores(buildSpec({}, 'stock', true));
  const s = rawScores(spec), b = _base, P = spec.perf;
  const r = (x) => Math.round(clamp(x, 0, 100));
  return {
    topSpeed: r(62 + (s.vTop / b.vTop - 1) * 700),
    acceleration: r(62 + (b.t100 / s.t100 - 1) * 500),
    handling: r(62 + (s.aLat / b.aLat - 1) * 600 + (P.agility - 1) * 180),
    braking: r(62 + (s.dec / b.dec - 1) * 700),
    stability: r(62 + (P.stability - 1) * 350 + (1 - P.agility) * 80 + (P.downforce - 1) * 100),
  };
}
