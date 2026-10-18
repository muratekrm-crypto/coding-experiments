// Kinematic flight-path templates for AI aircraft (pure math, no three.js — unit tested in Node).
//
// A template is a dense trajectory sampled every DT seconds: position (wheel/skid contact point,
// world meters), attitude (deg), gear/flaps (0..1), speed, light flags, a phase code and the ground
// height under the aircraft (for blob shadows — no terrain query at run time). The runtime
// evaluates templates at (ambient clock − movement start) with zero allocations.
//
// Procedures: ILS arrivals (intercept turn → 3° glide slope → flare → rollout → high-speed exit →
// taxi → fade), departures (taxi onto the runway → line up → take-off roll → rotate → climb →
// turn-out), go-around branches, and closed tour loops (GA, helicopter).
import { KT, NM, FT, dirFromHeading } from '../core/geo.js';
import { runwayPoint } from './airfield.js';

export const DT = 0.5; // template sample interval, s
export const STRIDE = 13;
/** Field offsets inside a template sample. */
export const F = Object.freeze({ X: 0, Y: 1, Z: 2, HDG: 3, PITCH: 4, ROLL: 5, GEAR: 6, FLAPS: 7, SPEED: 8, FLAGS: 9, PHASE: 10, VS: 11, GY: 12 });
export const FLAG = Object.freeze({ LANDING: 1, GROUND: 2, STROBE: 4, TAXI: 8 });
export const PHASES = Object.freeze(['approach', 'final', 'landing', 'rollout', 'taxi', 'lineup', 'takeoff', 'climb', 'departure', 'goaround', 'tour', 'hold']);
const P = Object.fromEntries(PHASES.map((p, i) => [p, i]));
export const PHASE_CODE = P;

const G = 9.81;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/**
 * Performance numbers per AI aircraft type (speeds in m/s). tdDist: touchdown distance past the
 * landing threshold (aiming point 300 m in, plus the flare); maxBrake: rollout deceleration cap (m/s²,
 * ~0.3 g: normal autobrake + reversers — a rollout that would need more takes a later exit).
 */
export const PERF = Object.freeze({
  airliner: { vEntry: 200 * KT, vMid: 170 * KT, vApp: 135 * KT, vTd: 128 * KT, vR: 145 * KT, vLof: 152 * KT, accel: 2.1, climbDeg: 8.5, aoaLand: 4.5, aoaClean: 2.5, tdDist: 350, maxBrake: 3, liftPitch: 9, cruiseAlt: 3600, gearH: 0 },
  heavy: { vEntry: 210 * KT, vMid: 180 * KT, vApp: 146 * KT, vTd: 140 * KT, vR: 155 * KT, vLof: 162 * KT, accel: 1.7, climbDeg: 7, aoaLand: 4, aoaClean: 2.5, tdDist: 380, maxBrake: 3, liftPitch: 8.5, cruiseAlt: 3600, gearH: 0 },
  regional: { vEntry: 190 * KT, vMid: 160 * KT, vApp: 132 * KT, vTd: 126 * KT, vR: 135 * KT, vLof: 142 * KT, accel: 2.3, climbDeg: 9, aoaLand: 4.5, aoaClean: 2.5, tdDist: 330, maxBrake: 3, liftPitch: 9.5, cruiseAlt: 3300, gearH: 0 },
});

/** Go-around branch points of an arrival: distance before the landing threshold (m). The last one is a balked landing. */
export const GO_AROUND_AT = Object.freeze([2 * NM, 0.35 * NM, 150]);

/**
 * Rollout deceleration (m/s²) an arrival needs to slow from touchdown to `vExit` at a turn-off
 * `exitAt` m past the landing threshold (braking builds up over ~1 s after touchdown).
 */
export function rolloutBrake(perf, exitAt, vExit) {
  const room = Math.max(150, exitAt - perf.tdDist - perf.vTd * 1.0);
  return (perf.vTd * perf.vTd - vExit * vExit) / (2 * room);
}

// ---------------------------------------------------------------------------------------------
// Lateral path: polyline built from straights and constant-radius arcs.

