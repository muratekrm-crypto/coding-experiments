// Runway-protection simulator (Node, pure logic): flies a scripted player through SFO take-offs,
// landings and respawns against the real AI schedule and reports
//   • contacts: an AI obstacle sphere (solid, as registered by index.js) touching the player;
//   • vanishings: a visible AI (alpha > 0.9) within 1.5 km of the player that starts fading out
//     (retired), with the closest approach its UNMODIFIED path (its template; standing still while
//     held) would have made to the player's real future path in the next 20 s — a fade is only
//     justified for a genuine conflict;
//   • AIs parked on the player's spawn point (respawns), AI-vs-AI proximity.
// It drives the controller exactly like src/ambient/index.js: player state every frame,
// setPlayer + guard every 0.25 s, purge on the first tick after a spawn.
// Scenarios: straight take-offs, landings and taxiing, plus VFR manoeuvring beside the SFO 28
// finals (orbits, S-turns, base-to-final turns, a straight crossing) — a turning player's
// straight-line projection sweeps through the arrival stream.
// A library (no side effects on import): used by protection.test.js and by the CLI
//   node node_modules/vite-node/vite-node.mjs src/ambient/tools/runwayCampaign.mjs [runs per scenario] [--only=text]
import { KT, NM } from '../../core/geo.js';
import { getAmbientRunways } from '../airfield.js';
import { createAirTraffic, TRAFFIC_RADIUS, GUARD_MARGIN } from '../airTraffic.js';
import { sampleTemplate } from '../flightpaths.js';
import { SEED } from '../index.js';
import { mulberry32 } from '../rng.js';

/** Obstacle sphere of an AI aircraft, as registered by index.js: radius and centre height. */
export function obstacleSphere(type) {
  const small = type === 'ga' || type === 'heli';
  return { r: type === 'heavy' ? 26 : small ? 5 : 16, dy: small ? 1.5 : 3.5 };
}

/**
 * Scripted player aircraft: take-off roll (accel to vLof), climb (climbRate, accelerating to
 * vClimb), approach speed, rollout braking; `radius` as ctx.aircraftVisual.info.radius, `cgH` CG
 * height above the pavement on the ground.
 */
export const PLAYER_TYPES = Object.freeze({
  c172: { radius: 7, accel: 1.3, vLof: 28, vClimb: 38, climbRate: 3.6, vApp: 33, decel: 1.6, cgH: 1.3 },
  b737: { radius: 19, accel: 2.0, vLof: 150 * KT, vClimb: 105, climbRate: 10.5, vApp: 140 * KT, decel: 2.2, cgH: 3 },
  fa18: { radius: 8, accel: 6, vLof: 150 * KT, vClimb: 180, climbRate: 40, vApp: 135 * KT, decel: 2.5, cgH: 2.2 },
});

const HZ = 10; // simulation rate (≥ 8 m steps at take-off speed vs ≥ 34 m sphere sums)
const DT = 1 / HZ;

/**
 * Line-up point of a runway: 45 m past the start of the pavement (the airport agent's spawns).
 * @param {object} rw ambient runway
 */
export function lineupPoint(rw) {
  return { x: rw.x + rw.dx * 45, z: rw.z + rw.dz * 45 };
}

/** Player path container: per-step position, velocity, AGL and heading at HZ. */
function newPath(rw, type) {
  return { rw, type, P: PLAYER_TYPES[type], x: [], y: [], z: [], vx: [], vy: [], vz: [], agl: [], n: 0 };
}
function pushPose(path, s, h, v, vy) {
  const { rw, P } = path;
  path.x.push(rw.x + rw.dx * s);
  path.z.push(rw.z + rw.dz * s);
  path.y.push(rw.elevation + P.cgH + h);
  path.vx.push(rw.dx * v);
  path.vz.push(rw.dz * v);
  path.vy.push(vy);
  path.agl.push(h);
  path.n++;
}

/**
 * Take-off: lined up 45 m past the start of `rwKey`, waits `wait` s, rolls (accel to vLof), climbs
 * straight ahead (climbRate, accelerating to vClimb) and is followed `after` s past lift-off.
 */
