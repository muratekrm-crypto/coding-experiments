// Six-degree-of-freedom flight model of a Cessna 172S class aeroplane.
// The wing and tail are cut into strips; every strip works out its own angle of
// attack from the aeroplane's speed, rotation, wind, slipstream and controls.
// Stalls, wing drop, adverse yaw, roll damping and ground effect follow from that.
//
// World: x east, y up, z south (metres). Body: x right, y up, z back.
const { PI, sin, cos, atan2, sqrt, abs, max, min, exp, hypot, sign, asin } = Math;
const D = PI / 180, G = 9.80665, RHO0 = 1.225, KT = 0.514444, FT = 0.3048;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;

// quaternion helpers, [x, y, z, w]
export const rot = (q, v, o = [0, 0, 0]) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); const a = v[0] + w * tx + y * tz - z * ty, b = v[1] + w * ty + z * tx - x * tz, c = v[2] + w * tz + x * ty - y * tx; o[0] = a; o[1] = b; o[2] = c; return o; };
export const inv = (q, v, o = [0, 0, 0]) => rot([-q[0], -q[1], -q[2], q[3]], v, o);
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const axis = (x, y, z, a) => { const s = sin(a / 2); return [x * s, y * s, z * s, cos(a / 2)]; };
export const attitude = (hdg, pitch, bank) => qmul(qmul(axis(0, 1, 0, -hdg), axis(1, 0, 0, pitch)), axis(0, 0, 1, -bank));

export const density = h => RHO0 * Math.pow(max(0.1, 1 - 2.25577e-5 * h), 4.2559);

// airspeed indicator error of the real aeroplane (handbook table, knots)
const KC = [0, 44, 50, 56, 62, 70, 78, 87, 97, 107, 117, 127, 137, 147, 157, 200], KI = [0, 32, 41, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 204];
export const cas2ias = c => { let i = 0; while (i < KC.length - 2 && KC[i + 1] < c) i++; return KI[i] + (KI[i + 1] - KI[i]) * (c - KC[i]) / (KC[i + 1] - KC[i]); };
export const ias2cas = c => { let i = 0; while (i < KI.length - 2 && KI[i + 1] < c) i++; return KC[i] + (KC[i + 1] - KC[i]) * (c - KI[i]) / (KI[i + 1] - KI[i]); };

export const SPEC = {
  empty: 767, maxMass: 1157, S: 16.2, b: 11, c: 1.49, AR: 7.32, I: [1825, 2667, 1285],
  rpmMax: 2700, power: 134000, propD: 1.93, propI: 1.9,
  wheels: [ // position when unloaded, spring, damper, steer, brake
    { p: [0, -1.485, -1.27], k: 34000, c: 3600, steer: 1, brake: 0 }, { p: [-1.27, -1.42, 0.46], k: 56000, c: 5200, steer: 0, brake: 1 }, { p: [1.27, -1.42, 0.46], k: 56000, c: 5200, steer: 0, brake: 2 }],
  // airframe points that must never touch anything
  hull: [[-5.5, 0.95, 0.1], [5.5, 0.95, 0.1], [0, -0.62, -2.3], [0, -0.75, 0.6], [0, -0.38, 4.6], [0, 1.35, 5.1], [-1.7, 0.25, 4.7], [1.7, 0.25, 4.7], [0, 1.2, 0], [-2.8, 0.85, 0], [2.8, 0.85, 0]],
  prop: [0, -0.08, -2.35],
};

