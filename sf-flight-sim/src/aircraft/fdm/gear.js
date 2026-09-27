// Ground contact: landing-gear struts (progressive spring + asymmetric damper), tyres with a
// bristle (LuGre-like) friction model with rolling relaxation (no creep at rest, smooth slip
// curves, braking with anti-skid limit, friction circle), plus airframe "hard points"
// (belly, tail, wingtips, nacelles, prop) that scrape or crash.
//
// Ground under each contact point is sampled ONCE per fixed step (world.getGround) and
// represented as a local plane, so physics sub-steps stay cheap and smooth.

import { clamp, smoothstep, valueNoise2, G0 } from './util.js';

const PAVED = new Set(['runway', 'taxiway', 'apron', 'deck', 'pier', 'helipad']);

function makePlane() {
  return { valid: false, x0: 0, z0: 0, h0: 0, nx: 0, ny: 1, nz: 0, gx: 0, gz: 0, mu: 0.8, roll: 0.015, rough: 0, water: false, type: 'ground', name: '' };
}

function planeHeight(pl, x, z) {
  let h = pl.h0 + pl.gx * (x - pl.x0) + pl.gz * (z - pl.z0);
  if (pl.rough > 0) h += pl.rough * (valueNoise2(x * 0.45, z * 0.45) + 0.5 * valueNoise2(x * 1.3 + 7.1, z * 1.3 - 3.3));
  return h;
}

export class GearSystem {
  /**
   * @param def aircraft def  @param gc FDM gear config  @param mass kg
   */
  constructor(def, gc, mass) {
    const g = def.geometry.gear;
    this.cfg = gc;
    this.retractable = !!g.retractable;
    const zn = g.nose.contact[2], zm = (g.mainL.contact[2] + g.mainR.contact[2]) / 2;
    const fNose = zm / (zm - zn);
    const W = mass * G0;
    this.wheels = ['nose', 'mainL', 'mainR'].map((name) => {
      const src = g[name];
      const sc = name === 'nose' ? gc.nose : gc.main;
      const Fs = name === 'nose' ? fNose * W : ((1 - fNose) / 2) * W;
      const cs = sc.stroke * sc.staticFrac;
      const a = sc.progressive ?? 0.5;
      const kStatic = (Fs / cs) * (1 + 3 * a) / (1 + a);
      const mEff = Fs / G0;
      const wb = gc.bristleOmega ?? 25;
      return {
        name, steerable: !!src.steerable, R: src.tireRadius,
        bx: src.contact[0], by: src.contact[1] - cs, bz: src.contact[2],   // extended contact point (body)
        stroke: sc.stroke, cs, Fs, a, kStatic,
        cComp: 2 * sc.zetaComp * Math.sqrt(kStatic * mEff), cExt: 2 * sc.zetaExt * Math.sqrt(kStatic * mEff),
        sigma0: mEff * wb * wb, sigma1: 2 * 0.8 * mEff * wb,
        dCap: (gc.dampCap ?? 2.5) * Fs,
        limitV: gc.limitSinkRate, limitF: name === 'nose' ? Math.max(1.5 * gc.limitLoadFactor * Fs, 0.55 * W) : gc.limitLoadFactor * Fs,
        plane: makePlane(),
        c: 0, cdot: 0, N: 0, zf: 0, zl: 0, contact: false, spin: 0, lastContactT: -10, tdSpeed: 0,
        brake: 0, steer: 0,
      };
    });
    this.hard = (gc.hardPoints || []).map((h) => ({ ...h, plane: makePlane(), contact: false, N: 0 }));
    this.kHard = (W / 0.06) / Math.max(1, this.hard.length / 3);
    this.cHard = 2 * 0.9 * Math.sqrt(this.kHard * mass / 3);
    this.gearPos = 1;
    this.events = [];      // { type:'touchdown'|'crash', ... } filled during compute, drained by the model
    this.wow = false;      // weight on wheels (any main)
    this.anyContact = false;
    this.groundType = '';
    this._q = { x: 0, y: 0, z: 0 };
    this._outG = null;
  }

