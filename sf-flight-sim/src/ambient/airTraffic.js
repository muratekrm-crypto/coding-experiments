// AI air traffic controller (pure logic, no three.js): a deterministic, seekable schedule of
// SFO/OAK arrivals and departures plus GA and helicopter tour loops, with player protection:
//   • runway layout: SFO 28L/28R arrivals turn off onto a taxiway BEFORE the crossing 01L/01R
//     (taxiway L, "land and hold short"), so landing traffic never enters another runway
//   • a movement is never spawned onto a runway the player occupies or is on final for: it uses the
//     parallel runway, or (departures) is skipped, or (arrivals) goes around
//   • departures hold short (at the hold line, off the runway) while their runway — or a runway
//     they cross — is occupied by the player, and line up and wait when already entering
//   • conflict guard: every 0.25 s each AI's own trajectory is predicted 20 s ahead against the
//     player's; anything that would come too close is retired (faded out, no longer solid)
//   • after a respawn/aircraft change every movement whose next 90 s cross the player's runway
//     strip or spawn point is removed at once (the camera has just cut to the spawn)
// All per-frame work is allocation-free (inputs come through the `clock` / player objects).
import { KT, FT, NM, latLonToLocal } from '../core/geo.js';
import { hash3, pick } from './rng.js';
import { PERF, DT, FLAG, PHASES, PHASE_CODE, buildArrival, buildDeparture, buildGoAround, buildLoop, sampleTemplateAt } from './flightpaths.js';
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

/** VFR tour loops (lat, lon, altitude ft MSL); `hours`: local clock window in which they fly. */
export const LOOPS = Object.freeze([
  {
    id: 'ga-bay', type: 'ga', speed: 98 * KT, aoa: 3, call: 'N172SF', airline: 'Bay Aero Club', label: 'Cessna N172SF', hours: [6.5, 21.5],
    points: [
      ll(37.8087, -122.4098, 1500), ll(37.8262, -122.4385, 1500), ll(37.8225, -122.4925, 1600), ll(37.8420, -122.5040, 1800),
      ll(37.8600, -122.4720, 1700), ll(37.8700, -122.4300, 1600), ll(37.8420, -122.3900, 1500), ll(37.8130, -122.3650, 1500),
      ll(37.7880, -122.3780, 1500),
    ],
  },
  {
    id: 'ga-coast', type: 'ga', speed: 102 * KT, aoa: 3, call: 'N48PC', airline: 'Coastal Flyers', label: 'Cessna N48PC', hours: [7, 20.5],
    points: [
      ll(37.7800, -122.5300, 2000), ll(37.7300, -122.5300, 2100), ll(37.6700, -122.5250, 2300), ll(37.6100, -122.5200, 2500),
      ll(37.5600, -122.5350, 2500), ll(37.5700, -122.5900, 2500), ll(37.6600, -122.5850, 2300), ll(37.7600, -122.5700, 2100),
    ],
  },
  {
    id: 'heli-tour', type: 'heli', speed: 92 * KT, aoa: -4, call: 'N91HT', airline: 'Bay Heli Tours', label: 'Bay Heli Tours helicopter N91HT', hours: [9, 20],
    points: [
      ll(37.8075, -122.4050, 900), ll(37.8240, -122.4170, 950), ll(37.8290, -122.4320, 1000), ll(37.8150, -122.4720, 1000),
      ll(37.8050, -122.4560, 900), ll(37.8030, -122.4280, 850), ll(37.7960, -122.3900, 950), ll(37.7880, -122.3830, 1000),
      ll(37.7980, -122.3940, 900),
    ],
  },
]);

const ARR_TYPES = ['airliner', 'airliner', 'airliner', 'regional', 'airliner', 'heavy', 'regional', 'airliner'];
const DEP_TURNS_01 = [55, 90, -60, 55, 90];
const DEP28_TURNS = [-50, -95];
const OFFSET_DEP28 = 78; // a 28 departure lines up this long after the paired arrival crossed the threshold
const TYPE_INDEX = { airliner: 0, heavy: 1, regional: 2 };
/**
 * Taxi-in side of departures (+1 right of the runway heading): along the connector taxiway at the
 * runway start, from the side AWAY from the parallel runway (never from between the pair).
 */