const FLAP = [0, 10, 20, 30];
const WING = (() => {
  const e = [0, 1.1, 2.2, 3.2, 4.1, 4.9, 5.5], k = [1.05, 1.05, 1.04, 1.0, 0.9, 0.66], fl = [0.9, 1, 0.75, 0, 0, 0], ai = [0, 0, 0, 1, 1, 0.4], pw = [0.55, 0.12, 0, 0, 0, 0], ch = y => y < 2.6 ? 1.63 : 1.63 - (y - 2.6) / 2.9 * 0.51, out = []; let S = 0, K = 0;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = (e[i] + e[i + 1]) / 2, c = ch(y), a = c * (e[i + 1] - e[i]); S += a; K += a * k[i]; out.push({ s, i, r: [s * y, 0.86 + y * 0.03, -0.075], c, S: a, k: k[i], inc: (1.5 - 3 * y / 5.5) * D, fl: fl[i], ai: ai[i], pw: pw[i], sep: 0, cl: 0 }); }
  const kS = SPEC.S / S, kK = S / K; for (const w of out) { w.S *= kS; w.k *= kK; const g = 4.4 * D; w.n = [-w.s * sin(g), cos(g), 0]; } return out;
})();
const TAIL = [-1, 1].flatMap(s => [0.45, 1.25].map((y, i) => ({ r: [s * y, 0.12, 4.75], S: i ? 0.76 : 0.91, c: 0.98, pw: i ? 0.25 : 0.75 })));
const FIN = [{ r: [0, 0.62, 4.85], S: 0.82, pw: 0.8 }, { r: [0, 1.32, 5.05], S: 0.62, pw: 0.3 }];

export class Flight {
  // env.ground(x, z, y) -> height ; env.water(x, z, y) -> bool ; env.wind(x, y, z, out) -> m/s
  constructor(env = {}) {
    this.env = { ground: () => 0, water: () => false, wind: (x, y, z, o) => { o[0] = o[1] = o[2] = 0; return o; }, ...env };
    this.ctl = { ail: 0, ele: 0, rud: 0, thr: 0, flap: 0, brake: 0, park: false, trim: 0, mix: 1, magneto: true, starter: false };
    this.easy = true; this.turb = 0; this.dt = 1 / 240; this.fuel = 150; this.payload = 170; this.ap = { on: false, alt: 0, hdg: 0, vs: 0 }; this.seed = 1; this.events = [];
    this.reset({});
  }
  get mass() { return min(SPEC.maxMass, SPEC.empty + this.payload + this.fuel); }

  reset({ x = 0, y = 500, z = 0, hdg = 0, pitch = 0, bank = 0, speed = 55, flaps = 0, throttle = 0.65, ground = false, engine = true }) {
    this.pos = [x, y, z]; this.q = attitude(hdg, ground ? 0.012 : pitch, bank); this.w = [0, 0, 0]; const f = rot(this.q, [0, 0, -1]); const wind = this.env.wind(x, y, z, [0, 0, 0]); this.vel = ground ? [0, 0, 0] : [f[0] * speed + wind[0], f[1] * speed, f[2] * speed + wind[2]];
    Object.assign(this.ctl, { ail: 0, ele: 0, rud: 0, thr: throttle, flap: flaps, brake: 0, park: ground, trim: 0, mix: 1, magneto: engine, starter: false }); this.flap = FLAP[flaps]; this.d = { a: 0, e: 0, r: 0 }; this.running = engine; this.rpm = engine ? (ground ? 800 : 2200) : 0; this.thr = throttle; this.eps = 0.03; this.gust = [0, 0, 0, 0]; this.acc = 0; this.t = 0; this.crashed = null; this.failed = false;
    if (ground) { this.pos[1] = this.env.ground(x, z, y) + 1.285; } this.wheelC = [0, 0, 0]; this.wheelW = [0, 0, 0]; this.onGround = ground; this.airTime = ground ? 0 : 99; this.groundTime = 0; this.hold = { th: pitch, ph: bank, i: 0, ip: 0 }; this.g = 1; this.nz = 1; this.buffet = 0; this.horn = 0; this.events.length = 0; this.prevVy = 0; this.ap.on = false; this.gForce = [0, 1, 0]; this.sep = 0; this.powerK = 0; this.thrust = 0; this.telemetry(0);
  }
  rand() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  gauss() { return (this.rand() + this.rand() + this.rand() + this.rand() - 2) * 1.732; }

  // advance by a variable frame time in fixed steps; returns the interpolation remainder
  update(dt) { this.acc = min(this.acc + dt, 0.12); while (this.acc >= this.dt) { this.acc -= this.dt; if (!this.crashed) this.step(this.dt); } this.telemetry(dt); return this.acc; }

