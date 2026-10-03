// AI air traffic controller (pure logic, no three.js): a deterministic, seekable schedule of
// SFO/OAK arrivals and departures plus GA and helicopter tour loops, with player-runway protection
// (movements are never spawned onto the runway the player is on/near: they switch to the parallel
// runway, hold short, or go around).
import { KT, NM, FT, latLonToLocal, dirFromHeading } from '../core/geo.js';
import { hash3, pick } from './rng.js';
import { PERF, DT, FLAG, PHASES, PHASE_CODE, buildArrival, buildDeparture, buildGoAround, buildLoop, sampleTemplate } from './flightpaths.js';
import { runwayIntersection } from './airfield.js';

/** Fictional airlines (names, callsigns and liveries are invented). style: livery layout 0..3. */
export const AIRLINES = Object.freeze([
  { code: 'GGA', name: 'Golden Gate Airways', call: 'GOLDEN GATE', primary: 0xc0392b, secondary: 0xf0a830, style: 0, fleet: ['airliner', 'heavy'] },
  { code: 'PCR', name: 'Pacific Crest', call: 'PACIFIC CREST', primary: 0x173f73, secondary: 0x2ab3c4, style: 1, fleet: ['airliner', 'heavy'] },
  { code: 'BYL', name: 'Bayline', call: 'BAYLINE', primary: 0x5b2a86, secondary: 0xf2c14e, style: 2, fleet: ['airliner'] },
  { code: 'SRA', name: 'Sierra Air', call: 'SIERRA', primary: 0x1f6b3a, secondary: 0xc8d6c0, style: 0, fleet: ['airliner'] },
  { code: 'FGL', name: 'Fogline', call: 'FOGLINE', primary: 0x56606b, secondary: 0xf28c28, style: 3, fleet: ['airliner'] },
  { code: 'CSD', name: 'Cascadia Air', call: 'CASCADIA', primary: 0x0e6fa8, secondary: 0x9bd3f2, style: 2, fleet: ['airliner', 'regional'] },
  { code: 'TPA', name: 'TransPacific', call: 'TRANSPAC', primary: 0x8a1c2b, secondary: 0xc9a14a, style: 1, fleet: ['heavy'] },
  { code: 'AUP', name: 'Aurora Pacific', call: 'AURORA', primary: 0x2c2f6f, secondary: 0xe04f8a, style: 0, fleet: ['heavy'] },
  { code: 'RWX', name: 'Redwood Express', call: 'REDWOOD', primary: 0x7a2e1d, secondary: 0x4a9d4f, style: 2, fleet: ['regional'] },
  { code: 'CCN', name: 'Coastal Connect', call: 'COASTAL', primary: 0x0b7d7a, secondary: 0xf4d35e, style: 0, fleet: ['regional'] },
]);
const FLEET = {
  airliner: AIRLINES.filter((a) => a.fleet.includes('airliner')),
  heavy: AIRLINES.filter((a) => a.fleet.includes('heavy')),
  regional: AIRLINES.filter((a) => a.fleet.includes('regional')),
};

/** Traffic streams: nominal period (s) and ± jitter (s). */
export const STREAMS = Object.freeze([
  { id: 'sfoArr', period: 125, jitter: 22, phase: 0 },
  { id: 'sfoDep', period: 150, jitter: 28, phase: 47 },
  { id: 'oakArr', period: 260, jitter: 40, phase: 95 },
]);

const ll = (lat, lon, ft) => {
  const p = latLonToLocal(lat, lon);
  return { x: p.x, z: p.z, y: ft * FT };
};

