// 6-DOF rigid-body flight model. Quaternion attitude (body->world), body angular rates,
// semi-implicit Euler with physics sub-steps (4 when ground contact is possible, else 2)
// inside the engine's fixed 120 Hz step. Forces: strip aerodynamics, propulsion (+ prop
// torque / P-factor / gyroscopics), landing gear & hard points, gravity.

import * as THREE from 'three';
import { DEG, RAD, G0, clamp, wrap360 } from './util.js';
import { atmosphere, casFromTas } from './atmosphere.js';
import { buildAero, evaluate } from './aero.js';
import { createPropulsion } from './propulsion.js';
import { GearSystem } from './gear.js';
import { WindModel } from './wind.js';
import { FDM_TYPES } from './types.js';

const _dq = new THREE.Quaternion();
const _gOut = { normal: new THREE.Vector3() };
const NO_ENV = { wind: { x: 0, y: 0, z: 0 }, weather: { turbulence: 0 } };

export class FlightModel {
  constructor(def, { seed = 12345 } = {}) {
    this.def = def;
    this.typeId = def.id;
    this.cfg = FDM_TYPES[def.id];
    this.mass = def.mass.typical;
    const I = def.mass.inertia;                 // [roll, pitch, yaw] (aero axes)
    this.Ix = I[1]; this.Iy = I[2]; this.Iz = I[0];  // body x = pitch, y = yaw, z = roll
    this.aero = buildAero(def, this.cfg.aero);
    this.engine = createPropulsion(this.cfg.engine, def);
    this.gear = new GearSystem(def, this.cfg.gear, this.mass);
    this.wind = new WindModel(seed);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.omega = new THREE.Vector3();
    this.omegaDot = new THREE.Vector3();
    this.specific = new THREE.Vector3();        // body specific force (m/s^2, excl. gravity)
    this.R = new Float64Array(9);
    this.ctl = { elevator: 0, aileron: 0, rudder: 0, stab: 0, flapPos: 0, flapDeg: 0, slatDeg: 0, spoiler: 0, gearPos: 1, lef: 0,
      steer: 0, brakeL: 0, brakeR: 0, throttle: 0 };
    this.eps = 0;
    this.atm = atmosphere(0, {});
    this.ao = {};
    this.ctx = { rho: 1.225, mach: 0, vbx: 0, vby: 0, vbz: 0, wx: 0, wy: 0, wz: 0, dWdX: 0, dWdZ: 0, dVdZ: 0, hWing: 100, eps: 0, slipDv: 0, swirl: 0, ctl: this.ctl };
    this.Fb = [0, 0, 0]; this.Mb = [0, 0, 0]; this.Fw = [0, 0, 0]; this.Mw = [0, 0, 0];
    const eng = def.geometry.props?.[0]?.position || null;
    const engs = def.geometry.engines || [];
    this.thrustPos = eng ? eng.slice() : engs.length ? [0, engs.reduce((a, e) => a + e.position[1], 0) / engs.length, engs.reduce((a, e) => a + e.position[2], 0) / engs.length] : [0, 0, 0];
    this.prop = def.geometry.props?.[0] || null;
    this.kEps = (this.cfg.aero.downwash ?? 1) * 2 / (Math.PI * this.aero.surfaces.wing.AR);
    this.lt = Math.max(2, this.aero.surfaces.htail.list[0].pz);
    this.groundH = 0; this.groundType = 'ground'; this.groundWater = false; this.groundName = '';
    this.contactActive = false;
    this.time = 0;
    this.useTurbulence = true;
    this.va = new THREE.Vector3();   // air-relative velocity (world)
    this.vb = new THREE.Vector3();   // air-relative velocity (body)
    this.alpha = 0; this.beta = 0; this.tas = 0; this.ias = 0; this.mach = 0;
    this.lowestY = -1;               // lowest contact point (body y) for AGL
    const gc = def.geometry.gear;
    this.lowestY = Math.min(gc.nose.contact[1], gc.mainL.contact[1], gc.mainR.contact[1]);
    // body pitch (deg) when all three wheels rest on flat ground
    this.groundPitch = Math.atan((gc.nose.contact[1] - (gc.mainL.contact[1] + gc.mainR.contact[1]) / 2) / (gc.nose.contact[2] - (gc.mainL.contact[2] + gc.mainR.contact[2]) / 2)) * RAD;
    this.bellyY = Math.min(...(this.cfg.gear.hardPoints || []).filter((h) => h.kind === 'belly').map((h) => h.p[1]), -0.5);
    this.updateR();
  }