  resetState() {
    for (const w of this.wheels) { w.zf = 0; w.zl = 0; w.contact = false; w.N = 0; w.c = 0; w.cdot = 0; w.spin = 0; w.lastContactT = -10; }
    for (const h of this.hard) { h.contact = false; h.N = 0; }
    this.events.length = 0;
  }

  _sample(world, x, z, y, pl, outG) {
    const g = world.getGround(x, z, y + 0.5, outG);
    pl.valid = true; pl.x0 = x; pl.z0 = z; pl.h0 = g.height;
    const n = g.normal;
    const ny = Math.max(n.y, 0.2);
    pl.nx = n.x; pl.ny = ny; pl.nz = n.z;
    pl.gx = -n.x / ny; pl.gz = -n.z / ny;
    pl.water = !!g.water || g.type === 'water';
    pl.type = g.type; pl.name = g.name;
    const paved = PAVED.has(g.type);
    pl.mu = g.friction ?? (paved ? 0.8 : 0.55);
    pl.roll = paved ? this.cfg.rollPaved : this.cfg.rollGrass;
    pl.rough = paved ? 0.0015 : 0.02;
  }

  /** Sample the ground under every contact point (once per fixed step). `m` = model (pos, R). */
  queryGround(world, m, outG) {
    for (const w of this.wheels) this._sampleBody(world, m, w.bx, w.by, w.bz, w.plane, outG);
    for (const h of this.hard) this._sampleBody(world, m, h.p[0], h.p[1], h.p[2], h.plane, outG);
  }

  _sampleBody(world, m, bx, by, bz, pl, outG) {
    const R = m.R, p = m.pos;
    const x = p.x + R[0] * bx + R[1] * by + R[2] * bz;
    const y = p.y + R[3] * bx + R[4] * by + R[5] * bz;
    const z = p.z + R[6] * bx + R[7] * by + R[8] * bz;
    this._sample(world, x, z, y, pl, outG);
  }

  invalidate() {
    for (const w of this.wheels) w.plane.valid = false;
    for (const h of this.hard) h.plane.valid = false;
    this.anyContact = false; this.wow = false;
    for (const w of this.wheels) { w.contact = false; w.N = 0; w.c = 0; }
    for (const h of this.hard) { h.contact = false; h.N = 0; }
  }

