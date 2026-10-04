// AI driver: produces the SAME inputs a human has (throttle/brake/steer) – no cheating the physics.
//   lateral : Stanley-style tracking of an (s,n) path = racing line + lane offset (+ pass/avoid offsets) with curvature feed-forward
//   longitudinal : PI speed controller following a per-car speed profile (corner/accel/brake limits from the physics estimate API)
//   racecraft : drafting, overtaking (side selection, commit/abort), blocking (aggressive drivers), side-by-side awareness,
//               collision avoidance, caution/pace-car behaviour, rolling start, small human-like mistakes.
import { buildSpeedProfile } from './RacingLine.js';

const TAU = Math.PI * 2;
const wrapPi = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export const DIFFICULTY = { rookie: 0.935, pro: 0.965, champion: 0.99, legend: 1.012 };

export class Driver {
  constructor({ racer, vehicle, track, line, est, difficulty = 'pro', seed = 1, length = 4.9 }) {
    this.racer = racer; this.v = vehicle; this.track = track; this.line = line; this.est = est;
    this.ai = racer.ai || { skill: 0.7, aggression: 0.4, consistency: 0.8 };
    this.diff = typeof difficulty === 'number' ? difficulty : (DIFFICULTY[difficulty] ?? 0.965);
    this.rng = mulberry32(seed * 7919 + (racer.number || 1));
    const sk = this.ai.skill;
    this.paceScale = this.diff * (0.972 + 0.028 * sk) * (0.997 + 0.006 * this.rng());
    this.profile = buildSpeedProfile(line, est, { margin: 0.93 + 0.05 * sk, accelUse: 0.9 + 0.06 * sk, brakeUse: 0.7 + 0.12 * sk });
    this.length = length;
    // lane preference (negative = towards the outside wall, positive = towards the infield) relative to the fast line
    this.laneBase = -(0.5 + this.rng() * 8.5);
    this.lane = this.laneBase;
    this.nSmooth = null;
    this.steerCmd = 0;
    this.thrI = 0;
    this.state = 'follow';           // follow | passing
    this.passSide = 0; this.passTime = 0; this.passTarget = null;
    this.blockCooldown = 3 + this.rng() * 4;
    this.mistake = 0; this.mistakeSide = 0;
    this.pit = null;                  // set by the race manager when this driver is in pit mode
    this.stuck = 0;
    this.lastS = null;
    this._slowT = null; this._slowV0 = 0;
    this.accBrake = 0;
    this.followBase = 5 + 3 * (1 - this.ai.skill) + this.rng() * 2;        // careful drivers leave more room
    this.targetSpeed = 0;
    this.debug = {};
  }

  setLane(l) { this.lane = l; this.laneBase = l; }