export class LatPath {
  constructor(x, z, hdg, step = 10) {
    this.x = [x];
    this.z = [z];
    this.s = [0];
    this.hdg = hdg;
    this.step = step;
  }
  get length() {
    return this.s[this.s.length - 1];
  }
  get end() {
    const n = this.x.length - 1;
    return { x: this.x[n], z: this.z[n], hdg: this.hdg };
  }
  _push(x, z) {
    const n = this.x.length - 1;
    const d = Math.hypot(x - this.x[n], z - this.z[n]);
    if (d < 1e-6) return;
    this.x.push(x);
    this.z.push(z);
    this.s.push(this.s[n] + d);
  }
  straight(len) {
    if (len <= 0) return this;
    const n = Math.max(1, Math.ceil(len / this.step));
    const d = dirFromHeading(this.hdg);
    const i0 = this.x.length - 1;
    const x0 = this.x[i0];
    const z0 = this.z[i0];
    for (let i = 1; i <= n; i++) this._push(x0 + (d.x * len * i) / n, z0 + (d.z * len * i) / n);
    return this;
  }
  /** Constant-radius turn; deltaDeg > 0 = right (clockwise from above). */
  turn(deltaDeg, radius) {
    if (Math.abs(deltaDeg) < 1e-6) return this;
    const sign = Math.sign(deltaDeg);
    const ang = Math.abs(deltaDeg) * D2R;
    const n = Math.max(2, Math.ceil((radius * ang) / this.step));
    const h0 = this.hdg * D2R;
    const i0 = this.x.length - 1;
    // right normal of heading h: (cos h, sin h)
    const cx = this.x[i0] + sign * radius * Math.cos(h0);
    const cz = this.z[i0] + sign * radius * Math.sin(h0);
    for (let i = 1; i <= n; i++) {
      const h = h0 + (sign * ang * i) / n;
      this._push(cx - sign * radius * Math.cos(h), cz - sign * radius * Math.sin(h));
    }
    this.hdg = (((this.hdg + deltaDeg) % 360) + 360) % 360;
    return this;
  }
  /** Turns the shortest way to `hdg`. */
  turnTo(hdg, radius, prefer = 0) {
    let d = ((hdg - this.hdg + 540) % 360) - 180;
    if (prefer > 0 && d < 0) d += 360;
    if (prefer < 0 && d > 0) d -= 360;
    return this.turn(d, radius);
  }
  /** Appends `other` (whose first point should coincide with this end). */
  append(other) {
    for (let i = 1; i < other.x.length; i++) this._push(other.x[i], other.z[i]);
    this.hdg = other.hdg;
    return this;
  }
  /** Returns a reversed copy (start <-> end). */
  reversed() {
    const n = this.x.length;
    const r = new LatPath(this.x[n - 1], this.z[n - 1], 0, this.step);
    for (let i = n - 2; i >= 0; i--) r._push(this.x[i], this.z[i]);
    const m = r.x.length;
    r.hdg = headingOf(r.x[m - 1] - r.x[m - 2], r.z[m - 1] - r.z[m - 2]);
    return r;
  }
}

function headingOf(dx, dz) {
  return ((Math.atan2(dx, -dz) * R2D) + 360) % 360;
}

/** Cursor-based lookup along a LatPath (monotone s => O(1) amortised). */
class PathCursor {
  constructor(path) {
    this.p = path;
    this.i = 0;
  }
  at(s, out) {
    const { x, z, s: S } = this.p;
    const n = S.length;
    if (s <= 0) this.i = 0;
    while (this.i < n - 2 && S[this.i + 1] < s) this.i++;
    while (this.i > 0 && S[this.i] > s) this.i--;
    const i = this.i;
    const j = Math.min(i + 1, n - 1);
    const seg = S[j] - S[i] || 1;
    const f = Math.min(Math.max((s - S[i]) / seg, 0), 1);
    out.x = x[i] + (x[j] - x[i]) * f;
    out.z = z[i] + (z[j] - z[i]) * f;
    out.hdg = headingOf(x[j] - x[i], z[j] - z[i]);
    return out;
  }
}

// ---------------------------------------------------------------------------------------------
// Template container

/**
 * @typedef {object} Template
 * @property {Float32Array} data   STRIDE floats per sample
 * @property {number} count        samples
 * @property {number} duration     s
 * @property {boolean} loop
 * @property {object} marks        named times (s): threshold, touchdown, exit, lineup, roll, liftoff, …
 * @property {string} kind
 */
function makeTemplate(kind, rows, marks, loop = false) {
  const count = rows.length / STRIDE;
  // every template kind has the same fields in the same order: one hidden class, so the per-frame
  // sampler's loads stay monomorphic (polymorphic / megamorphic loads box float fields)
  // zoneEnd / crossings: arrivals only (filled by the traffic controller: where on the runway it rolls)
  // (float fields start fractional and are assigned after: an integral first value would give the
  // field a small-integer representation and the next template a hidden-class migration)
  const tpl = { kind, data: Float32Array.from(rows), count, duration: 0.5, loop, marks, runway: '', sThr: 0.5, sLine: 0.5, length: 0.5, zoneEnd: 0.5, crossings: null };
  tpl.duration = (count - 1) * DT;
  return tpl;
}

function wrap180(a) {
  return ((a + 540) % 360) - 180;
}