export function takeoffPath(runways, rwKey, { type = 'b737', wait = 0, after = 60 } = {}) {
  const rw = runways[rwKey];
  const path = newPath(rw, type);
  const { P } = path;
  let s = 45;
  let v = 0;
  let h = 0;
  let tLof = -1;
  for (let t = 0; ; t += DT) {
    let vy = 0;
    if (t > wait) {
      if (tLof < 0) {
        v = Math.min(P.vLof, v + P.accel * DT);
        if (v >= P.vLof) tLof = t;
      } else {
        v = Math.min(P.vClimb, v + 0.8 * DT);
        vy = P.climbRate;
        h += vy * DT;
      }
      s += v * DT;
    }
    pushPose(path, s, h, v, vy);
    if ((tLof >= 0 && t > tLof + after) || t > wait + 240) break;
  }
  return path;
}

/**
 * Landing: established on the 3° glide path `fromNm` out, crosses the landing threshold at 15 m,
 * flares to touch down 300 m past it, brakes (decel) to 8 m/s, rolls on for 15 s, stops and waits.
 */
export function landingPath(runways, rwKey, { type = 'b737', fromNm = 3, wait = 20 } = {}) {
  const rw = runways[rwKey];
  const path = newPath(rw, type);
  const { P } = path;
  const tan3 = Math.tan((3 * Math.PI) / 180);
  let s = rw.displaced - fromNm * NM; // along the runway from its start (negative: before it)
  let v = P.vApp;
  let slow = 0;
  let stopped = 0;
  for (let t = 0; t < 900; t += DT) {
    const d = rw.displaced - s; // distance before the landing threshold
    let h;
    let vy;
    if (d > 0) {
      h = 15 + d * tan3;
      vy = -v * tan3;
    } else if (d > -300) {
      h = 15 * (1 + d / 300);
      vy = -15 / (300 / v);
    } else {
      h = 0;
      vy = 0;
      if (v > 8 && slow === 0) v = Math.max(8, v - P.decel * DT);
      else if (slow < 15) slow += DT;
      else if (v > 0) v = Math.max(0, v - 1 * DT);
      else if ((stopped += DT) > wait) break;
    }
    pushPose(path, s, Math.max(0, h), v, vy);
    s += v * DT;
  }
  return path;
}

/**
 * Taxi across runways: from `fromOff` to `toOff` m right of `rwKey`'s centreline at `along` m from
 * its start (a connector taxiway), at `speed` m/s, then waits `wait` s.
 */
export function taxiPath(runways, rwKey, { type = 'c172', along = 1342, fromOff = -170, toOff = 400, speed = 8, wait = 30 } = {}) {
  const rw = runways[rwKey];
  const path = newPath(rw, type);
  const { P } = path;
  const ox = -rw.dz; // right of the runway direction
  const oz = rw.dx;
  const dir = Math.sign(toOff - fromOff);
  let off = fromOff;
  let waited = 0;
  for (let t = 0; t < 900; t += DT) {
    const moving = dir * (toOff - off) > 0;
    path.x.push(rw.x + rw.dx * along + ox * off);
    path.z.push(rw.z + rw.dz * along + oz * off);
    path.y.push(rw.elevation + P.cgH);
    path.vx.push(moving ? ox * dir * speed : 0);
    path.vz.push(moving ? oz * dir * speed : 0);
    path.vy.push(0);
    path.agl.push(0);
    path.n++;
    if (moving) off += dir * speed * DT;
    else if ((waited += DT) > wait) break;
  }
  return path;
}

/**
 * Free flight at constant speed: turn rate `turnAt(t)` (deg/s, + = right) and climb rate
 * `vyAt(t)` (m/s), from (x, y, z) on heading `hdg` (deg), for `dur` s. y = CG height MSL; agl
 * is taken over the runway elevation (all scenarios fly over the flat SFO shore / the Bay).
 * `tail` s more are generated but not flown (path.tail): the manoeuvre goes on beyond the end of
 * the run, so the fade analysis of its last 20 s compares with where the player really goes.
 */
