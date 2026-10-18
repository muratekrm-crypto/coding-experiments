// AI air traffic controller (pure logic, no three.js): a deterministic, seekable schedule of
// SFO/OAK arrivals and departures plus GA and helicopter tour loops, with player protection that
// works like a tower controller — re-routing, holds and go-arounds, never a vanishing act:
//   • runway layout: SFO 28L/28R arrivals turn off onto the real connector taxiways. Airliners and
//     regionals stop short of the crossing 01R ("land and hold short", ≤ 0.3 g); heavies, which
//     cannot stop that short, roll through 01R/01L to the connector beyond (01 departures wait)
//   • spawn: an arrival for a runway the player occupies or is landing on uses the parallel runway;
//     a departure for the player's runway uses the parallel (or is skipped); one queued per runway
//   • arrivals go around (2 nm, 0.35 nm, or a balked landing 150 m out) only while the player is
//     on the ground in the part of the runway they will use, occupies a runway they roll through,
//     or lands on the same runway too soon after them — or while an AI departure is on the runway
//   • departures hold short (off the runway) or line up and wait while the player is on their
//     runway or on a crossing one ahead of them, lands on either, or climbs out ahead — but one
//     already on the runway when the player turns final for it takes off ahead of the player if
//     it can be airborne 25 s before the player's threshold; and for AI traffic: one take-off roll
//     at a time across crossing runways, nothing enters a runway with an arrival within 75 s, 01
//     departures wait for a heavy rolling through
//   • conflict guard — the only fade: every 0.25 s each AI's own trajectory is predicted 20 s ahead
//     against three futures of the player's: straight along the current track, the current turn
//     continuing (circling), and the turn-rate trend continuing (S-turns reverse). An AI is retired
//     (faded, no longer solid) when it would come too close within 6 s if the turn continues (2.5 s
//     straight), or in ALL three futures on 3 consecutive checks: a turning player's straight-line
//     projection sweeps every direction, so it alone would fade arrivals that a circling or
//     weaving player never comes near
//   • after a respawn/aircraft change (and when traffic is switched back on) every movement whose
//     next 90 s cross the player's runway strip or spawn point is removed at once (the camera has
//     just cut to the spawn / nothing was shown)
// All per-frame work is allocation-free (inputs come through the `clock` / player objects; the
// player's acceleration and turn rate are estimated here, from successive frames).
import { KT, FT, NM, latLonToLocal } from '../core/geo.js';
import { hash3, pick } from './rng.js';
import { PERF, DT, FLAG, STRIDE, F, PHASES, PHASE_CODE, GO_AROUND_AT, buildArrival, buildDeparture, buildGoAround, buildLoop, sampleTemplateAt, createSample, rolloutBrake } from './flightpaths.js';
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
/** Collision-guard radius per AI type (m, half span + a little) — the player's radius and a margin are added. */
export const TRAFFIC_RADIUS = Object.freeze({ heavy: 34, airliner: 20, regional: 16, ga: 7, heli: 7 });
/** Guard margin (m) for prediction errors; HOLD_MARGIN when the AI stands still (only the player's path is uncertain). */
export const GUARD_MARGIN = 25;
const HOLD_MARGIN = 10;
/**
 * Connector taxiways on the exit side (away from the parallel runway) of SFO 28L/28R: centreline
 * distance from the runway START, measured on the airport agent's pavement (createAirportSurface)
 * — 981 / 1342 m short of 01R, then past 01L. Arrivals turn off at right angles onto the first one
 * their rollout makes with ≤ PERF.maxBrake (protection.test.js checks the pavement).
 */
const SFO_CONNECTORS = Object.freeze({ 'SFO-28R': [981, 1342, 1895, 2468], 'SFO-28L': [981, 1342, 2050, 2368, 2468] });
const EXIT_R = 60; // right-angle turn-off radius, m
const EXIT_SPEED = 9; // m/s through it
/**
 * Exit taxiways fitted to the REAL pavement (the airport agent's OAK layout, checked with its
 * surface sampler — 99 % of the exit on taxiway): turn-off distance from the landing threshold,
 * high-speed exit angle / radius, straight, then the turn back onto the parallel taxiway (W).
 */
const EXIT_TAXIWAYS = Object.freeze({
  'OAK-30': { exitAt: 1790, exitSide: 1, exitTurn: 50, exitRadius: 300, exitStraight: 110, exitTurn2: 50, exitRadius2: 100, exitStraight2: 150, exitSpeed: 14 },
});
const RETIRE_FADE = 2.5; // s
// protection geometry
const GROUND_AGL = 3; // m (gear above ground): the player counts as on the ground below this
const STRIP_LAT = 70; // m beyond the runway half-width: the strip the player occupies
const ZONE_LAT = 20; // m beyond the half-width (+ the player's radius): an arrival's landing zone
const ZONE_BEFORE = 300; // m before the landing threshold (undershoot)
const LAND_HOLD = 6 * NM; // departures hold for a player landing on their runway within this
const CROSS_LAND = 4 * NM; // … or on a runway crossing theirs (the player will roll across it)
const ARR_WINDOW = 75; // s: nothing enters / rolls on a runway with an arrival this close to its threshold
/**
 * "Never" for per-frame float state (hold limits, best-so-far searches). Not `Infinity`: V8's mid
 * tier (Maglev) keeps a value seeded with the global `Infinity` tagged and boxes every float that
 * replaces it into a fresh heap number.
 */