/** Moving average of a field over ±half samples (in place, on a row array). */
function smoothField(rows, field, half, from = 0, to = rows.length / STRIDE) {
  const n = rows.length / STRIDE;
  const src = new Float64Array(n);
  for (let i = 0; i < n; i++) src[i] = rows[i * STRIDE + field];
  for (let i = from; i < to; i++) {
    let acc = 0;
    let w = 0;
    for (let k = -half; k <= half; k++) {
      const j = Math.min(n - 1, Math.max(0, i + k));
      const wk = half + 1 - Math.abs(k);
      acc += src[j] * wk;
      w += wk;
    }
    rows[i * STRIDE + field] = acc / w;
  }
}

/** Bank angles from heading rate (coordinated turn), smoothed so roll-in/out takes ~2-3 s. */
function computeBank(rows, airborneOnly = true, maxBank = 30) {
  const n = rows.length / STRIDE;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dh = wrap180(rows[b * STRIDE + F.HDG] - rows[a * STRIDE + F.HDG]) * D2R;
    const w = dh / (((b - a) || 1) * DT);
    const v = rows[i * STRIDE + F.SPEED];
    const ground = rows[i * STRIDE + F.FLAGS] & FLAG.GROUND;
    let bank = Math.atan((v * w) / G) * R2D;
    if (airborneOnly && ground) bank = 0;
    rows[i * STRIDE + F.ROLL] = Math.max(-maxBank, Math.min(maxBank, bank));
  }
  smoothField(rows, F.ROLL, 5);
  for (let i = 0; i < n; i++) if (rows[i * STRIDE + F.FLAGS] & FLAG.GROUND) rows[i * STRIDE + F.ROLL] = 0;
}

function lerpTable(table, x) {
  // table: [[x, y], …] with x DEScending (distance to threshold)
  if (x >= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (x >= table[i][0]) {
      const [x0, y0] = table[i - 1];
      const [x1, y1] = table[i];
      return y1 + ((y0 - y1) * (x - x1)) / (x0 - x1);
    }
  }
  return table[table.length - 1][1];
}

// ---------------------------------------------------------------------------------------------
// Arrival

/**
 * Glide-path height (m above the runway, wheels) at distance d (m) BEFORE the landing threshold
 * (negative past it). Includes the shallow pre-intercept descent and the flare.
 */
export function arrivalHeight(d, { gs = 3, tch = 15, joinDist = 12 * NM, flareH = 12, tdDist = 420 } = {}) {
  const slope = Math.tan(gs * D2R);
  const pre = Math.tan(1.2 * D2R);
  const B = 1200; // fillet half-width around the intercept
  const gsH = (x) => tch + x * slope;
  if (d >= joinDist + B) return gsH(joinDist) + pre * (d - joinDist);
  if (d > joinDist - B) {
    const u = d - joinDist;
    return gsH(joinDist) + slope * u + ((pre - slope) * (u + B) * (u + B)) / (4 * B);
  }
  const dFlare = (flareH - tch) / slope; // where the glide slope reaches flare height
  const dTd = -tdDist;
  if (d >= dFlare) return gsH(d);
  if (d <= dTd) return 0;
  // cubic Hermite in s (s grows toward the runway): from (flareH, -slope) to (0, -sinkSlope)
  const L = dFlare - dTd;
  const t = (dFlare - d) / L;
  const m0 = -slope * L;
  const m1 = -0.0075 * L;
  const t2 = t * t;
  const t3 = t2 * t;
  return Math.max(0, (2 * t3 - 3 * t2 + 1) * flareH + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * 0 + (t3 - t2) * m1);
}

/**
 * Builds an ILS arrival template.
 * @param {import('./airfield.js').AmbientRunway} rw
 * @param {object} perf one of PERF
 * @param {object} [opt]
 * @param {number} [opt.joinNm=12]      where the aircraft is established on the localizer
 * @param {number} [opt.interceptDeg=30] signed: + = joins from the left of the final course (right turn)
 * @param {number} [opt.entryLen=7000]  straight entry leg before the intercept turn, m
 * @param {number} [opt.exitAt]         rollout distance from the landing threshold to the exit turn, m
 * @param {number} [opt.exitSide=1]     +1 right, −1 left
 * @param {number} [opt.exitTurn=30]    exit turn angle, deg (30 = high-speed exit, 90 = right-angle taxiway)
 * @param {number} [opt.exitRadius=180] exit turn radius, m
 * @param {number} [opt.exitStraight=160] straight taxi after the exit turn (then the template ends), m
 * @param {number} [opt.exitTurn2=0]    optional second turn BACK toward the runway heading (deg) onto a
 *                                      parallel taxiway, after exitStraight
 * @param {number} [opt.exitRadius2=100] radius of that turn, m
 * @param {number} [opt.exitStraight2=0] straight taxi along the parallel taxiway, m
 * @param {number} [opt.exitSpeed=14]   speed through the exit turn, m/s
 * @param {(x:number,z:number)=>number} [opt.groundY] pavement / terrain height sampler
 */