export function flightPath(runways, rwKey, { type = 'c172', x, y, z, hdg, speed, dur, turnAt = () => 0, vyAt = () => 0, tail = 0 }) {
  const rw = runways[rwKey];
  const path = newPath(rw, type);
  path.tail = tail;
  const { P } = path;
  const D2R = Math.PI / 180;
  let h = hdg;
  let px = x;
  let pz = z;
  let py = y;
  for (let t = 0; t < dur + tail; t += DT) {
    const vy = vyAt(t);
    const hr = h * D2R;
    path.x.push(px);
    path.z.push(pz);
    path.y.push(py);
    path.vx.push(Math.sin(hr) * speed);
    path.vz.push(-Math.cos(hr) * speed);
    path.vy.push(vy);
    path.agl.push(py - rw.elevation - P.cgH);
    path.n++;
    // midpoint heading over the step
    const dh = turnAt(t + DT / 2) * DT;
    const hm = (h + dh / 2) * D2R;
    px += Math.sin(hm) * speed * DT;
    pz += -Math.cos(hm) * speed * DT;
    py += vy * DT;
    h += dh;
  }
  return path;
}

/** Point `distNm` before `rwKey`'s landing threshold on its extended centreline, `off` m to the right of it. */
function finalPoint(rw, distNm, off) {
  const tx = rw.x + rw.dx * rw.displaced;
  const tz = rw.z + rw.dz * rw.displaced;
  return { x: tx - rw.dx * distNm * NM - rw.dz * off, z: tz - rw.dz * distNm * NM + rw.dx * off };
}

/**
 * Orbit (constant-rate 360s, `dir` +1 right / −1 left) centred `distNm` before `rwKey`'s threshold,
 * `off` m right (−: left) of the extended centreline: radius `radius` m, level at `alt` m, starting
 * `phase` (0..1) of the way round.
 */
export function orbitPath(runways, rwKey, { type = 'c172', distNm = 4, off = 1000, radius = 600, alt = 420, speed = 50, dur = 600, dir = 1, phase = 0 } = {}) {
  const rw = runways[rwKey];
  const c = finalPoint(rw, distNm, off);
  const hdg = phase * 360;
  const hr = (hdg * Math.PI) / 180;
  // the centre lies to the right of the velocity for a right turn: start = centre − dir·radius·right
  const rx = Math.cos(hr);
  const rz = Math.sin(hr);
  return flightPath(runways, rwKey, { type, x: c.x - dir * radius * rx, z: c.z - dir * radius * rz, y: alt, hdg, speed, dur, tail: 20, turnAt: () => (dir * speed * 180) / (radius * Math.PI) });
}

/**
 * S-turns toward the threshold along a line `off` m right (−: left) of `rwKey`'s extended
 * centreline from `fromNm` out: the heading weaves ±`swing`° about the final course with period
 * `period` s (`phase` 0..1 into it), level at `alt` m.
 */
export function sTurnPath(runways, rwKey, { type = 'c172', fromNm = 7, off = -600, swing = 50, period = 40, alt = 450, speed = 50, dur = 300, phase = 0 } = {}) {
  const rw = runways[rwKey];
  // heading = course + swing·sin(2π(t/period + phase)) → turn rate = its derivative. The lateral
  // offset then swings ±A about off − A·cos(phase) (A ≈ speed·swing/ω): start there to centre it
  const w = (2 * Math.PI) / period;
  const ph = 2 * Math.PI * phase;
  const A = (speed * swing * (Math.PI / 180)) / w;
  const p = finalPoint(rw, fromNm, off - A * Math.cos(ph));
  return flightPath(runways, rwKey, { type, x: p.x, z: p.z, y: alt, hdg: rw.hdg + swing * Math.sin(ph), speed, dur, tail: 20, turnAt: (t) => swing * w * Math.cos(w * t + ph) });
}

/**
 * VFR base leg and turn onto `rwKey`'s final, then the landing (landingPath): level base leg
 * (`baseS` s) from the `side` (+1 right / −1 left) of the centreline, a constant-rate 90° turn of
 * `radius` m that rolls out on the centreline `fromNm` out, at the glide-path height there.
 */