  updateR() {
    const { x, y, z, w } = this.quat, R = this.R;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
  }

  /** Accumulate a WORLD force at a WORLD offset from the CG (used by the gear). */
  addWorldForceAt(Fx, Fy, Fz, rx, ry, rz) {
    const F = this.Fw, M = this.Mw;
    F[0] += Fx; F[1] += Fy; F[2] += Fz;
    M[0] += ry * Fz - rz * Fy; M[1] += rz * Fx - rx * Fz; M[2] += rx * Fy - ry * Fx;
  }

  setAttitude(headingDeg, pitchDeg, rollDeg) {
    const e = new THREE.Euler(pitchDeg * DEG, -headingDeg * DEG, -rollDeg * DEG, 'YXZ');
    this.quat.setFromEuler(e);
    this.updateR();
  }

  /** Ground under the CG (once per fixed step) + contact point sampling when low. */
  sampleGround(world) {
    if (!world) { this.groundH = -1e9; this.contactActive = false; return; }
    const g = world.getGround(this.pos.x, this.pos.z, this.pos.y, _gOut);
    this.groundH = g.height; this.groundType = g.type; this.groundWater = !!g.water; this.groundName = g.name;
    const reach = this.def.geometry.span * 0.5 + this.def.geometry.length * 0.5 + 25;
    const low = this.pos.y - this.groundH < reach;
    if (low) { this.gear.queryGround(world, this, _gOut); this.contactActive = true; }
    else if (this.contactActive) { this.gear.invalidate(); this.contactActive = false; }
  }

  /** Aerodynamic + propulsive + gear loads in the body frame (into this.Fb / this.Mb). */
  computeForces(h, env, withGear = true) {
    const R = this.R, ctx = this.ctx, w = this.wind;
    const turb = this.useTurbulence && env !== NO_ENV;
    const wx = w.mean.x + (turb ? w.turb.x : 0), wy = w.mean.y + (turb ? w.turb.y : 0), wz = w.mean.z + (turb ? w.turb.z : 0);
    const vax = this.vel.x - wx, vay = this.vel.y - wy, vaz = this.vel.z - wz;
    this.va.set(vax, vay, vaz);
    const vbx = R[0] * vax + R[3] * vay + R[6] * vaz, vby = R[1] * vax + R[4] * vay + R[7] * vaz, vbz = R[2] * vax + R[5] * vay + R[8] * vaz;
    this.vb.set(vbx, vby, vbz);
    const V = Math.hypot(vbx, vby, vbz);
    const atm = this.atm;
    ctx.rho = atm.rho; ctx.mach = V / atm.a;
    ctx.vbx = vbx; ctx.vby = vby; ctx.vbz = vbz;
    ctx.wx = this.omega.x; ctx.wy = this.omega.y; ctx.wz = this.omega.z;
    ctx.dWdX = turb ? w.dWdX : 0; ctx.dWdZ = turb ? w.dWdZ : 0; ctx.dVdZ = turb ? w.dVdZ : 0;
    ctx.hWing = this.pos.y + R[4] * this.aero.surfaces.wing.yRoot - this.groundH;
    ctx.eps = this.eps;
    ctx.slipDv = this.engine.slipDv; ctx.swirl = this.engine.swirl;
    const ao = evaluate(this.aero, ctx, this.ao);
    // downwash lag (tail sees the wing's lift ~ l_t / V later)
    const epsT = this.kEps * ao.clWing * ao.phi;
    this.eps += (epsT - this.eps) * (1 - Math.exp((-h * Math.max(V, 5)) / this.lt));

    let fx = ao.fx, fy = ao.fy, fz = ao.fz, mx = ao.mx, my = ao.my, mz = ao.mz;
    // thrust along body -Z at the thrust point
    const T = this.engine.thrust, tp = this.thrustPos;
    fz -= T;
    mx += tp[1] * -T; my -= tp[0] * -T;
    if (this.prop) {
      const ec = this.cfg.engine;
      mz += this.engine.torque;
      const alphaB = Math.atan2(-vby, -vbz);
      my += (ec.pFactor || 0) * Math.max(T, 0) * clamp(alphaB, -0.4, 0.4) * (this.prop.diameter / 2) * (this.prop.spin || 1);
    }
    this.Fb[0] = fx; this.Fb[1] = fy; this.Fb[2] = fz; this.Mb[0] = mx; this.Mb[1] = my; this.Mb[2] = mz;
    this.alpha = Math.atan2(-vby, -vbz); this.beta = V > 0.5 ? Math.asin(clamp(vbx / V, -1, 1)) : 0; this.tas = V; this.mach = ctx.mach;

    if (withGear && this.contactActive) {
      const Fw = this.Fw, Mw = this.Mw;
      Fw[0] = Fw[1] = Fw[2] = 0; Mw[0] = Mw[1] = Mw[2] = 0;
      this.gear.gearPos = this.ctl.gearPos;
      const wl = this.gear.wheels;
      wl[0].steer = this.ctl.steer; wl[1].brake = this.ctl.brakeL; wl[2].brake = this.ctl.brakeR; wl[0].brake = 0;
      this.gear.compute(h, this, this, this.time);
      // world -> body
      this.Fb[0] += R[0] * Fw[0] + R[3] * Fw[1] + R[6] * Fw[2];
      this.Fb[1] += R[1] * Fw[0] + R[4] * Fw[1] + R[7] * Fw[2];
      this.Fb[2] += R[2] * Fw[0] + R[5] * Fw[1] + R[8] * Fw[2];
      this.Mb[0] += R[0] * Mw[0] + R[3] * Mw[1] + R[6] * Mw[2];
      this.Mb[1] += R[1] * Mw[0] + R[4] * Mw[1] + R[7] * Mw[2];
      this.Mb[2] += R[2] * Mw[0] + R[5] * Mw[1] + R[8] * Mw[2];
    }
  }