export function buildArrival(rw, perf, opt = {}) {
  const joinDist = (opt.joinNm ?? 12) * NM;
  const intercept = opt.interceptDeg ?? 30;
  const entryLen = opt.entryLen ?? 7000;
  const exitAt = opt.exitAt ?? 1500;
  const exitSide = opt.exitSide ?? 1;
  const exitTurn = opt.exitTurn ?? 30;
  const exitRadius = opt.exitRadius ?? 180;
  const exitStraight = opt.exitStraight ?? 160;
  const exitTurn2 = opt.exitTurn2 ?? 0;
  const exitRadius2 = opt.exitRadius2 ?? 100;
  const exitStraight2 = opt.exitStraight2 ?? 0;
  const vExit = opt.exitSpeed ?? 14;
  const radius = (perf.vEntry * perf.vEntry) / (G * Math.tan(22 * D2R));
  const lt = runwayPoint(rw, rw.displaced);
  // approach built backwards from the landing threshold, then reversed
  const back = new LatPath(lt.x, lt.z, (rw.hdg + 180) % 360, 20)
    .straight(joinDist)
    .turn(-intercept, radius)
    .straight(entryLen);
  const path = back.reversed();
  path.hdg = rw.hdg;
  const sThr = path.length;
  const roll = new LatPath(lt.x, lt.z, rw.hdg, 8)
    .straight(exitAt)
    .turn(exitSide * exitTurn, exitRadius)
    .straight(exitStraight)
    .turn(-exitSide * exitTurn2, exitRadius2)
    .straight(exitStraight2);
  path.step = 8;
  path.append(roll);
  const L = path.length;
  const elev = opt.groundY ? opt.groundY(lt.x, lt.z) : rw.elevation;
  const hOpt = { gs: rw.gs, tch: rw.tch, joinDist, tdDist: perf.tdDist };
  const sTd = sThr + perf.tdDist;
  const sExit = sThr + exitAt;
  const sTurnEnd = sExit + exitRadius * exitTurn * D2R;
  // braking: what this rollout needs to make the exit at vExit (+5 %), between gentle autobrake
  // (1.4 m/s²) and perf.maxBrake (~0.3 g); it builds up over 1 s after touchdown and then follows a
  // constant-deceleration curve (overshooting it by at most 10 %)
  const brake = Math.min(perf.maxBrake ?? 3, Math.max(1.4, rolloutBrake(perf, exitAt, vExit) * 1.05));
  const speedTable = [
    [99e3, perf.vEntry],
    [joinDist - 1.5 * NM, perf.vEntry],
    [6.5 * NM, perf.vMid],
    [4.2 * NM, perf.vApp],
    [0, perf.vApp],
    [-perf.tdDist, perf.vTd],
  ];
  const flapsTable = [
    [99e3, 0.15],
    [joinDist, 0.35],
    [8 * NM, 0.6],
    [6.2 * NM, 1],
    [0, 1],
  ];
  const rows = [];
  const cur = new PathCursor(path);
  const pt = {};
  let s = 0;
  let v = perf.vEntry;
  let t = 0;
  let gear = 0;
  let flaps = 0.15;
  let tdTime = -1;
  let tGround = -1; // integration time of the touchdown (braking build-up)
  let pitchAtTd = 0;
  let nextSample = 0;
  const marks = { threshold: 0, touchdown: 0, exit: 0, goAround: [0, 0, 0], brake, maxDecel: 0 };
  const h = 0.05;
  let prevH = arrivalHeight(sThr, hOpt);
  for (let guard = 0; guard < 400000; guard++) {
    const d = sThr - s;
    const onGround = s >= sTd;
    if (onGround && tGround < 0) tGround = t;
    let a;
    if (!onGround) a = Math.max(-0.55, Math.min(0.8, (lerpTable(speedTable, d) - v) / 1.5));
    else if (s < sExit && v > vExit) {
      // rollout: braking ramps in over 1 s, then tracks the curve that reaches vExit at the exit
      const ramp = Math.min(1, (t - tGround) / 1.0);
      const vc = Math.sqrt(vExit * vExit + 2 * brake * Math.max(0, sExit - s));
      let dcl = brake * ramp;
      if (v > vc) dcl = Math.min(brake * 1.1, dcl + (v - vc) * 0.4);
      else dcl *= Math.max(0, Math.min(1, 1 - (vc - v) / 4));
      a = -dcl;
    } else {
      const vt = s < sTurnEnd ? vExit : Math.min(vExit, 7);
      a = Math.max(-1.5, Math.min(0.8, (vt - v) / 1.5));
    }
    if (onGround && -a > marks.maxDecel) marks.maxDecel = -a;
    if (t >= nextSample - 1e-9) {
      cur.at(s, pt);
      const hh = onGround ? 0 : arrivalHeight(d, hOpt);
      const gamma = Math.atan2(hh - prevH, Math.max(v * DT, 0.01)) * R2D;
      prevH = hh;
      if (!onGround && d < 8 * NM) gear = Math.min(1, gear + DT / 9);
      const ft = onGround ? 1 : lerpTable(flapsTable, d);
      flaps += Math.max(-DT * 0.1, Math.min(DT * 0.1, ft - flaps));
      let pitch;
      if (!onGround) {
        pitch = gamma + perf.aoaClean + (perf.aoaLand - perf.aoaClean) * flaps;
        if (d < 0) pitch = Math.max(pitch, perf.aoaLand + 0.5); // flare attitude
      } else {
        if (tdTime < 0) {
          tdTime = t;
          marks.touchdown = t;
        }
        pitch = pitchAtTd * Math.max(0, 1 - (t - tdTime) / 4);
      }
      if (!onGround) pitchAtTd = pitch;
      const y = onGround ? (opt.groundY ? opt.groundY(pt.x, pt.z) : elev) : elev + hh;
      let flags = FLAG.LANDING | FLAG.STROBE;
      if (onGround) flags |= FLAG.GROUND;
      if (s > sExit) flags = FLAG.GROUND | FLAG.TAXI;
      let phase = P.approach;
      if (d < joinDist) phase = P.final;
      if (d < 150) phase = P.landing;
      if (onGround) phase = P.rollout;
      if (s > sExit) phase = P.taxi;
      if (marks.threshold === 0 && d <= 0) marks.threshold = t;
      for (let g = 0; g < GO_AROUND_AT.length; g++) if (marks.goAround[g] === 0 && d <= GO_AROUND_AT[g]) marks.goAround[g] = t;
      if (marks.exit === 0 && s >= sExit) marks.exit = t;
      rows.push(pt.x, y, pt.z, pt.hdg, pitch, 0, gear, flaps, v, flags, phase, 0, 0);
      nextSample += DT;
    }
    if (s >= L) break;
    v = Math.max(v + a * h, 0.5);
    s = Math.min(L, s + v * h);
    t += h;
  }
  finishRows(rows, opt.groundY);
  computeBank(rows);
  const tpl = makeTemplate('arrival', rows, marks);
  tpl.runway = rw.key;
  tpl.sThr = sThr;
  return tpl;
}