  // ---- pilot commands to control surfaces ----------------------------------
  controls(dt, V, qb) {
    const c = this.ctl, d = this.d, k = min(1, Math.pow(1150 / max(qb, 200), 0.62)), assist = this.easy || this.ap.on; let e, a, r;
    const f = this.fwd, up = this.up, rt = this.rt, th = asin(clamp(f[1], -1, 1)), ph = atan2(-rt[1], max(1e-3, up[1])) * (up[1] < 0 ? 1 : 1), [wx, wy, wz] = this.w; this.pitch = th; this.bank = up[1] < 0 ? sign(-rt[1]) * (PI - abs(asin(clamp(rt[1], -1, 1)))) : ph;
    const air = !this.onGround || V > 28, h = this.hold, m9 = this.mass * G;
    if (assist && air && this.airTime > 0.15) {
      let thd, pc; const ap = this.ap, cb = max(0.25, cos(this.bank));
      if (ap.on && abs(c.ele) < 0.15 && abs(c.ail) < 0.15) {
        const ea = ap.alt - this.pos[1], vsT = clamp(ea * 0.09, -3.6, 3.4) * clamp((V - 27) / 10, 0, 1), vs = this.vel[1]; h.ivs = clamp((h.ivs ?? th - 0) + (vsT - vs) * dt * 0.004, -0.17, 0.2); const tg = clamp(h.ivs + (vsT - vs) * 0.028, -0.2, 0.22); thd = (tg - th) * 1.4; h.th = th; h.gv = null; let eh = ap.hdg - this.hdg; eh = atan2(sin(eh), cos(eh)); const pt = clamp(eh * 1.35, -0.42, 0.42); pc = (pt - this.bank) * 1.6; h.ph = this.bank;
      } else {
        h.ivs = undefined; if (abs(c.ele) > 0.04) { const lim = c.ele > 0 ? clamp((13.8 * D - 2 * D * this.flap / 30 - this.aoa) * 9, 0, 1) * clamp((3.4 - this.nz) * 1.2, 0, 1) : clamp((this.nz + 0.6) * 1.2, 0, 1); thd = c.ele * 0.42 * clamp(V / 38, 0.55, 1.15) * lim; h.th = th; h.gv = null; } else { if (h.gv === null || h.gv === undefined) { h.gv = clamp(this.vel[1] / max(V, 20), -0.35, 0.3); h.v = V; h.acc = 0; if (abs(h.gv) < 0.022) h.gv = 0; } 
          // hands off: keep the flight path, let the nose down when it gets slow, round out close to the ground
          h.acc += ((V - h.v) / dt - h.acc) * min(1, dt * 0.9); h.v = V; const g = max(0, this.agl - 1.3), go = this.thr > 0.8, far = clamp((g - 4) / (go ? 50 : 14), 0, 1), low = clamp((37 - this.flap * 0.1 - 1.278 * Math.sqrt(qb)) * 0.03 - max(0, h.acc) * 0.08, 0, 0.3);
          if (go && this.airTime < 30) h.gv = max(h.gv, 0.06); else if (h.gv > 0 && h.acc < 0.3) h.gv = max(0, h.gv - max(0, low - 0.03) * 0.5 * dt); // climb away after take-off; a climb too steep to last flattens out
          let er = clamp((h.gv - low * far) * V - this.vel[1], -3, 3), kp = 0.025; if (er < 0) er *= far;
          if (g < 9) { const shut = this.thr < 0.15, fl = clamp(-(0.6 + g * 0.28) - this.vel[1], shut ? -1.5 : 0, 3); if (shut || fl > er) { er = fl; kp = 0.045; } }
          h.th = clamp(h.th + er * 0.012 * dt, this.pitch - 0.12, this.pitch + 0.12); const lead = er * kp * min(1, 50 / V);
          h.th = clamp(h.th, -0.9, 0.75); const slow = clamp((this.aoa - 11.5 * D) * 14, 0, 1); h.th -= slow * dt * 0.35; const cl1 = m9 / max(qb * SPEC.S, 1), comp = (1 / max(0.5, cos(this.bank)) - 1) * min(cl1, 1.2) / 4.4; thd = clamp((h.th + lead + comp - th) * 2.2, -0.3, 0.3); }
        if (abs(c.ail) > 0.04) { pc = c.ail * 1.05 * clamp(V / 45, 0.45, 1.1); h.ph = this.bank; const lim = 1.15; if (abs(this.bank) > lim && sign(this.bank) === sign(c.ail)) pc *= max(0, 1 - (abs(this.bank) - lim) * 5); } else { if (abs(h.ph) < 0.075) h.ph *= 1 - min(1, dt * 1.5); if (abs(h.ph) > 0.8) h.ph -= sign(h.ph) * dt * 0.25; pc = clamp((h.ph - this.bank) * 2.2, -0.7, 0.7); }
      }
      thd -= clamp((this.aoa - (12.4 - 1.6 * this.flap / 30) * D) * 6 + max(0, -this.w[0]) * 0, 0, 0.8); // never lets the wing stall
      // body rates that give the wanted Euler rates
      const qc = (thd + -wy * sin(this.bank)) / cb, sc = 900 / max(qb, 260), eq = qc - wx; h.i = clamp(h.i + eq * dt * 1.9 * sc, -0.8, 0.8); e = clamp(h.i + eq * 1.55 * sc, -1, 1); const ep = pc + wz; h.ip = clamp(h.ip + ep * dt * 0.9 * sc, -0.4, 0.4); a = clamp(h.ip + ep * 0.75 * sc, -1, 1);
      r = clamp(c.rud * k + this.beta * 1.6 * (abs(c.rud) > 0.05 ? 0.3 : 1) + (wy + G / max(V, 25) * sin(this.bank) * max(0, up[1])) * 0.55 * sc, -1, 1);
    } else { h.th = th; h.ph = this.bank; h.i = 0; h.ip = 0; h.ivs = undefined; h.gv = null; e = clamp(c.ele * k + c.trim * 0.5, -1, 1); a = c.ail * k; r = c.rud * min(1, k * 1.25) + (this.easy && !this.onGround ? this.beta * 0.8 : 0); if (this.easy && this.onGround) r = clamp(c.rud + c.ail * 0.8 + (V > 9 && abs(c.rud) + abs(c.ail) < 0.05 ? clamp(wy * 1.6, -0.5, 0.5) : 0), -1, 1); }
    const sl = (n, t, s) => { d[n] += clamp(t - d[n], -s * dt, s * dt); }; sl('e', e, 5); sl('a', a, 6); sl('r', r, 4.5); this.k = k;
    const ft = FLAP[c.flap]; this.flap += clamp(ft - this.flap, -4.6 * dt, 4.6 * dt); this.thr += clamp(c.thr - this.thr, -1.8 * dt, 1.8 * dt);
  }