export function baseTurnPath(runways, rwKey, { type = 'c172', fromNm = 2, side = -1, radius = 500, baseS = 40, wait = 20 } = {}) {
  const rw = runways[rwKey];
  const P = PLAYER_TYPES[type];
  const v = P.vApp;
  const tan3 = Math.tan((3 * Math.PI) / 180);
  const y = rw.elevation + P.cgH + 15 + fromNm * NM * tan3;
  // turn start: `radius` before the roll-out point along the final and `radius` to the `side`
  const f = finalPoint(rw, fromNm, 0);
  const ts = { x: f.x - rw.dx * radius - rw.dz * radius * side, z: f.z - rw.dz * radius + rw.dx * radius * side };
  // the base leg heads from the `side` toward the centreline (course − side·90°): from the left
  // (side −1) it flies course + 90° and turns LEFT onto the final, from the right course − 90° and RIGHT
  const hBase = rw.hdg - side * 90;
  const hr = (hBase * Math.PI) / 180;
  const start = { x: ts.x - Math.sin(hr) * v * baseS, z: ts.z + Math.cos(hr) * v * baseS };
  const turnS = ((Math.PI / 2) * radius) / v;
  const rate = (side * 90) / turnS; // deg/s, + = right
  const base = flightPath(runways, rwKey, { type, x: start.x, z: start.z, y, hdg: hBase, speed: v, dur: baseS + turnS, turnAt: (t) => (t < baseS ? 0 : rate) });
  const land = landingPath(runways, rwKey, { type, fromNm, wait });
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'agl']) base[k].push(...land[k]);
  base.n += land.n;
  return base;
}

/**
 * Straight level crossing of the SFO 28 finals `distNm` out at `alt` m, perpendicular, from the
 * right (north-east) side of the 28R final to the left, starting `start` m before the centreline.
 */
export function crossingPath(runways, { type = 'c172', distNm = 4, alt = 380, speed = 50, start = 2500 } = {}) {
  const rw = runways['SFO-28R'];
  const c = finalPoint(rw, distNm, 0);
  const hdg = rw.hdg - 90; // toward the left of the course
  const hr = (hdg * Math.PI) / 180;
  const x = c.x - Math.sin(hr) * start;
  const z = c.z + Math.cos(hr) * start;
  return flightPath(runways, 'SFO-28R', { type, x, z, y: alt, hdg, speed, dur: (2 * start) / speed, tail: 20 });
}

/** Straight and level up `rwKey`'s final, AWAY from the runway (head-on to its arrivals), from `fromNm` out. */
export function headOnPath(runways, rwKey, { type = 'c172', fromNm = 1, alt = 300, speed = 50, dur = 240 } = {}) {
  const rw = runways[rwKey];
  const p = finalPoint(rw, fromNm, 0);
  return flightPath(runways, rwKey, { type, x: p.x, z: p.z, y: alt, hdg: (rw.hdg + 180) % 360, speed, dur, tail: 20 });
}

/** Guard radius the controller uses for an AI of `type` against a player of radius `pr`. */
export function guardRadius(type, pr) {
  return TRAFFIC_RADIUS[type] + pr + GUARD_MARGIN;
}

/**
 * Template time at which slot `sl` stops while its current hold lasts (Infinity: none) — a held
 * departure's real path is standing at its hold-short / line-up point, not its template's roll.
 */
export function holdStop(sl) {
  if (sl.kind === 'arr') return Infinity;
  const m = sl.tpl.marks;
  if (sl.holdEnter && sl.local <= m.holdShort + 1e-6) return m.holdShort;
  if (sl.holdRoll && sl.local <= m.roll + 1e-6) return m.roll - 0.5;
  return Infinity;
}

/**
 * Runs the controller against a scripted player path starting at clock T0 (the schedule has been
 * running without a player before: warm start, then the player spawns; `purge: false` skips the
 * spawn purge, so tests exercise the conflict guard alone).
 * @returns {{hits: object[], minD: number, vanishings: object[], stats: object, aiMinD: number, aiWorst: string|null}}
 *   vanishings: { t, callsign, kind, runway, phase, dist, approach, guardR, justified };
 *   aiMinD: closest AI–AI pair on/near the ground (m between their guard circles; holds and
 *   releases for the player must not make two AIs meet)
 */