  // ctx: { others:[{vehicle, s, n, speed, id, ...}], mode:'green'|'pace'|'yellow'|'grid'|'finished', paceSpeed, rank (for pace lane), dt }
  update(dt, ctx) {
    const v = this.v, track = this.track, line = this.line, hw = track.hw;
    const s = v.s, n = v.n;
    const vel = v.velocity;
    const speed = Math.max(0, v.speed);
    const inp = v.input;
    const rnd = this.rng;

    // ---------------------------------------------------------------- traffic scan
    // ahead/behind = cars in our lane band, clear of us longitudinally; leftCar/rightCar = cars alongside; blocked = lateral intervals we must not enter
    const len = this.length;
    let ahead = null, aheadGap = 1e9, behind = null, behindGap = 1e9;
    let leftSep = 1e9, rightSep = 1e9, leftCar = null, rightCar = null;
    const blocked = this._blocked || (this._blocked = []); blocked.length = 0;
    const others = ctx.others; this._ctxOthers = others;
    for (let i = 0; i < others.length; i++) {
      const o = others[i]; if (o.vehicle === v || o.out) continue;
      const ds = track.deltaS(s, o.vehicle.s);
      const dn = o.vehicle.n - n;
      const adn = Math.abs(dn);
      if (ds > 2.5 && ds < 90 && adn < 2.7) { const g = Math.max(0, ds - len); if (g < aheadGap) { aheadGap = g; ahead = o; } }
      else if (ds < -2.5 && ds > -45 && adn < 2.7) { const g = Math.max(0, -ds - len); if (g < behindGap) { behindGap = g; behind = o; } }
      if (Math.abs(ds) < len + 2.0 && adn < 5.2) {
        if (dn > 0 && adn < leftSep) { leftSep = adn; leftCar = o; }
        else if (dn < 0 && adn < rightSep) { rightSep = adn; rightCar = o; }
      }
      if (Math.abs(ds) < len + 5.0) blocked.push(o.vehicle.n + (o.nDot || 0) * 0.45);       // someone is (nearly) level with us at this lateral position
    }

    // ---------------------------------------------------------------- lateral target
    const look = clamp(speed * 0.42 + 6, 12, 48);
    let nT = line.nAt(s + look * 0.5) + this.lane;
    const nLo = -(hw - 1.7), nHi = hw - 1.4;

    const racing = ctx.mode === 'green' || ctx.mode === 'white';
    const inPit = !!(this.pit && this.pit.active);
    if (inPit) {
      nT = this.pit.targetN(s, v);
      this.state = 'follow';
    } else if (ctx.mode === 'pace' || ctx.mode === 'yellow') {
      // double-file behind the pace car: even ranks inside, odd ranks outside
      const lane = (ctx.rank % 2 === 0) ? 3.2 : -3.2;
      nT = clamp(lane, nLo, nHi);
      this.state = 'follow';
    } else if (racing) {
      this._racecraft(dt, ctx, ahead, aheadGap, behind, behindGap, leftCar, leftSep, rightCar, rightSep, speed);
      nT = line.nAt(s + look * 0.5) + this.lane;
      if (this.state === 'passing' && this.passTarget !== null) nT = this.passTarget;
      nT = clamp(nT, nLo, nHi);
      // human-like mistake: drift wide for a moment
      if (this.mistake > 0) { this.mistake -= dt; nT = clamp(nT + this.mistakeSide * 2.2, nLo, nHi); }
      else if (rnd() < (1 - this.ai.consistency) * 0.06 * dt * (ahead && aheadGap < 15 ? 2 : 1)) { this.mistake = 1.2; this.mistakeSide = rnd() < 0.5 ? -1 : 1; }
    }
    // keep clear of cars level with us: pick the nearest free lateral position to the desired one
    this.blockedNow = false;
    if (blocked.length) {
      const W = inPit ? 2.4 : 3.0;                                                // half-width of the space another car occupies (car + margin)
      const pp = track.pit;
      const bLo = inPit ? pp.nWall + 1.3 : nLo - 0.5, bHi = inPit ? pp.nLane + pp.laneWidth / 2 + 1.5 : nHi + 0.5;
      const free = (x) => { for (let k = 0; k < blocked.length; k++) if (Math.abs(x - blocked[k]) < W) return false; return x >= bLo && x <= bHi; };
      if (!free(nT)) {
        let best = null, bd = 1e9;
        for (let k = 0; k < blocked.length; k++) for (const sg of [-1, 1]) {
          const c = blocked[k] + sg * (W + 0.05);
          if (free(c)) { const d = Math.abs(c - nT); if (d < bd) { bd = d; best = c; } }
        }
        if (best === null) { this.blockedNow = true; best = n; }      // boxed in: hold position and slow down
        nT = best;
      }
    }

    if (this.nSmooth === null) this.nSmooth = n;
    const rate = (inPit ? 3.0 : racing ? (this.state === 'passing' ? 2.0 : 1.5) : 2.0) * dt;
    this.nSmooth += clamp(nT - this.nSmooth, -rate, rate);

    // ---------------------------------------------------------------- steering (pure pursuit on the planned path + understeer comp.)
    const sL = s + look;
    const nL = this.nSmooth + (line.nAt(sL) - line.nAt(s));        // planned path shape, shifted by the current lane/pass offset
    const P = track.worldFromTrack(sL, inPit ? nL : clamp(nL, nLo, nHi), this._P || (this._P = {}));
    const dx = P.x - v.position.x, dz = P.z - v.position.z;
    const Ld = Math.max(6, Math.hypot(dx, dz));
    const course = speed > 6 ? Math.atan2(vel.x, vel.z) : v.heading;
    const alpha = wrapPi(Math.atan2(dx, dz) - course);              // + = target is to the left of where we are going
    const kpp = 2 * Math.sin(alpha) / Ld;
    const e = this.nSmooth - n;                                     // + = path is to the left (cross-track error)
    const wb = v.wheelbase || 2.79, usg = v.understeerGradient ?? 0.0025;
    let delta = Math.atan(wb * kpp) + usg * speed * speed * kpp + Math.atan(0.25 * e / (speed + 6)) * 0.5;
    const slipA = v.slipAngle || 0;
    if (Math.abs(slipA) > 0.22) delta += clamp(slipA, -0.5, 0.5) * 0.8;   // catch slides: steer toward where we are going
    const want = v.steerInputFor ? v.steerInputFor(delta, speed) : clamp(delta / 0.28, -1, 1);
    const sr = (4.5 + 3 * (1 - Math.min(1, speed / 60))) * dt;
    this.steerCmd += clamp(want - this.steerCmd, -sr, sr);
    inp.steer = clamp(this.steerCmd, -1, 1);
    const eh = alpha;

    // ---------------------------------------------------------------- speed target
    this.accBrake = 0;
    let vProf = this.profile.at(s + speed * 0.12 + 3) * this.paceScale;
    if (inPit) {
      vProf = Math.min(vProf, this.pit.targetSpeed(s, v));
      if (this.pit.phase === 'lane' || this.pit.phase === 'stopping') {
        // predictive braking so the car stops exactly at its stall
        const d = this.pit.stopDist(s);
        if (d > -3 && d < 140 && speed > 0.5) {
          const aReq = speed * speed / (2 * Math.max(d - 0.3, 0.25));
          if (aReq > 1.0) this.accBrake = Math.max(this.accBrake, clamp((aReq - 0.5) / Math.max(6, this.est.brakeAt ? this.est.brakeAt(speed) : 12), 0, 1));
        }
      }
      if (ahead && aheadGap < 30) vProf = Math.min(vProf, ahead.vehicle.speed + clamp((aheadGap - 5) * 0.5, -6, 4));
    } else if (ctx.mode === 'pace' || ctx.mode === 'yellow' || ctx.mode === 'grid') {
      let vp = ctx.paceSpeed || 30;
      // slow down progressively (everyone lifts together) instead of standing on the brakes
      if (this._slowT === null) { this._slowT = 0; this._slowV0 = speed; }
      this._slowT += dt;
      vp = Math.max(vp, this._slowV0 - 5.5 * this._slowT);
      // keep spacing to the car ahead in the same lane (rank-2 car) – approximated with the nearest ahead in our lateral band
      if (ahead) {
        const closing = speed - ahead.vehicle.speed;
        const aCmd = 0.2 * (aheadGap - (8 + 0.12 * speed)) - 1.0 * closing;
        vp = Math.min(vp * 1.15, speed + aCmd * 0.8);
        if (aCmd < -1.5) this.accBrake = clamp((-aCmd - 1.0) / 10, 0, 1);
      }
      vProf = Math.min(vProf, Math.max(0, vp));
    } else if (racing && ahead) {
      // adaptive cruise control: hold a speed-proportional gap, react to closing speed (predictive braking)
      const rel = ahead.vehicle.speed;
      const closing = speed - rel;
      const gDes = this.followBase + 0.24 * speed;                    // ~17 m at 70 m/s
      let aCmd = 0.17 * (aheadGap - gDes) - 0.95 * closing;
      if (closing > 0.5) aCmd = Math.min(aCmd, -(closing * closing) / (2 * Math.max(aheadGap - 1.5, 0.6)));   // brake-to-match distance
      if (this.state === 'passing' && aheadGap > 6) aCmd = Math.max(aCmd, 0.5);                                // committed to a pass: don't back off
      if (aCmd < 0.6) { vProf = Math.min(vProf, speed + aCmd * 0.7); this.accBrake = clamp((-aCmd - 1.2) / Math.max(6, (this.est.brakeAt ? this.est.brakeAt(speed) : 12)), 0, 1); }
    }
    if (this.blockedNow && racing) vProf = Math.min(vProf, speed - 0.8);
    // damage / tyre wear / dirty-air handling: lift if the car is sliding
    const slipMag = Math.abs(slipA);
    this.sliding = slipMag > 0.24;     // sliding: lift off and steer into it; never stand on the brakes at speed
    this.targetSpeed = vProf;

    if (!(this.pit && this.pit.active) && !(ctx.mode === 'pace' || ctx.mode === 'yellow' || ctx.mode === 'grid')) this._slowT = null;
    // ---------------------------------------------------------------- longitudinal PI
    const err = vProf - speed;
    this.thrI = clamp(this.thrI + err * dt * 0.06, -0.2, 0.7);
    let thr = 0, brk = 0;
    if (err > -0.3) {
      thr = clamp(0.25 + err * 0.28 + this.thrI, 0, 1);
      if (err < 0.2) thr = clamp(thr * 0.9, 0, 1);
    } else {
      thr = 0; this.thrI *= 0.97;
      brk = clamp((-err - 0.3) * 0.11, 0, 1);
    }
    if (this.accBrake > brk) { brk = this.accBrake; thr = 0; }
    if (this.sliding) { thr = 0; brk = Math.min(brk, 0.12); }
    { const emergency = brk > 0.85; const maxRise = (emergency ? 20 : 5) * dt; this._brk = this._brk ?? 0; this._brk = brk > this._brk ? Math.min(brk, this._brk + maxRise) : brk; brk = this._brk; if (brk > 0.02) thr = 0; }
    if (ctx.mode === 'finished') { thr = 0; brk = 0.12; }
    if (speed < 2 && ctx.mode === 'grid') { thr = 0; brk = 1; }
    if (inPit && this.pit.phase === 'service') { thr = 0; brk = 1; }
    if (!(thr === thr)) thr = 0; if (!(brk === brk)) brk = 0;      // never feed NaN into the physics
    if (!(inp.steer === inp.steer)) { inp.steer = 0; this.steerCmd = 0; }
    inp.throttle = thr; inp.brake = brk; inp.handbrake = 0; inp.shiftUp = false; inp.shiftDown = false;

    // stuck detection (wrecked AI) – reported to the race manager
    if (speed < 3 && racing && !(this.pit && this.pit.active)) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    this.debug.aheadGap = aheadGap; this.debug.vT = vProf; this.debug.e = e; this.debug.eh = eh;
  }