function finishRows(rows, groundY) {
  const n = rows.length / STRIDE;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    rows[i * STRIDE + F.VS] = (rows[b * STRIDE + F.Y] - rows[a * STRIDE + F.Y]) / (((b - a) || 1) * DT);
  }
  smoothField(rows, F.PITCH, 2);
  fillGround(rows, groundY);
}

/** Ground height under every sample (blob shadows): the wheels' height on the ground, else sampled. */
function fillGround(rows, groundY, from = 0) {
  const n = rows.length / STRIDE;
  for (let i = from; i < n; i++) {
    const o = i * STRIDE;
    if (rows[o + F.FLAGS] & FLAG.GROUND) rows[o + F.GY] = rows[o + F.Y];
    else rows[o + F.GY] = groundY && rows[o + F.Y] < 2000 ? Math.max(0, groundY(rows[o + F.X], rows[o + F.Z])) : 0;
  }
}

/**
 * Go-around branch of an arrival: identical up to `branchT`, then climbs straight ahead, cleans up,
 * turns away (`turnDeg`) and fades.
 */
export function buildGoAround(arr, perf, branchT, { turnDeg = 40, groundY = null } = {}) {
  const ib = Math.min(arr.count - 1, Math.round(branchT / DT));
  const rows = Array.from(arr.data.subarray(0, (ib + 1) * STRIDE));
  const o = ib * STRIDE;
  let x = rows[o + F.X];
  let y = rows[o + F.Y];
  let z = rows[o + F.Z];
  let hdg = rows[o + F.HDG];
  let v = rows[o + F.SPEED];
  let gear = rows[o + F.GEAR];
  let flaps = rows[o + F.FLAPS];
  let gamma = Math.atan2(rows[o + F.VS], v) * R2D;
  let pitch = rows[o + F.PITCH];
  const y0 = y;
  const radius = ((perf.vApp + 30 * KT) ** 2) / (G * Math.tan(22 * D2R));
  let turned = 0;
  let t = 0;
  const h = 0.05;
  let next = DT;
  for (let guard = 0; guard < 100000; guard++) {
    t += h;
    const climbH = y - y0;
    const gT = climbH > 450 ? 3 : 7;
    gamma += Math.max(-1.5 * h, Math.min(2.5 * h, gT - gamma)); // TOGA: pitch up briskly
    const vt = climbH > 300 ? perf.vMid + 20 * KT : perf.vApp + 20 * KT;
    v += Math.max(-1 * h, Math.min(1.2 * h, vt - v));
    let w = 0;
    if (climbH > 250 && Math.abs(turned) < Math.abs(turnDeg)) {
      w = (Math.sign(turnDeg) * v) / radius; // rad/s
      turned += w * h * R2D;
    }
    hdg = (hdg + w * h * R2D + 360) % 360;
    const d = dirFromHeading(hdg);
    x += d.x * v * Math.cos(gamma * D2R) * h;
    z += d.z * v * Math.cos(gamma * D2R) * h;
    y += v * Math.sin(gamma * D2R) * h;
    if (t >= next - 1e-9) {
      next += DT;
      if (t > 4) gear = Math.max(0, gear - DT / 7);
      flaps += Math.max(-DT * 0.06, Math.min(0, (climbH > 300 ? 0.15 : 0.5) - flaps));
      const pT = gamma + perf.aoaClean + (perf.aoaLand - perf.aoaClean) * flaps;
      pitch += Math.max(-2 * DT, Math.min(2.5 * DT, pT - pitch));
      rows.push(x, y, z, hdg, pitch, 0, gear, flaps, v, FLAG.LANDING | FLAG.STROBE, P.goaround, v * Math.sin(gamma * D2R), 0);
      if (t > 150) break;
    }
  }
  fillGround(rows, groundY, ib + 1);
  computeBank(rows);
  const tpl = makeTemplate('goaround', rows, { ...arr.marks, branch: ib * DT });
  tpl.runway = arr.runway;
  return tpl;
}