  integrate(h) {
    const R = this.R, F = this.Fb, M = this.Mb, m = this.mass;
    const ax = (R[0] * F[0] + R[1] * F[1] + R[2] * F[2]) / m;
    const ay = (R[3] * F[0] + R[4] * F[1] + R[5] * F[2]) / m - G0;
    const az = (R[6] * F[0] + R[7] * F[1] + R[8] * F[2]) / m;
    this.specific.set(F[0] / m, F[1] / m, F[2] / m);
    this.vel.x += ax * h; this.vel.y += ay * h; this.vel.z += az * h;
    this.pos.x += this.vel.x * h; this.pos.y += this.vel.y * h; this.pos.z += this.vel.z * h;
    const w = this.omega;
    let Mx = M[0], My = M[1];
    if (this.prop) {
      const ec = this.cfg.engine;
      const Hz = -(ec.gyro || 0) * (this.engine.omega || 0) * (this.prop.spin || 1);
      Mx += -w.y * Hz; My += w.x * Hz;
    }
    const dwx = (Mx - (this.Iz - this.Iy) * w.y * w.z) / this.Ix;
    const dwy = (My - (this.Ix - this.Iz) * w.z * w.x) / this.Iy;
    const dwz = (M[2] - (this.Iy - this.Ix) * w.x * w.y) / this.Iz;
    this.omegaDot.set(dwx, dwy, dwz);
    w.x += dwx * h; w.y += dwy * h; w.z += dwz * h;
    const wl = Math.hypot(w.x, w.y, w.z);
    if (wl > 1e-9) {
      const a = wl * h * 0.5, s = Math.sin(a) / wl;
      _dq.set(w.x * s, w.y * s, w.z * s, Math.cos(a));
      this.quat.multiply(_dq).normalize();
    }
    this.updateR();
  }