const DEP_SIDE = { 'SFO-01R': 1, 'SFO-01L': -1, 'SFO-28R': 1, 'SFO-28L': -1 };
const TURN_INDEX = { 55: 0, 90: 1, '-60': 2, '-50': 3, '-95': 4 };
/** Exit taxiway distance before the first crossing runway's centreline (SFO: taxiway L, 150 m short of 01R). */
const EXIT_CLEAR = 150;
/** Collision-guard radius per AI type (m, half span + a little) — the player's radius and a margin are added. */
export const TRAFFIC_RADIUS = Object.freeze({ heavy: 34, airliner: 20, regional: 16, ga: 7, heli: 7 });
const GUARD_MARGIN = 25;
/**
 * Exit taxiways fitted to the REAL pavement (the airport agent's OAK layout, checked with its
 * surface sampler — 99 % of the exit on taxiway): turn-off distance from the landing threshold,
 * high-speed exit angle / radius, straight, then the turn back onto the parallel taxiway (W).
 * Used for runways without a crossing runway ahead (SFO 28L/28R turn off before 01L/01R instead).
 */
const EXIT_TAXIWAYS = Object.freeze({
  'OAK-30': { exitAt: 1790, exitSide: 1, exitTurn: 50, exitRadius: 300, exitStraight: 110, exitTurn2: 50, exitRadius2: 100, exitStraight2: 150, exitSpeed: 14 },
});
const RETIRE_FADE = 2.5; // s

/**
 * Creates the AI air-traffic controller.
 * @param {object} o
 * @param {Record<string, import('./airfield.js').AmbientRunway>} o.runways
 * @param {number} [o.seed=1]
 * @param {(x:number,z:number)=>number} [o.groundY]  pavement / terrain height sampler (template build only)
 * @param {number} [o.maxSlots=24]
 */