/** VFR tour loops (lat, lon, altitude ft MSL). */
export const LOOPS = Object.freeze([
  {
    id: 'ga-bay', type: 'ga', speed: 98 * KT, aoa: 3, call: 'N172SF', airline: 'Bay Aero Club',
    points: [
      ll(37.8087, -122.4098, 1500), ll(37.8262, -122.4385, 1500), ll(37.8225, -122.4925, 1600), ll(37.8420, -122.5040, 1800),
      ll(37.8600, -122.4720, 1700), ll(37.8700, -122.4300, 1600), ll(37.8420, -122.3900, 1500), ll(37.8130, -122.3650, 1500),
      ll(37.7880, -122.3780, 1500),
    ],
  },
  {
    id: 'ga-coast', type: 'ga', speed: 102 * KT, aoa: 3, call: 'N48PC', airline: 'Coastal Flyers',
    points: [
      ll(37.7800, -122.5300, 2000), ll(37.7300, -122.5300, 2100), ll(37.6700, -122.5250, 2300), ll(37.6100, -122.5200, 2500),
      ll(37.5600, -122.5350, 2500), ll(37.5700, -122.5900, 2500), ll(37.6600, -122.5850, 2300), ll(37.7600, -122.5700, 2100),
    ],
  },
  {
    id: 'heli-tour', type: 'heli', speed: 92 * KT, aoa: -4, call: 'N91HT', airline: 'Bay Heli Tours',
    points: [
      ll(37.8075, -122.4050, 900), ll(37.8240, -122.4170, 950), ll(37.8290, -122.4320, 1000), ll(37.8150, -122.4720, 1000),
      ll(37.8050, -122.4560, 900), ll(37.8030, -122.4280, 850), ll(37.7960, -122.3900, 950), ll(37.7880, -122.3830, 1000),
      ll(37.7980, -122.3940, 900),
    ],
  },
]);

const ARR_TYPES = ['airliner', 'airliner', 'airliner', 'regional', 'airliner', 'heavy', 'regional', 'airliner'];
const DEP_TURNS_01 = [55, 90, -60, 55, 90];
const OFFSET_DEP28 = 78; // a 28 departure lines up this long after the paired arrival crossed the threshold

/**
 * Creates the AI air-traffic controller.
 * @param {object} o
 * @param {Record<string, import('./airfield.js').AmbientRunway>} o.runways
 * @param {number} [o.seed=1]
 * @param {(x:number,z:number)=>number} [o.groundY]  pavement height sampler
 * @param {number} [o.maxSlots=24]
 */