export function runScenario(tr, path, T0, { analyze = true, near = 1500, purge = true } = {}) {
  const pr = path.P.radius;
  const pl = { x: path.x[0], y: path.y[0], z: path.z[0], vx: 0, vy: 0, vz: 0, agl: path.agl[0], heading: path.rw.hdg, radius: pr };
  tr.setPlayer(null);
  tr.update(T0 - 0.1);
  const stats0 = { ...tr.stats };
  const o = {};
  const q = {};
  const hits = [];
  const vanishings = [];
  const wasRetiring = new Map();
  const low = [];
  let minD = Infinity;
  let aiMinD = Infinity;
  let aiWorst = null;
  let timer = 0;
  let first = true;
  const nFly = path.n - Math.round((path.tail ?? 0) * HZ); // (an unflown tail only feeds the fade analysis)
  for (let i = 0; i < nFly; i++) {
    const t = i * DT;
    const T = T0 + t;
    pl.x = path.x[i];
    pl.y = path.y[i];
    pl.z = path.z[i];
    pl.vx = path.vx[i];
    pl.vy = path.vy[i];
    pl.vz = path.vz[i];
    pl.agl = path.agl[i];
    const gs = Math.hypot(pl.vx, pl.vz);
    if (gs > 0.5) pl.heading = ((Math.atan2(pl.vx, -pl.vz) * 180) / Math.PI + 360) % 360;
    // controller, as in index.js
    timer -= DT;
    const tick = timer <= 0 || first;
    if (tick) {
      timer = 0.25;
      tr.setPlayer(pl); // (the controller estimates acceleration and turn rate from these ticks)
    }
    tr.update(T);
    if (tick) {
      if (first && purge) tr.purge();
      tr.guard();
    }
    low.length = 0;
    for (const sl of tr.slots) {
      if (!sl.active) continue;
      const key = `${sl.callsign}@${sl.start}`;
      tr.sample(sl, o);
      if (sl.alpha > 0.5 && o.y - o.gy < 150) low.push({ sl, x: o.x, y: o.y, z: o.z });
      // contacts: solid AIs only, exactly like the registered obstacle
      if (sl.solid && sl.alpha > 0.5) {
        const sph = obstacleSphere(sl.type);
        const d = Math.hypot(o.x - pl.x, o.y + sph.dy - pl.y, o.z - pl.z) - sph.r - pr;
        if (d < minD) minD = d;
        if (d < 0) hits.push({ t: +t.toFixed(1), callsign: sl.callsign, d, phase: `${sl.kind}:${sl.runway}` });
      }
      // vanishings: a visible AI near the player starts fading out (purges on the spawn tick are cuts)
      if (analyze && sl.retiring && !wasRetiring.get(key) && !first) {
        const dist = Math.hypot(o.x - pl.x, o.y - pl.y, o.z - pl.z);
        if (sl.alpha > 0.9 && dist < near) {
          let approach = Infinity;
          const stop = holdStop(sl); // (a held departure stands still)
          for (let k = 0; k <= 20 * HZ; k++) {
            sampleTemplate(sl.tpl, Math.min(sl.local + k * DT, stop), q);
            const j = Math.min(path.n - 1, i + k);
            approach = Math.min(approach, Math.hypot(q.x - path.x[j], q.y + 3 - path.y[j], q.z - path.z[j]));
          }
          const guardR = guardRadius(sl.type, pr);
          vanishings.push({ t: +t.toFixed(1), callsign: sl.callsign, kind: sl.kind, runway: sl.runway, phase: o.phase, dist: Math.round(dist), approach: Math.round(approach), guardR, justified: approach < 2 * guardR });
        }
      }
      wasRetiring.set(key, sl.retiring);
    }
    for (let a = 0; a < low.length; a++) {
      for (let b = a + 1; b < low.length; b++) {
        const A = low[a];
        const B = low[b];
        const d = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z) - TRAFFIC_RADIUS[A.sl.type] - TRAFFIC_RADIUS[B.sl.type];
        if (d < aiMinD) {
          aiMinD = d;
          aiWorst = `${A.sl.callsign} (${A.sl.kind}:${A.sl.runway}) / ${B.sl.callsign} (${B.sl.kind}:${B.sl.runway}) t=${t.toFixed(1)}`;
        }
      }
    }
    first = false;
  }
  const stats = {};
  for (const k of Object.keys(tr.stats)) stats[k] = tr.stats[k] - stats0[k];
  return { hits, minD, vanishings, stats, aiMinD, aiWorst };
}

