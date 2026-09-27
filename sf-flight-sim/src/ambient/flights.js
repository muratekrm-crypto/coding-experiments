// AI aircraft: SFO/OAK arrivals on the ILS, departures, GA sightseeing loops and a tour helicopter.
//
// Pure kinematics (no physics): every movement follows a precomputed Track (see track.js). The schedule
// is a pure function of (seed, stream, slot k): slot k of a stream has its runway event (threshold
// crossing for arrivals, start of the take-off roll for departures) at offset + k·period ± jitter, so the
// sky is already full at t = 0 and every run is reproducible. The only state is a small per-slot memo
// of decisions that depend on the player (skipped spawns, go-arounds, holds, rejected take-offs).
import { latLonToLocal, NM, KT, FT } from '../core/geo.js';
import { Track, filletPath, filletLoop } from './track.js';
import { hash01, hash32, strHash } from './rng.js';
import { runwayFrame } from './airfields.js';
import { playerUsesRunway, linkParallelRunways } from './conflict.js';

const DEG = Math.PI / 180;

/** Per-type performance. `model` = which instanced mesh draws it; `scale` = model scale. */
export const FLIGHT_TYPES = {
  airliner: { model: 'airliner', scale: 1, vApp: 140, vr: 145, accel: 2.0, climbDeg: 8, hFlare: 12 },
  heavy: { model: 'airliner', scale: 1.42, vApp: 150, vr: 160, accel: 1.65, climbDeg: 6.5, hFlare: 15 },
  regional: { model: 'regional', scale: 1, vApp: 132, vr: 135, accel: 2.2, climbDeg: 9, hFlare: 10 },
  ga: { model: 'ga', scale: 1, cruise: 100 },
  heli: { model: 'heli', scale: 1, cruise: 80 },
};

// Fictional operators (no real airline branding). Livery colour index == airline index.
export const AIRLINES = [
  { code: 'BAY', name: 'Bayline' },
  { code: 'PCX', name: 'Pacifica Express' },
  { code: 'GGA', name: 'Golden Gate Air' },
  { code: 'SRA', name: 'Sierra Air' },
  { code: 'CSD', name: 'Cascadia' },
  { code: 'NVA', name: 'Nova Airways' },
  { code: 'CRX', name: 'Coast Regional' }, // regional
  { code: 'SEQ', name: 'Sequoia Connection' }, // regional
];

// Callsign pool: 768 mainline + 256 regional, built once (no per-frame string allocation).
const CS_MAIN = 768;
const CS_REG = 256;
const CALLSIGNS = (() => {
  const out = [];
  for (let i = 0; i < CS_MAIN + CS_REG; i++) {
    const regional = i >= CS_MAIN;
    const airline = regional ? 6 + (hash32(i, 13) & 1) : hash32(i, 17) % 6;
    const num = regional ? 3000 + (hash32(i, 77) % 6000) : 10 + (hash32(i, 91) % 1980);
    out.push({ airline, callsign: `${AIRLINES[airline].code}${num}` });
  }
  return out;
})();