export function createAirTraffic({ runways, seed = 1, groundY, maxSlots = 24 }) {
  const tplCache = new Map();
  const R = runways;
  const exitInfo = {};
  // high-speed exits: before any crossing runway so rollouts never cross departures
  for (const key of ['SFO-28R', 'SFO-28L', 'OAK-30']) {
    const rw = R[key];
    if (!rw) continue;
    let exitAt = Math.min(1550, rw.length - rw.displaced - 600);
    for (const other of Object.values(R)) {
      if (other === rw || other.airport !== rw.airport) continue;
      const s = runwayIntersection(rw, other);
      if (s != null && s - rw.displaced > 900) exitAt = Math.min(exitAt, s - rw.displaced - 140);
    }
    exitInfo[key] = { exitAt, exitSide: 1 };
  }

  function tpl(key, build) {
    let t = tplCache.get(key);
    if (!t) {
      t = build();
      tplCache.set(key, t);
    }
    return t;
  }
  function arrivalTpl(rwKey, type, side) {
    return tpl(`arr|${rwKey}|${type}|${side}`, () =>
      buildArrival(R[rwKey], PERF[type], {
        joinNm: rwKey.startsWith('OAK') ? 10 : 12,
        interceptDeg: side * 30,
        entryLen: 7000,
        exitAt: exitInfo[rwKey].exitAt,
        exitSide: exitInfo[rwKey].exitSide,
        groundY,
      }),
    );
  }
  function goAroundTpl(rwKey, type, side, which) {
    const arr = arrivalTpl(rwKey, type, side);
    return tpl(`ga|${rwKey}|${type}|${side}|${which}`, () =>
      buildGoAround(arr, PERF[type], arr.marks.goAround[which], { turnDeg: rwKey === 'SFO-28L' ? -35 : 40 }),
    );
  }
  function departureTpl(rwKey, type, turn) {
    return tpl(`dep|${rwKey}|${type}|${turn}`, () => {
      const rw = R[rwKey];
      const is01 = rwKey.includes('-01');
      return buildDeparture(rw, PERF[type], {
        side: is01 ? -1 : 1,
        turnDeg: turn,
        turnAfter: is01 ? 2600 : 3200,
        hold: 14,
        groundY,
      });
    });
  }
  const loops = LOOPS.map((l, i) => ({
    def: l,
    tpl: buildLoop(l.points, { speed: l.speed, aoa: l.aoa, maxBank: l.type === 'heli' ? 22 : 28, kind: l.type }),
    phase: hash3(seed, 900 + i) * 1000,
  }));

  // ------------------------------------------------------------------ schedule (pure functions)
  const streamIndex = Object.fromEntries(STREAMS.map((s, i) => [s.id, i]));
  function startTime(si, k) {
    const s = STREAMS[si];
    return s.phase + k * s.period + (hash3(seed, si, k) - 0.5) * 2 * s.jitter;
  }
  /** Nominal (unblocked) plan of movement k of stream si. */
  function plan(si, k, out = {}) {
    const u1 = hash3(seed, si + 10, k);
    const u2 = hash3(seed, si + 20, k);
    const u3 = hash3(seed, si + 30, k);
    const id = STREAMS[si].id;
    out.stream = id;
    out.k = k;
    out.start = startTime(si, k);
    out.type = pick(ARR_TYPES, u1);
    if (id === 'sfoArr') {
      out.kind = 'arr';
      out.runway = k % 2 === 0 ? 'SFO-28R' : 'SFO-28L';
      out.side = u2 < 0.6 ? 1 : -1;
    } else if (id === 'oakArr') {
      out.kind = 'arr';
      out.runway = 'OAK-30';
      out.side = u2 < 0.5 ? 1 : -1;
      if (out.type === 'heavy') out.type = 'airliner';
    } else {
      out.kind = 'dep';
      out.runway = k % 2 === 0 ? 'SFO-01R' : 'SFO-01L';
      out.turn = pick(DEP_TURNS_01, u2);
      if (out.type === 'heavy' && out.runway === 'SFO-01L') out.runway = 'SFO-01R';
    }
    const fleet = FLEET[out.type];
    out.airline = pick(fleet, u3);
    out.flight = 100 + Math.floor(hash3(seed, si + 40, k) * 2800);
    out.livery = AIRLINES.indexOf(out.airline);
    return out;
  }

  /** Nominal template for a plan (no blocking). */
  function templateFor(p) {
    if (p.kind === 'arr') return arrivalTpl(p.runway, p.type, p.side);
    if (p.kind === 'dep28') return departureTpl(p.runway, p.type, p.turn);
    return departureTpl(p.runway, p.type, p.turn);
  }

  // max duration per stream (for warm start)
  const maxDur = STREAMS.map((s, si) => {
    let m = 0;
    for (let k = 0; k < 6; k++) m = Math.max(m, templateFor(plan(si, k)).duration);
    return m + 30;
  });

  // ------------------------------------------------------------------ runtime state
  const slots = [];
  for (let i = 0; i < maxSlots; i++) {
    slots.push({
      active: false, id: i, stream: '', k: 0, kind: '', type: '', runway: '', side: 1, turn: 0,
      start: 0, delay: 0, tpl: null, arrTpl: null, goAround: -1, airline: null, flight: 0, livery: 0,
      callsign: '', local: 0, alpha: 0, holding: false,
    });
  }
  const nextK = STREAMS.map(() => 0);
  const dep28Next = { k: 0 };
  const blocked = {};
  const blockedDep = {};
  for (const key of Object.keys(R)) {
    blocked[key] = false;
    blockedDep[key] = false;
  }
  const PARALLEL = { 'SFO-28R': 'SFO-28L', 'SFO-28L': 'SFO-28R', 'SFO-01R': 'SFO-01L', 'SFO-01L': 'SFO-01R' };
  const tmpPlan = {};
  const tmpPlan2 = {};
  let initialized = false;
  let lastT = 0;
  const stats = { spawned: 0, swapped: 0, skipped: 0, goArounds: 0, holds: 0 };

  function freeSlot() {
    for (const s of slots) if (!s.active) return s;
    return null;
  }

  function activate(p, T) {
    let runway = p.runway;
    const isArr = p.kind === 'arr';
    const isDep = !isArr;
    const blockedNow = (key) => blocked[key] || (isDep && blockedDep[key]);
    if (blockedNow(runway)) {
      const alt = PARALLEL[runway];
      if (alt && R[alt] && !blockedNow(alt) && !(p.type === 'heavy' && alt === 'SFO-01L')) {
        runway = alt;
        stats.swapped++;
      } else if (isDep) {
        stats.skipped++;
        return null; // never spawn a departure onto the player's runway
      }
    }
    const s = freeSlot();
    if (!s) return null;
    s.active = true;
    s.stream = p.stream;
    s.k = p.k;
    s.kind = p.kind;
    s.type = p.type;
    s.runway = runway;
    s.side = p.side ?? 1;
    s.turn = p.turn ?? 0;
    s.start = p.start;
    s.delay = 0;
    s.goAround = -1;
    s.holding = false;
    s.airline = p.airline;
    s.flight = p.flight;
    s.livery = p.livery;
    s.callsign = `${p.airline.code}${p.flight}`;
    s.tpl = isArr ? arrivalTpl(runway, p.type, s.side) : departureTpl(runway, p.type, s.turn);
    s.arrTpl = isArr ? s.tpl : null;
    s.local = T - s.start;
    // arrival onto a blocked runway with no free parallel: fly the approach, go around at 2 nm
    if (isArr && blocked[runway]) {
      s.goAround = 0;
      s.tpl = goAroundTpl(runway, p.type, s.side, 0);
      stats.goArounds++;
    }
    stats.spawned++;
    return s;
  }

  function spawnDue(T) {
    for (let si = 0; si < STREAMS.length; si++) {
      for (;;) {
        const k = nextK[si];
        const st = startTime(si, k);
        if (st > T) break;
        nextK[si]++;
        const p = plan(si, k, tmpPlan);
        if (T - st < templateFor(p).duration - 1) activate(p, T);
      }
    }
    // 28 departures: paired with every 4th SFO arrival, on the same runway after it has exited
    const si = streamIndex.sfoArr;
    for (;;) {
      const k = dep28Next.k;
      if (k >= nextK[si] + 4) break;
      const st = startTime(si, k);
      const p = plan(si, k, tmpPlan);
      const arr = arrivalTpl(p.runway, p.type, p.side);
      const depStart = st + arr.marks.threshold + OFFSET_DEP28;
      if (depStart > T) break;
      dep28Next.k++;
      if (k % 4 !== 1) continue;
      const u = hash3(seed, 77, k);
      p.kind = 'dep28';
      p.type = u < 0.5 ? 'heavy' : 'airliner';
      p.airline = pick(FLEET[p.type], hash3(seed, 78, k));
      p.livery = AIRLINES.indexOf(p.airline);
      p.turn = u < 0.75 ? -50 : -95;
      // the departure template's line-up time defines its start
      const dep = departureTpl(p.runway, p.type, p.turn);
      p.start = depStart - dep.marks.lineup;
      p.stream = 'sfoDep28';
      if (T - p.start >= dep.duration - 1) continue;
      // deconflict with 01 departures: both rolls reach the runway crossing ~40 s after brake release
      const roll28 = p.start + dep.marks.roll;
      const sd = streamIndex.sfoDep;
      const kc = Math.round((roll28 - STREAMS[sd].phase) / STREAMS[sd].period);
      let conflict = false;
      for (let j = kc - 2; j <= kc + 2 && !conflict; j++) {
        if (j < 0) continue;
        const pj = plan(sd, j, tmpPlan2);
        const dj = departureTpl(pj.runway, pj.type, pj.turn);
        if (Math.abs(pj.start + dj.marks.roll - roll28) < 50) conflict = true;
      }
      if (!conflict) activate(p, T);
    }
  }

  function init(T) {
    for (let si = 0; si < STREAMS.length; si++) {
      const s = STREAMS[si];
      nextK[si] = Math.max(0, Math.floor((T - maxDur[si] - s.phase) / s.period) - 1);
    }
    dep28Next.k = Math.max(0, nextK[streamIndex.sfoArr] - 3);
    initialized = true;
  }

  /**
   * Updates the player-protection flags.
   * @param {null|{x:number,y:number,z:number,vx:number,vz:number,agl:number}} pl player state (null = none)
   */
  function setPlayer(pl) {
    for (const key in blocked) {
      blocked[key] = false;
      blockedDep[key] = false;
    }
    if (!pl) return;
    const gs = Math.hypot(pl.vx, pl.vz);
    let bestFinal = null;
    let bestLat = Infinity;
    for (const key in R) {
      const rw = R[key];
      const rx = pl.x - rw.x;
      const rz = pl.z - rw.z;
      const along = rx * rw.dx + rz * rw.dz;
      const lat = -rx * rw.dz + rz * rw.dx;
      const onRw = along > -450 && along < rw.length + 300 && Math.abs(lat) < rw.width / 2 + 70 && pl.agl < 90;
      if (onRw) {
        blocked[key] = true;
        // rolling on a runway: protect every runway crossing ahead of us too
        if (gs > 5) {
          for (const k2 in R) {
            if (k2 === key || R[k2].airport !== rw.airport) continue;
            const sx = runwayIntersection(rw, R[k2]);
            const movingFwd = pl.vx * rw.dx + pl.vz * rw.dz > 0;
            if (sx != null && (movingFwd ? sx > along - 150 : sx < along + 150)) blockedDep[k2] = true;
          }
        }
      }
      // on (or near) final: within 15 nm, inside a widening cone, below ~6° above the glide path
      const dist = rw.displaced - along;
      if (dist > -300 && dist < 15 * NM) {
        const hdgOk = gs < 15 || (pl.vx * rw.dx + pl.vz * rw.dz) / gs > 0.64;
        const hAbove = pl.y - rw.elevation;
        if (hdgOk && Math.abs(lat) < 300 + 0.08 * Math.max(dist, 0) && hAbove < 200 + Math.max(dist, 0) * 0.105) {
          if (Math.abs(lat) < bestLat) {
            bestLat = Math.abs(lat);
            bestFinal = key;
          }
        }
      }
    }
    if (bestFinal) blocked[bestFinal] = true;
  }

  /**
   * Advances the controller to ambient clock T (seconds). Handles spawning, go-arounds, holds and
   * retirement. Call setPlayer() before.
   */
  function update(T) {
    if (!initialized) init(T);
    const dt = Math.max(0, T - lastT);
    lastT = T;
    spawnDue(T);
    for (const s of slots) {
      if (!s.active) continue;
      // departure hold: freeze before entering the runway while it is blocked
      if (s.kind !== 'arr') {
        const local = T - s.start - s.delay;
        const m = s.tpl.marks;
        const isBlocked = blocked[s.runway] || blockedDep[s.runway];
        if (isBlocked && local < m.roll - 0.5 && local > m.lineup - 25) {
          if (!s.holding) stats.holds++;
          s.holding = true;
          s.delay += dt;
        } else s.holding = false;
      } else if (s.goAround < 0 && blocked[s.runway]) {
        const local = T - s.start;
        const ga = s.arrTpl.marks.goAround;
        const which = local < ga[0] - 0.5 ? 0 : local < ga[1] - 0.5 ? 1 : -1;
        if (which >= 0) {
          s.goAround = which;
          s.tpl = goAroundTpl(s.runway, s.type, s.side, which);
          stats.goArounds++;
        }
      }
      s.local = T - s.start - s.delay;
      if (s.local >= s.tpl.duration) {
        s.active = false;
        continue;
      }
      const fadeIn = s.kind === 'arr' ? 6 : 3;
      s.alpha = Math.min(1, Math.max(0, s.local / fadeIn), Math.max(0, (s.tpl.duration - s.local) / 5));
    }
  }

  /** Samples slot `s` (active) into `out` (see sampleTemplate). */
  function sample(s, out) {
    return sampleTemplate(s.tpl, s.local, out);
  }

  /** Samples loop `i` at ambient clock T. */
  function sampleLoop(i, T, out) {
    const l = loops[i];
    return sampleTemplate(l.tpl, T + l.phase, out);
  }

  return {
    slots,
    loops,
    blocked,
    blockedDep,
    stats,
    runways: R,
    setPlayer,
    update,
    sample,
    sampleLoop,
    plan,
    startTime,
    templateFor,
    arrivalTpl,
    departureTpl,
    goAroundTpl,
    streamIndex,
    exitInfo,
  };
}

export { PHASES, PHASE_CODE, FLAG, DT };