/**
 * One take-off scenario (kept for the tests): the player appears lined up on `rwKey` at clock T0,
 * waits `wait` s, then takes off (737-like unless `type` says otherwise).
 */
export function simulateTakeoff(tr, rwKey, T0, wait, { type = 'b737', after = 45 } = {}) {
  return runScenario(tr, takeoffPath(tr.runways, rwKey, { type, wait, after }), T0, { analyze: false });
}

/**
 * Respawn check: the player appears lined up on `rwKey` at T0 (schedule running before) and then
 * sits there for `stay` s. Reports AIs (solid or not, after the 2.5 s fade) within `near` m.
 */
export function simulateRespawn(tr, rwKey, T0, { stay = 90, near = 45 } = {}) {
  const rw = tr.runways[rwKey];
  const p0 = lineupPoint(rw);
  const pl = { x: p0.x, y: rw.elevation + 3, z: p0.z, vx: 0, vy: 0, vz: 0, agl: 0, heading: rw.hdg, radius: 18 };
  tr.setPlayer(null);
  tr.update(T0 - 0.1);
  const o = {};
  let minD = Infinity;
  let worst = null;
  let timer = 0;
  for (let t = 0; t < stay; t += DT) {
    timer -= DT;
    const tick = timer <= 0 || t === 0;
    if (tick) {
      timer = 0.25;
      tr.setPlayer(pl);
    }
    tr.update(T0 + t);
    if (tick) {
      if (t === 0) tr.purge();
      tr.guard();
    }
    if (t < 3) continue; // retired movements fade out within 2.5 s
    for (const sl of tr.slots) {
      if (!sl.active) continue;
      tr.sample(sl, o);
      const d = Math.hypot(o.x - pl.x, o.z - pl.z);
      if (o.y - o.gy < 60 && d < minD) {
        minD = d;
        worst = `${sl.callsign} ${sl.kind}:${sl.runway} t=${t.toFixed(1)}`;
      }
    }
  }
  return { ok: minD > near, minD, worst };
}

/** AI against AI on the ground / at low height over `duration` s without a player: closest pair. */
export function simulateAiPairs(tr, T0, duration, { step = 0.5 } = {}) {
  const o = {};
  const q = {};
  let minD = Infinity;
  let worst = null;
  tr.setPlayer(null);
  for (let T = T0; T < T0 + duration; T += step) {
    tr.update(T);
    const act = tr.slots.filter((s) => s.active && s.alpha > 0.5);
    for (let i = 0; i < act.length; i++) {
      tr.sample(act[i], o);
      if (o.y - o.gy > 150) continue;
      for (let j = i + 1; j < act.length; j++) {
        tr.sample(act[j], q);
        if (q.y - q.gy > 150) continue;
        const d = Math.hypot(o.x - q.x, o.y - q.y, o.z - q.z) - TRAFFIC_RADIUS[act[i].type] - TRAFFIC_RADIUS[act[j].type];
        if (d < minD) {
          minD = d;
          worst = `${act[i].callsign} (${act[i].kind}:${act[i].runway}) / ${act[j].callsign} (${act[j].kind}:${act[j].runway}) at T=${T}`;
        }
      }
    }
  }
  return { minD, worst };
}

/** Straight runway work: take-offs from every SFO runway (737 and C172), landings on 28L/28R, taxiing across them. */
export const RUNWAY_SCENARIOS = Object.freeze([
  { name: '737 take-off 01R', kind: 'takeoff', runway: 'SFO-01R', type: 'b737' },
  { name: '737 take-off 01L', kind: 'takeoff', runway: 'SFO-01L', type: 'b737' },
  { name: 'C172 take-off 01L', kind: 'takeoff', runway: 'SFO-01L', type: 'c172' },
  { name: 'C172 take-off 01R', kind: 'takeoff', runway: 'SFO-01R', type: 'c172' },
  { name: 'C172 take-off 28R', kind: 'takeoff', runway: 'SFO-28R', type: 'c172' },
  { name: '737 take-off 28L', kind: 'takeoff', runway: 'SFO-28L', type: 'b737' },
  { name: '737 take-off 28R', kind: 'takeoff', runway: 'SFO-28R', type: 'b737' },
  { name: '737 landing 28L', kind: 'landing', runway: 'SFO-28L', type: 'b737' },
  { name: '737 landing 28R', kind: 'landing', runway: 'SFO-28R', type: 'b737' },
  { name: 'C172 landing 28R', kind: 'landing', runway: 'SFO-28R', type: 'c172' },
  { name: 'C172 landing 28L', kind: 'landing', runway: 'SFO-28L', type: 'c172' },
  { name: 'C172 taxi across 28s', kind: 'taxi', runway: 'SFO-28L', type: 'c172' },
]);

