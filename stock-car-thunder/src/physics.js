import * as THREE from 'three';
import { clamp, lerp, wrap, wrapDelta, smoothstep, GRAV } from './util.js';
import { WALL_D, APRON_W } from './track.js';
import { WHEELBASE } from './car.js';

const MASS = 1550;

export function draftFactor(me, cars, coneLen = 32, coneWide = 2.4) {
  let tow = 0;
  for (const c of cars) {
    if (c === me) continue;
    const ds = c.raceDist - me.raceDist;
    if (ds < 4 || ds > coneLen) continue;
    const dd = Math.abs(c.d - me.d);
    if (dd > coneWide) continue;
    tow = Math.max(tow, (1 - ds / coneLen) * (1 - dd / coneWide));
  }
  return tow;
}

export class PlayerCar {
  constructor(track, def) {
    this.track = track;
    this.def = def;
    const st = def.stats;
    this.powerMul = 0.965 + st.top * 0.065;
    this.accelMul = 0.94 + st.acc * 0.10;
    this.gripMul = 0.965 + st.han * 0.06;
    this.draftMul = 0.85 + st.dra * 0.30;
    this.x = 0; this.z = 0; this.heading = 0;
    this.v = 0; this.steer = 0; this.slide = 0;
    this.s = 0; this.d = 0; this.sHint = 0;
    this.laps = -1; this.raceDist = 0; this.prevS = 0;
    this.scrape = 0; this.grassy = 0; this.towNow = 0;
    this.gear = 1; this.rpm = 0.2;
    this.isPlayer = true;
    this.crashJolt = 0;
  }

  placeAt(s, d, speed = 0) {
    const t = this.track;
    const p = t.worldFromTrack(s, d);
    this.x = p.x; this.z = p.z;
    this.heading = t.headingAt(s);
    this.v = speed; this.slide = 0; this.steer = 0;
    this.s = wrap(s, t.len); this.d = d; this.sHint = s; this.prevS = this.s;
  }