  engine(dt, V, rho) {
    const n = this.rpm / 60, Dp = SPEC.propD, c = this.ctl, x = this.rpm / 2700; const J = n > 2 ? V / (n * Dp) : 3; let CT = 0.0925 * (1 - Math.pow(max(J, 0) / 0.97, 2.6)), CP = 0.0583 * (1 - 0.232 * Math.pow(max(J, 0) / 0.746, 3.2)); if (J > 0.97) CT = max(CT, -0.075); CP = max(CP, -0.075);
    let T, Qp; if (n > 2) { T = CT * rho * n * n * Dp ** 4; Qp = CP * rho * n * n * Dp ** 5 / (2 * PI); } else { T = -0.02 * rho * V * V * 0.6; Qp = -0.0008 * rho * V * V * 4; }
    const s = rho / RHO0, pw = max(0, (s - 0.12) / 0.88), full = 474 * (1 + 0.22 * (1 - x) - 0.62 * (1 - x) ** 2) * pw, fr = (42 + 22 * x * x) * (1 - 0.45 * this.thr); let Qe = -fr;
    const lit = this.running && c.magneto && !this.failed && this.fuel > 0.05 && c.mix > 0.1 && !(this.carbDead); if (lit) { const t = this.thr; Qe = (full + fr) * (0.105 + 0.895 * Math.pow(t, 0.82)) * (x > 1.02 ? max(0, 1 - (x - 1.02) * 14) : 1) - fr; if (this.rpm < 760) Qe += (760 - this.rpm) * 0.6; this.fuel = max(0, this.fuel - (0.0011 + max(0, Qe) * this.rpm * 0.1047 * 8.1e-8) * dt * 0.95); }
    if (!lit && this.running && this.rpm < 250) this.running = false; if (c.starter && !this.running && !this.failed) { Qe += 70; if (this.rpm > 170 && this.fuel > 0.05) this.running = true; }
    this.rpm = max(0, this.rpm + (Qe - Qp) / SPEC.propI * dt * 60 / (2 * PI)); if (!lit && !c.starter && this.rpm < 60) this.rpm = max(0, this.rpm - 90 * dt); this.thrust = T; this.torque = Qp; const A = PI * Dp * Dp / 4; this.wash = T > 0 ? sqrt(V * V / 4 + T / (2 * rho * A)) - V / 2 : 0; this.powerK = lit ? Qe * this.rpm * 0.1047 / SPEC.power : 0;
  }