/** Glide-path height (m MSL) `nm` out from the SFO 28 thresholds (3°, 15 m over the threshold). */
const glideHeight = (nm) => 19 + nm * NM * Math.tan(Math.PI / 60);

/**
 * VFR manoeuvring beside the SFO 28 finals (QA: a circling player had arrivals 0.5–2.5 km away
 * faded out although their real closest approach was 180–920 m): orbits either way round, S-turns,
 * base-to-final turns (then the landing), a straight crossing of both finals at the arrivals'
 * height — and, last, manoeuvres flown right THROUGH the arrival stream at its height (an orbit and
 * S-turns centred on the 28R final, head-on up it), where the guard must retire what would collide.
 * `opt` goes to the path builder; the scenario's random `wait` (0..60) sets the phase.
 */
export const MANEUVERS = Object.freeze([
  { name: 'C172 orbit right of 28R final 4 nm', kind: 'orbit', runway: 'SFO-28R', type: 'c172', opt: { distNm: 4, off: 1000, radius: 600, alt: 420, dir: 1 } },
  { name: 'C172 orbit left of 28L final 5 nm', kind: 'orbit', runway: 'SFO-28L', type: 'c172', opt: { distNm: 5, off: -1100, radius: 700, alt: 500, dir: -1 } },
  { name: 'C172 orbit near 28L final 3 nm', kind: 'orbit', runway: 'SFO-28R', type: 'c172', opt: { distNm: 3, off: -900, radius: 500, alt: 320, dir: 1 } },
  { name: 'C172 orbit near 28L final 3 nm (left)', kind: 'orbit', runway: 'SFO-28R', type: 'c172', opt: { distNm: 3, off: -900, radius: 500, alt: 320, dir: -1 } },
  { name: 'C172 tight orbit 28R 2.5 nm', kind: 'orbit', runway: 'SFO-28R', type: 'c172', opt: { distNm: 2.5, off: 700, radius: 350, alt: 260, dir: -1 } },
  { name: 'C172 S-turns left of 28L final', kind: 'sturns', runway: 'SFO-28L', type: 'c172', opt: { fromNm: 7, off: -600, swing: 50, period: 40, alt: 450 } },
  { name: 'C172 S-turns right of 28R final', kind: 'sturns', runway: 'SFO-28R', type: 'c172', opt: { fromNm: 6, off: 900, swing: 45, period: 50, alt: 350 } },
  { name: 'C172 right base to 28R 2 nm', kind: 'base', runway: 'SFO-28R', type: 'c172', opt: { fromNm: 2, side: 1, radius: 450 } },
  { name: '737 left base to 28L 4 nm', kind: 'base', runway: 'SFO-28L', type: 'b737', opt: { fromNm: 4, side: -1, radius: 1100 } },
  { name: 'C172 crossing the 28 finals 4 nm', kind: 'crossing', runway: 'SFO-28R', type: 'c172', opt: { distNm: 4, alt: 380 } },
  { name: 'C172 orbit on 28R final 3 nm', kind: 'orbit', runway: 'SFO-28R', type: 'c172', opt: { distNm: 3, off: 0, radius: 450, alt: glideHeight(3), dir: 1 } },
  { name: 'C172 S-turns across 28R final', kind: 'sturns', runway: 'SFO-28R', type: 'c172', opt: { fromNm: 6, off: 0, swing: 50, period: 40, alt: glideHeight(4) } },
  { name: 'C172 head-on up 28L final', kind: 'headon', runway: 'SFO-28L', type: 'c172', opt: { fromNm: 1, alt: glideHeight(3) } },
]);

/** Every scenario of the campaign: runway work, then the manoeuvres. */
export const SCENARIOS = Object.freeze([...RUNWAY_SCENARIOS, ...MANEUVERS]);