  update(input, dt, cars, frozen) {
    const t = this.track;
    // steering ramp
    const target = frozen ? 0 : input.steer;
    const rampT = 0.13, rampR = 0.09;
    const rate = (Math.sign(target - this.steer) === Math.sign(this.steer) || target === 0) ? rampR : rampT;
    this.steer += clamp(target - this.steer, -dt / rate, dt / rate);

    const beta = this.d >= -0.5 ? t.bankAt(this.s) : t.apronBankAt(this.s);
    const kTrack = t.curvAt(this.s);
    const onGrass = this.d < -APRON_W - 0.3;
    this.grassy = lerp(this.grassy, onGrass ? 1 : 0, 1 - Math.exp(-8 * dt));

    // grip envelope
    const df = 1 + this.v * this.v * 0.000105;
    const surfGrip = onGrass ? 0.38 : 1.0;
    const mu = 1.72 * this.gripMul * surfGrip;
    const aTire = mu * GRAV * df;
    const bankPush = GRAV * Math.sin(beta);

    // steering → demanded curvature
    const dMax = lerp(0.21, 0.028, clamp(this.v / 88, 0, 1));
    const delta = this.steer * dMax;
    let kCar = Math.tan(delta) / WHEELBASE;
    const vv = Math.max(this.v, 3);
    const kPos = (aTire + bankPush * (kTrack > 1e-4 ? 1 : 0.25)) / (vv * vv);
    const kNeg = Math.max(1e-4, (aTire - bankPush * 0.8) / (vv * vv));
    let scrub = 0;
    if (kCar > kPos) { scrub = (kCar - kPos) * vv * vv; kCar = kPos; }
    else if (kCar < -kNeg) { scrub = (-kCar - kNeg) * vv * vv; kCar = -kNeg; }
    this.v -= scrub * 0.22 * dt;
    this.slide += Math.sign(this.steer || 1) * -scrub * 0.05 * dt;

    // low-speed banking slide + high-speed wash-up
    const equil = bankPush - vv * vv * Math.abs(kTrack) * Math.cos(beta);
    const hold = mu * GRAV * 0.9;
    if (this.d > -0.5 && Math.abs(equil) > hold) {
      this.slide += -Math.sign(equil) * (Math.abs(equil) - hold) * dt * (kTrack > 1e-4 ? 1 : 0.4);
    }
    this.slide *= Math.exp(-3.2 * dt);

    // longitudinal
    this.towNow = frozen ? 0 : draftFactor(this, cars) * clamp(this.draftMul, 0, 1.3);
    const kAero = 0.72 * (1 - 0.25 * this.towNow);
    const P = 545000 * this.powerMul;
    const thr = frozen ? 0 : input.throttle;
    let force = 0;
    if (this.v >= -0.5 && thr > 0) {
      force = thr * Math.min(12200 * this.accelMul, P / Math.max(this.v, 6)) * surfGrip;
    }
    let brake = 0;
    if (input.brake > 0 && !frozen) {
      if (this.v > 0.6) brake = input.brake * 23500;
      else force = -input.brake * 3600; // reverse
    }
    const drag = kAero * this.v * Math.abs(this.v) + (210 + 11.5 * Math.abs(this.v)) * Math.sign(this.v) + (onGrass ? 2600 * Math.sign(this.v) : 0);
    const acc = (force - drag - brake * Math.sign(this.v)) / MASS;
    this.v += acc * dt;
    if (this.v < -9) this.v = -9;

    // integrate pose (+ gentle line assist so keyboard driving stays fair:
    // covers most of the dogleg, still demands steering in the 31° turns)
    const assist = clamp(1 - Math.abs(this.steer) * 2.2, 0, 1) * clamp(this.v / 30, 0, 1) * 0.62;
    if (!onGrass && this.d > -APRON_W) this.heading += kTrack * this.v * dt * assist;
    this.heading += kCar * this.v * dt;
    if (onGrass) this.heading += (Math.sin(this.s * 12.7) * 0.003) * clamp(this.v / 30, 0, 1);
    const fx = Math.cos(this.heading), fz = -Math.sin(this.heading);
    const phiT = t.headingAt(this.s);
    const rx = Math.sin(phiT), rz = Math.cos(phiT);
    this.x += (fx * this.v + rx * this.slide) * dt;
    this.z += (fz * this.v + rz * this.slide) * dt;

    const tc = t.trackFromWorld(this.x, this.z, this.sHint);
    this.prevS = this.s;
    this.s = tc.s; this.d = tc.d; this.sHint = tc.s;

    // spotter keel: ease off the fence when the driver isn't steering
    const nearWall = smoothstep(14.5, 17.6, this.d) * clamp(1 - Math.abs(this.steer) * 2.5, 0, 1);
    if (nearWall > 0 && this.v > 8) {
      const relW = wrapDelta(this.heading, t.headingAt(this.s), Math.PI * 2);
      this.heading += clamp(0.016 - relW, -0.5, 0.5) * nearWall * dt * 3;
    }

    // walls
    this.scrape = Math.max(0, this.scrape - dt * 4);
    const lim = WALL_D - 1.02;
    if (this.d > lim) {
      const hit = this.d - lim;
      this.d = lim;
      const p = t.worldFromTrack(this.s, this.d);
      this.x = p.x; this.z = p.z;
      const rel = wrapDelta(this.heading, phiT, Math.PI * 2);
      this.heading = phiT + clamp(rel, -0.035, 0.25);
      const sev = clamp(hit * 3 + Math.abs(Math.min(rel, 0)) * 2, 0.2, 1.6);
      this.v *= 1 - Math.min(0.9 * sev * dt, 0.035);
      this.slide = Math.min(this.slide, -0.5);
      this.scrape = Math.min(1.5, sev);
      this.crashJolt = Math.min(1, this.crashJolt + sev * 0.4);
    }
    const inLim = -APRON_W - 26;
    if (this.d < inLim) {
      this.d = inLim;
      const p = t.worldFromTrack(this.s, this.d);
      this.x = p.x; this.z = p.z;
      this.v *= 0.985;
      const rel = wrapDelta(this.heading, phiT, Math.PI * 2);
      this.heading = phiT + clamp(rel, -0.3, 0.3);
    }
    this.crashJolt = Math.max(0, this.crashJolt - dt * 2.2);

    // laps
    const L = t.len;
    if (this.prevS > L * 0.85 && this.s < L * 0.15 && this.v > 0) this.laps++;
    else if (this.prevS < L * 0.15 && this.s > L * 0.85 && this.v > 0) this.laps--;
    this.raceDist = this.laps * L + this.s;

    // gear + rpm model (4-speed, top gear tops out ~208 mph solo-draft range)
    const edges = [0, 21, 38, 58, 97];
    let g = 1;
    for (let i = 1; i < 4; i++) if (this.v > edges[i]) g = i + 1;
    this.gear = this.v < 0.4 && thr === 0 ? 0 : g;
    const lo = edges[g - 1], hi = edges[g];
    this.rpm = clamp(0.18 + 0.82 * (this.v - lo) / (hi - lo), 0.12, 1);
  }
}