  /** One fixed step (dt = 1/120 s). */
  step(dt, env, world) {
    this.time += dt;
    atmosphere(this.pos.y, this.atm);
    this.sampleGround(world);
    const agl = this.pos.y - this.groundH;
    this.wind.update(dt, env || NO_ENV, Math.max(0, agl + this.lowestY), this.vel, this.def.geometry.span, this.def.geometry.length);
    const Vax = Math.max(0, -this.vb.z);
    this.engine.update(dt, this.ctl.throttle, Vax, this.atm, this.mach);
    const n = this.contactActive ? 4 : 2;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.computeForces(h, env || NO_ENV, true);
      this.integrate(h);
    }
  }

  // ------------------------------------------------------------------ spawning helpers

  /** Place the aircraft at rest on the ground with the wheels at static compression. */
  placeOnGround(world, x, z, headingDeg) {
    const g = this.def.geometry.gear;
    const n = g.nose.contact, l = g.mainL.contact, r = g.mainR.contact;
    const zm = (l[2] + r[2]) / 2, ym = (l[1] + r[1]) / 2;
    // wheel contact points level: tan(pitch) = (yNose - yMain) / (zNose - zMain)
    let pitch = Math.atan((n[1] - ym) / (n[2] - zm)) * RAD;
    // Keep it simple: flat-ish ground assumption refined with the local slope.
    const hdg = headingDeg * DEG;
    const fx = Math.sin(hdg), fz = -Math.cos(hdg);
    const wb = zm - n[2], track = r[0] - l[0];
    const hAt = (dx, dz) => (world ? world.getGround(x + dx, z + dz, Infinity, _gOut).height : 0);
    const hN = hAt(fx * wb * 0.9, fz * wb * 0.9), hM = hAt(0, 0);
    const hL = hAt(-fz * -track / 2, fx * -track / 2), hR = hAt(-fz * track / 2, fx * track / 2);
    // (right vector = (-fz, fx) rotated: heading dir (fx,fz), right = (-fz, fx)?) -> right = ( -fz, 0, fx )? verify: north(0,-1) -> right should be east (1,0): (-(-1), 0) = (1, 0) ok
    pitch += Math.atan2(hN - hM, wb * 0.9) * RAD;
    const roll = Math.atan2(hL - hR, track) * RAD;
    this.setAttitude(headingDeg, pitch, roll);
    const R = this.R;
    let ySum = 0, cnt = 0;
    for (const c of [n, l, r]) {
      const wx = R[0] * c[0] + R[1] * c[1] + R[2] * c[2], wy = R[3] * c[0] + R[4] * c[1] + R[5] * c[2], wz = R[6] * c[0] + R[7] * c[1] + R[8] * c[2];
      const gh = world ? world.getGround(x + wx, z + wz, Infinity, _gOut).height : 0;
      ySum += gh - wy; cnt++;
    }
    this.pos.set(x, ySum / cnt, z);
    this.vel.set(0, 0, 0); this.omega.set(0, 0, 0); this.omegaDot.set(0, 0, 0);
    this.eps = 0;
    this.gear.resetState();
    this.wind.reset();
    this.contactActive = false;
    atmosphere(this.pos.y, this.atm);
    this.sampleGround(world);
  }

  /**
   * Trim for steady wings-level flight at `tas` (m/s) and flight-path angle gamma.
   * Solves angle of attack, trim control (elevator / stab) and throttle.
   * Returns { alpha, trim, throttle, ok }.
   */
  trimAirborne(pos, headingDeg, tas, gamma = 0, trimKey = 'elevator', lateral = false) {
    this.pos.copy(pos);
    atmosphere(this.pos.y, this.atm);
    this.groundH = -1e6; this.contactActive = false; this.gear.invalidate();
    this.wind.reset();
    this.omega.set(0, 0, 0);
    const hdg = headingDeg * DEG;
    const dir = { x: Math.sin(hdg), z: -Math.cos(hdg) };
    const nU = lateral ? 5 : 3;
    const x = [3 * DEG, this.ctl[trimKey] || 0, 0.5, this.ctl.aileron || 0, this.ctl.rudder || 0].slice(0, nU);
    const resid = (v, out) => {
      const al = v[0], tr = v[1], th = v[2];
      this.setAttitude(headingDeg, (al + gamma) * RAD, 0);
      this.vel.set(dir.x * tas * Math.cos(gamma), tas * Math.sin(gamma), dir.z * tas * Math.cos(gamma));
      this.ctl[trimKey] = tr;
      if (lateral) { this.ctl.aileron = v[3]; this.ctl.rudder = v[4]; }
      this.ctl.throttle = clamp(th, 0, 1);
      this.engine.reset(true, this.ctl.throttle, tas * Math.cos(al), this.atm, tas / this.atm.a);
      if (th > 1) this.engine.thrust *= 1 + (th - 1) * 0.8;
      if (th < 0) this.engine.thrust += th * 0.3 * Math.abs(this.engine.thrust) + th * 2000;
      for (let k = 0; k < 3; k++) { this.computeForces(1, NO_ENV, false); this.eps = this.kEps * this.ao.clWing * this.ao.phi; }
      this.computeForces(1, NO_ENV, false);
      const R = this.R, F = this.Fb;
      const ax = (R[0] * F[0] + R[1] * F[1] + R[2] * F[2]) / this.mass;
      const ay = (R[3] * F[0] + R[4] * F[1] + R[5] * F[2]) / this.mass - G0;
      const az = (R[6] * F[0] + R[7] * F[1] + R[8] * F[2]) / this.mass;
      const vx = this.vel.x / tas, vy = this.vel.y / tas, vz = this.vel.z / tas;
      const nx = -vx * vy, ny = 1 - vy * vy, nz = -vz * vy;
      const nl = Math.hypot(nx, ny, nz);
      out[0] = ax * vx + ay * vy + az * vz;
      out[1] = (ax * nx + ay * ny + az * nz) / nl;
      out[2] = (this.Mb[0] / this.Ix) * 10;
      if (lateral) { out[3] = (this.Mb[2] / this.Iz) * 10; out[4] = (this.Mb[1] / this.Iy) * 10; }
      return out;
    };
    const r0 = new Array(nU).fill(0), r1 = new Array(nU).fill(0);
    const d = [2e-4, 2e-4, 1e-3, 2e-4, 2e-4];
    const lim = [3 * DEG, 3 * DEG, 0.2, 3 * DEG, 3 * DEG];
    let ok = false;
    for (let it = 0; it < 80; it++) {
      resid(x, r0);
      let err = 0; for (const e of r0) err += Math.abs(e);
      if (err < 1e-4) { ok = true; break; }
      const J = [];
      for (let i = 0; i < nU; i++) J.push(new Array(nU).fill(0));
      for (let j = 0; j < nU; j++) {
        const xs = x.slice(); xs[j] += d[j];
        resid(xs, r1);
        for (let i = 0; i < nU; i++) J[i][j] = (r1[i] - r0[i]) / d[j];
      }
      const dx = solveN(J, r0);
      if (!dx) break;
      for (let j = 0; j < nU; j++) x[j] -= clamp(dx[j], -lim[j], lim[j]);
      x[0] = clamp(x[0], -10 * DEG, 25 * DEG);
      x[1] = clamp(x[1], -30 * DEG, 30 * DEG);
      x[2] = clamp(x[2], -0.5, 1.6);
      if (lateral) { x[3] = clamp(x[3], -15 * DEG, 15 * DEG); x[4] = clamp(x[4], -20 * DEG, 20 * DEG); }
    }
    resid(x, r0);
    const res = { alpha: x[0], trim: x[1], throttle: clamp(x[2], 0, 1), rawThrottle: x[2], aileron: lateral ? x[3] : 0, rudder: lateral ? x[4] : 0, ok };
    this.ctl.throttle = res.throttle;
    this.engine.reset(true, res.throttle, tas, this.atm, tas / this.atm.a);
    this.eps = this.kEps * this.ao.clWing * this.ao.phi;
    this.omega.set(0, 0, 0); this.omegaDot.set(0, 0, 0);
    return res;
  }

  /** Fill the physics part of the §9 state object. */
  writeState(s) {
    const R = this.R;
    s.position.copy(this.pos);
    s.quaternion.copy(this.quat);
    s.velocity.copy(this.vel);
    s.angularVelocity.copy(this.omega);
    const atm = this.atm;
    s.tas = this.tas;
    s.mach = this.mach;
    s.ias = this.tas > 0.5 ? casFromTas(this.tas, atm) : 0;
    s.gs = Math.hypot(this.vel.x, this.vel.z);
    s.vs = this.vel.y;
    s.altitude = this.pos.y;
    const fwdx = -R[2], fwdy = -R[5], fwdz = -R[8];
    s.heading = wrap360(Math.atan2(fwdx, -fwdz) * RAD);
    s.pitch = Math.asin(clamp(fwdy, -1, 1)) * RAD;
    s.roll = Math.atan2(-R[3], R[4]) * RAD;
    s.aoa = this.tas > 1 ? this.alpha * RAD : 0;
    s.beta = this.tas > 1 ? this.beta * RAD : 0;
    s.gLoad = this.specific.y / G0;
    // AGL: lowest wheel (or belly when the gear is up)
    const ly = this.ctl.gearPos > 0.5 ? this.lowestY : this.bellyY;
    s.agl = Math.max(0, this.pos.y + R[4] * ly + Math.min(0, R[3] * 0) - this.groundH);
    if (this.gear.anyContact) s.agl = Math.min(s.agl, 0.05);
    s.onGround = this.gear.anyContact;
  }
}

/** Gaussian elimination with partial pivoting (small dense systems). */
function solveN(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}