/** Player path of a scenario (`wait`: seconds lined up before the roll; manoeuvres: phase). */
export function scenarioPath(runways, sc, wait = 0) {
  const u = wait / 60;
  if (sc.kind === 'landing') return landingPath(runways, sc.runway, { type: sc.type });
  if (sc.kind === 'taxi') return taxiPath(runways, sc.runway, { type: sc.type, wait: 20 + wait });
  if (sc.kind === 'orbit') return orbitPath(runways, sc.runway, { type: sc.type, ...sc.opt, phase: u });
  if (sc.kind === 'sturns') return sTurnPath(runways, sc.runway, { type: sc.type, ...sc.opt, phase: u });
  if (sc.kind === 'base') return baseTurnPath(runways, sc.runway, { type: sc.type, ...sc.opt, baseS: 20 + 40 * u });
  if (sc.kind === 'crossing') return crossingPath(runways, { type: sc.type, ...sc.opt, start: 1500 + 2000 * u });
  if (sc.kind === 'headon') return headOnPath(runways, sc.runway, { type: sc.type, ...sc.opt, dur: 150 + 150 * u });
  return takeoffPath(runways, sc.runway, { type: sc.type, wait });
}

/**
 * Runs `runs` random-clock flights of each scenario; returns per-scenario contact and vanishing
 * counts (unjustified = the AI's unmodified path stayed beyond 2× the guard radius for 20 s).
 */
export function scenarioCampaign(runs, { seed = SEED, rng = 99, scenarios = SCENARIOS, onRun } = {}) {
  const R = getAmbientRunways(null);
  const rnd = mulberry32(rng);
  const out = {};
  for (const sc of scenarios) {
    const res = { runs, contacts: 0, minD: Infinity, vanishings: 0, unjustified: 0, examples: [], goArounds: 0, holds: 0, guarded: 0, retired: 0, aiMinD: Infinity, aiWorst: null };
    for (let i = 0; i < runs; i++) {
      const T0 = 3600 + rnd() * 14400;
      const wait = rnd() * 60;
      const tr = createAirTraffic({ runways: R, seed });
      const r = runScenario(tr, scenarioPath(R, sc, wait), T0);
      res.minD = Math.min(res.minD, r.minD);
      if (r.aiMinD < res.aiMinD) {
        res.aiMinD = r.aiMinD;
        res.aiWorst = `T0=${Math.round(T0)}: ${r.aiWorst}`;
      }
      if (r.hits.length) {
        res.contacts++;
        if (res.examples.length < 4) res.examples.push({ T0: Math.round(T0), contact: r.hits[0] });
      }
      res.vanishings += r.vanishings.length;
      for (const v of r.vanishings) {
        if (v.justified) continue;
        res.unjustified++;
        if (res.examples.length < 4) res.examples.push({ T0: Math.round(T0), wait: Math.round(wait), ...v });
      }
      res.goArounds += r.stats.goArounds;
      res.holds += r.stats.holds;
      res.guarded += r.stats.guarded;
      res.retired += r.stats.retired ?? 0;
      onRun?.(sc, i, r);
    }
    out[sc.name] = res;
  }
  return out;
}

/** Runs `runs` random take-offs on each SFO runway; returns per-runway hit counts. */
export function takeoffCampaign(runs, { seed = SEED, rng = 99, runways = ['SFO-28R', 'SFO-28L', 'SFO-01R', 'SFO-01L'], type = 'b737' } = {}) {
  const R = getAmbientRunways(null);
  const rnd = mulberry32(rng);
  const out = {};
  for (const key of runways) {
    let bad = 0;
    let minD = Infinity;
    const examples = [];
    for (let i = 0; i < runs; i++) {
      const tr = createAirTraffic({ runways: R, seed });
      const T0 = 3600 + rnd() * 14400;
      const wait = rnd() * 60;
      const r = simulateTakeoff(tr, key, T0, wait, { type });
      minD = Math.min(minD, r.minD);
      if (r.hits.length) {
        bad++;
        if (examples.length < 3) examples.push({ T0: Math.round(T0), wait: Math.round(wait), ...r.hits[0] });
      }
    }
    out[key] = { runs, bad, minD, examples };
  }
  return out;
}
