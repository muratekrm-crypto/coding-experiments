// Runway-protection simulator (Node, pure logic): flies a player through SFO take-offs and
// respawns against the real AI schedule and reports every time an AI obstacle sphere touches the
// player, or an AI is parked on the player's spawn point. Used by flightpaths.test.js; also a CLI:
//   node node_modules/vite-node/vite-node.mjs src/ambient/tools/runwaySim.mjs [runs per runway]
// It drives the controller exactly like src/ambient/index.js does: player state every frame,
// setPlayer + guard every 0.25 s, purge on the first tick after a spawn.
import { KT } from '../../core/geo.js';
import { getAmbientRunways } from '../airfield.js';
import { createAirTraffic, TRAFFIC_RADIUS } from '../airTraffic.js';
import { SEED } from '../index.js';
import { mulberry32 } from '../rng.js';

/** Obstacle sphere of an AI aircraft, as registered by index.js: radius and centre height. */
export function obstacleSphere(type) {
  const small = type === 'ga' || type === 'heli';
  return { r: type === 'heavy' ? 26 : small ? 5 : 16, dy: small ? 1.5 : 3.5 };
}

const ACCEL = 2; // m/s², 737-like take-off roll
const V_LOF = 150 * KT;
const PLAYER_R = 18; // conservative: a sphere of the 737's half span around the CG
const CG_H = 3; // CG above the pavement on the ground, m
const HZ = 10; // simulation rate (≥ 8 m steps at take-off speed vs ≥ 34 m sphere sums)

/**
 * Line-up point of a runway: 45 m past the start of the pavement (the airport agent's spawns).
 * @param {object} rw ambient runway
 */
export function lineupPoint(rw) {
  return { x: rw.x + rw.dx * 45, z: rw.z + rw.dz * 45 };
}

/**
 * One scenario: the player appears lined up on `rwKey` at clock T0, waits `wait` s, then takes off
 * (2 m/s² to 150 kt, climbs at 8° straight ahead) and is followed for `after` s past lift-off.
 * @returns {{hits: Array<{t:number, callsign:string, d:number, phase:string}>, minD:number}}
 */
export function simulateTakeoff(tr, rwKey, T0, wait, { after = 45 } = {}) {
  const rw = tr.runways[rwKey];
  const p0 = lineupPoint(rw);
  const pl = { x: p0.x, y: rw.elevation + CG_H, z: p0.z, vx: 0, vy: 0, vz: 0, agl: 0, heading: rw.hdg, acc: 0, radius: PLAYER_R, gs: 0 };
  // the schedule has been running without a player (warm start), then the player spawns
  tr.setPlayer(null);
  tr.update(T0 - 0.1);
  const o = {};
  const hits = [];
  let minD = Infinity;
  let s = 45;
  let v = 0;
  let h = 0;
  let tLof = -1;
  let timer = 0;
  let first = true;
  const dt = 1 / HZ;
  for (let t = 0; ; t += dt) {
    const T = T0 + t;
    // player kinematics
    if (t > wait) {
      if (tLof < 0) {
        v = Math.min(V_LOF, v + ACCEL * dt);
        if (v >= V_LOF) tLof = t;
      } else {
        v = Math.min(105, v + 1 * dt);
        h += v * Math.sin((8 * Math.PI) / 180) * dt;
      }
      s += v * Math.cos(tLof < 0 ? 0 : (8 * Math.PI) / 180) * dt;
    }
    pl.x = rw.x + rw.dx * s;
    pl.z = rw.z + rw.dz * s;
    pl.y = rw.elevation + CG_H + h;
    pl.agl = h;
    pl.vx = rw.dx * v;
    pl.vz = rw.dz * v;
    pl.vy = tLof < 0 ? 0 : v * Math.sin((8 * Math.PI) / 180);
    // controller, as in index.js
    timer -= dt;
    const tick = timer <= 0 || first;
    if (tick) {
      const pdt = first ? 0 : 0.25 - timer;
      if (pdt > 0) pl.acc = Math.max(-5, Math.min(5, pl.acc * 0.5 + ((v - pl.gs) / pdt) * 0.5));
      pl.gs = v;
      timer = 0.25;
      tr.setPlayer(pl);
    }
    tr.update(T);
    if (tick) {
      if (first) tr.purge();
      first = false;
      tr.guard();
    }
    // obstacle overlap (solid AIs only, exactly like the registered obstacle)
    for (const sl of tr.slots) {
      if (!sl.active || !sl.solid || sl.alpha <= 0.5) continue;
      tr.sample(sl, o);
      const sph = obstacleSphere(sl.type);
      const d = Math.hypot(o.x - pl.x, o.y + sph.dy - pl.y, o.z - pl.z) - sph.r - PLAYER_R;
      if (d < minD) minD = d;
      if (d < 0) hits.push({ t, callsign: sl.callsign, d, phase: `${sl.kind}:${sl.runway}` });
    }
    if (tLof >= 0 && t > tLof + after) break;
    if (t > wait + 200) break;
  }
  return { hits, minD };
}

/**
 * Respawn check: the player appears lined up on `rwKey` at T0 (schedule running before) and then
 * sits there for `stay` s. Reports AIs (solid or not, after the 2.5 s fade) within `near` m.
 */
export function simulateRespawn(tr, rwKey, T0, { stay = 90, near = 45 } = {}) {
  const rw = tr.runways[rwKey];
  const p0 = lineupPoint(rw);
  const pl = { x: p0.x, y: rw.elevation + CG_H, z: p0.z, vx: 0, vy: 0, vz: 0, agl: 0, heading: rw.hdg, acc: 0, radius: PLAYER_R, gs: 0 };
  tr.setPlayer(null);
  tr.update(T0 - 0.1);
  const o = {};
  let minD = Infinity;
  let worst = null;
  let timer = 0;
  for (let t = 0; t < stay; t += 1 / HZ) {
    timer -= 1 / HZ;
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

/** Runs `runs` random take-offs on each SFO runway; returns per-runway hit counts. */
export function takeoffCampaign(runs, { seed = SEED, rng = 99, runways = ['SFO-28R', 'SFO-28L', 'SFO-01R', 'SFO-01L'] } = {}) {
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
      const r = simulateTakeoff(tr, key, T0, wait);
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

const self = import.meta.url;
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('vite-node.mjs') && !process.env.VITEST && self.endsWith('runwaySim.mjs')) {
  const runs = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a))) || 200;
  const t0 = Date.now();
  console.log('take-offs', JSON.stringify(takeoffCampaign(runs), null, 1));
  const R = getAmbientRunways(null);
  const rnd = mulberry32(5);
  for (const key of ['SFO-01R', 'SFO-28R', 'SFO-28L']) {
    let bad = 0;
    let worst = Infinity;
    let ex = null;
    for (let i = 0; i < runs; i++) {
      const tr = createAirTraffic({ runways: R, seed: SEED });
      const r = simulateRespawn(tr, key, 3600 + rnd() * 14400, { stay: 60 });
      if (!r.ok) bad++;
      if (r.minD < worst) {
        worst = r.minD;
        ex = r.worst;
      }
    }
    console.log(`respawn ${key}: ${bad}/${runs} with an AI within 45 m; closest ${worst.toFixed(0)} m (${ex})`);
  }
  const tr = createAirTraffic({ runways: R, seed: SEED });
  console.log('AI pairs over 4 h:', JSON.stringify(simulateAiPairs(tr, 3600, 14400)));
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