  _racecraft(dt, ctx, ahead, aheadGap, behind, behindGap, leftCar, leftSep, rightCar, rightSep, speed) {
    const v = this.v, track = this.track, hw = track.hw, ai = this.ai, rnd = this.rng;
    this.blockCooldown -= dt;
    // relax the lane toward the preferred lane
    if (this.state !== 'passing') this.lane += clamp(this.laneBase - this.lane, -0.25 * dt, 0.25 * dt);
    const nLoBound = -(hw - 1.7), nHiBound = hw - 1.4;
    const baseN = this.line.nAt(v.s + 12);

    if (this.state === 'passing') {
      this.passTime += dt;
      const tgt = this.passRef;
      let done = false;
      if (!tgt || tgt.vehicle.out) done = true;
      else {
        const ds = track.deltaS(v.s, tgt.vehicle.s);       // + = they are ahead
        if (ds < -(this.length + 4)) done = true;          // we are clear ahead
        if (this.passTime > 9) done = true;
        // abort if a car appears alongside on our passing side
        const sideCar = this.passSide > 0 ? leftCar : rightCar, sideSep = this.passSide > 0 ? leftSep : rightSep;
        if (sideCar && sideCar !== tgt && sideSep < 3.0 && ds > 6) done = true;
        this.passTarget = clamp(tgt.vehicle.n + this.passSide * (3.7 + (ds > 3 ? 0 : 0.2)), nLoBound, nHiBound);
      }
      if (done) {
        this.state = 'follow'; this.passTarget = null;
        // stay in the lane we ended up in
        this.lane = v.n - baseN; this.lane = clamp(this.lane, -hw * 1.2, hw * 1.2);
      }
      return;
    }
    // consider starting a pass (not in the first moments after a green flag: the field is still sorting itself out)
    if (ahead && aheadGap < 26 && aheadGap > 0.5 && ctx.sinceGreen > 14) {
      const aSpeed = ahead.vehicle.speed;
      const myPace = Math.min(this.profile.at(v.s + 20) * this.paceScale, speed + 6);
      const pace = myPace * (1 + 0.07 * Math.min(1, v.drafting || 0));
      if (pace > aSpeed + 1.1 + 1.2 * (1 - this.ai.aggression) && speed > aSpeed - 2.5) {
        const canL = this._sideFree(ahead, +1, leftCar, leftSep, rightCar, rightSep, nHiBound, nLoBound);
        const canR = this._sideFree(ahead, -1, leftCar, leftSep, rightCar, rightSep, nHiBound, nLoBound);
        if (canL || canR) {
          let side;
          if (canL && canR) side = (ahead.vehicle.n < -2) ? +1 : (ahead.vehicle.n > 2 ? -1 : (rnd() < 0.5 ? 1 : -1));
          else side = canL ? 1 : -1;
          this.state = 'passing'; this.passSide = side; this.passTime = 0; this.passRef = ahead;
          this.passTarget = clamp(ahead.vehicle.n + side * 3.7, nLoBound, nHiBound);
          return;
        }
      }
    }
    // defend: aggressive drivers move to block a car close behind that is trying to get alongside
    if (behind && behindGap < 9 && ai.aggression > 0.55 && this.blockCooldown <= 0 && !ahead) {
      const sideToBlock = Math.sign(behind.vehicle.n - v.n);
      if (sideToBlock !== 0 && Math.abs(behind.vehicle.n - v.n) > 0.8 && Math.abs(behind.vehicle.n - v.n) < 3.0) {
        this.lane += sideToBlock * 1.6 * ai.aggression;
        this.lane = clamp(this.lane, -hw * 1.2, hw * 1.2);
        this.blockCooldown = 5 + rnd() * 5;
      }
    }
  }

  _sideFree(ahead, side, leftCar, leftSep, rightCar, rightSep, nHi, nLo) {
    const v = this.v, track = this.track;
    const nTarget = ahead.vehicle.n + side * 3.7;
    if (nTarget > nHi + 0.6 || nTarget < nLo - 0.6) return false;
    // the whole corridor we will sweep through (from our position to the target lane) must be clear from ~12 m behind to ~16 m ahead
    const lo = Math.min(v.n, nTarget) - 2.9, hi = Math.max(v.n, nTarget) + 2.9;
    const others = this._ctxOthers;
    if (others) for (let i = 0; i < others.length; i++) {
      const o = others[i]; if (o.vehicle === v || o === ahead || o.out) continue;
      const ds = track.deltaS(v.s, o.vehicle.s);
      if (ds < -(this.length + 9) || ds > this.length + 14) continue;
      const on = o.vehicle.n + (o.nDot || 0) * 0.8;
      if (on > lo && on < hi) return false;
    }
    return true;
  }
}

function mulberry32(a) {
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