// ---------------------------------------------------------------------------------------------
// Departure

/**
 * Builds a departure: taxi in from a hold point beside the runway, line up and wait, take-off roll,
 * rotation, climb, turn-out and fade far away.
 * @param {object} [opt]
 * @param {number} [opt.side=1]       taxiway side: +1 right of the runway direction, −1 left
 * @param {number} [opt.turnDeg=45]   signed turn-out after take-off (+ = right)
 * @param {number} [opt.turnAfter=2500] straight distance past the runway end before the turn, m
 * @param {number} [opt.hold=14]      line-up-and-wait time, s
 * @param {number} [opt.lineupAt=60]  line-up point, m past the start of the pavement
 */
export function buildDeparture(rw, perf, opt = {}) {
  const side = opt.side ?? 1;
  const turnDeg = opt.turnDeg ?? 45;
  const turnAfter = opt.turnAfter ?? 2500;
  const hold = opt.hold ?? 14;
  // line-up point; the taxi-in leg runs (lineupAt − R) past the pavement start — 15 m: on the
  // connector taxiway every SFO runway start has (≈ 0–35 m), so the taxi-in stays on pavement
  const lineupAt = opt.lineupAt ?? 60;
  const R = 45;
  const L0 = 70;
  const HOLD_LINE = 82; // hold-short line: wingtips of a heavy stay clear of the runway strip
  const hp = runwayPoint(rw, lineupAt - R, side * (R + L0));
  const path = new LatPath(hp.x, hp.z, (rw.hdg - side * 90 + 360) % 360, 4)
    .straight(L0)
    .turn(side * 90, R)
    .straight(6);
  const sLine = path.length;
  path.step = 10;
  path.straight(rw.length - lineupAt + turnAfter);
  const radius = ((190 * KT) ** 2) / (G * Math.tan(25 * D2R));
  path.turn(turnDeg, radius);
  path.step = 40;
  path.straight(32000);
  const L = path.length;
  const elev = opt.groundY ? opt.groundY(rw.x, rw.z) : rw.elevation;
  const cur = new PathCursor(path);
  const pt = {};
  const rows = [];
  const marks = { holdShort: 0, lineup: 0, roll: 0, liftoff: 0 };
  const sHoldShort = R + L0 - HOLD_LINE;
  const h = 0.05;
  let s = 0;
  let v = 6;
  let t = 0;
  let next = 0;
  let held = 0;
  let airborne = false;
  let hgt = 0;
  let gamma = 0;
  let pitch = 0;
  let gear = 1;
  let flaps = 0.4;
  let liftT = -1;
  const x0 = rw.x;
  const z0 = rw.z;
  for (let guard = 0; guard < 600000; guard++) {
    // speed target
    let vt;
    let acc = 1.0;
    let dec = 1.2;
    if (s < sLine - 0.5 && held === 0) {
      vt = Math.min(7, Math.sqrt(2 * 0.9 * Math.max(0, sLine - s)) + 0.3);
    } else if (held < hold) {
      vt = 0;
      v = 0;
      held += h;
      if (held >= hold) marks.roll = t;
      if (marks.lineup === 0) marks.lineup = t;
    } else if (!airborne) {
      vt = 300;
      acc = perf.accel;
    } else {
      vt = hgt < 300 ? perf.vLof + 15 * KT : hgt < 1200 ? 210 * KT : 250 * KT;
      acc = 1.0;
    }
    if (held === 0 || held >= hold) v += Math.max(-dec * h, Math.min(acc * h, vt - v));
    // vertical
    if (!airborne && v >= perf.vR) pitch = Math.min(perf.liftPitch, pitch + 2.8 * h);
    if (!airborne && v >= perf.vLof && pitch >= perf.liftPitch * 0.85) {
      airborne = true;
      liftT = t;
      marks.liftoff = t;
    }
    if (airborne) {
      const gT = hgt < 300 ? perf.climbDeg : hgt < 1500 ? perf.climbDeg * 0.7 : hgt < perf.cruiseAlt ? 3.5 : 0;
      gamma += Math.max(-1.2 * h, Math.min(1.6 * h, gT - gamma));
      hgt += v * Math.sin(gamma * D2R) * h;
    }
    if (t >= next - 1e-9) {
      next += DT;
      cur.at(s, pt);
      if (marks.holdShort === 0 && s >= sHoldShort) marks.holdShort = t;
      if (airborne && t - liftT > 4) gear = Math.max(0, gear - DT / 7);
      if (airborne && hgt > 250) flaps = Math.max(0, flaps - DT * 0.025);
      let p = pitch;
      if (airborne) {
        let pT = gamma + perf.aoaClean + (perf.aoaLand - perf.aoaClean) * flaps;
        if (t - liftT < 8) pT = Math.max(pT, perf.liftPitch + 1.5);
        pitch += Math.max(-1.5 * DT, Math.min(2 * DT, pT - pitch));
        p = pitch;
      }
      const y = airborne ? elev + hgt : opt.groundY ? opt.groundY(pt.x, pt.z) : elev;
      let flags = FLAG.GROUND | FLAG.TAXI;
      let phase = P.taxi;
      if (s >= sLine - 0.5) {
        phase = held < hold ? P.lineup : P.takeoff;
        flags = FLAG.GROUND | FLAG.STROBE | FLAG.LANDING;
      }
      if (airborne) {
        flags = FLAG.STROBE | (hgt < 3000 ? FLAG.LANDING : 0);
        phase = hgt < 900 ? P.climb : P.departure;
      }
      rows.push(pt.x, y, pt.z, pt.hdg, p, 0, gear, flaps, v, flags, phase, airborne ? v * Math.sin(gamma * D2R) : 0, 0);
      // stop once far away
      if (airborne && Math.hypot(pt.x - x0, pt.z - z0) > 26000) break;
    }
    if (s >= L) break;
    s = Math.min(L, s + v * Math.cos(gamma * D2R) * h);
    t += h;
  }
  finishRows(rows, opt.groundY);
  computeBank(rows);
  const tpl = makeTemplate('departure', rows, marks);
  tpl.runway = rw.key;
  tpl.sLine = sLine;
  return tpl;
}