  step(dt) {
    const m = this.mass, q = this.q, w = this.w, F = [0, 0, 0], M = [0, 0, 0]; this.t += dt; this.fwd = rot(q, [0, 0, -1], this.fwd); this.up = rot(q, [0, 1, 0], this.up); this.rt = rot(q, [1, 0, 0], this.rt); this.hdg = atan2(this.fwd[0], -this.fwd[2]);
    // --- air mass
    const wd = this.env.wind(this.pos[0], this.pos[1], this.pos[2], this.wd ||= [0, 0, 0]), rho = this.rho = density(this.pos[1]), agl = this.agl = this.pos[1] - this.env.ground(this.pos[0], this.pos[2], this.pos[1]), g = this.gust, V0 = max(15, this.tas || 40), L = clamp(agl * 1.2 + 60, 80, 480), kk = V0 / L * dt, sg = this.turb * clamp(agl / 60 + 0.25, 0.25, 1);
    for (let i = 0; i < 4; i++) g[i] += -g[i] * kk * (i === 3 ? 2.5 : 1) + (i === 3 ? 0.16 : 1) * sg * sqrt(2 * kk) * this.gauss();
    const va = inv(q, [this.vel[0] - wd[0] - g[0], this.vel[1] - wd[1] - g[1] * 0.8, this.vel[2] - wd[2] - g[2]], this.va ||= [0, 0, 0]); const V = hypot(va[0], va[1], va[2]), qb = 0.5 * rho * V * V; this.tas = V; this.aoa = atan2(-va[1], max(0.5, -va[2])); this.beta = V > 6 ? asin(clamp(va[0] / V, -1, 1)) : 0; this.qb = qb;
    this.controls(dt, V, qb); this.engine(dt, max(0, -va[2]), rho); const rp = w[2] + (sg ? g[3] : 0);
    const add = (r, x, y, z) => { F[0] += x; F[1] += y; F[2] += z; M[0] += r[1] * z - r[2] * y; M[1] += r[2] * x - r[0] * z; M[2] += r[0] * y - r[1] * x; };
    // --- wing
    const fl = this.flap / 30, ge = max(0.05, agl + 0.8) * 16 / SPEC.b, phi = ge * ge / (1 + ge * ge); let CLs = 0, sepA = 0; const da = this.d.a;
    for (const s of WING) {
      const r = s.r, vx = va[0] + w[1] * r[2] - rp * r[1], vy = va[1] + rp * r[0] - w[0] * r[2], vz = va[2] + w[0] * r[1] - w[1] * r[0], wash = s.pw * 2 * this.wash, uf = -vz + wash, wn = vx * s.n[0] + vy * s.n[1], ph = atan2(-wn, max(0.3, uf)), sp2 = uf * uf + wn * wn;
      const ail = -s.s * da * s.ai, dA = ail > 0 ? ail * 14 * D * 0.42 : ail * 19 * D * 0.42, fd = s.fl * fl, al = ph + s.inc; const dF = 0.235 * Math.pow(fd, 0.75); // flap and aileron act as extra camber
      const stallA = (20.6 - 3.4 * fd + s.s * this.asym) * D, a0 = al + 2.15 * D + dA + dF; const over = (al + dA * 0.55 - stallA) / (2.1 * D); const target = al > -0.05 ? 1 / (1 + exp(-2.6 * over)) : 1 / (1 + exp(2.6 * (al + 13.5 * D) / (2.1 * D))); s.sep += (target - s.sep) * min(1, dt * (target > s.sep ? 9 : 5.5));
      const lin = 4.72 * s.k * a0, soft = 3.0 + 0.6 * fd, att = lin > 0 ? soft * Math.tanh(lin / soft) * 1.03 : lin, plate = 1.05 * sin(2 * al) + 0.25 * fd, cl = lerp(att, plate, s.sep); s.cl = cl;
      const cd = 0.0088 + 0.0062 * (cl - 0.25) ** 2 * (1 - s.sep) + cl * cl / (PI * SPEC.AR * 0.74) * phi * (1 - s.sep * 0.6) + s.sep * 1.65 * sin(al) ** 2 + fd * (0.016 + 0.062 * fd) + abs(dA) * 0.03 + max(0, dA) * cl * 0.045;
      const Q = 0.5 * rho * sp2 * s.S, lf = Q * cl, df = Q * cd, sn = sin(ph), cs = cos(ph), fF = lf * sn - df * cs, fN = lf * cs + df * sn; add(r, s.n[0] * fN, s.n[1] * fN, -fF); M[0] += Q * s.c * (-0.047 - 0.10 * fd - 0.10 * s.sep * sign(al)); CLs += cl * s.S; sepA += s.sep * s.S;
    }
    this.CL = CLs / SPEC.S; this.sep = sepA / SPEC.S; if (this.t % 1.7 < dt) this.asym = (this.rand() - 0.5) * 0.9 + 0.12;
    this.eps += (this.CL * 0.080 * (0.5 + 0.5 * phi) * (1 - this.sep * 0.7) - this.eps) * min(1, dt * V / 4.8);
    // --- tailplane and elevator
    const de = this.d.e, dE = (de > 0 ? de * 27 : de * 21) * D * 0.50;
    for (const s of TAIL) { const r = s.r, vy = va[1] + rp * r[0] - w[0] * r[2], vz = va[2] + w[0] * r[1] - w[1] * r[0], uf = -vz + s.pw * 1.75 * this.wash, ph = atan2(-vy, max(0.3, uf)) - this.eps, a = ph - 1.75 * D - dE, sp = 0.5 * rho * (uf * uf + vy * vy) * s.S * (1 - 0.18 * this.sep), st = 1 / (1 + exp(-(abs(a) - 15.5 * D) / (1.7 * D))), cl = lerp(3.95 * a, 0.95 * sin(2 * a), st), cd = 0.0095 + 0.075 * cl * cl + st * sin(a) ** 2 * 1.4; add(r, 0, sp * cl, sp * cd); }
    // --- fin and rudder (yaw right is positive)
    const dr = this.d.r * 17.5 * D * 0.56, swirl = this.easy ? 0 : this.wash * 0.10 / max(uf0(va, this.wash), 8);
    for (const s of FIN) { const r = s.r, vx = va[0] + w[1] * r[2] - rp * r[1], vz = va[2] + w[0] * r[1] - w[1] * r[0], uf = -vz + s.pw * 1.75 * this.wash, a = atan2(-vx, max(0.3, uf)) - dr + swirl * s.pw, sp = 0.5 * rho * (uf * uf + vx * vx) * s.S, st = 1 / (1 + exp(-(abs(a) - 18 * D) / (2 * D))), cl = lerp(3.1 * a, 1.0 * sin(2 * a), st); add(r, sp * cl, 0, sp * (0.009 + 0.09 * cl * cl)); }
    // --- fuselage, struts and wheels
    const bx = 0.5 * rho * V, drag = 0.312 * (1 + 5.5 * (va[0] / max(V, 1)) ** 2 + 3 * (va[1] / max(V, 1)) ** 2); add([0, -0.12, 0.05], -bx * drag * va[0] - bx * va[0] * 2.3, -bx * drag * va[1] - bx * va[1] * 1.5, -bx * drag * va[2]);
    M[0] += qb * SPEC.S * SPEC.c * 0.16 * clamp(this.aoa, -0.5, 0.5); M[1] += qb * SPEC.S * SPEC.b * 0.040 * clamp(this.beta, -0.5, 0.5); M[0] -= w[0] * 90 * V * rho * 0.25; M[1] -= w[1] * 34 * V * rho * 0.25; M[2] -= w[2] * 26 * V * rho * 0.25;
    // --- engine
    add([0, -0.06, -2.3], 0, 0, -this.thrust); if (!this.easy) { M[2] += this.torque; M[1] += this.thrust * 0.055 * clamp(this.aoa * 6, -0.3, 1.2); const H = SPEC.propI * this.rpm * 0.1047; M[1] -= H * w[0]; M[0] += H * w[1]; }
    // --- wheels
    let touch = 0; const wf = this.wheelW; for (let i = 0; i < 3; i++) {
      const wh = SPEC.wheels[i], p = rot(q, wh.p, this.tp ||= [0, 0, 0]), px = this.pos[0] + p[0], py = this.pos[1] + p[1], pz = this.pos[2] + p[2], gh = this.env.ground(px, pz, py + 1), pen = gh - py; this.wheelC[i] = max(0, pen); if (pen <= 0 || pen > 1.2) { wf[i] *= 1 - dt * 0.4; continue; }
      const lv = [w[1] * wh.p[2] - w[2] * wh.p[1], w[2] * wh.p[0] - w[0] * wh.p[2], w[0] * wh.p[1] - w[1] * wh.p[0]], wv = rot(q, lv), vx = this.vel[0] + wv[0], vy = this.vel[1] + wv[1], vz = this.vel[2] + wv[2]; let N = wh.k * min(pen, 0.34) + (pen > 0.2 ? (pen - 0.2) * 260000 : 0) - wh.c * clamp(vy, -4, 2.5); if (N <= 0) continue; N = min(N, 90000); touch++;
      const st = wh.steer * this.d.r * lerp(0.42, 0.07, clamp(V / 26, 0, 1)), hx = this.fwd[0], hz = this.fwd[2], hl = hypot(hx, hz) || 1, fx = hx / hl, fz = hz / hl, c1 = cos(st), s1 = sin(st), dx = fx * c1 - fz * s1, dz = fz * c1 + fx * s1, vl = vx * dx + vz * dz, vs = -vx * dz + vz * dx; // along and across the tyre
      const c = this.ctl; const br = wh.brake ? clamp(max(c.brake, c.park ? 1 : 0) + (this.easy ? 0 : max(0, (wh.brake === 1 ? -c.rud : c.rud) - 0.75) * 2 * (V < 14 ? 1 : 0)), 0, 1) : 0, soft = this.env.soft?.(px, pz, py) ? 1 : 0; const mu = soft ? 0.45 : 0.72, roll = (soft ? 0.08 : 0.03) + br * 0.46; let fl2 = -clamp(vl * 2600, -roll * N, roll * N), fs = -clamp(vs * 4200, -mu * N, mu * N); const fm = hypot(fl2, fs), lim = mu * N; if (fm > lim) { fl2 *= lim / fm; fs *= lim / fm; }
      const X = fl2 * dx - fs * dz, Z = fl2 * dz + fs * dx; const b = inv(q, [X, N, Z], this.tb ||= [0, 0, 0]); add([wh.p[0], wh.p[1] + min(pen, 0.3), wh.p[2]], b[0], b[1], b[2]); wf[i] = vl / 0.21; this.slipT = max(this.slipT || 0, abs(vs) > 1.2 && N > 1500 ? 1 : 0);
    }
    const was = this.onGround; this.onGround = touch > 0; if (touch && !was && this.airTime > 0.6) { this.events.push({ type: 'touch', vs: -this.vel[1], bank: this.bank || 0, pitch: this.pitch || 0, speed: V, x: this.pos[0], z: this.pos[2], hdg: this.hdg, g: 0 }); if (-this.vel[1] > 5.2) this.crash('Çok sert iniş'); } if (touch) { this.airTime = 0; this.groundTime += dt; } else { this.airTime += dt; if (this.airTime > 0.6) this.groundTime = 0; }
    // --- structure against the world
    if ((this.hn = (this.hn || 0) + 1) % 4 === 0) for (const h of SPEC.hull) { const p = rot(q, h), x = this.pos[0] + p[0], y = this.pos[1] + p[1], z = this.pos[2] + p[2]; if (y < this.env.ground(x, z, y + 1.5) - 0.02) { this.crash(this.env.water(x, z, y) ? 'Suya çarptın' : 'Yere çarptın'); break; } } if (this.pos[1] - 1.42 < 0.3 && this.env.water(this.pos[0], this.pos[2], this.pos[1])) this.crash('Suya çarptın');
    // --- integrate
    const Fw = rot(q, F, this.fw ||= [0, 0, 0]), ax = Fw[0] / m, ay = Fw[1] / m - G, az = Fw[2] / m; this.gForce[0] += (F[0] / m / G - this.gForce[0]) * min(1, dt * 12); this.gForce[1] += (F[1] / m / G - this.gForce[1]) * min(1, dt * 12); this.gForce[2] += (F[2] / m / G - this.gForce[2]) * min(1, dt * 12); this.nz = this.gForce[1];
    this.vel[0] += ax * dt; this.vel[1] += ay * dt; this.vel[2] += az * dt; this.pos[0] += this.vel[0] * dt; this.pos[1] += this.vel[1] * dt; this.pos[2] += this.vel[2] * dt;
    const I = SPEC.I, h = [I[0] * w[0], I[1] * w[1], I[2] * w[2]]; w[0] += (M[0] - (w[1] * h[2] - w[2] * h[1])) / I[0] * dt; w[1] += (M[1] - (w[2] * h[0] - w[0] * h[2])) / I[1] * dt; w[2] += (M[2] - (w[0] * h[1] - w[1] * h[0])) / I[2] * dt; for (let i = 0; i < 3; i++) w[i] = clamp(w[i], -6, 6);
    const n = qmul(q, [w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2, 1]), l = hypot(n[0], n[1], n[2], n[3]); for (let i = 0; i < 4; i++) q[i] = n[i] / l;
    if (!(this.pos[0] === this.pos[0] && w[0] === w[0])) this.crash('Hata'); if (this.nz > 7.5 || this.nz < -4) this.crash('Gövde aşırı yüke dayanamadı');
  }
  crash(why) { if (this.crashed) return; this.crashed = why; this.events.push({ type: 'crash', why, speed: this.tas, x: this.pos[0], y: this.pos[1], z: this.pos[2] }); }