export function createAirTraffic({ runways, seed = 1, groundY, maxSlots = 24 }) {
  const R = runways;
  const KEYS = Object.keys(R);
  const RW_INDEX = Object.fromEntries(KEYS.map((k, i) => [k, i]));
  const PARALLEL = { 'SFO-28R': 'SFO-28L', 'SFO-28L': 'SFO-28R', 'SFO-01R': 'SFO-01L', 'SFO-01L': 'SFO-01R' };

  /** crossings[key] = [{ other, s }]: s = distance along `key` (from its END) to `other`'s centreline. */
  const crossings = {};
  for (const a of KEYS) {
    crossings[a] = [];
    for (const b of KEYS) {
      if (a === b || R[a].airport !== R[b].airport) continue;
      const sx = runwayIntersection(R[a], R[b]);
      if (sx != null) crossings[a].push({ other: b, s: sx });
    }
  }

  // Arrival exits. Runways with a crossing runway ahead: a right-angle turn-off onto the taxiway
  // EXIT_CLEAR m before it (the whole rollout stays short of the other runway); otherwise a 30°
  // high-speed exit. Always to the side AWAY from the parallel runway.
  const exitInfo = {};
  for (const key of ['SFO-28R', 'SFO-28L', 'OAK-30']) {
    const rw = R[key];
    if (!rw) continue;
    let first = Infinity;
    for (const c of crossings[key]) if (c.s - rw.displaced > 700) first = Math.min(first, c.s - rw.displaced);
    let side = 1;
    const par = R[PARALLEL[key]];
    if (par) side = -(par.x - rw.x) * rw.dz + (par.z - rw.z) * rw.dx > 0 ? -1 : 1;
    const room = rw.length - rw.displaced - 600; // the exit always leaves the runway well before its end
    if (Number.isFinite(first)) {
      const r = 60;
      exitInfo[key] = { exitAt: first - EXIT_CLEAR - r, exitSide: side, exitTurn: 90, exitRadius: r, exitStraight: 100, exitTurn2: 0, exitRadius2: 100, exitStraight2: 0, exitSpeed: 9, crossAt: first };
    } else if (EXIT_TAXIWAYS[key] && EXIT_TAXIWAYS[key].exitAt < room) {
      exitInfo[key] = { ...EXIT_TAXIWAYS[key], crossAt: Infinity };
    } else {
      exitInfo[key] = { exitAt: Math.min(1550, room), exitSide: side, exitTurn: 30, exitRadius: 180, exitStraight: 160, exitTurn2: 0, exitRadius2: 100, exitStraight2: 0, exitSpeed: 14, crossAt: Infinity };
    }
  }

  // ------------------------------------------------------------------ templates (numeric caches)
  const arrCache = [];
  const gaCache = [];
  const depCache = [];
  const arrKey = (rwKey, type, side) => (RW_INDEX[rwKey] * 3 + TYPE_INDEX[type]) * 2 + (side > 0 ? 1 : 0);
  function arrivalTpl(rwKey, type, side) {
    const k = arrKey(rwKey, type, side);
    let t = arrCache[k];
    if (t === undefined) {
      const e = exitInfo[rwKey];
      t = buildArrival(R[rwKey], PERF[type], {
        joinNm: rwKey.startsWith('OAK') ? 10 : 12,
        interceptDeg: side * 30,
        entryLen: 7000,
        exitAt: e.exitAt,
        exitSide: e.exitSide,
        exitTurn: e.exitTurn,
        exitRadius: e.exitRadius,
        exitStraight: e.exitStraight,
        exitTurn2: e.exitTurn2,
        exitRadius2: e.exitRadius2,
        exitStraight2: e.exitStraight2,
        exitSpeed: e.exitSpeed,
        groundY,
      });
      arrCache[k] = t;
    }
    return t;
  }
  function goAroundTpl(rwKey, type, side, which) {
    const k = arrKey(rwKey, type, side) * 2 + which;
    let t = gaCache[k];
    if (t === undefined) {
      const arr = arrivalTpl(rwKey, type, side);
      t = buildGoAround(arr, PERF[type], arr.marks.goAround[which], { turnDeg: rwKey === 'SFO-28L' ? -35 : 40, groundY });
      gaCache[k] = t;
    }
    return t;
  }
  function departureTpl(rwKey, type, turn) {
    const k = (RW_INDEX[rwKey] * 3 + TYPE_INDEX[type]) * 8 + TURN_INDEX[turn];
    let t = depCache[k];
    if (t === undefined) {
      const rw = R[rwKey];
      const is01 = rwKey.includes('-01');
      t = buildDeparture(rw, PERF[type], { side: DEP_SIDE[rwKey] ?? 1, turnDeg: turn, turnAfter: is01 ? 2600 : 3200, hold: 14, groundY });
      depCache[k] = t;
    }
    return t;
  }
  // every template the schedule can use, built one per frame by warmStep() (no first-use spikes later)
  const warmList = [];
  for (const rw of ['SFO-28R', 'SFO-28L', 'OAK-30']) {
    if (!R[rw]) continue;
    for (const type of rw.startsWith('OAK') ? ['airliner', 'regional'] : ['airliner', 'heavy', 'regional']) {
      for (const side of [1, -1]) {
        warmList.push(() => arrivalTpl(rw, type, side));
        if (rw.startsWith('SFO')) warmList.push(() => goAroundTpl(rw, type, side, 0), () => goAroundTpl(rw, type, side, 1));
      }
    }
  }
  for (const rw of ['SFO-01R', 'SFO-01L']) {
    if (!R[rw]) continue;
    for (const type of rw === 'SFO-01L' ? ['airliner', 'regional'] : ['airliner', 'heavy', 'regional']) for (const turn of [55, 90, -60]) warmList.push(() => departureTpl(rw, type, turn));
  }
  for (const rw of ['SFO-28R', 'SFO-28L']) {
    if (!R[rw]) continue;
    for (const type of ['airliner', 'heavy']) for (const turn of DEP28_TURNS) warmList.push(() => departureTpl(rw, type, turn));
  }
  let warmIndex = 0;
  function warmStep() {
    if (warmIndex < warmList.length) warmList[warmIndex++]();
  }

  const loops = LOOPS.map((l, i) => ({
    def: l,
    tpl: buildLoop(l.points, { speed: l.speed, aoa: l.aoa, maxBank: l.type === 'heli' ? 22 : 28, kind: l.type }),
    phase: hash3(seed, 900 + i) * 1000,
  }));

  // ------------------------------------------------------------------ schedule (pure functions)
  const NS = STREAMS.length;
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
    out.turn = 0;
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
      out.side = 1;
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
      start: 0.5, delay: 0.5, local: 0.5, prevLocal: 0.5, alpha: 0.5, retireAt: 0.5,
      tpl: null, arrTpl: null, goAround: -1, airline: null, flight: 0, livery: 0,
      callsign: '', label: '', holding: false, retiring: false, solid: false,
    });
  }
  /** Ambient clock input (s): write clock.T, then call step() — or use update(T). */
  const clock = { T: 0.5 };
  const nextK = new Int32Array(NS);
  const nextStart = new Float64Array(NS);
  const dep28 = { k: 0, start: 0.5 };
  /**
   * Earliest clock time at which spawnDue() has work. step() compares against it every frame and
   * calls spawnDue() only then (every ~20–60 s): spawnDue's many rarely taken branches (thinned,
   * skipped, 28 departures, conflicts) deoptimized it each time one ran first, and a function this
   * small then ran unoptimized — boxing every float it read — for ~40 s before V8 re-optimized it.
   */
  const due = { t: 0.5 };
  due.t = -1e9;
  /** player on the runway strip (or just above it) */
  const occupied = {};
  /** player occupies the runway or is on final for it → no arrivals / line-ups there */
  const blocked = {};
  /** a runway this one crosses is blocked (player on it, or on final within 4 nm) → departures hold */
  const crossBlocked = {};
  for (const key of KEYS) {
    occupied[key] = false;
    blocked[key] = false;
    crossBlocked[key] = false;
  }
  const tmpPlan = {};
  const tmpPlan2 = {};
  let initialized = false;
  let keep = 1; // fraction of scheduled movements flown (time of day, setActivity)
  const stats = { spawned: 0, swapped: 0, skipped: 0, thinned: 0, goArounds: 0, holds: 0, retired: 0, purged: 0, guarded: 0 };
  /** Last player state given to protect() (null = none). */
  let player = null;

  function freeSlot() {
    for (let i = 0; i < slots.length; i++) if (!slots[i].active) return slots[i];
    return null;
  }

  function activate(p) {
    const T = clock.T;
    let runway = p.runway;
    const isArr = p.kind === 'arr';
    const isDep = !isArr;
    const blockedNow = (key) => blocked[key] || (isDep && crossBlocked[key]);
    if (blockedNow(runway)) {
      const alt = PARALLEL[runway];
      // 28 departures are optional extras paired with that runway's arrivals: never moved
      if (p.kind !== 'dep28' && alt && R[alt] && !blockedNow(alt) && !(p.type === 'heavy' && alt === 'SFO-01L')) {
        runway = alt;
        stats.swapped++;
      } else if (isDep) {
        stats.skipped++;
        return null; // never spawn a departure onto (or across) the player's runway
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
    s.retiring = false;
    s.solid = true;
    s.airline = p.airline;
    s.flight = p.flight;
    s.livery = p.livery;
    s.callsign = `${p.airline.code}${p.flight}`;
    s.label = `${p.airline.name} ${p.flight}`;
    s.tpl = isArr ? arrivalTpl(runway, p.type, s.side) : departureTpl(runway, p.type, s.turn);
    s.arrTpl = isArr ? s.tpl : null;
    s.local = T - s.start;
    s.prevLocal = s.local;
    // arrival onto a blocked runway with no free parallel: fly the approach, go around at 2 nm
    if (isArr && blocked[runway]) {
      s.goAround = 0;
      s.tpl = goAroundTpl(runway, p.type, s.side, 0);
      stats.goArounds++;
    }
    stats.spawned++;
    return s;
  }

  function dep28Start(k) {
    const si = streamIndex.sfoArr;
    const p = plan(si, k, tmpPlan2);
    return p.start + arrivalTpl(p.runway, p.type, p.side).marks.threshold + OFFSET_DEP28;
  }

  function spawnDue() {
    const T = clock.T;
    for (let si = 0; si < NS; si++) {
      while (nextStart[si] <= T) {
        const k = nextK[si];
        nextK[si] = k + 1;
        nextStart[si] = startTime(si, k + 1);
        if (hash3(seed, si + 60, k) >= keep) {
          stats.thinned++;
          continue;
        }
        const p = plan(si, k, tmpPlan);
        if (T - p.start < templateFor(p).duration - 1) activate(p);
      }
    }
    // 28 departures: paired with every 4th SFO arrival, on the same runway after it has turned off
    while (dep28.start <= T) {
      const k = dep28.k;
      const depStart = dep28.start;
      dep28.k = k + 1;
      dep28.start = dep28Start(k + 1);
      if (k % 4 !== 1 || hash3(seed, 61, k) >= keep) continue;
      const si = streamIndex.sfoArr;
      const p = plan(si, k, tmpPlan);
      const u = hash3(seed, 77, k);
      p.kind = 'dep28';
      p.type = u < 0.5 ? 'heavy' : 'airliner';
      p.airline = pick(FLEET[p.type], hash3(seed, 78, k));
      p.livery = AIRLINES.indexOf(p.airline);
      p.turn = u < 0.75 ? DEP28_TURNS[0] : DEP28_TURNS[1];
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
      if (!conflict) activate(p);
    }
    let next = dep28.start;
    for (let si = 0; si < NS; si++) if (nextStart[si] < next) next = nextStart[si];
    due.t = next;
  }

  function init() {
    const T = clock.T;
    for (let si = 0; si < NS; si++) {
      const s = STREAMS[si];
      nextK[si] = Math.max(0, Math.floor((T - maxDur[si] - s.phase) / s.period) - 1);
      nextStart[si] = startTime(si, nextK[si]);
    }
    dep28.k = Math.max(0, nextK[streamIndex.sfoArr] - 3);
    dep28.start = dep28Start(dep28.k);
    due.t = -1e9;
    initialized = true;
  }

  // ------------------------------------------------------------------ player protection
  /**
   * Updates the protection flags from the player state.
   * @param {null|{x:number,y:number,z:number,vx:number,vy?:number,vz:number,agl:number,heading?:number,acc?:number,radius?:number}} pl
   *   player (null = none). acc: along-track acceleration (m/s²) for the conflict guard.
   */
  function setPlayer(pl) {
    player = pl;
    for (let i = 0; i < KEYS.length; i++) {
      const key = KEYS[i];
      occupied[key] = false;
      blocked[key] = false;
      crossBlocked[key] = false;
    }
    if (!pl) return;
    const gs = Math.sqrt(pl.vx * pl.vx + pl.vz * pl.vz); // (Math.hypot is a non-inlined builtin: boxed args)
    let bestFinal = null;
    let bestLat = Infinity;
    let bestDist = 0;
    for (let i = 0; i < KEYS.length; i++) {
      const key = KEYS[i];
      const rw = R[key];
      const rx = pl.x - rw.x;
      const rz = pl.z - rw.z;
      const along = rx * rw.dx + rz * rw.dz;
      const lat = -rx * rw.dz + rz * rw.dx;
      if (along > -450 && along < rw.length + 300 && Math.abs(lat) < rw.width / 2 + 70 && pl.agl < 90) {
        occupied[key] = true;
        blocked[key] = true;
        // protect the runways we cross: all of them while slow (we may start rolling any moment),
        // only those still ahead once rolling
        const fwd = pl.vx * rw.dx + pl.vz * rw.dz;
        const list = crossings[key];
        for (let j = 0; j < list.length; j++) {
          const c = list[j];
          if (gs < 5 || (fwd > 0 ? c.s > along - 150 : c.s < along + 150)) crossBlocked[c.other] = true;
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
            bestDist = dist;
          }
        }
      }
    }
    if (bestFinal) {
      blocked[bestFinal] = true;
      // landing soon: the runways we will roll across must not launch anything across our path
      if (bestDist < 4 * NM) {
        const list = crossings[bestFinal];
        for (let j = 0; j < list.length; j++) crossBlocked[list[j].other] = true;
      }
    }
  }

  function retire(s, why) {
    if (s.retiring) return;
    s.retiring = true;
    s.solid = false;
    s.holding = false;
    s.retireAt = clock.T;
    stats[why]++;
  }

  const probe = { t: 0.5, x: 0.5, y: 0.5, z: 0.5, hdg: 0.5, pitch: 0.5, roll: 0.5, gear: 0.5, flaps: 0.5, speed: 0.5, flags: 0, phase: 0, vs: 0.5, gy: 0.5 };
  /** holdLimit() result (a float returned from a call that is not inlined would be boxed). */
  const lim = { t: 0.5 };

  /** Template time at which slot s will stop if it is held (Infinity = never held) → lim.t. */
  function holdLimit(s) {
    lim.t = Infinity;
    if (s.kind === 'arr') return;
    const m = s.tpl.marks;
    if (!(blocked[s.runway] || crossBlocked[s.runway])) return;
    if (s.local <= m.holdShort + 1e-6) lim.t = m.holdShort;
    else if (s.local < m.roll && !occupied[s.runway]) lim.t = m.roll - 0.5;
  }

  /**
   * Predicts slot s against the player for `horizon` s (every `step` s). True if the two come
   * within the guard radius — or, with `strip`, if s is on the ground/low inside the strip of a
   * runway the player occupies.
   */
  function conflicts(s, pl, horizon, step, strip) {
    const tpl = s.tpl;
    holdLimit(s);
    const stop = lim.t;
    const rad = TRAFFIC_RADIUS[s.type] + (pl.radius ?? 20) + GUARD_MARGIN;
    const r2 = rad * rad;
    const gs = Math.sqrt(pl.vx * pl.vx + pl.vz * pl.vz);
    let ux = 0;
    let uz = 0;
    if (gs > 0.5) {
      ux = pl.vx / gs;
      uz = pl.vz / gs;
    } else if (Number.isFinite(pl.heading)) {
      const h = (pl.heading * Math.PI) / 180;
      ux = Math.sin(h);
      uz = -Math.cos(h);
    }
    const acc = Math.max(-4, Math.min(4, pl.acc ?? 0));
    const vy = pl.vy ?? 0;
    const end = Math.min(horizon, tpl.duration - s.local);
    for (let t = 0; t <= end; t += step) {
      let lt = s.local + t;
      if (lt > stop) lt = stop;
      probe.t = lt;
      sampleTemplateAt(tpl, probe);
      // player: constant along-track acceleration (never reversing), constant climb rate
      let d = gs * t + 0.5 * acc * t * t;
      if (acc < 0 && gs + acc * t < 0) d = (gs * gs) / (-2 * acc);
      const px = pl.x + ux * d;
      const pz = pl.z + uz * d;
      const py = pl.y + vy * t;
      const dx = probe.x - px;
      const dy = probe.y + 3 - py;
      const dz = probe.z - pz;
      if (dx * dx + dy * dy + dz * dz < r2) return true;
      if (strip && probe.y - probe.gy < 60) {
        for (let i = 0; i < KEYS.length; i++) {
          if (!occupied[KEYS[i]]) continue;
          const rw = R[KEYS[i]];
          const rx = probe.x - rw.x;
          const rz = probe.z - rw.z;
          const along = rx * rw.dx + rz * rw.dz;
          const lat = -rx * rw.dz + rz * rw.dx;
          if (along > -200 && along < rw.length + 200 && Math.abs(lat) < rw.width / 2 + 45) return true;
        }
      }
    }
    return false;
  }

  /** Conflict guard (call every ~0.25 s): retires any AI predicted to come too close within 20 s. */
  function guard() {
    const pl = player;
    if (!pl) return;
    const vp = Math.sqrt(pl.vx * pl.vx + pl.vz * pl.vz) + 2 * Math.abs(pl.acc ?? 0) * 20;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active || s.retiring) continue;
      probe.t = s.local;
      sampleTemplateAt(s.tpl, probe);
      const dx = probe.x - pl.x;
      const dz = probe.z - pl.z;
      const reach = (probe.speed + 90 + vp) * 20 + 300; // AI may speed up (take-off roll)
      if (dx * dx + dz * dz > reach * reach) continue;
      if (Math.abs(probe.y - pl.y) > 900) continue;
      if (conflicts(s, pl, 20, 0.5, false)) retire(s, 'guarded');
    }
  }

  /**
   * After a respawn / aircraft change: REMOVES every movement whose next 90 s come near the player
   * or cross the strip of the runway the player now occupies (call after setPlayer + step). No
   * fade: the camera has just cut to the new spawn — and a fade would freeze, fully visible on the
   * player's runway, while the sim sits paused in the menu (the clock does not advance there).
   */
  function purge() {
    const pl = player;
    if (!pl) return 0;
    let n = 0;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      if (s.retiring || conflicts(s, pl, 90, 1, true)) {
        s.active = false;
        s.solid = false;
        s.holding = false;
        stats.purged++;
        n++;
      }
    }
    return n;
  }

  /** Is a runway the player OCCUPIES still ahead of rolling departure s (crossing not yet passed)? */
  function crossingAhead(s) {
    const rw = R[s.runway];
    probe.t = s.local;
    sampleTemplateAt(s.tpl, probe);
    if (probe.y - probe.gy > 150) return false;
    const along = (probe.x - rw.x) * rw.dx + (probe.z - rw.z) * rw.dz;
    const list = crossings[s.runway];
    for (let j = 0; j < list.length; j++) if (occupied[list[j].other] && along < list[j].s + 80) return true;
    return false;
  }

  /** Fraction of the scheduled movements actually flown (0..1, e.g. activityAt(hour)). */
  function setActivity(a) {
    keep = Math.min(1, Math.max(0.12, (a - 0.05) * 1.4));
  }

  /** Advances the controller to clock.T. Call setPlayer() before. Allocation-free. */
  function step() {
    if (!initialized) init();
    const T = clock.T;
    warmStep();
    if (T >= due.t) spawnDue();
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      let local = T - s.start - s.delay;
      if (s.kind !== 'arr') {
        const m = s.tpl.marks;
        const held = (blocked[s.runway] || crossBlocked[s.runway]) && !s.retiring;
        let holding = false;
        if (held) {
          if (s.prevLocal <= m.holdShort + 1e-6 && local > m.holdShort) {
            // reached the hold-short line: wait there, off the runway
            s.delay = T - s.start - m.holdShort;
            local = m.holdShort;
            holding = true;
          } else if (local > m.holdShort && local < m.roll) {
            if (occupied[s.runway]) retire(s, 'retired'); // entering/lined up on the player's runway
            else if (local > m.roll - 0.5) {
              // lined up: wait for the crossing runway to clear
              s.delay = T - s.start - (m.roll - 0.5);
              local = m.roll - 0.5;
              holding = true;
            }
          } else if (local >= m.roll && local < m.liftoff + 25 && crossingAhead(s)) {
            retire(s, 'retired'); // already rolling toward the runway the player just entered
          }
        }
        if (holding && !s.holding) stats.holds++;
        s.holding = holding;
      } else if (s.goAround < 0 && blocked[s.runway] && !s.retiring) {
        const ga = s.arrTpl.marks.goAround;
        const which = local < ga[0] - 0.5 ? 0 : local < ga[1] - 0.5 ? 1 : -1;
        if (which >= 0) {
          s.goAround = which;
          s.tpl = goAroundTpl(s.runway, s.type, s.side, which);
          stats.goArounds++;
        } else if (occupied[s.runway] && local < s.arrTpl.marks.exit) retire(s, 'retired'); // too late: landing onto the player
      }
      s.prevLocal = local;
      s.local = local;
      if (local >= s.tpl.duration) {
        s.active = false;
        continue;
      }
      const fadeIn = s.kind === 'arr' ? 6 : 3;
      let alpha = local / fadeIn;
      const fadeOut = (s.tpl.duration - local) / 5;
      if (fadeOut < alpha) alpha = fadeOut;
      if (alpha > 1) alpha = 1;
      else if (alpha < 0) alpha = 0;
      if (s.retiring) {
        const r = 1 - (T - s.retireAt) / RETIRE_FADE;
        if (r <= 0) {
          s.active = false;
          continue;
        }
        if (r < alpha) alpha = r;
      }
      s.alpha = alpha;
    }
  }

  /** Advances the controller to ambient clock T (seconds); tests/tools. Hot path: clock.T + step(). */
  function update(T) {
    clock.T = T;
    step();
  }

  /** Samples slot `s` (active) into `out` (see sampleTemplate). */
  function sample(s, out) {
    out.t = s.local;
    return sampleTemplateAt(s.tpl, out);
  }

  /** Samples loop `i` at clock.T into `out`. */
  function sampleLoopNow(i, out) {
    const l = loops[i];
    out.t = clock.T + l.phase;
    return sampleTemplateAt(l.tpl, out);
  }

  /** Samples loop `i` at ambient clock T. */
  function sampleLoop(i, T, out) {
    const l = loops[i];
    out.t = T + l.phase;
    return sampleTemplateAt(l.tpl, out);
  }

  return {
    slots,
    loops,
    clock,
    occupied,
    blocked,
    crossBlocked,
    /** @deprecated alias of crossBlocked */
    blockedDep: crossBlocked,
    crossings,
    stats,
    runways: R,
    setPlayer,
    setActivity,
    get activity() {
      return keep;
    },
    step,
    update,
    guard,
    purge,
    sample,
    sampleLoop,
    sampleLoopNow,
    plan,
    startTime,
    templateFor,
    arrivalTpl,
    departureTpl,
    goAroundTpl,
    streamIndex,
    exitInfo,
    get warmed() {
      return warmIndex >= warmList.length;
    },
  };
}

export { PHASES, PHASE_CODE, FLAG, DT };