const ARR_CHANNELS = ['gear', 'flaps', 'aoa', 'land', 'thrust', 'ground', 'fade', 'phase'];
export const PHASES = ['approach', 'final', 'landing', 'rollout', 'taxi', 'lineup', 'takeoff', 'climb', 'cruise', 'go-around', 'rejected'];
const PH = Object.fromEntries(PHASES.map((p, i) => [p, i]));

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a, b, t) => a + (b - a) * t;
/** Piecewise-linear lookup in [[x, y], …] sorted by x. */
function table(tab, x) {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) {
    if (x <= tab[i][0]) {
      const [x0, y0] = tab[i - 1];
      const [x1, y1] = tab[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return tab[tab.length - 1][1];
}
function softMin(a, b, k) {
  const m = Math.min(a, b);
  return m - k * Math.log(Math.exp(-(a - m) / k) + Math.exp(-(b - m) / k));
}

/** Which side (+1 right / −1 left of the runway direction) the taxiways are on, per runway. */
const EXIT_SIDE = { 'SFO 28L': 1, 'SFO 28R': 1, 'SFO 10L': 1, 'SFO 10R': -1, 'OAK 30': 1, 'OAK 12': -1 };
const ENTRY_SIDE = { 'SFO 1R': 1, 'SFO 1L': -1, 'SFO 28R': 1, 'SFO 28L': 1, 'OAK 30': 1 };
/** Departure turn-outs per runway: [distance past the runway end (m), new heading]. */
const TURN_OUTS = {
  'SFO 1R': [[3500, 350], [3800, 95], [3200, 60]],
  'SFO 1L': [[3500, 345], [3800, 100], [3200, 70]],
  'SFO 28R': [[2500, 265], [3000, 250]],
  'SFO 28L': [[2500, 262], [3000, 248]],
  'OAK 30': [[4000, 10], [4500, 285]],
};

/**
 * ILS arrival: joins the localizer ~11.5 nm out (variant 0 straight in, 1/2 from the right/left),
 * 3° glide path, gear at 7 nm, flare, touchdown ~400 m in, rollout at −1.9 m/s², high-speed exit, fade.
 * @param {import('./airfields.js').AmbientRunway} rwy
 */
export function buildArrivalTrack(rwy, typeKey = 'airliner', variant = 0, key = `${rwy.airport} ${rwy.id}`) {
  const T = FLIGHT_TYPES[typeKey];
  const tanG = Math.tan(rwy.gs * DEG);
  const tch = rwy.tch;
  const { ux, uz, nx, nz } = rwy;
  const thrX = rwy.x; // landing threshold (already displaced where applicable)
  const thrZ = rwy.z;
  const P = (along, cross) => [thrX + ux * along + nx * cross, thrZ + uz * along + nz * cross];
  const vApp = T.vApp * KT;
  const vTd = vApp - 5 * KT;
  const hFlare = T.hFlare;
  const alongF = (tch - hFlare) / tanG; // flare start (m past the threshold; negative = before)
  const lFlare = hFlare / 0.034;
  const alongTd = alongF + lFlare;
  const decel = 1.9;
  const vExit = 22 * KT;
  const usable = rwy.lda;
  let alongExit = alongTd + (vTd * vTd - vExit * vExit) / (2 * decel) + 80;
  alongExit = Math.min(alongExit, usable - 350);
  const side = EXIT_SIDE[key] ?? 1;
  const exitHdg = (rwy.heading + side * 40) * DEG;
  const [ecx, ecz] = P(alongExit, 0);
  const exitLen = 300;
  const exitEnd = [ecx + Math.sin(exitHdg) * exitLen, ecz - Math.cos(exitHdg) * exitLen];
  const dStart = 15 * NM;
  const dJoin = 11.5 * NM;
  let pts;
  let radii;
  if (variant === 0) {
    pts = [P(-dStart, 0), [ecx, ecz], exitEnd];
    radii = [0, 75, 0];
  } else {
    const s = variant === 1 ? 1 : -1;
    const lat = Math.tan(30 * DEG) * (dStart - dJoin) * s;
    pts = [P(-dStart, lat), P(-dJoin, 0), [ecx, ecz], exitEnd];
    radii = [0, 1900, 75, 0];
  }
  const tr = Track.fromPath(filletPath(pts, radii, 30), ARR_CHANNELS);
  const hLevel = 4000 * FT;
  const hermite = (a) => {
    // cubic Hermite from (0, hFlare, slope −tanG) to (lFlare, 0, slope −0.012)
    const t = a / lFlare;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * hFlare + (t3 - 2 * t2 + t) * lFlare * -tanG + (t3 - t2) * lFlare * -0.012;
  };
  const fr = { along: 0, cross: 0 };
  const alongOf = (i) => {
    const dx = tr.x[i] - thrX;
    const dz = tr.z[i] - thrZ;
    return dx * ux + dz * uz;
  };
  const exitS0 = { s: Infinity };
  for (let i = 0; i < tr.n; i++) {
    const al = alongOf(i);
    const d = -al; // distance before the threshold
    // --- vertical profile
    let h;
    if (al < alongF) h = softMin(tch + d * tanG, hLevel, 45);
    else if (al < alongTd) h = hermite(al - alongF);
    else h = 0;
    tr.y[i] = rwy.elevation + Math.max(0, h);
    // --- speed
    let v;
    if (al < 0) v = table([[-dStart - 2000, 190], [-10 * NM, 175], [-6 * NM, 160], [-4 * NM, T.vApp], [0, T.vApp]], al) * KT;
    else if (al < alongTd) v = lerp(vApp, vTd, al / alongTd);
    else v = Math.sqrt(Math.max(vTd * vTd - 2 * decel * (al - alongTd), vExit * vExit));
    if (al > alongExit - 30) {
      if (exitS0.s === Infinity) exitS0.s = tr.s[i];
      v = lerp(vExit, 11 * KT, Math.min(1, (tr.s[i] - exitS0.s) / exitLen));
    }
    tr.v[i] = v;
    // --- configuration channels
    tr.ch.gear[i] = 1 - smooth01((d - 7 * NM) / (0.45 * NM));
    tr.ch.flaps[i] = al > alongExit + 60 ? lerp(1, 0, Math.min(1, (al - alongExit - 60) / 180)) : table([[-15 * NM, 0.15], [-12 * NM, 0.25], [-9 * NM, 0.45], [-6.5 * NM, 0.65], [-4.5 * NM, 0.85], [-3.5 * NM, 1]], al);
    // attitude above the flight path: ~3.5° level at 190 kt → ~5.5° on the glide path → ~6° at touchdown
    let aoa;
    if (al < alongF) aoa = lerp(3.5, 5.6, smooth01((v / KT - 190) / (T.vApp - 190)));
    else if (al < alongTd) aoa = lerp(5.6, 6.4, (al - alongF) / lFlare);
    else aoa = lerp(6.2, 0, smooth01((al - alongTd) / 260)); // nose gear lowers
    tr.ch.aoa[i] = aoa;
    tr.ch.land[i] = al > alongExit + 40 ? 0.25 : 1;
    tr.ch.thrust[i] = al < alongF ? 0.34 : al < alongTd ? 0.18 : al < alongTd + 900 ? 0.62 : al < alongExit ? 0.12 : 0.08;
    tr.ch.ground[i] = al >= alongTd - 0.5 ? 1 : 0;
    tr.ch.fade[i] = 1;
    tr.ch.phase[i] = d > 4 * NM ? PH.approach : al < alongF ? PH.final : al < alongTd ? PH.landing : al < alongExit ? PH.rollout : PH.taxi;
  }
  // fade out over the last ~150 m of the exit taxiway
  for (let i = 0; i < tr.n; i++) {
    const rem = tr.length - tr.s[i];
    tr.ch.fade[i] = Math.min(1, rem / 150);
  }
  tr.finalize({ bank: true, maxBank: 27, bankSmoothM: 450, groundChannel: 'ground' });
  // key times
  let iThr = 0;
  for (let i = 0; i < tr.n; i++) if (alongOf(i) <= 0) iThr = i;
  const a0 = alongOf(iThr);
  const a1 = alongOf(Math.min(iThr + 1, tr.n - 1));
  const sThr = tr.s[iThr] + (a1 > a0 ? ((0 - a0) / (a1 - a0)) * (tr.s[iThr + 1] - tr.s[iThr]) : 0);
  runwayFrame(rwy, 0, 0, fr);
  tr.meta = {
    kind: 'arr',
    runway: key,
    type: typeKey,
    variant,
    eventTime: tr.timeAtS(sThr), // threshold crossing
    sThreshold: sThr,
    alongTouchdown: alongTd,
    thrX,
    thrZ,
  };
  return tr;
}

/**
 * Departure: taxi from a hold-short point onto the runway, line up and wait, take-off roll, rotation,
 * climb (gear up, flaps retracting), turn-out onto a variant heading, fade out ~20 km later.
 */
export function buildDepartureTrack(rwy, typeKey = 'airliner', variant = 0, key = `${rwy.airport} ${rwy.id}`) {
  const T = FLIGHT_TYPES[typeKey];
  const { ux, uz, nx, nz } = rwy;
  // departures use the full pavement: along/cross measured from the pavement start
  const P = (along, cross) => [rwy.sx + ux * along + nx * cross, rwy.sz + uz * along + nz * cross];
  const side = ENTRY_SIDE[key] ?? -1;
  const alongK = 45;
  const rTaxi = 45;
  const turns = TURN_OUTS[key] ?? [[3500, rwy.heading]];
  const [dTurn, outHdg] = turns[variant % turns.length];
  const turn = P(rwy.length + dTurn, 0);
  const oh = outHdg * DEG;
  const end = [turn[0] + Math.sin(oh) * 20000, turn[1] - Math.cos(oh) * 20000];
  const pts = [P(alongK, side * 160), P(alongK, 0), turn, end];
  const tr = Track.fromPath(filletPath(pts, [0, rTaxi, 2700, 0], 30), ARR_CHANNELS);
  const alongOf = (i) => (tr.x[i] - rwy.sx) * ux + (tr.z[i] - rwy.sz) * uz;
  const crossOf = (i) => (tr.x[i] - rwy.sx) * nx + (tr.z[i] - rwy.sz) * nz;
  // line-up sample: first sample on the centreline after the entry turn
  let iL = 0;
  for (let i = 1; i < tr.n; i++) {
    if (Math.abs(crossOf(i)) < 0.5 && alongOf(i) >= alongK + rTaxi + 10) {
      iL = i;
      break;
    }
  }
  const sL = tr.s[iL];
  const vr = T.vr * KT;
  const a = T.accel;
  const sR = sL + (vr * vr) / (2 * a);
  const sLO = sR + vr * 2.6;
  const vTaxi = 9 * KT;
  let h = 0;
  let sClimb = 0;
  for (let i = 0; i < tr.n; i++) {
    const s = tr.s[i];
    // --- speed
    let v;
    if (i < iL) v = Math.min(vTaxi, 0.3 + Math.sqrt(2 * 0.5 * (s - tr.s[0])), Math.sqrt(2 * 0.45 * Math.max(sL - s, 0)));
    else if (i === iL) v = 0;
    else if (s < sR) v = Math.sqrt(2 * a * (s - sL));
    else {
      // accelerate at ~1.1 m/s² in the air: V2+20 below 1000 ft, then towards 250 kt
      const prev = tr.v[i - 1];
      const cap = h < 1000 * FT ? vr + 20 * KT : 250 * KT;
      v = Math.max(prev, Math.min(cap, Math.sqrt(prev * prev + 2 * 1.1 * (s - tr.s[i - 1]))));
    }
    if (i === 0) v = 0;
    tr.v[i] = v;
    // --- climb (integrated): γ ramps to climbDeg over 600 m, shallower above 3000 ft, level-ish above 8000 ft
    if (i > 0 && s > sLO) {
      const ds = s - tr.s[i - 1];
      sClimb += ds;
      let gam = T.climbDeg * smooth01(sClimb / 700);
      if (h > 3000 * FT) gam = lerp(gam, 4.5, smooth01((h - 3000 * FT) / (1500 * FT)));
      if (h > 8000 * FT) gam = lerp(gam, 1.5, smooth01((h - 8000 * FT) / (1500 * FT)));
      h += Math.tan(gam * DEG) * ds;
    }
    tr.y[i] = rwy.elevation + h;
    // --- configuration
    tr.ch.ground[i] = s < sLO ? 1 : 0;
    tr.ch.gear[i] = 1 - smooth01((s - (sLO + vr * 4)) / (vr * 7));
    tr.ch.flaps[i] = 0.35 * (1 - smooth01((h - 1500 * FT) / (1500 * FT)));
    let aoa = 0;
    if (s >= sR && s < sLO) aoa = 9 * smooth01((s - sR) / (sLO - sR));
    else if (s >= sLO) aoa = lerp(9, 7, smooth01((s - sLO) / 1200)) - 3.5 * smooth01((h - 1500 * FT) / (3000 * FT));
    tr.ch.aoa[i] = aoa;
    tr.ch.land[i] = i >= iL - 3 ? 1 : 0.25;
    tr.ch.thrust[i] = i < iL ? 0.1 : i === iL ? 0.2 : h < 3000 * FT ? 0.96 : 0.82;
    tr.ch.fade[i] = 1;
    tr.ch.phase[i] = i <= iL ? (i === iL ? PH.lineup : PH.taxi) : s < sLO ? PH.takeoff : h < 5000 * FT ? PH.climb : PH.cruise;
  }
  tr.hold[0] = 4; // fade-in at the hold-short line
  tr.hold[iL] = 14; // line up and wait
  for (let i = 0; i < tr.n; i++) tr.ch.fade[i] = Math.min(1, (tr.length - tr.s[i]) / 2500);
  tr.finalize({ bank: true, maxBank: 25, bankSmoothM: 700, groundChannel: 'ground' });
  tr.meta = {
    kind: 'dep',
    runway: key,
    type: typeKey,
    variant,
    lineupIndex: iL,
    lineupArrive: tr.tArr[iL],
    eventTime: tr.tArr[iL] + tr.hold[iL], // start of the take-off roll
    sRotate: sR,
    sLiftoff: sLO,
    vr,
  };
  return tr;
}

/** Closed sightseeing loop (GA / helicopter) through lat/lon waypoints at a fixed altitude. */
export function buildLoopTrack(latlon, { altFt, speedKt, radius, typeKey, bob = 25, aoa = 3 }) {
  const pts = latlon.map(([lat, lon]) => {
    const p = latLonToLocal(lat, lon);
    return [p.x, p.z];
  });
  const tr = Track.fromPath(filletLoop(pts, radius, 25), ARR_CHANNELS);
  const L = tr.length;
  for (let i = 0; i < tr.n; i++) {
    const u = tr.s[i] / L;
    tr.y[i] = altFt * FT + bob * Math.sin(u * Math.PI * 2 * 3);
    tr.v[i] = speedKt * KT;
    tr.ch.gear[i] = 1;
    tr.ch.flaps[i] = 0;
    tr.ch.aoa[i] = aoa;
    tr.ch.land[i] = 0.6;
    tr.ch.thrust[i] = 0.62;
    tr.ch.fade[i] = 1;
    tr.ch.phase[i] = PH.cruise;
  }
  tr.finalize({ bank: true, maxBank: typeKey === 'heli' ? 22 : 28, bankSmoothM: 160 });
  tr.meta = { kind: 'loop', type: typeKey, eventTime: 0 };
  return tr;
}

// --- streams ------------------------------------------------------------------------------------------

/** SFO "West Plan": arrivals 28L/28R, departures 01L/01R (heavies sometimes off 28R), OAK 30. */
export const STREAMS = [
  { id: 'sfo-arr-28L', kind: 'arr', runway: 'SFO 28L', period: 150, offset: 0, jitter: 12 },
  { id: 'sfo-arr-28R', kind: 'arr', runway: 'SFO 28R', period: 150, offset: 28, jitter: 12 },
  { id: 'sfo-dep-01R', kind: 'dep', runway: 'SFO 1R', period: 150, offset: 55, jitter: 5 },
  { id: 'sfo-dep-01L', kind: 'dep', runway: 'SFO 1L', period: 150, offset: 90, jitter: 5, heavyAlt: { runway: 'SFO 28R', prob: 0.22, offset: 100 } },
  { id: 'oak-arr-30', kind: 'arr', runway: 'OAK 30', period: 260, offset: 40, jitter: 20 },
  { id: 'oak-dep-30', kind: 'dep', runway: 'OAK 30', period: 260, offset: 170, jitter: 10 },
];

/** Sightseeing loops (lat/lon waypoints). */
export const LOOPS = [
  {
    id: 'ga-baytour', type: 'ga', callsign: 'N172SF', livery: 2, altFt: 1500, speedKt: 100, radius: 650, phase: 0,
    pts: [[37.797, -122.372], [37.812, -122.385], [37.829, -122.402], [37.842, -122.431], [37.834, -122.459], [37.8125, -122.456], [37.8085, -122.426], [37.8, -122.39]],
  },
  {
    id: 'ga-marin', type: 'ga', callsign: 'N5217K', livery: 4, altFt: 2200, speedKt: 105, radius: 750, phase: 310,
    pts: [[37.845, -122.505], [37.886, -122.518], [37.912, -122.47], [37.886, -122.42], [37.852, -122.437]],
  },
  {
    id: 'heli-gg', type: 'heli', callsign: 'N407GG', livery: 3, altFt: 1000, speedKt: 80, radius: 320, phase: 90,
    pts: [[37.8105, -122.409], [37.8245, -122.41], [37.8335, -122.4265], [37.8255, -122.4395], [37.8165, -122.4585], [37.8075, -122.4445], [37.8065, -122.4245]],
  },
];

/** Fraction of airline slots used at a given local clock hour (SFO is quiet ~01:00–05:30). */
const DENSITY_BY_HOUR = [[0, 0.25], [1, 0.12], [5, 0.12], [6.5, 0.85], [8, 1], [21, 1], [22.5, 0.7], [24, 0.25]];
export function airlineDensity(h) {
  h = ((h % 24) + 24) % 24;
  return table(DENSITY_BY_HOUR, h);
}

const SLOT_RING = 16;
const MODE_NORMAL = 0;
const MODE_GOAROUND = 1;
const MODE_REJECT = 2;
const MODE_CANCEL = 3;

function makeSlot() {
  return {
    k: -2147483648, use: false, checked: false, type: 'airliner', variant: 0, runway: '', track: null, t0: 0,
    cs: 0, livery: 0, mode: MODE_NORMAL, modeT: 0, extra: 0, done: false,
    bx: 0, by: 0, bz: 0, bh: 0, bv: 0, bvs: 0, bpitch: 0, bgear: 1, bflaps: 1,
  };
}

/** One AI aircraft as exposed to the renderer and ctx.ambient (pooled, mutated in place). */
function makeFlight() {
  return {
    id: 0, type: 'airliner', model: 'airliner', scale: 1, livery: 0, callsign: '', airline: '',
    x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0, vs: 0,
    gear: 1, flaps: 0, land: 1, thrust: 0.3, fade: 1, onGround: false, phase: 'approach',
    runway: '', // 'SFO 28L' (airport + runway id), '' for GA / helicopter
    runwayId: '', // '28L'
    airport: '', // 'SFO'
    seed: 0,
  };
}

const _fr = { along: 0, cross: 0 };

function fillFromSample(f, s) {
  f.x = s.x;
  f.y = s.y;
  f.z = s.z;
  f.heading = s.heading;
  f.speed = s.speed;
  f.pitch = s.fpa + s.aoa;
  f.roll = s.bank ?? 0;
  f.vs = s.speed * Math.tan(s.fpa * DEG);
  f.gear = s.gear;
  f.flaps = s.flaps;
  f.land = s.land;
  f.thrust = s.thrust;
  f.fade = s.fade;
  f.onGround = s.ground > 0.5;
  f.phase = PHASES[Math.round(s.phase)] ?? 'approach';
}

/**
 * Creates the flight scheduler.
 * @param {{runways: Map<string, import('./airfields.js').AmbientRunway>, seed?: number, capacity?: number}} opts
 */
export function createFlightTraffic({ runways, seed = 1, capacity = 48 } = {}) {
  linkParallelRunways(runways);
  const trackCache = new Map();
  const getTrack = (kind, runway, type, variant) => {
    const key = `${kind}|${runway}|${type}|${variant}`;
    let t = trackCache.get(key);
    if (!t) {
      const rwy = runways.get(runway);
      if (!rwy) return null;
      t = kind === 'arr' ? buildArrivalTrack(rwy, type, variant, runway) : buildDepartureTrack(rwy, type, variant, runway);
      trackCache.set(key, t);
    }
    return t;
  };
  const variantCount = (kind, runway) => (kind === 'arr' ? 3 : (TURN_OUTS[runway] ?? [0]).length);
  // every track a stream may use, for time-sliced prebuilding (see prebuild())
  const pending = [];

  // Tracks are built lazily (first use) — the slot window below uses conservative bounds instead:
  // arrivals last ≤ ~560 s with the threshold ≤ ~470 s in; departures ≤ ~400 s with the roll ≤ ~90 s in.
  const BOUNDS = { arr: { maxDur: 720, maxEvent: 560 }, dep: { maxDur: 520, maxEvent: 120 } };
  const streams = STREAMS.filter((s) => runways.has(s.runway)).map((def, index) => {
    const sid = strHash(def.id);
    const alt = def.heavyAlt && runways.has(def.heavyAlt.runway) ? [def.heavyAlt.runway] : [];
    for (const rw of [def.runway, ...alt]) {
      for (const ty of rw === def.runway ? ['airliner', 'regional', 'heavy'] : ['heavy']) {
        for (let v = 0; v < variantCount(def.kind, rw); v++) pending.push([def.kind, rw, ty, v]);
      }
    }
    const ring = [];
    for (let i = 0; i < SLOT_RING; i++) ring.push(makeSlot());
    return { def, index, sid, maxDur: BOUNDS[def.kind].maxDur, maxEvent: BOUNDS[def.kind].maxEvent, ring };
  });

  const loops = LOOPS.map((def, i) => ({
    def,
    index: 100 + i,
    track: buildLoopTrack(def.pts, { altFt: def.altFt, speedKt: def.speedKt, radius: def.radius, typeKey: def.type, aoa: def.type === 'heli' ? -4 : 2.5 }),
  }));

  const pool = [];
  for (let i = 0; i < capacity; i++) pool.push(makeFlight());
  const smp = {};
  let lastT = null;

  const stats = { goArounds: 0, rejected: 0, skipped: 0, holdFrames: 0, cancelled: 0 };

  /** First look at slot k of a stream: type / variant / runway, time, and whether it flies at all. */
  function decide(st, slot, k, density, player) {
    const { def, sid } = st;
    const rJit = hash01(seed, sid, k);
    const rType = hash01(seed ^ 0x51ed, sid, k);
    const rAlt = hash01(seed ^ 0x2c1b, sid, k);
    const rVar = hash01(seed ^ 0x7777, sid, k);
    const rUse = hash01(seed ^ 0x0bad, sid, k);
    slot.k = k;
    slot.done = false;
    slot.checked = false;
    slot.mode = MODE_NORMAL;
    slot.extra = 0;
    let runway = def.runway;
    let offset = def.offset;
    let type = rType < 0.24 ? 'regional' : rType > 0.93 ? 'heavy' : 'airliner';
    if (def.heavyAlt && rAlt < def.heavyAlt.prob && runways.has(def.heavyAlt.runway)) {
      if (!playerUsesRunway(runways.get(def.heavyAlt.runway), player)) {
        runway = def.heavyAlt.runway;
        offset = def.heavyAlt.offset;
        type = 'heavy';
      }
    }
    const variant = Math.floor(rVar * variantCount(def.kind, runway));
    const track = getTrack(def.kind, runway, type, variant);
    slot.track = track;
    slot.type = type;
    slot.variant = variant;
    slot.runway = runway;
    slot.use = !!track && rUse < density;
    if (!track) return;
    const tEvent = offset + k * def.period + (rJit * 2 - 1) * def.jitter;
    slot.t0 = tEvent - track.meta.eventTime;
    // consecutive slots of a stream never share a callsign (131 is odd → a permutation mod 2^n)
    const base = (hash32(seed, sid) + k * 131) >>> 0;
    slot.cs = type === 'regional' ? CS_MAIN + (base % CS_REG) : base % CS_MAIN;
    slot.livery = CALLSIGNS[slot.cs].airline;
  }

  function startMode(slot, mode, T, f) {
    slot.mode = mode;
    slot.modeT = T;
    slot.bx = f.x;
    slot.by = f.y;
    slot.bz = f.z;
    slot.bh = f.heading;
    slot.bv = f.speed;
    slot.bvs = f.vs;
    slot.bpitch = f.pitch;
    slot.bgear = f.gear;
    slot.bflaps = f.flaps;
  }

  /** Writes flight state into `f`; returns false when the flight is over. */
  function evaluate(st, slot, tau, T, dt, player, f) {
    const tr = slot.track;
    const meta = tr.meta;
    const rwy = runways.get(slot.runway);
    const typeDef = FLIGHT_TYPES[slot.type];
    f.id = st.index * 100000 + (slot.k & 0xffff);
    f.type = slot.type;
    f.model = typeDef.model;
    f.scale = typeDef.scale;
    f.livery = slot.livery;
    f.callsign = CALLSIGNS[slot.cs].callsign;
    f.airline = AIRLINES[slot.livery].name;
    f.runway = slot.runway;
    f.runwayId = rwy.id;
    f.airport = rwy.airport;
    f.seed = hash32(st.sid, slot.k) & 0xffff;

    if (slot.mode === MODE_NORMAL) {
      let te = tau - slot.extra;
      if (meta.kind === 'dep' && te >= meta.lineupArrive - 2 && te < meta.eventTime && playerUsesRunway(rwy, player)) {
        // line up and wait while the player is on / about to use the runway; give up after 90 s
        if (te > meta.eventTime - 1.5) {
          slot.extra += dt;
          te = tau - slot.extra;
          stats.holdFrames++;
        }
        if (slot.extra > 90) {
          tr.sample(Math.min(te, meta.eventTime - 0.01), smp);
          fillFromSample(f, smp);
          startMode(slot, MODE_CANCEL, T, f);
          stats.cancelled++;
        }
      }
      if (slot.mode === MODE_NORMAL) {
        if (te > tr.duration) {
          slot.done = true;
          return false;
        }
        tr.sample(te, smp);
        fillFromSample(f, smp);
        f.fade *= Math.min(1, Math.max(0, te / 4));
        if (player && player.valid) {
          if (meta.kind === 'arr') {
            // go around if the player is on / ahead of us on the approach while we're inside ~4.5 nm
            const fr = runwayFrame(rwy, f.x, f.z, _fr);
            if (!f.onGround && fr.along > -4.5 * NM && fr.along < 600 && playerUsesRunway(rwy, player, 60, fr.along + 200)) {
              startMode(slot, MODE_GOAROUND, T, f);
              stats.goArounds++;
            }
          } else if (f.onGround && smp.phase > PH.lineup + 0.5 && f.speed > 1 && f.speed < meta.vr * 0.8 && playerUsesRunway(rwy, player, 25)) {
            startMode(slot, MODE_REJECT, T, f);
            stats.rejected++;
          }
        }
        if (slot.mode === MODE_NORMAL) return true;
      }
    }
    // --- dynamic modes: go-around, rejected take-off, cancelled line-up
    const t = T - slot.modeT;
    const h = slot.bh * DEG;
    const dx = Math.sin(h);
    const dz = -Math.cos(h);
    f.heading = slot.bh;
    f.roll = 0;
    if (slot.mode === MODE_GOAROUND) {
      const v1 = 185 * KT;
      const acc = 1.6;
      const tv = Math.max(0, (v1 - slot.bv) / acc);
      const d = t < tv ? slot.bv * t + 0.5 * acc * t * t : slot.bv * tv + 0.5 * acc * tv * tv + v1 * (t - tv);
      // vertical speed ramps linearly from the descent rate to +11 m/s over 6 s
      const vsT = 11;
      const tr6 = Math.min(t, 6);
      const climb = slot.bvs * tr6 + ((vsT - slot.bvs) * tr6 * tr6) / 12 + vsT * Math.max(0, t - 6);
      f.speed = t < tv ? slot.bv + acc * t : v1;
      f.vs = slot.bvs + (vsT - slot.bvs) * (tr6 / 6);
      f.x = slot.bx + dx * d;
      f.z = slot.bz + dz * d;
      f.y = slot.by + climb;
      f.pitch = lerp(slot.bpitch, 13, smooth01(t / 5));
      f.gear = slot.bgear * (1 - smooth01((t - 6) / 8));
      f.flaps = lerp(slot.bflaps, 0.5, smooth01(t / 10));
      f.land = 1;
      f.thrust = 0.95;
      f.onGround = false;
      f.phase = 'go-around';
      f.fade = 1 - smooth01((t - 55) / 8);
    } else if (slot.mode === MODE_REJECT) {
      const dec = 2.6;
      const ts = slot.bv / dec;
      const tt = Math.min(t, ts);
      const d = slot.bv * tt - 0.5 * dec * tt * tt;
      f.x = slot.bx + dx * d;
      f.z = slot.bz + dz * d;
      f.y = slot.by;
      f.speed = Math.max(0, slot.bv - dec * t);
      f.vs = 0;
      f.pitch = 0;
      f.gear = 1;
      f.flaps = slot.bflaps;
      f.land = 1;
      f.thrust = t < ts ? 0.55 : 0.1;
      f.onGround = true;
      f.phase = 'rejected';
      f.fade = 1 - smooth01((t - ts - 4) / 4);
    } else {
      // cancelled line-up: fade out where we stand
      f.x = slot.bx;
      f.y = slot.by;
      f.z = slot.bz;
      f.speed = 0;
      f.vs = 0;
      f.pitch = 0;
      f.gear = 1;
      f.flaps = slot.bflaps;
      f.land = 0.25;
      f.thrust = 0.08;
      f.onGround = true;
      f.phase = 'lineup';
      f.fade = 1 - smooth01(t / 3);
    }
    if (f.fade <= 0) {
      slot.done = true;
      return false;
    }
    return true;
  }

  const api = {
    /** Active flights this frame: flights[0 … count-1] (pooled objects, mutated in place). */
    flights: pool,
    count: 0,
    streams,
    loops,
    getTrack,
    stats,
    /** Builds not-yet-used tracks for up to `budgetMs` (call once per frame; no-op when all are built). */
    prebuild(budgetMs = 2) {
      if (!pending.length) return 0;
      const t0 = performance.now();
      let n = 0;
      while (pending.length && performance.now() - t0 < budgetMs) {
        const [k, rw, ty, v] = pending.pop();
        getTrack(k, rw, ty, v);
        n++;
      }
      return n;
    },
    /**
     * Advances to absolute ambient time T (seconds).
     * @param {number} T
     * @param {import('./conflict.js').PlayerSnapshot | null} player
     * @param {number} hour local clock hour (traffic density, GA/heli operating hours)
     */
    update(T, player = null, hour = 12) {
      const dt = lastT === null ? 0 : Math.max(0, T - lastT);
      lastT = T;
      let n = 0;
      const density = airlineDensity(hour);
      for (let si = 0; si < streams.length; si++) {
        const st = streams[si];
        const { def } = st;
        const kLo = Math.floor((T - def.offset - def.jitter - st.maxDur) / def.period) - 1;
        const kHi = Math.floor((T - def.offset + def.jitter + st.maxEvent) / def.period) + 1;
        for (let k = kLo; k <= kHi; k++) {
          const slot = st.ring[((k % SLOT_RING) + SLOT_RING) % SLOT_RING];
          if (slot.k !== k) decide(st, slot, k, density, player);
          if (!slot.use || slot.done) continue;
          const tau = T - slot.t0;
          if (tau < 0) continue;
          if (!slot.checked) {
            // spawn check (first sight — at spawn, or anywhere along the track at boot / after a time
            // jump): never start a movement onto a runway the player is using
            slot.checked = true;
            if (playerUsesRunway(runways.get(slot.runway), player)) {
              slot.use = false;
              stats.skipped++;
              continue;
            }
          }
          if (n >= pool.length) break;
          if (evaluate(st, slot, tau, T, dt, player, pool[n])) n++;
        }
      }
      // sightseeing loops (daytime / dusk only)
      for (let i = 0; i < loops.length; i++) {
        const lp = loops[i];
        const isHeli = lp.def.type === 'heli';
        const open = isHeli ? hour >= 8 && hour < 20.75 : hour >= 6.5 && hour < 22;
        if (!open || n >= pool.length) continue;
        const tr = lp.track;
        let tau = (T + lp.def.phase) % tr.duration;
        if (tau < 0) tau += tr.duration;
        tr.sample(tau, smp);
        const f = pool[n++];
        fillFromSample(f, smp);
        f.id = lp.index * 100000;
        f.type = lp.def.type;
        f.model = FLIGHT_TYPES[lp.def.type].model;
        f.scale = 1;
        f.livery = lp.def.livery;
        f.callsign = lp.def.callsign;
        f.airline = '';
        f.runway = '';
        f.runwayId = '';
        f.airport = '';
        f.seed = lp.index;
        f.phase = 'cruise';
        f.onGround = false;
      }
      api.count = n;
      return n;
    },
  };
  return api;
}