// ---------------------------------------------------------------------------------------------
// Closed loops (GA tour, helicopter tour)

/**
 * Closed Catmull-Rom loop through waypoints [{x, z, y}] flown at constant speed.
 * @param {object} opt { speed (m/s), aoa (deg, pitch offset), maxBank, step }
 */
export function buildLoop(points, { speed = 50, aoa = 2, maxBank = 30, step = 15, kind = 'loop' } = {}) {
  const n = points.length;
  // dense sampling of the closed Catmull-Rom (centripetal-ish via uniform parameter — waypoints are evenly spread)
  const xs = [];
  const zs = [];
  const ys = [];
  const per = 40;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      xs.push(cr(p0.x, p1.x, p2.x, p3.x));
      zs.push(cr(p0.z, p1.z, p2.z, p3.z));
      // altitude: smoothstep between waypoints (no overshoot)
      const u = t2 * (3 - 2 * t);
      ys.push(p1.y + (p2.y - p1.y) * u);
    }
  }
  xs.push(xs[0]);
  zs.push(zs[0]);
  ys.push(ys[0]);
  const S = [0];
  for (let i = 1; i < xs.length; i++) S.push(S[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]));
  const L = S[S.length - 1];
  const lap = L / speed;
  const count = Math.max(8, Math.round(lap / DT));
  const rows = [];
  let j = 0;
  for (let i = 0; i <= count; i++) {
    const s = (i / count) * L;
    while (j < S.length - 2 && S[j + 1] < s) j++;
    const f = (s - S[j]) / (S[j + 1] - S[j] || 1);
    const x = xs[j] + (xs[j + 1] - xs[j]) * f;
    const z = zs[j] + (zs[j + 1] - zs[j]) * f;
    const y = ys[j] + (ys[j + 1] - ys[j]) * f;
    const hdg = headingOf(xs[j + 1] - xs[j], zs[j + 1] - zs[j]);
    rows.push(x, y, z, hdg, 0, 0, 0, 0, speed, FLAG.STROBE, P.tour, 0, 0);
  }
  // pitch from climb gradient, bank from heading rate (wrap-aware for the closed loop)
  const m = rows.length / STRIDE;
  for (let i = 0; i < m; i++) {
    const a = (i - 1 + m - 1) % (m - 1);
    const b = (i + 1) % (m - 1);
    const vs = (rows[b * STRIDE + F.Y] - rows[a * STRIDE + F.Y]) / (2 * DT);
    rows[i * STRIDE + F.VS] = vs;
    rows[i * STRIDE + F.PITCH] = Math.atan2(vs, speed) * R2D + aoa;
    const dh = wrap180(rows[b * STRIDE + F.HDG] - rows[a * STRIDE + F.HDG]) * D2R;
    rows[i * STRIDE + F.ROLL] = Math.max(-maxBank, Math.min(maxBank, Math.atan((speed * dh) / (2 * DT) / G) * R2D));
  }
  smoothField(rows, F.ROLL, 4);
  rows[(m - 1) * STRIDE + F.ROLL] = rows[F.ROLL];
  const tpl = makeTemplate(kind, rows, { lap }, true);
  tpl.length = L;
  return tpl;
}