  telemetry(dt) {
    this.fwd = rot(this.q, [0, 0, -1], this.fwd); this.up = rot(this.q, [0, 1, 0], this.up); this.rt = rot(this.q, [1, 0, 0], this.rt); this.hdg = atan2(this.fwd[0], -this.fwd[2]); const V = this.tas ?? hypot(...this.vel); this.asym ??= 0.15; this.aoa ??= 0; this.beta ??= 0;
    this.cas = V * sqrt((this.rho || density(this.pos[1])) / RHO0) / KT; this.ias = cas2ias(this.cas); this.vs = this.vel[1]; this.gs = hypot(this.vel[0], this.vel[2]); this.track = atan2(this.vel[0], -this.vel[2]); this.pitch = asin(clamp(this.fwd[1], -1, 1)); const rl = asin(clamp(-this.rt[1], -1, 1)); this.bank = this.up[1] >= 0 ? atan2(-this.rt[1], this.up[1]) : (rl >= 0 ? PI - rl : -PI - rl);
    const st = this.airTime > 0.3 || V > 20 ? clamp((this.aoa - 11.6 * D + this.flap / 30 * 2.6 * D) / (3.5 * D), 0, 1) : 0; this.horn = st; this.buffet = clamp(this.sep * 2.2, 0, 1) * clamp(V / 25, 0, 1); this.slipBall = clamp(this.gForce[0] / max(0.3, abs(this.gForce[1])) * 6, -1, 1); this.slipT = max(0, (this.slipT || 0) - dt * 6);
  }
}
const uf0 = (va, w) => -va[2] + w;
export const UNITS = { KT, FT, D };
