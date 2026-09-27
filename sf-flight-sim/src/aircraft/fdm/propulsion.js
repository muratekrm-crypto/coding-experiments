// Engines: piston + fixed-pitch propeller (C172), high-bypass turbofans (A320) and
// afterburning turbofans (F/A-18). Each exposes the same outputs:
//   thrust (N, along body -Z), torque (N·m reaction about body +Z, roll-left +), rpm, n1 (%),
//   power (0..1), ab (0..1), fuelFlow (kg/s), slipDv / swirl (m/s, props), running, starting.

import { clamp, interp, moveToward, smoothstep } from './util.js';

const TWO_PI = 2 * Math.PI;

class PistonProp {
  constructor(cfg, def) {
    this.cfg = cfg;
    const p = def.geometry.props[0];
    this.D = p.diameter;
    this.A = Math.PI * (p.diameter / 2) ** 2;
    this.spin = p.spin || 1;
    this.rpmMax = def.perf.maxRpm || 2700;
    this.Pmax = def.perf.powerKW * 1000;
    this.PindMax = this.Pmax / (1 - cfg.frictionFrac);
    this.PfMax = this.PindMax * cfg.frictionFrac;
    this.omega = 0; this.running = true; this.starting = 0;
    this.thrust = 0; this.torque = 0; this.rpm = 0; this.n1 = 0; this.power = 0; this.ab = 0; this.fuelFlow = 0;
    this.slipDv = 0; this.swirl = 0; this.Q = 0;
  }
  _loads(omega, V, rho) {
    const n = Math.max(omega / TWO_PI, 0.5);
    const J = clamp(V / (n * this.D), -0.5, 2.0);
    const c = this.cfg;
    const CT = interp(c.J, c.CT, J), CP = interp(c.J, c.CP, J);
    const n2 = (omega / TWO_PI) ** 2;
    this._T = CT * rho * n2 * this.D ** 4;
    this._Qp = (CP * rho * n2 * this.D ** 5) / TWO_PI;
    this._J = J;
  }
  _engineTorque(omega, throttle, sigma) {
    const r = omega / (TWO_PI * this.rpmMax / 60);
    const altF = clamp(1.132 * sigma - 0.132, 0, 1);
    const map = this.cfg.idleMap + (1 - this.cfg.idleMap) * throttle;
    const Pind = this.running ? this.PindMax * r * map * altF : 0;
    const Pf = this.PfMax * r * r + 400 * r;
    const w = Math.max(omega, 20);
    return { Q: (Pind - Pf) / w, P: Math.max(0, Pind - Pf) };
  }
  reset(running, throttle, V, atm) {
    this.running = running; this.starting = 0;
    if (!running) { this.omega = 0; this.update(0.01, throttle, V, atm, 0); return; }
    // Solve the RPM equilibrium by bisection.
    let lo = 20, hi = 400;
    for (let i = 0; i < 50; i++) {
      const w = (lo + hi) / 2;
      this._loads(w, V, atm.rho);
      const e = this._engineTorque(w, throttle, atm.sigma);
      if (e.Q - this._Qp > 0) lo = w; else hi = w;
    }
    this.omega = (lo + hi) / 2;
    this.update(0.0001, throttle, V, atm, 0);
  }
  start() { if (!this.running && this.starting <= 0) this.starting = 1.6; }
  stop() { this.running = false; this.starting = 0; }
  update(dt, throttle, V, atm, mach) {
    if (this.starting > 0) {
      this.starting -= dt;
      if (this.starting <= 0.6 && this.omega > 35) { this.running = true; this.starting = 0; }
    }
    this._loads(this.omega, V, atm.rho);
    const e = this._engineTorque(this.omega, throttle, atm.sigma);
    let Qe = e.Q;
    if (this.starting > 0) Qe += 90;
    const I = this.cfg.inertia;
    let dw = ((Qe - this._Qp) / I) * dt;
    if (this.omega + dw < 0) dw = -this.omega;
    // static friction: a stopped prop stays stopped unless driven
    this.omega = Math.max(0, this.omega + dw);
    if (!this.running && this.starting <= 0 && this.omega < 8 && Math.abs(this._Qp) < 25) this.omega = moveToward(this.omega, 0, 40 * dt);
    this._loads(this.omega, V, atm.rho);
    this.thrust = this._T;
    this.Q = Math.max(0, Qe);
    this.torque = this.Q * this.spin;
    this.rpm = (this.omega * 60) / TWO_PI;
    this.n1 = (this.rpm / this.rpmMax) * 100;
    this.power = clamp(e.P / this.Pmax, 0, 1.2);
    this.fuelFlow = this.running ? (e.P * this.cfg.bsfc) / 3.6e6 + 0.0004 : 0;
    const T = Math.max(this._T, 0);
    const Vs = Math.max(V, 0);
    this.slipDv = Math.sqrt(Vs * Vs + (2 * T) / (atm.rho * this.A)) - Vs;
    this.swirl = this.cfg.swirl * this.slipDv * clamp(this.omega / 150, 0, 1);
    this.ab = 0;
  }
}