// ---------------------------------------------------------------------------------------------
// Evaluation (runtime hot path: zero allocations)

/**
 * Scratch record for sampleTemplateAt / sampleTemplate. Every runtime caller uses this one shape so
 * the sampler's stores stay monomorphic (V8's mid tier boxes floats stored through polymorphic
 * sites): index.js adds alpha/seed for the aircraft view, the controller's conflict probe ignores them.
 */
export function createSample() {
  // (the leading brand key keeps the hidden class private to this module — see createBoatEnv)
  const o = { ambSample: 1, t: 0.5, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, gear: 0.5, flaps: 0.5, speed: 0.5, flags: 0, phase: 0, vs: 0.5, gy: 0.5, alpha: 0.5, seed: 0.5 };
  return o;
}

/**
 * Samples a template at time t (s). Writes into `out`:
 * x, y, z, hdg, pitch, roll, gear, flaps, speed, flags, phase, vs, gy (ground height below), t.
 */
export function sampleTemplate(tpl, t, out) {
  out.t = t;
  return sampleTemplateAt(tpl, out);
}

/**
 * Allocation-free hot path: like sampleTemplate, but reads the time from `out.t` (a float passed
 * as an argument to a function that is not inlined is boxed into a fresh heap number).
 * Written for every V8 tier: integer indices, no Math.min/max (V8's mid tier calls those as
 * builtins and boxes the floats), and no arithmetic that only rare cases reach (heading wrap,
 * end clamp) — its first run would deoptimize this hot function.
 */
export function sampleTemplateAt(tpl, out) {
  const d = tpl.data;
  const n = tpl.count - 1; // last sample index
  let u = out.t / DT;
  if (tpl.loop) u = ((u % n) + n) % n;
  const hi = n - 1e-6;
  u = u > 0 ? (u < hi ? u : hi) : 0;
  const i = u | 0;
  const f = u - i;
  const a = i * STRIDE;
  const b = (i < n ? i + 1 : n) * STRIDE;
  out.x = d[a] + (d[b] - d[a]) * f;
  out.y = d[a + 1] + (d[b + 1] - d[a + 1]) * f;
  out.z = d[a + 2] + (d[b + 2] - d[a + 2]) * f;
  // heading: interpolate the shortest way round, result in [0, 360). The whole turns are made
  // int32 (`| 0`): Math.round returns -0 for inputs in [-0.5, 0), and a `360 * -0` optimized for
  // small integers deoptimizes this hot function ("minus zero") the first time a heading turns left
  let dh = d[b + 3] - d[a + 3];
  dh -= 360 * (Math.round(dh / 360) | 0);
  let hdg = d[a + 3] + dh * f;
  hdg -= 360 * (Math.floor(hdg / 360) | 0);
  out.hdg = hdg;
  out.pitch = d[a + 4] + (d[b + 4] - d[a + 4]) * f;
  out.roll = d[a + 5] + (d[b + 5] - d[a + 5]) * f;
  out.gear = d[a + 6] + (d[b + 6] - d[a + 6]) * f;
  out.flaps = d[a + 7] + (d[b + 7] - d[a + 7]) * f;
  out.speed = d[a + 8] + (d[b + 8] - d[a + 8]) * f;
  const near = f < 0.5 ? a : b;
  out.flags = d[near + 9] | 0;
  out.phase = d[near + 10] | 0;
  out.vs = d[a + 11] + (d[b + 11] - d[a + 11]) * f;
  out.gy = d[a + 12] + (d[b + 12] - d[a + 12]) * f;
  return out;
}