const NEVER = 1e30;
const CROSS_WINDOW = 90; // s: 01 departures don't roll this long before a heavy rolls through their runway
/** s: a departure already on the player's landing runway still takes off if airborne this long before the player's threshold */
const DEP_RELEASE = 25;
// conflict guard
const GUARD_HORIZON = 20; // s
const GUARD_STEP = 0.5; // s
/** s: a conflict this close in the turning future (the best short-term predictor) retires at once */
const IMMINENT = 6;
/** s: … and this close in the straight one (both futures agree within ~20 m this early) */
const IMMINENT_STRAIGHT = 2.5;
/** consecutive 0.25 s checks a later conflict must be predicted in both futures before it retires */
const PERSIST = 3;
/** samples of the player-path prediction (the purge looks 90 s ahead every 1 s) */
const PRED_MAX = 96;
/** s of ambient clock between the velocity samples of the player's motion estimate (≥; ticks are 0.25 s) */
const MOTION_DT = 0.2;
/** the third future extrapolates the turn-rate trend for this long (s), then holds the rate … */
const TREND_T = 10;
/** … within ±this (rad/s; a 45° bank at C172 speeds is ~0.2) */
const TREND_CAP = 0.25;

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
  /** crosses[a][b]: runways a and b cross */
  const crosses = {};
  for (const a of KEYS) {
    crossings[a] = [];
    crosses[a] = {};
    for (const b of KEYS) {
      crosses[a][b] = false;
      if (a === b || R[a].airport !== R[b].airport) continue;
      const sx = runwayIntersection(R[a], R[b]);
      if (sx != null) {
        crossings[a].push({ other: b, s: sx });
        crosses[a][b] = true;
      }
    }
  }

  // Arrival exits, per runway and type, always to the side AWAY from the parallel runway: the first
  // measured connector the rollout makes at ≤ maxBrake (SFO 28s), else the fitted OAK exit, else a
  // 30° high-speed exit short of the first crossing runway.
  const exitSide = (key) => {
    const rw = R[key];
    const par = R[PARALLEL[key]];
    return par && -(par.x - rw.x) * rw.dz + (par.z - rw.z) * rw.dx > 0 ? -1 : 1;
  };
  const exitCache = {};
  function exitFor(key, type) {
    const ck = `${key}:${type}`;
    if (exitCache[ck]) return exitCache[ck];
    const rw = R[key];
    const perf = PERF[type];
    const room = rw.length - rw.displaced - 600; // the exit always leaves the runway well before its end
    let e = null;
    const conns = SFO_CONNECTORS[key];
    if (conns) {
      for (let i = 0; i < conns.length && !e; i++) {
        const exitAt = conns[i] - EXIT_R - rw.displaced; // turn-off start, from the landing threshold
        if (exitAt < perf.tdDist + 300 || exitAt > room) continue;
        if (rolloutBrake(perf, exitAt, EXIT_SPEED) * 1.05 > perf.maxBrake) continue;
        e = { exitAt, exitSide: exitSide(key), exitTurn: 90, exitRadius: EXIT_R, exitStraight: 100, exitTurn2: 0, exitRadius2: 100, exitStraight2: 0, exitSpeed: EXIT_SPEED };
      }
    }
    if (!e && EXIT_TAXIWAYS[key] && EXIT_TAXIWAYS[key].exitAt < room) e = { ...EXIT_TAXIWAYS[key] };
    if (!e) {
      let first = Infinity;
      for (const c of crossings[key]) if (c.s - rw.displaced > 700) first = Math.min(first, c.s - rw.displaced);
      e = { exitAt: Math.min(1550, room, first - 330), exitSide: exitSide(key), exitTurn: 30, exitRadius: 180, exitStraight: 160, exitTurn2: 0, exitRadius2: 100, exitStraight2: 0, exitSpeed: 14 };
    }
    exitCache[ck] = e;
    return e;
  }
  /** Exit of the most common type per runway (tools, sandbox). */
  const exitInfo = {};
  for (const key of ['SFO-28R', 'SFO-28L', 'OAK-30']) if (R[key]) exitInfo[key] = exitFor(key, 'airliner');

  // ------------------------------------------------------------------ templates (numeric caches)
  const arrCache = [];
  const gaCache = [];
  const depCache = [];
  const arrKey = (rwKey, type, side) => (RW_INDEX[rwKey] * 3 + TYPE_INDEX[type]) * 2 + (side > 0 ? 1 : 0);
  /**
   * Where an arrival uses its runway: zoneEnd = furthest distance from the runway start it reaches
   * on the runway (before turning off); crossings = runways it rolls through, with the template
   * times it spends inside their strip.
   */
  function annotateArrival(t, rwKey) {
    const rw = R[rwKey];
    const d = t.data;
    let zoneEnd = rw.displaced;
    for (let i = 0; i < t.count; i++) {
      const o = i * STRIDE;
      if (!(d[o + F.FLAGS] & FLAG.GROUND)) continue;
      const rx = d[o + F.X] - rw.x;
      const rz = d[o + F.Z] - rw.z;
      const along = rx * rw.dx + rz * rw.dz;
      if (Math.abs(-rx * rw.dz + rz * rw.dx) < rw.width / 2 + 15 && along > zoneEnd) zoneEnd = along;
    }
    t.zoneEnd = zoneEnd;
    const list = [];
    for (const c of crossings[rwKey]) {
      if (c.s > zoneEnd + 40) continue; // turns off before it
      const ow = R[c.other];
      let tIn = -1;
      let tOut = -1;
      for (let i = 0; i < t.count; i++) {
        const o = i * STRIDE;
        if (!(d[o + F.FLAGS] & FLAG.GROUND)) continue;
        const lat = -(d[o + F.X] - ow.x) * ow.dz + (d[o + F.Z] - ow.z) * ow.dx;
        if (Math.abs(lat) < ow.width / 2 + 40) {
          if (tIn < 0) tIn = i * DT;
          tOut = i * DT;
        }
      }
      if (tIn >= 0) list.push({ other: c.other, tIn, tOut });
    }
    t.crossings = list;
  }
  function arrivalTpl(rwKey, type, side) {
    const k = arrKey(rwKey, type, side);
    let t = arrCache[k];
    if (t === undefined) {
      const e = exitFor(rwKey, type);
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
      annotateArrival(t, rwKey);
      arrCache[k] = t;
    }
    return t;
  }
  function goAroundTpl(rwKey, type, side, which) {
    const k = arrKey(rwKey, type, side) * GO_AROUND_AT.length + which;
    let t = gaCache[k];
    if (t === undefined) {
      const arr = arrivalTpl(rwKey, type, side);
      t = buildGoAround(arr, PERF[type], arr.marks.goAround[which], { turnDeg: rwKey === 'SFO-28L' ? -35 : 40, groundY });
      t.crossings = [];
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
        for (let g = 0; g < GO_AROUND_AT.length; g++) warmList.push(() => goAroundTpl(rw, type, side, g));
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
      ambSlot: 1, // brand: private hidden class (float fields written per frame — see boatTraffic.js createBoatEnv)
      active: false, id: i, stream: '', k: 0, kind: '', type: '', runway: '', side: 1, turn: 0,
      start: 0.5, delay: 0.5, local: 0.5, prevLocal: 0.5, alpha: 0.5, retireAt: 0.5,
      tpl: null, arrTpl: null, goAround: -1, airline: null, flight: 0, livery: 0,
      callsign: '', label: '', holding: false, retiring: false, solid: false,
      // decisions (refreshed every 0.25 s): departures hold short / hold their roll (holdP: for the
      // player), arrivals must go around
      holdEnter: false, holdRoll: false, holdP: false, mustGA: false,
      guardN: 0, // consecutive guard checks with a (not yet imminent) conflict in both player futures
    });
  }
  /** Ambient clock input (s): write clock.T, then call step() — or use update(T). */
  const clock = { ambClock: 1, T: 0.5 };
  const nextK = new Int32Array(NS);
  const nextStart = new Float64Array(NS);
  const dep28 = { ambDep28: 1, k: 0, start: 0.5 };
  /**
   * Earliest clock time at which spawnDue() has work. step() compares against it every frame and
   * calls spawnDue() only then (every ~20–60 s): spawnDue's many rarely taken branches (thinned,
   * skipped, 28 departures, conflicts) deoptimized it each time one ran first, and a function this
   * small then ran unoptimized — boxing every float it read — for ~40 s before V8 re-optimized it.
   */
  const due = { ambDue: 1, t: 0.5 };
  due.t = -1e9;
  /** Next clock time for the per-slot decisions (also refreshed whenever setPlayer runs). */
  const decideAt = { ambDecideAt: 1, t: 0.5 };
  decideAt.t = -1e9;
  let decideNow = true;
  /** player on the ground in the runway strip */
  const occupied = {};
  /** arrivals for this runway use the parallel: the player occupies it or is landing on it */
  const blocked = {};
  /** departures from this runway hold short / line up and wait (player on it or a crossing runway, landing, climbing out) */
  const holdDep = {};
  /** … and the only reason is that the player lands on it (a departure already on it may still go first) */
  const landOnly = {};
  for (const key of KEYS) {
    occupied[key] = false;
    blocked[key] = false;
    holdDep[key] = false;
    landOnly[key] = false;
  }
  /** The runway the player is landing on ('' = none), distance to its threshold (m) and time to it (s). */
  const final = { ambFinal: 1, key: '', dist: 0.5, time: 0.5 };
  const tmpPlan = {};
  const tmpPlan2 = {};
  let initialized = false;
  let keep = 1; // fraction of scheduled movements flown (time of day, setActivity)
  const stats = { spawned: 0, swapped: 0, skipped: 0, thinned: 0, goArounds: 0, goAroundsCancelled: 0, holds: 0, retired: 0, purged: 0, guarded: 0 };
  /** Last player state given to setPlayer() (null = none). */
  let player = null;
  /**
   * The player's motion, estimated here from successive setPlayer() calls (so every caller gets
   * it): along-track acceleration `acc` (m/s², ±5: take-off roll, braking) and track turn rate
   * `turn` (rad/s, + = right) and its rate of change `trend` (rad/s²), each smoothed over two
   * samples ≥ MOTION_DT of ambient clock apart. vx, vz, gs, t: the reference sample; valid: a
   * reference exists. purge() zeroes the estimates (a respawn is a jump, not a manoeuvre).
   */
  const motion = { ambMotion: 1, acc: 0.5, turn: 0.5, trend: 0.5, gs: 0.5, vx: 0.5, vz: 0.5, t: 0.5, valid: false };
  motion.acc = 0;
  motion.turn = 0;
  motion.trend = 0;

  function freeSlot() {
    for (let i = 0; i < slots.length; i++) if (!slots[i].active) return slots[i];
    return null;
  }

  /** A departure on `rwKey` that has not started its roll yet (one queue position per runway). */
  function depQueued(rwKey) {
    for (let i = 0; i < slots.length; i++) {
      const o = slots[i];
      if (o.active && !o.retiring && o.kind !== 'arr' && o.runway === rwKey && o.local < o.tpl.marks.roll) return true;
    }
    return false;
  }

  function activate(p) {
    const T = clock.T;
    let runway = p.runway;
    const isArr = p.kind === 'arr';
    const alt = PARALLEL[runway];
    if (isArr) {
      // the player is on this runway or landing on it: use the parallel (else it will go around)
      if (blocked[runway] && alt && R[alt] && !blocked[alt]) {
        runway = alt;
        stats.swapped++;
      }
    } else if (occupied[runway] || final.key === runway || depQueued(runway)) {
      // never onto the player's runway, never a second one waiting for the same runway
      if (p.kind !== 'dep28' && alt && R[alt] && !occupied[alt] && final.key !== alt && !depQueued(alt) && !(p.type === 'heavy' && alt === 'SFO-01L')) {
        runway = alt;
        stats.swapped++;
      } else {
        stats.skipped++;
        return null;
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
    s.holdEnter = false;
    s.holdRoll = false;
    s.holdP = false;
    s.mustGA = false;
    s.guardN = 0;
    s.airline = p.airline;
    s.flight = p.flight;
    s.livery = p.livery;
    s.callsign = `${p.airline.code}${p.flight}`;
    s.label = `${p.airline.name} ${p.flight}`;
    s.tpl = isArr ? arrivalTpl(runway, p.type, s.side) : departureTpl(runway, p.type, s.turn);
    s.arrTpl = isArr ? s.tpl : null;
    s.local = T - s.start;
    s.prevLocal = s.local;
    decideSlot(s);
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

  // ------------------------------------------------------------------ player state → runway flags
  /**
   * Motion estimate update from the velocity of player `pl` (see `motion`): a new sample once
   * ≥ MOTION_DT of ambient clock has passed since the reference; a clock jump (seek, > 2 s) or no
   * reference restarts it. Called by step() EVERY frame (nearly always the early return), so V8
   * optimizes it: called only on the 0.25 s ticks it stayed in the interpreter, where each of its
   * float operations allocated a heap number (~0.4 KB per call in Chrome).
   */
  function trackMotion(pl) {
    const vx = pl.vx;
    const vz = pl.vz;
    const gs = Math.sqrt(vx * vx + vz * vz);
    const dt = clock.T - motion.t;
    if (motion.valid && dt >= MOTION_DT && dt < 2) {
      const pg = motion.gs;
      let a = motion.acc * 0.5 + ((gs - pg) / dt) * 0.5;
      a = a > 5 ? 5 : a < -5 ? -5 : a;
      motion.acc = a === a ? a : 0; // NaN → 0
      // sin(track change) / dt — the change is a few degrees per sample at most (≈ the angle)
      let w = 0;
      const pvx = motion.vx;
      const pvz = motion.vz;
      if (gs > 5 && pg > 5 && pvx * vx + pvz * vz > 0) w = (pvx * vz - pvz * vx) / (pg * gs * dt);
      const w0 = motion.turn;
      w = w0 * 0.5 + w * 0.5;
      w = w > 0.6 ? 0.6 : w < -0.6 ? -0.6 : w;
      w = w === w ? w : 0;
      motion.turn = w;
      let tr = motion.trend * 0.5 + ((w - w0) / dt) * 0.5;
      tr = tr > 0.1 ? 0.1 : tr < -0.1 ? -0.1 : tr;
      motion.trend = tr === tr ? tr : 0;
    } else if (motion.valid && dt >= 0 && dt < MOTION_DT) {
      return; // too soon for a new sample: keep the reference and the estimates
    } else {
      motion.acc = 0;
      motion.turn = 0;
      motion.trend = 0;
    }
    const ok = gs === gs; // NaN velocity: no reference
    motion.valid = ok;
    motion.gs = ok ? gs : 0;
    motion.vx = ok ? vx : 0;
    motion.vz = ok ? vz : 0;
    motion.t = clock.T;
  }

  /**
   * Updates the protection flags from the player state (call every ~0.25 s, before step()). The
   * object is kept: step() samples its velocity every frame for the guard's motion estimate.
   * @param {null|{x:number,y:number,z:number,vx:number,vy?:number,vz:number,agl:number,heading?:number,radius?:number}} pl
   *   player (null = none). agl: gear height above ground; radius: the player's guard radius (m).
   */
  function setPlayer(pl) {
    player = pl;
    decideNow = true;
    for (let i = 0; i < KEYS.length; i++) {
      const key = KEYS[i];
      occupied[key] = false;
      blocked[key] = false;
      holdDep[key] = false;
      landOnly[key] = false;
    }
    final.key = '';
    final.dist = 0;
    final.time = 0;
    if (!pl) {
      motion.valid = false;
      return;
    }
    // Allocation-free in every V8 tier. Maglev (the mid tier) boxes floats for: Math.min/max,
    // Number.isFinite, Math.hypot (builtin calls), a variable seeded with a non-literal constant
    // (Infinity, a module const), and some `a < 0 ? -a : a` ternaries — use Math.abs, literals,
    // plain comparisons (NaN/undefined fail them).
    const gs = Math.sqrt(pl.vx * pl.vx + pl.vz * pl.vz);
    const pvy = pl.vy;
    const vy = pvy > -1e9 ? pvy : 0; // undefined / NaN → 0
    const onGround = pl.agl < GROUND_AGL;
    let bestLat = 1e30;
    for (let i = 0; i < KEYS.length; i++) {
      const key = KEYS[i];
      const rw = R[key];
      const rx = pl.x - rw.x;
      const rz = pl.z - rw.z;
      const along = rx * rw.dx + rz * rw.dz;
      const alat = Math.abs(-rx * rw.dz + rz * rw.dx);
      const fwd = gs > 0.5 ? (pl.vx * rw.dx + pl.vz * rw.dz) / gs : 0;
      if (onGround) {
        if (along > -450 && along < rw.length + 300 && alat < rw.width / 2 + STRIP_LAT) {
          occupied[key] = true;
          blocked[key] = true;
          holdDep[key] = true;
          // the runways crossing ours: all of them while slow (we may start rolling any moment),
          // only those still ahead once rolling
          const list = crossings[key];
          for (let j = 0; j < list.length; j++) {
            const c = list[j];
            if (gs < 5 || (fwd > 0 ? c.s > along - 150 : c.s < along + 150)) holdDep[c.other] = true;
          }
        }
        continue; // airborne overflights are the conflict guard's business
      }
      const hAbove = pl.y - rw.elevation;
      // landing on this runway: on (or near) final inside a widening cone below ~6°, or low over
      // the runway and not climbing
      const dist = rw.displaced - along;
      if (dist < 15 * NM && dist > -(rw.length - rw.displaced - 300) && (gs < 15 || fwd > 0.64)) {
        const inside = dist > 0 ? alat < 300 + 0.08 * dist && hAbove < 200 + dist * 0.105 : alat < rw.width / 2 + STRIP_LAT && hAbove < 60 && vy < 2;
        if (inside && alat < bestLat) {
          bestLat = alat;
          final.key = key;
          final.dist = dist > 0 ? dist : 0;
        }
      }
      // climbing out ahead along this runway (just took off, or a low pass): its departures wait,
      // and so do those of the parallel and of the runways we are still going to fly over
      const beyond = along > rw.length ? along - rw.length : 0;
      if (gs > 15 && fwd > 0.6 && vy > -2 && along > 0 && along < rw.length + 6000 && hAbove < 900 && alat < rw.width / 2 + 150 + 0.15 * beyond) {
        holdDep[key] = true;
        const par = PARALLEL[key];
        if (par !== undefined && R[par]) holdDep[par] = true;
        const list = crossings[key];
        for (let j = 0; j < list.length; j++) if (list[j].s > along - 100) holdDep[list[j].other] = true;
      }
    }
    if (final.key !== '') {
      blocked[final.key] = true;
      final.time = final.dist / (gs > 15 ? gs : 15);
      if (final.dist < LAND_HOLD) {
        landOnly[final.key] = !holdDep[final.key];
        holdDep[final.key] = true;
      }
      if (final.dist < CROSS_LAND) {
        const list = crossings[final.key];
        for (let j = 0; j < list.length; j++) holdDep[list[j].other] = true;
      }
    }
  }

  // ------------------------------------------------------------------ per-slot decisions
  /** Another departure or an arrival is using (or about to use) departure s's runway. */
  function runwayBusy(s) {
    for (let i = 0; i < slots.length; i++) {
      const o = slots[i];
      if (!o.active || o === s || o.retiring || o.runway !== s.runway) continue;
      if (o.kind === 'arr') {
        const am = o.arrTpl.marks;
        const tA = am.threshold - o.local;
        if (o.goAround >= 0) {
          if (tA < ARR_WINDOW && tA > -40) return true; // going around low over the runway
        } else if (tA < ARR_WINDOW && o.local < am.exit + 3) return true; // landing soon or rolling out
      } else {
        const om = o.tpl.marks;
        if (o.local > om.holdShort + 0.5 && o.local < om.liftoff + 10) return true; // another departure on the runway
      }
    }
    return false;
  }

  /** Traffic on a runway crossing departure s's runway would meet its take-off roll. */
  function crossingBusy(s) {
    const cr = crosses[s.runway];
    for (let i = 0; i < slots.length; i++) {
      const o = slots[i];
      if (!o.active || o === s || o.retiring) continue;
      if (o.kind === 'arr') {
        if (o.goAround >= 0) continue;
        const list = o.arrTpl.crossings;
        for (let j = 0; j < list.length; j++) {
          const c = list[j];
          if (c.other === s.runway && o.local > c.tIn - CROSS_WINDOW && o.local < c.tOut + 5) return true; // a heavy rolls through
        }
      } else if (cr[o.runway]) {
        const om = o.tpl.marks;
        if (o.local >= om.liftoff + 15) continue;
        if (!o.holding && o.local >= om.roll - 3.5) return true; // rolling, or about to
        // waiting for the same gap (not for the player) and scheduled first: it goes first
        if (o.holding && !o.holdP && o.local > om.holdShort && o.start < s.start) return true;
      }
    }
    return false;
  }

  /** Must arrival s go around (at its next branch point)? */
  function arrivalMustGoAround(s) {
    const at = s.arrTpl;
    const m = at.marks;
    if (s.local >= m.goAround[GO_AROUND_AT.length - 1]) return false; // committed to land
    const pl = player;
    if (pl) {
      const rw = R[s.runway];
      if (pl.agl < GROUND_AGL) {
        // the player on the ground in the part of the runway this arrival will use
        const rx = pl.x - rw.x;
        const rz = pl.z - rw.z;
        const along = rx * rw.dx + rz * rw.dz;
        const lat = -rx * rw.dz + rz * rw.dx;
        const alat = Math.abs(lat);
        const pr = pl.radius > 0 ? pl.radius : 20;
        if (alat < rw.width / 2 + ZONE_LAT + pr && along > rw.displaced - ZONE_BEFORE && along < at.zoneEnd + 20 + pr) return true;
        // … or on a runway it rolls through
        const list = at.crossings;
        for (let j = 0; j < list.length; j++) if (occupied[list[j].other]) return true;
      } else if (final.key === s.runway && m.exit - s.local > final.time - 15) {
        return true; // the player lands on this runway before this arrival has turned off (+15 s)
      }
    }
    // an AI departure on the runway (entering, lined up, or rolling and not airborne in time)
    const tA = m.threshold - s.local;
    for (let i = 0; i < slots.length; i++) {
      const o = slots[i];
      if (!o.active || o.retiring || o.kind === 'arr' || o.runway !== s.runway) continue;
      const om = o.tpl.marks;
      if (o.local <= om.holdShort + 0.5) continue; // still off the runway: it waits for us
      if (o.local < om.roll) {
        if (tA < 60) return true;
      } else if (o.local < om.liftoff + 3 && tA < om.liftoff - o.local + 15) return true;
    }
    return false;
  }

  /** Refreshes slot s's decisions from the runway flags and the other traffic. */
  function decideSlot(s) {
    if (s.kind === 'arr') {
      s.mustGA = s.retiring ? false : arrivalMustGoAround(s);
      return;
    }
    if (s.retiring || s.local > s.tpl.marks.roll + 1e-6) {
      // rolling (or leaving): committed — only the conflict guard can still intervene
      s.holdEnter = false;
      s.holdRoll = false;
      s.holdP = false;
      return;
    }
    const pHold = holdDep[s.runway];
    const busy = runwayBusy(s);
    s.holdP = pHold;
    s.holdEnter = pHold || busy;
    // Already on the runway (entering / lined up) when the player turns final for it: cleared for
    // take-off ahead of the player while it can be airborne DEP_RELEASE s before the player reaches
    // the threshold — waiting there would leave it in the player's landing path.
    let pRoll = pHold;
    if (pHold && landOnly[s.runway] && s.local > s.tpl.marks.holdShort + 0.5 && final.time > s.tpl.marks.liftoff - s.local + DEP_RELEASE) pRoll = false;
    s.holdRoll = pRoll || busy || crossingBusy(s);
  }

  function decide() {
    for (let i = 0; i < slots.length; i++) if (slots[i].active) decideSlot(slots[i]);
  }

  // ------------------------------------------------------------------ conflict guard / purge
  function retire(s, why) {
    if (s.retiring) return;
    s.retiring = true;
    s.solid = false;
    s.holding = false;
    s.retireAt = clock.T;
    stats[why]++;
  }

  const probe = createSample(); // the shape index.js samples into too (monomorphic sampler stores)
  /** holdLimit() result (a float returned from a call that is not inlined would be boxed). */
  const lim = { ambLim: 1, t: 0.5 };

  /** Template time at which slot s will stop if its current hold persists (NEVER = never) → lim.t. */
  function holdLimit(s) {
    lim.t = NEVER;
    if (s.kind === 'arr') return;
    const m = s.tpl.marks;
    if (s.holdEnter && s.local <= m.holdShort + 1e-6) lim.t = m.holdShort;
    else if (s.holdRoll && s.local <= m.roll + 1e-6) lim.t = m.roll - 0.5;
  }

  // ---- the player's predicted path, refreshed by predict() before each guard / purge pass:
  // sample k (time k * pred.step) of future h at [h * PRED_MAX + k]: H0 (h = 0) straight along the
  // current track, H1 the current turn continuing at the measured track turn rate, H2 the turn rate
  // changing at its measured trend for TREND_T s (an S-turn reverses, a roll-in tightens). All:
  // constant along-track acceleration (never reversing), constant climb rate (predY).
  const predX = new Float64Array(3 * PRED_MAX);
  const predZ = new Float64Array(3 * PRED_MAX);
  const predY = new Float64Array(PRED_MAX);
  /** predict() scratch: the running H1 and H2 directions (x, z, x, z). */
  const predDir = new Float64Array(4);
  const pred = { ambPred: 1, n: 0, step: 0.5, turning: false };
  /** conflicts() result: first conflict time (s) in each future (NEVER = none). */
  const hitT = new Float64Array(3);
  /** conflicts() scratch: AI − player offset at the previous sample, per future (x, y, z). */
  const prevRel = new Float64Array(9);

  /**
   * Fills the player-path prediction for `horizon` s every `step` s; `useTurn` false: straight only
   * (H1 = H2 = H0). Allocation-free: plain arithmetic (the per-step rotations use short sine/cosine
   * series: |turn rate × step| ≤ 0.3 rad).
   */
  function predict(pl, horizon, step, useTurn) {
    // (No float variable is carried from one iteration to the next — running positions and
    // directions live in typed arrays: V8's mid tier, Maglev, boxed such loop phis into fresh heap
    // numbers, ~3.7 KB per call in Chrome.)
    const gs = Math.sqrt(pl.vx * pl.vx + pl.vz * pl.vz);
    let ux = 0;
    let uz = 0;
    const ph = pl.heading;
    if (gs > 0.5) {
      ux = pl.vx / gs;
      uz = pl.vz / gs;
    } else if (ph - ph === 0) {
      // finite heading (not Number.isFinite: a builtin call that boxes its argument in Maglev)
      const h = (ph * Math.PI) / 180;
      ux = Math.sin(h);
      uz = -Math.cos(h);
    }
    const pa = motion.acc;
    const acc = pa > 4 ? 4 : pa < -4 ? -4 : pa;
    const pvy = pl.vy;
    const vy = pvy > -1e9 ? pvy : 0; // undefined / NaN → 0
    const turns = useTurn && gs > 5;
    const w = turns ? motion.turn : 0;
    const trend = turns ? motion.trend : 0;
    // (literals, not TREND_CAP / TREND_T, where a value flows into a variable: Maglev boxes a
    // variable seeded with a module constant)
    const aw = Math.abs(w);
    const cap = aw > 0.25 ? aw : 0.25; // TREND_CAP (a steady fast turn stays itself in H2)
    let n = ((horizon / step) | 0) + 1;
    if (n > PRED_MAX) n = PRED_MAX;
    pred.n = n;
    pred.step = step;
    pred.turning = w !== 0 || trend !== 0;
    // H1: rotation of its direction per step (a) and per half step (b)
    const a = w * step;
    const a2 = a * a;
    const ca = 1 - (a2 / 2) * (1 - a2 / 12);
    const sa = a * (1 - (a2 / 6) * (1 - a2 / 20));
    const b = a * 0.5;
    const b2 = b * b;
    const cb = 1 - (b2 / 2) * (1 - b2 / 12);
    const sb = b * (1 - (b2 / 6) * (1 - b2 / 20));
    const x = pl.x;
    const z = pl.z;
    const y = pl.y;
    const o1 = PRED_MAX;
    const o2 = 2 * PRED_MAX;
    predX[0] = x;
    predZ[0] = z;
    predY[0] = y;
    predX[o1] = x;
    predZ[o1] = z;
    predX[o2] = x;
    predZ[o2] = z;
    predDir[0] = ux; // H1 direction (x, z), H2 direction (x, z)
    predDir[1] = uz;
    predDir[2] = ux;
    predDir[3] = uz;
    for (let k = 1; k < n; k++) {
      const t = k * step;
      let d = gs * t + 0.5 * acc * t * t;
      if (acc < 0 && gs + acc * t < 0) d = (gs * gs) / (-2 * acc);
      predX[k] = x + ux * d;
      predZ[k] = z + uz * d;
      predY[k] = y + vy * t;
      // distance covered in this step
      const tp = t - step;
      let dp = gs * tp + 0.5 * acc * tp * tp;
      if (acc < 0 && gs + acc * tp < 0) dp = (gs * gs) / (-2 * acc);
      const dd = d - dp;
      // H1, midpoint rule: advance along the direction half a step into the turn, then turn a full step
      const dx = predDir[0];
      const dz = predDir[1];
      predX[o1 + k] = predX[o1 + k - 1] + (dx * cb - dz * sb) * dd;
      predZ[o1 + k] = predZ[o1 + k - 1] + (dx * sb + dz * cb) * dd;
      predDir[0] = dx * ca - dz * sa;
      predDir[1] = dx * sa + dz * ca;
      // H2: the turn rate at the middle of the step, trend-extrapolated (TREND_T s, ±cap)
      const tm = t - step * 0.5;
      let wm = w + trend * (tm < 10 ? tm : 10); // TREND_T
      wm = wm > cap ? cap : wm < -cap ? -cap : wm;
      const e = wm * step;
      const e2 = e * e;
      const ce = 1 - (e2 / 2) * (1 - e2 / 12);
      const se = e * (1 - (e2 / 6) * (1 - e2 / 20));
      const f = e * 0.5;
      const f2 = f * f;
      const cf = 1 - (f2 / 2) * (1 - f2 / 12);
      const sf = f * (1 - (f2 / 6) * (1 - f2 / 20));
      const ex = predDir[2];
      const ez = predDir[3];
      predX[o2 + k] = predX[o2 + k - 1] + (ex * cf - ez * sf) * dd;
      predZ[o2 + k] = predZ[o2 + k - 1] + (ex * sf + ez * cf) * dd;
      predDir[2] = ex * ce - ez * se;
      predDir[3] = ex * se + ez * ce;
    }
  }

  /**
   * Predicts slot s against the player's predicted path (predict() first). True if the two come
   * within the guard radius in any future — closest approach on every segment between samples, so
   * fast closings (a jet head-on: 150 m per step) cannot slip between them. First conflict times in
   * hitT[0] (straight), hitT[1] (turning), hitT[2] (turn trend). With `strip`, also true if s is on
   * the ground/low inside the strip of a runway the player occupies (then all three = that time).
   */
  function conflicts(s, pl, strip) {
    const tpl = s.tpl;
    holdLimit(s);
    const stop = lim.t;
    const base = TRAFFIC_RADIUS[s.type] + (pl.radius > 0 ? pl.radius : 20);
    const r2 = (base + GUARD_MARGIN) * (base + GUARD_MARGIN);
    const r2Still = (base + HOLD_MARGIN) * (base + HOLD_MARGIN);
    const step = pred.step;
    const turning = pred.turning;
    const nh = turning ? 3 : 1; // (straight only: the three futures are one)
    const left = tpl.duration - s.local;
    let n = pred.n;
    const nLeft = ((left / step) | 0) + 1;
    if (nLeft < n) n = nLeft;
    hitT[0] = NEVER;
    hitT[1] = NEVER;
    hitT[2] = NEVER;
    let found = false;
    let wasStill = false;
    for (let k = 0; k < n; k++) {
      const t = k * step;
      let lt = s.local + t;
      if (lt > stop) lt = stop;
      probe.t = lt;
      sampleTemplateAt(tpl, probe);
      // a standing AI (held, or waiting in its template) needs no margin for its own path
      const still = lt >= stop || probe.speed < 0.5;
      const rr = still && (k === 0 || wasStill) ? r2Still : r2;
      wasStill = still;
      const ry = probe.y + 3 - predY[k];
      for (let h = 0; h < nh; h++) {
        if (hitT[h] !== NEVER) continue;
        const o = h * PRED_MAX + k;
        const rx = probe.x - predX[o];
        const rz = probe.z - predZ[o];
        const j = h * 3;
        if (k === 0) {
          if (rx * rx + ry * ry + rz * rz < rr) {
            hitT[h] = 0;
            found = true;
          }
        } else {
          // closest approach on the segment from the previous sample (both move ~linearly in a step)
          const qx = prevRel[j];
          const qy = prevRel[j + 1];
          const qz = prevRel[j + 2];
          const sx = rx - qx;
          const sy = ry - qy;
          const sz = rz - qz;
          const ss = sx * sx + sy * sy + sz * sz;
          let u = ss > 1e-9 ? -(qx * sx + qy * sy + qz * sz) / ss : 1;
          u = u < 0 ? 0 : u > 1 ? 1 : u;
          const mx = qx + sx * u;
          const my = qy + sy * u;
          const mz = qz + sz * u;
          if (mx * mx + my * my + mz * mz < rr) {
            hitT[h] = t - step + u * step;
            found = true;
          }
        }
        prevRel[j] = rx;
        prevRel[j + 1] = ry;
        prevRel[j + 2] = rz;
      }
      if (!turning) {
        if (found) {
          hitT[1] = hitT[0];
          hitT[2] = hitT[0];
          return true;
        }
      } else if (hitT[0] < NEVER && hitT[1] < NEVER && hitT[2] < NEVER) return true;
      if (strip && probe.y - probe.gy < 60) {
        for (let i = 0; i < KEYS.length; i++) {
          if (!occupied[KEYS[i]]) continue;
          const rw = R[KEYS[i]];
          const rx = probe.x - rw.x;
          const rz = probe.z - rw.z;
          const along = rx * rw.dx + rz * rw.dz;
          const lat = -rx * rw.dz + rz * rw.dx;
          if (along > -200 && along < rw.length + 200 && lat < rw.width / 2 + 45 && lat > -rw.width / 2 - 45) {
            hitT[0] = t;
            hitT[1] = t;
            hitT[2] = t;
            return true;
          }
        }
      }
    }
    return found;
  }

  /**
   * Conflict guard (call every ~0.25 s, after setPlayer): retires an AI that would come too close
   * to the player within 20 s — at once when the conflict is imminent (≤ 6 s if the current turn
   * continues, ≤ 2.5 s straight ahead), otherwise only when it is predicted in ALL three futures
   * (straight, turning, turn trend) on PERSIST consecutive checks. A retired AI stops being solid at
   * once, so the short imminent horizon still prevents every contact.
   */
  function guard() {
    const pl = player;
    if (!pl) return;
    predict(pl, GUARD_HORIZON, GUARD_STEP, true);
    const vp = Math.sqrt(pl.vx * pl.vx + pl.vz * pl.vz) + 2 * Math.abs(motion.acc) * GUARD_HORIZON;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active || s.retiring) continue;
      probe.t = s.local;
      sampleTemplateAt(s.tpl, probe);
      const dx = probe.x - pl.x;
      const dz = probe.z - pl.z;
      const dy = probe.y - pl.y;
      const reach = (probe.speed + 90 + vp) * GUARD_HORIZON + 300; // AI may speed up (take-off roll)
      if (dx * dx + dz * dz > reach * reach || dy > 900 || dy < -900 || !conflicts(s, pl, false)) {
        s.guardN = 0;
        continue;
      }
      if (hitT[1] <= IMMINENT || hitT[0] <= IMMINENT_STRAIGHT) retire(s, 'guarded');
      else if (hitT[0] < NEVER && hitT[1] < NEVER && hitT[2] < NEVER) {
        s.guardN++;
        if (s.guardN >= PERSIST) retire(s, 'guarded');
      } else s.guardN = 0;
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
    // a respawn is a jump, not a manoeuvre: no acceleration / turn estimate across it (straight),
    // and the next velocity sample starts a new reference
    motion.acc = 0;
    motion.turn = 0;
    motion.trend = 0;
    motion.valid = false;
    predict(pl, 90, 1, false);
    let n = 0;
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      if (s.retiring || conflicts(s, pl, true)) {
        s.active = false;
        s.solid = false;
        s.holding = false;
        stats.purged++;
        n++;
      }
    }
    return n;
  }

  /** Fraction of the scheduled movements actually flown (0..1, e.g. activityAt(hour)). */
  function setActivity(a) {
    keep = Math.min(1, Math.max(0.12, (a - 0.05) * 1.4));
  }

  // ------------------------------------------------------------------ per frame
  /** Advances the controller to clock.T. Call setPlayer() before (every ~0.25 s). Allocation-free. */
  function step() {
    if (!initialized) init();
    const T = clock.T;
    if (player !== null) trackMotion(player);
    warmStep();
    if (T >= due.t) spawnDue();
    if (decideNow || T >= decideAt.t || T < decideAt.t - 1) {
      decideNow = false;
      decideAt.t = T + 0.25;
      decide();
    }
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      let local = T - s.start - s.delay;
      if (s.kind !== 'arr') {
        const m = s.tpl.marks;
        let holding = false;
        if (!s.retiring) {
          if (s.holdEnter && s.prevLocal <= m.holdShort + 1e-6 && local > m.holdShort) {
            // at the hold-short line: wait there, off the runway
            s.delay = T - s.start - m.holdShort;
            local = m.holdShort;
            holding = true;
          } else if (s.holdRoll && local > m.roll - 0.5 && s.prevLocal <= m.roll + 1e-6) {
            // lined up (standing still until the roll): line up and wait
            s.delay = T - s.start - (m.roll - 0.5);
            local = m.roll - 0.5;
            holding = true;
          }
        }
        if (holding && !s.holding) stats.holds++;
        s.holding = holding;
      } else if (!s.retiring) {
        const ga = s.arrTpl.marks.goAround;
        if (s.mustGA) {
          if (s.goAround < 0) {
            // go around at the next branch point still ahead (the go-around template is identical up to it)
            let which = -1;
            for (let g = 0; g < ga.length && which < 0; g++) if (local < ga[g] - 0.5) which = g;
            if (which >= 0) {
              s.goAround = which;
              s.tpl = goAroundTpl(s.runway, s.type, s.side, which);
              stats.goArounds++;
            }
          }
        } else if (s.goAround >= 0 && local < ga[s.goAround] - 0.5) {
          // the runway is clear again before the branch point: continue the approach
          s.goAround = -1;
          s.tpl = s.arrTpl;
          stats.goArounds--;
          stats.goAroundsCancelled++;
        }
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
    holdDep,
    /** @deprecated alias of holdDep */
    crossBlocked: holdDep,
    final,
    crossings,
    stats,
    /** The player's motion estimate (acc m/s², turn rad/s) the conflict guard extrapolates. */
    motion,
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
    exitFor,
    streamIndex,
    exitInfo,
    get warmed() {
      return warmIndex >= warmList.length;
    },
    /** The protection-tick functions (tools/chromeAllocProbe.mjs reports how V8 optimized them). */
    hot: { setPlayer, trackMotion, guard, predict, conflicts },
  };
}

export { PHASES, PHASE_CODE, FLAG, DT };