class Turbofan {
  constructor(cfg, def) {
    this.cfg = cfg;
    this.T0 = (def.perf.thrustKN || def.perf.thrustKNDry) * 1000 * (def.perf.engines || 1);
    this.TAB = def.perf.thrustKNAB ? def.perf.thrustKNAB * 1000 * (def.perf.engines || 1) : 0;
    this.n1 = cfg.idleN1; this.running = true; this.starting = 0; this.ab = 0;
    this.thrust = 0; this.torque = 0; this.rpm = 0; this.power = 0; this.fuelFlow = 0; this.slipDv = 0; this.swirl = 0;
    this.reverse = 0;
  }
  _cmd(throttle) {
    const c = this.cfg;
    const dry = this.TAB ? clamp(throttle / c.abGate, 0, 1) : clamp(throttle, 0, 1);
    return this.running ? c.idleN1 + (100 - c.idleN1) * dry : 0;
  }
  _abReq(throttle) {
    if (!this.TAB || !this.running) return 0;
    return clamp((throttle - this.cfg.abGate) / (1 - this.cfg.abGate), 0, 1);
  }
  reset(running, throttle, V, atm, mach = 0) {
    this.running = running; this.starting = 0;
    this.n1 = running ? this._cmd(throttle) : 0;
    this.ab = this.n1 > 95 ? this._abReq(throttle) : 0;
    this.update(0.0001, throttle, V, atm, mach);
  }
  start() { if (!this.running && this.starting <= 0) this.starting = 8; }
  stop() { this.running = false; this.starting = 0; }
  update(dt, throttle, V, atm, mach) {
    const c = this.cfg;
    let target;
    if (this.starting > 0) {
      this.starting -= dt;
      target = c.idleN1 + 2;
      if (this.n1 >= c.idleN1 - 0.5) { this.running = true; this.starting = 0; }
    } else {
      target = this.running ? this._cmd(throttle) : Math.min(18, mach * 40);
    }
    // Spool dynamics: slow from idle, faster near the top; decel faster.
    const d = target - this.n1;
    if (d > 0) {
      const rate = c.spoolUp * (0.25 + 0.75 * smoothstep(c.idleN1, 75, this.n1));
      this.n1 += Math.min(d, rate * dt, (d / c.tau) * dt + 0.02 * dt);
    } else {
      this.n1 += Math.max(d, -c.spoolDown * dt, (d / c.tau) * dt - 0.02 * dt);
    }
    const abReq = this.n1 > 94 ? this._abReq(throttle) : 0;
    this.ab = moveToward(this.ab, abReq, (abReq > this.ab ? 1.6 : 3) * dt);
    const sigma = atm.sigma;
    const M = clamp(mach, 0, 2.2);
    const lapse = Math.pow(sigma, c.lapseExp) * (1 + c.lapseM1 * M + c.lapseM2 * M * M);
    const tf = interp(c.tfN1, c.tfT, this.n1);
    // fixed inlets lose pressure recovery at high supersonic Mach
    const inlet = c.inletMach ? 1 - 0.55 * smoothstep(c.inletMach, c.inletMach + 0.5, M) : 1;
    let T = this.T0 * tf * lapse * inlet - c.ramDrag * this.T0 * M * sigma * (1 - this.n1 / 100);
    if (this.TAB && this.ab > 0) {
      const lapseAB = Math.pow(sigma, c.lapseExpAB) * (1 + c.abM1 * M + c.abM2 * M * M);
      T += (this.TAB - this.T0) * this.ab * lapseAB * inlet;
    }
    this.thrust = T;
    this.torque = 0;
    this.rpm = this.n1 * (c.fanRpm / 100);
    this.power = clamp(this.TAB ? (T / this.TAB) : (T / this.T0), 0, 1.2);
    const dryT = Math.max(0, this.T0 * tf * lapse);
    this.fuelFlow = this.running ? dryT * c.tsfc + (this.TAB ? (this.TAB - this.T0) * this.ab * c.tsfcAB : 0) + c.idleFlow : 0;
  }
}

export function createPropulsion(cfg, def) {
  return cfg.type === 'piston' ? new PistonProp(cfg, def) : new Turbofan(cfg, def);
}