  /**
   * Compute contact loads for one sub-step. `m` = model with pos, vel, quat, omega and
   * helpers rotate()/invRotate(). Accumulates BODY-frame force/moment into acc.
   */
  compute(h, m, acc, simTime) {
    const q = m.quat;
    // world-frame body axes
    const R = m.R; // 3x3 rotation matrix (body->world), row-major: R[0..2] = world x of body x,y,z ...
    const ux = R[1], uy = R[4], uz = R[7];   // body +Y in world
    const wxw = R[0] * m.omega.x + R[1] * m.omega.y + R[2] * m.omega.z;  // omega in world
    const wyw = R[3] * m.omega.x + R[4] * m.omega.y + R[5] * m.omega.z;
    const wzw = R[6] * m.omega.x + R[7] * m.omega.y + R[8] * m.omega.z;
    let anyContact = false, wow = false, gtype = '';
    const gearDown = !this.retractable || this.gearPos > 0.98;

    for (const w of this.wheels) {
      const pl = w.plane;
      if (!pl.valid || !gearDown) { if (w.contact) w.lastContactT = simTime; w.contact = false; w.N = 0; w.c = 0; w.spin *= Math.exp(-h / 3); continue; }
      // extended contact point in world
      const bx = w.bx, by = w.by, bz = w.bz;
      const rx = R[0] * bx + R[1] * by + R[2] * bz, ry = R[3] * bx + R[4] * by + R[5] * bz, rz = R[6] * bx + R[7] * by + R[8] * bz;
      const Wx = m.pos.x + rx, Wy = m.pos.y + ry, Wz = m.pos.z + rz;
      const hg = planeHeight(pl, Wx, Wz);
      const nx = pl.nx, ny = pl.ny, nz = pl.nz;
      const delta = ny * (hg - Wy);
      const nu = nx * ux + ny * uy + nz * uz;
      if (delta <= 0 || nu < 0.3) {
        if (w.contact) w.lastContactT = simTime;
        w.contact = false; w.N = 0; w.c = 0; w.zf *= 0.5; w.zl *= 0.5;
        w.spin *= Math.exp(-h / (w.brake > 0.1 ? 0.3 : 4));
        continue;
      }
      const c = delta / nu;
      // velocity of the wheel point (world)
      const vx = m.vel.x + (wyw * rz - wzw * ry), vy = m.vel.y + (wzw * rx - wxw * rz), vz = m.vel.z + (wxw * ry - wyw * rx);
      const vn = vx * nx + vy * ny + vz * nz;
      const cdot = -vn / nu;
      if (!w.contact) {
        w.tdSpeed = Math.max(0, cdot);
        if (simTime - w.lastContactT > 0.25) this.events.push({ type: 'touchdown', wheel: w.name, vs: w.tdSpeed, water: pl.water });
        if (pl.water) this.events.push({ type: 'crash', reason: 'water' });
        else if (w.tdSpeed > w.limitV) this.events.push({ type: 'crash', reason: 'hard-landing', vs: w.tdSpeed });
      }
      w.contact = true;
      anyContact = true;
      if (w.name !== 'nose') wow = true;
      if (pl.water) this.events.push({ type: 'crash', reason: 'water' });
      // strut force
      const x = c / w.cs;
      let Fsp = w.Fs * (x * (1 + w.a * x * x)) / (1 + w.a);
      if (c > w.stroke) { const xs = w.stroke / w.cs; Fsp = w.Fs * (xs * (1 + w.a * xs * xs)) / (1 + w.a) + 25 * w.kStatic * (c - w.stroke); }
      const soft = smoothstep(0, 0.025, c);
      // metered oleo: damping force capped so the stroke's energy capacity sets the limit
      let Fd = (cdot > 0 ? w.cComp : w.cExt) * cdot * soft;
      if (Fd > w.dCap) Fd = w.dCap; else if (Fd < -w.dCap) Fd = -w.dCap;
      let N = Math.max(0, Fsp + Fd);
      if (N > w.limitF) this.events.push({ type: 'crash', reason: 'gear-collapse', wheel: w.name, N, c, cdot });
      w.c = c; w.cdot = cdot; w.N = N;
      gtype = pl.type;
      // contact point (compressed) world offset and body position
      const cx = rx + ux * c, cy = ry + uy * c, cz = rz + uz * c;
      // tyre frame
      const st = w.steerable ? w.steer : 0;
      const fbx = Math.sin(st), fbz = -Math.cos(st);
      let fx = R[0] * fbx + R[2] * fbz, fy = R[3] * fbx + R[5] * fbz, fz = R[6] * fbx + R[8] * fbz;
      const fdn = fx * nx + fy * ny + fz * nz;
      fx -= fdn * nx; fy -= fdn * ny; fz -= fdn * nz;
      const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      const lx = fy * nz - fz * ny, ly = fz * nx - fx * nz, lz = fx * ny - fy * nx;   // right
      const pvx = m.vel.x + (wyw * cz - wzw * cy), pvy = m.vel.y + (wzw * cx - wxw * cz), pvz = m.vel.z + (wxw * cy - wyw * cx);
      const vf = pvx * fx + pvy * fy + pvz * fz, vl = pvx * lx + pvy * ly + pvz * lz;
      const mu = pl.mu;
      const Glong = Math.max(1e-3, N * Math.min(mu, pl.roll + w.brake * this.cfg.brakeMu * Math.min(1, mu / 0.8)));
      const Glat = Math.max(1e-3, N * mu * this.cfg.latMu);
      const s0 = w.sigma0, s1 = w.sigma1;
      const zf0 = w.zf, zl0 = w.zl;
      let zf = (zf0 + vf * h) / (1 + (s0 * Math.abs(vf) * h) / Glong);
      let zl = (zl0 + vl * h) / (1 + (Math.abs(vf) / this.cfg.relaxLen + (s0 * Math.abs(vl)) / Glat) * h);
      let Ff = -(s0 * zf + s1 * (zf - zf0) / h * soft);
      let Fl = -(s0 * zl + s1 * (zl - zl0) / h * soft);
      // capacity limits (bristle damping can overshoot) + friction circle
      if (Math.abs(Ff) > Glong * 1.05) { Ff = Math.sign(Ff) * Glong; zf = -Ff / s0; }
      const Fmax = mu * N;
      const Ft = Math.hypot(Ff, Fl);
      if (Ft > Fmax && Ft > 0) { const k = Fmax / Ft; Ff *= k; Fl *= k; zf = -Ff / s0; zl = -Fl / s0; }
      w.zf = zf; w.zl = zl;
      w.spin = vf / w.R;
      // world force
      const Fx = N * nx + Ff * fx + Fl * lx, Fy = N * ny + Ff * fy + Fl * ly, Fz = N * nz + Ff * fz + Fl * lz;
      acc.addWorldForceAt(Fx, Fy, Fz, cx, cy, cz);
    }

    // hard points
    for (const hp of this.hard) {
      const pl = hp.plane;
      if (!pl.valid) { hp.contact = false; continue; }
      const bx = hp.p[0], by = hp.p[1], bz = hp.p[2];
      const rx = R[0] * bx + R[1] * by + R[2] * bz, ry = R[3] * bx + R[4] * by + R[5] * bz, rz = R[6] * bx + R[7] * by + R[8] * bz;
      const Px = m.pos.x + rx, Py = m.pos.y + ry, Pz = m.pos.z + rz;
      const hg = planeHeight(pl, Px, Pz);
      const delta = pl.ny * (hg - Py);
      if (delta <= 0) { hp.contact = false; hp.N = 0; continue; }
      const nx = pl.nx, ny = pl.ny, nz = pl.nz;
      const vx = m.vel.x + (wyw * rz - wzw * ry), vy = m.vel.y + (wzw * rx - wxw * rz), vz = m.vel.z + (wxw * ry - wyw * rx);
      const vn = vx * nx + vy * ny + vz * nz;
      const tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz;
      const vt = Math.hypot(tx, ty, tz);
      const scrape = hp.kind === 'tail' || hp.kind === 'stab';
      if (!hp.contact) {
        const impact = Math.max(0, -vn);
        if (pl.water) this.events.push({ type: 'crash', reason: 'water', part: hp.name });
        else if (impact > (hp.maxImpact ?? 3)) this.events.push({ type: 'crash', reason: hp.kind === 'belly' ? 'belly-landing' : scrape ? 'tail-strike' : 'terrain', part: hp.name, vs: impact });
        else if (scrape && simTime - (hp.lastScrape ?? -10) > 3) { hp.lastScrape = simTime; this.events.push({ type: 'scrape', part: hp.name, speed: vt, vs: impact }); }
      }
      if (pl.water) this.events.push({ type: 'crash', reason: 'water', part: hp.name });
      if (vt > (hp.maxSlide ?? 15)) this.events.push({ type: 'crash', reason: hp.kind === 'belly' ? 'belly-landing' : hp.kind === 'prop' ? 'prop-strike' : hp.kind === 'engine' ? 'engine-strike' : scrape ? 'tail-strike' : 'wing-strike', part: hp.name });
      hp.contact = true;
      anyContact = true;
      const N = Math.max(0, this.kHard * delta - this.cHard * vn);
      hp.N = N;
      const muS = hp.kind === 'belly' || hp.kind === 'tail' ? 0.45 : 0.6;
      const k = (muS * N) / Math.max(vt, 0.4);
      const Fx = N * nx - k * tx, Fy = N * ny - k * ty, Fz = N * nz - k * tz;
      acc.addWorldForceAt(Fx, Fy, Fz, rx, ry, rz);
    }
    this.anyContact = anyContact;
    this.wow = wow;
    if (gtype) this.groundType = gtype;
  }
}
