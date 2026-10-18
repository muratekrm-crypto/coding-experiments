// ATC (pure logic): player-specific clearances derived from the spawn runway (RUNWAYS) and
// settings.wind — take-off / landing clearances, taxi instructions from the gate, the tower →
// NorCal Departure hand-off and radar contact, a landing clearance when the player sets up on a
// final by themselves, exit + "contact ground" after landing, traffic advisories — plus low-key
// background chatter about the AI traffic the player can actually see (ctx.ambient.aircraft, using
// the ambient system's flight phases), with fictional airline names only.
//
// update() returns "exchanges" ({kind, priority, lines: [{role, text, voiceKey}]}: a controller
// line + the pilot's readback) for the speech queue; nothing here touches WebAudio/speech.
import { rng } from './buffers.js';
import { latLonToLocal, headingFromDir, FT, NM, KT } from '../core/geo.js';
import {
  runwayWords, windWords, headingWords, altitudeWords, frequencyWords, clockPosition, directionWords, bearingWords,
  milesWords, callsignWords, sentence,
} from './phrases.js';

export const FACILITIES = Object.freeze({
  SFO: Object.freeze({ id: 'SFO', tower: 'San Francisco Tower', ground: 'San Francisco Ground', towerFreq: 120.5, groundFreq: 121.8, name: 'San Francisco International' }),
  // North Field (10L/R-28L/R, 15/33): tower 118.3, ground 121.9 — runway 12/30 (South Field) has
  // its own tower/ground (below). Source: FAA Oakland ATCT pilot notes.
  OAK: Object.freeze({ id: 'OAK', tower: 'Oakland Tower', ground: 'Oakland Ground', towerFreq: 118.3, groundFreq: 121.9, name: 'Oakland' }),
});

/** Per-runway frequency overrides: Oakland's South Field (runway 12/30) tower 127.2, ground 121.75. */
const RUNWAY_FREQS = Object.freeze({ 'OAK-12': { tower: 127.2, ground: 121.75 }, 'OAK-30': { tower: 127.2, ground: 121.75 } });

/** {tower, ground} frequencies (MHz) for a runway end (or an airport id when the runway is unknown). */
export function frequenciesFor(rw, airport = 'SFO') {
  const ap = rw?.airport ?? airport;
  const f = FACILITIES[ap] ?? FACILITIES.SFO;
  const o = rw ? RUNWAY_FREQS[`${ap}-${rw.id}`] : null;
  return { tower: o?.tower ?? f.towerFreq, ground: o?.ground ?? f.groundFreq };
}

/**
 * ATC altitude instruction from the assigned and the current altitude (ft): "climb and maintain
 * three thousand" / "descend and maintain …" / "maintain …" (within ±250 ft). readback = the
 * pilot's sentence-case version.
 */
export function altitudeInstruction(assignedFt, currentFt) {
  const words = altitudeWords(assignedFt);
  const verb = assignedFt > currentFt + 250 ? 'climb and maintain' : assignedFt < currentFt - 250 ? 'descend and maintain' : 'maintain';
  const text = `${verb} ${words}`;
  return { text, readback: text.charAt(0).toUpperCase() + text.slice(1) };
}

/**
 * Position references for "radar contact, three miles east of downtown San Francisco" (local
 * metres). w < 1 prefers the well-known ones when distances are similar.
 */
const POSITION_REFS = Object.freeze(
  [
    ['San Francisco International', 37.6213, -122.379, 0.8, true],
    ['Oakland International', 37.7213, -122.2208, 0.8, true],
    ['downtown San Francisco', 37.7897, -122.3972, 0.85],
    ['the Golden Gate Bridge', 37.8199, -122.4783, 0.8],
    ['Alcatraz', 37.8267, -122.423, 0.9],
    ['Treasure Island', 37.8235, -122.3708, 0.95],
    ['Hunters Point', 37.7258, -122.3647, 1],
    ['Ocean Beach', 37.7594, -122.5107, 1],
    ['Sausalito', 37.8591, -122.4853, 1],
    ['Tiburon', 37.8735, -122.4566, 1],
    ['Berkeley', 37.8716, -122.2727, 1],
    ['Pacifica', 37.6138, -122.4869, 1],
    ['the San Mateo Bridge', 37.5937, -122.225, 1.1],
  ].map(([name, lat, lon, w, airport]) => Object.freeze({ name, ...latLonToLocal(lat, lon), w, airport: !!airport })),
);

/**
 * "four miles west of the Golden Gate Bridge", "over Alcatraz", "two miles southeast of San
 * Francisco International". Nearby airports are preferred (that is how approach controllers say
 * it), otherwise the nearest well-known landmark or area.
 */
export function positionWords(x, z) {
  let best = null;
  let bestScore = Infinity;
  let bestD = 0;
  for (const r of POSITION_REFS) {
    const d = Math.hypot(x - r.x, z - r.z);
    const score = d * (r.airport ? (d < 5 * NM ? 0.3 : d < 8 * NM ? 0.6 : r.w) : r.w);
    if (score < bestScore) {
      bestScore = score;
      best = r;
      bestD = d;
    }
  }
  const nm = bestD / NM;
  if (nm < 0.8) return `over ${best.name}`;
  return `${milesWords(nm)} ${bearingWords(headingFromDir(x - best.x, z - best.z))} of ${best.name}`;
}
export const NORCAL = Object.freeze({ departure: 'NorCal Departure', approach: 'NorCal Approach', depFreq: 135.1, appFreq: 134.5 });

/**
 * Player callsigns (fictional). spoken = first contact, short = after first contact, pilot = how
 * the player's readbacks end. The 737 flies for "Presidio" (PSD), an airline no AI flight uses.
 */
export const PLAYER_CALLSIGNS = Object.freeze({
  c172: Object.freeze({ written: 'N738SF', spoken: 'Skyhawk seven three eight Sierra Foxtrot', short: 'Skyhawk eight Sierra Foxtrot', pilot: 'eight Sierra Foxtrot' }),
  b737: Object.freeze({ written: 'PSD281', spoken: 'Presidio two eighty-one', short: 'Presidio two eighty-one', pilot: 'Presidio two eighty-one' }),
  fa18: Object.freeze({ written: 'TALON11', spoken: 'Talon one one', short: 'Talon one one', pilot: 'Talon one one' }),
});

/** Airport reference points (local metres) for "near the airport" tests. */
const AIRPORT_REF = Object.freeze({ SFO: Object.freeze({ x: 0, z: 0 }), OAK: Object.freeze(latLonToLocal(37.7213, -122.2208)) });
const AIRPORT_IDS = Object.freeze(Object.keys(AIRPORT_REF));

/** Minimal fallback runway table (used only if ctx.airports is missing). */
export function fallbackRunways() {
  const rw = (airport, id, lat, lon, hdg, lengthM) => {
    const p = latLonToLocal(lat, lon);
    const h = (hdg * Math.PI) / 180;
    return { airport, id, threshold: { lat, lon, x: p.x, z: p.z }, dir: { x: Math.sin(h), z: -Math.cos(h) }, headingTrue: hdg, lengthM, ils: null };
  };
  return [
    rw('SFO', '28R', 37.61353, -122.35714, 297.8, 3618),
    rw('SFO', '28L', 37.6117, -122.3584, 297.8, 3469),
    rw('SFO', '01R', 37.60633, -122.38101, 27.8, 2636),
    rw('SFO', '01L', 37.6073, -122.3833, 27.8, 2332),
    rw('SFO', '10L', 37.62874, -122.39339, 117.8, 3618),
    rw('SFO', '19L', 37.62668, -122.36699, 207.8, 2636),
    rw('OAK', '30', 37.70120, -122.21500, 310.0, 3209),
    rw('OAK', '12', 37.71956, -122.24257, 130.0, 3209),
  ];
}

export const angDiff = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

/**
 * Geometry of a point relative to a runway end: along = metres BEFORE the threshold along the
 * final approach course (positive on final, negative past the threshold), cross = lateral offset.
 */
export function runwayGeometry(rw, x, z) {
  const h = (rw.headingTrue * Math.PI) / 180;
  const dx = Math.sin(h);
  const dz = -Math.cos(h);
  const rx = x - rw.threshold.x;
  const rz = z - rw.threshold.z;
  return { along: -(rx * dx + rz * dz), cross: rx * -dz + rz * dx };
}

/** Runway end from an id like '28R', 'SFO-28R' or 'OAK 30'. */
export function runwayById(id, runways, airport) {
  if (!id || !runways?.length) return null;
  const m = String(id).toUpperCase().match(/^(?:([A-Z]{3})[-\s]?)?(?:RW)?0*(\d{1,2}[LRC]?)$/);
  if (!m) return null;
  const ap = m[1] ?? airport ?? 'SFO';
  const key = m[2].length === 1 || /^\d[LRC]$/.test(m[2]) ? `0${m[2]}` : m[2];
  return runways.find((r) => r.airport === ap && (r.id === key || r.id === m[2])) ?? null;
}

/** Runway the spawn sits on (on ground, aligned) or flies a final to. Uses spawn.runway when given. */
export function runwayForSpawn(spawn, runways) {
  if (!spawn || !runways?.length) return null;
  if (spawn.runway) {
    const r = runwayById(spawn.runway, runways, spawn.airport);
    if (r) return r;
  }
  let best = null;
  let bestScore = Infinity;
  for (const rw of runways) {
    if (angDiff(rw.headingTrue, spawn.heading ?? 0) > 25) continue;
    const g = runwayGeometry(rw, spawn.x, spawn.z);
    let score;
    if (spawn.onGround) {
      // on the runway: between ~400 m before the threshold and its length beyond, near centreline
      if (g.along > 400 || g.along < -(rw.lengthM ?? 3500) || Math.abs(g.cross) > 120) continue;
      score = Math.abs(g.cross) + Math.max(0, g.along);
    } else {
      if (g.along < 0 || g.along > 30000 || Math.abs(g.cross) > 1500 + 0.08 * g.along) continue;
      score = Math.abs(g.cross) + 0.05 * g.along;
    }
    if (score < bestScore) {
      bestScore = score;
      best = rw;
    }
  }
  return best;
}

/**
 * Departure runway for the wind (settings.wind {speedKt, fromDeg}): the best-aligned runway end,
 * the longest among near-equals. Calm/light wind → SFO's usual west flow (28s).
 */
export function runwayForWind(runways, wind, airport = 'SFO') {
  const list = runways.filter((r) => r.airport === airport);
  if (!list.length) return null;
  const from = wind?.speedKt >= 3 ? wind.fromDeg : 290;
  const score = (r) => angDiff(r.headingTrue, from);
  const bestDiff = Math.min(...list.map(score));
  const near = list.filter((r) => score(r) <= bestDiff + 5);
  near.sort((a, b) => (b.lengthM ?? 0) - (a.lengthM ?? 0));
  return near[0];
}

/** Spoken aircraft type for traffic advisories (ambient types: airliner, heavy, regional, ga, heli). */
export function typeWords(type = '') {
  const t = String(type).toLowerCase();
  if (t === 'heavy' || /777|b77|widebody/.test(t)) return 'a heavy triple seven';
  if (t === 'airliner' || /737|b73|a32|narrow/.test(t)) return 'a seven thirty-seven';
  if (t === 'regional' || /crj|e1[79]|erj|embraer/.test(t)) return 'a regional jet';
  if (/heli|copter/.test(t)) return 'a helicopter';
  if (t === 'ga' || /cessna|c1[0-9]{2}|skyhawk|piper|prop/.test(t)) return 'a Cessna';
  if (/fa18|hornet|fighter/.test(t)) return 'a Hornet';
  return 'an airliner';
}

/** Airport an AI aircraft belongs to (from its 'SFO-28R' runway tag, else the nearest). */
function airportOfTraffic(a) {
  const m = String(a.runway ?? '').match(/^([A-Z]{3})/);
  if (m && FACILITIES[m[1]]) return m[1];
  const dS = Math.hypot(a.x - AIRPORT_REF.SFO.x, a.z - AIRPORT_REF.SFO.z);
  const dO = Math.hypot(a.x - AIRPORT_REF.OAK.x, a.z - AIRPORT_REF.OAK.z);
  return dO < dS ? 'OAK' : 'SFO';
}

/**
 * Fallback phase classification for AI aircraft without an ambient `phase` (ambient vocabulary:
 * 'final' | 'rollout' | 'takeoff' | 'taxi' | 'departure' | 'climb' | 'approach' | 'tour').
 * a = {x, y, z, heading, vy (m/s)}.
 */
export function classifyTraffic(a, runways) {
  let near = null;
  for (const rw of runways) {
    const g = runwayGeometry(rw, a.x, a.z);
    const aligned = angDiff(rw.headingTrue, a.heading ?? 0) < 25;
    if (a.y < 25) {
      if (aligned && Math.abs(g.cross) < 60 && g.along < 300 && g.along > -(rw.lengthM ?? 3500) - 300) {
        return { phase: (a.vy ?? 0) < -0.3 || a.recentlyAirborne ? 'rollout' : 'takeoff', runway: rw };
      }
      if (Math.abs(g.cross) < 3000 && g.along < 3000 && g.along > -6000) near = rw;
      continue;
    }
    if (aligned && g.along > 0 && g.along < 22000 && Math.abs(g.cross) < 600 + 0.06 * g.along && a.y < g.along * 0.07 + 250 && (a.vy ?? 0) < 1.5) {
      return { phase: 'final', runway: rw, along: g.along };
    }
    if (aligned && g.along < -(rw.lengthM ?? 3500) && g.along > -(rw.lengthM ?? 3500) - 15000 && a.y < 1800 && (a.vy ?? 0) > 1) {
      return { phase: a.y < 450 ? 'climb' : 'departure', runway: rw };
    }
  }
  if (near) return { phase: 'taxi', runway: near };
  const vy = a.vy ?? 0;
  return { phase: vy > 2 ? 'departure' : vy < -2 ? 'approach' : 'tour', runway: null };
}

/** Which frequency each AI phase is heard on: 'tower' | 'ground' | 'norcal'. */
export const PHASE_FREQ = Object.freeze({
  approach: 'norcal',
  final: 'tower',
  landing: null, // nobody talks in the flare
  rollout: 'tower',
  taxi: 'ground',
  lineup: 'tower',
  hold: 'tower',
  takeoff: 'tower',
  climb: 'tower',
  departure: 'norcal',
  goaround: 'tower',
  tour: 'norcal',
});

/**
 * @param {{seed?: number}} [opts]
 */
export function createAtc({ seed = 4242 } = {}) {
  const rand = rng(seed);
  const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];
  const st = {
    t: 0,
    initDue: 3,
    cs: PLAYER_CALLSIGNS.c172,
    type: 'piston',
    aircraftId: 'c172',
    spawn: null,
    airport: 'SFO',
    runway: null,
    runways: fallbackRunways(),
    wind: { speedKt: 8, fromDeg: 280 },
    contacted: false,
    phase: 'init', // 'taxi' | 'ready' | 'takeoff' | 'airborne' | 'landing' | 'landed'
    wasOnGround: true,
    groundRoll: true,
    airborneAt: null,
    handedOff: false,
    departureAt: null,
    clearedToLand: false,
    landedAt: null,
    taxiGiven: false,
    takeoffCleared: false,
    nextChatter: 20,
    nextTraffic: 30,
    lastPlayerMsg: -100,
    trafficSaid: new Map(),
    chatterSaid: new Map(),
    tracks: new Map(),
    silent: false,
    freq: 'tower',
  };

  const fac = (ap) => FACILITIES[ap] ?? FACILITIES.SFO;
  const airportOf = (rw) => fac(rw?.airport ?? st.airport);
  const csFull = () => st.cs.spoken;
  const csShort = () => (st.contacted ? st.cs.short : st.cs.spoken);
  const ex = (lines, priority = 10, kind = 'atc') => ({ kind, priority, lines });
  const ctl = (role, text) => ({ role, text, voiceKey: role });
  const pilotLine = (text, key) => ({ role: 'pilot', text, voiceKey: key });
  const me = (text) => pilotLine(sentence(text, st.cs.pilot), 'player');

  /** Called on every spawn / reset / aircraft change. */
  function reset({ aircraftId = 'c172', type = 'piston', spawn = null, runways = null, wind = null } = {}) {
    st.aircraftId = aircraftId;
    st.type = type;
    st.cs = PLAYER_CALLSIGNS[aircraftId] ?? PLAYER_CALLSIGNS.c172;
    if (runways?.length) st.runways = runways;
    if (wind) st.wind = wind;
    st.spawn = spawn;
    st.runway = runwayForSpawn(spawn, st.runways);
    st.airport = st.runway?.airport ?? spawn?.airport ?? 'SFO';
    st.initDue = st.t + 2.5;
    st.contacted = false;
    st.phase = 'init';
    st.wasOnGround = !!spawn?.onGround;
    st.groundRoll = !!spawn?.onGround;
    st.airborneAt = null;
    st.handedOff = false;
    st.departureAt = null;
    st.clearedToLand = false;
    st.landedAt = null;
    st.taxiGiven = false;
    st.takeoffCleared = false;
    st.silent = false;
    st.nextChatter = st.t + 14 + rand() * 10;
    st.nextTraffic = st.t + 25;
  }

  function takeoffClearance(rw) {
    const rwy = runwayWords(rw.id);
    st.takeoffCleared = true;
    st.phase = 'takeoff';
    st.runway = rw;
    return ex([
      ctl('tower', sentence(csFull(), airportOf(rw).tower, `runway ${rwy}`, windWords(st.wind), 'cleared for takeoff')),
      me(`Cleared for takeoff runway ${rwy}`),
    ]);
  }

  function initialMessage(p) {
    const rw = st.runway;
    if (p.onGround && rw) return takeoffClearance(rw);
    if (p.onGround) {
      // at a gate / on the apron: ground gives a taxi clearance to the runway that suits the wind
      const ap = st.airport;
      const dep = runwayForWind(st.runways, st.wind, ap) ?? rw;
      st.runway = dep;
      st.phase = 'taxi';
      st.taxiGiven = true;
      const rwy = dep ? runwayWords(dep.id) : 'two eight right';
      const via = ap === 'SFO' ? 'taxi via Alpha, Bravo' : 'taxi via Bravo, Whiskey';
      const hold = ap === 'SFO' && dep && /^28R$/.test(dep.id) ? 'hold short runway two eight left' : null;
      return ex([
        ctl('ground', sentence(csFull(), fac(ap).ground, `runway ${rwy}`, via, hold)),
        me(`Runway ${rwy}, ${via.replace('taxi ', '')}${hold ? ', hold short two eight left' : ''}`),
      ]);
    }
    if (rw) {
      st.clearedToLand = true;
      st.phase = 'landing';
      const rwy = runwayWords(rw.id);
      return ex([
        ctl('tower', sentence(csFull(), airportOf(rw).tower, `runway ${rwy}`, 'cleared to land', windWords(st.wind))),
        me(`Cleared to land ${rwy}`),
      ]);
    }
    // airborne elsewhere: NorCal radar contact with a position fix relative to SFO
    st.phase = 'airborne';
    st.handedOff = true;
    const pos = positionWords(p.x, p.z);
    // airliner: the next thousand at least 500 ft above (3000 minimum) → always a climb clearance
    const alt = altitudeInstruction(Math.max(3000, Math.ceil((p.altFt + 500) / 1000) * 1000), p.altFt);
    const instr = st.type === 'fighter' ? 'low level transition approved, maintain VFR' : st.type === 'turbofan' ? alt.text : 'cleared through the Bravo airspace, maintain VFR';
    return ex([
      ctl('approach', sentence(csFull(), NORCAL.approach, `radar contact, ${pos}`, instr)),
      me(st.type === 'turbofan' ? alt.readback : st.type === 'fighter' ? 'Low level approved' : 'Through the Bravo, VFR'),
    ]);
  }

  function nearestFinal(p) {
    let best = null;
    for (const rw of st.runways) {
      if (angDiff(rw.headingTrue, p.track) > 30) continue;
      const g = runwayGeometry(rw, p.x, p.z);
      if (g.along < 300 || g.along > 8 * NM || Math.abs(g.cross) > 0.25 * g.along + 400) continue;
      if (p.aglFt > 3000) continue;
      if (!best || g.along < best.g.along) best = { rw, g };
    }
    return best;
  }

  /** Player lined up near the start of a runway (after taxiing from the gate). */
  function linedUp(p) {
    if (!p.onGround || p.gsKt > 20) return null;
    for (const rw of st.runways) {
      if (angDiff(rw.headingTrue, p.heading) > 20) continue;
      const g = runwayGeometry(rw, p.x, p.z);
      if (Math.abs(g.cross) < 35 && g.along < 450 && g.along > -900) return rw;
    }
    return null;
  }

  let gen = 0; // tracking generation: entries not refreshed this frame are dropped (no Set per frame)
  // per-frame bookkeeping without allocations (no Map-entry arrays, no temporary arrays)
  const dropStale = (tr, id) => {
    if (tr.gen !== gen) st.tracks.delete(id);
  };
  const forgetOld = (t, id, m) => {
    if (st.t - t > 600) m.delete(id);
  };
  function trackTraffic(list, dt) {
    gen++;
    for (const a of list) {
      const id = a.callsign ?? a.id;
      if (id == null) continue;
      let tr = st.tracks.get(id);
      if (!tr) {
        tr = { x: a.x, y: a.y, z: a.z, vy: 0, airborneSeen: a.y > 30 ? st.t : -1e9, gen };
        st.tracks.set(id, tr);
        continue;
      }
      tr.gen = gen;
      if (dt > 0) {
        const k = Math.min(1, dt / 1.5);
        tr.vy += ((a.y - tr.y) / dt - tr.vy) * k;
        tr.x = a.x;
        tr.y = a.y;
        tr.z = a.z;
        if (a.y > 30) tr.airborneSeen = st.t;
      }
    }
    st.tracks.forEach(dropStale);
    // ambient traffic keeps spawning new flight numbers: forget old "already mentioned" entries
    if (st.trafficSaid.size > 200) st.trafficSaid.forEach(forgetOld);
    if (st.chatterSaid.size > 200) st.chatterSaid.forEach(forgetOld);
  }

  /** Phase + runway of an AI aircraft: the ambient system's phase when present, else classified. */
  function trafficPhase(a) {
    const tr = st.tracks.get(a.callsign ?? a.id);
    if (a.phase && a.phase in PHASE_FREQ) {
      const rw = runwayById(a.runway, st.runways) ?? null;
      const along = rw ? runwayGeometry(rw, a.x, a.z).along : null;
      return { phase: a.phase, runway: rw, along };
    }
    return classifyTraffic({ ...a, vy: a.vs ?? tr?.vy ?? 0, recentlyAirborne: tr && st.t - tr.airborneSeen < 60 }, st.runways);
  }

  /**
   * Chatter exchange for one AI aircraft on the player's frequency (null = nothing to say).
   * Exported for tests via the returned api.
   */
  function chatterFor(a, cls, freq) {
    const cs = callsignWords(a.callsign ?? a.id, { airline: a.airline, type: a.type });
    const key = `ai:${a.callsign ?? a.id}`;
    const rw = cls.runway;
    const rwy = rw ? runwayWords(rw.id) : null;
    const ap = rw?.airport ?? airportOfTraffic(a);
    const f = fac(ap);
    const pl = (text) => pilotLine(sentence(text, cs), key);
    const heard = PHASE_FREQ[cls.phase];
    // final far out is still on approach
    const onApproachFreq = cls.phase === 'final' && cls.along != null && cls.along > 6 * NM;
    if ((onApproachFreq ? 'norcal' : heard) !== freq) return null;
    switch (cls.phase) {
      case 'approach': {
        const ft = (a.y ?? 0) / FT;
        const alt = Math.floor((ft - 1500) / 1000) * 1000; // a descent of at least 1500 ft
        if (rwy && (rand() < 0.5 || alt < 2000)) {
          return ex([ctl('approach', sentence(cs, `cleared I L S runway ${rwy} approach`, `maintain one seven zero knots to the marker`)), pl(`Cleared I L S ${rwy}, one seventy to the marker`)], 5);
        }
        if (alt < 2000) return ex([ctl('approach', sentence(cs, 'reduce speed to one eight zero knots')), pl('One eighty knots')], 5);
        return ex([ctl('approach', sentence(cs, `descend and maintain ${altitudeWords(alt)}`)), pl(`Down to ${altitudeWords(alt)}`)], 5);
      }
      case 'final':
        if (onApproachFreq) {
          const tf = frequenciesFor(rw, ap).tower;
          return ex([ctl('approach', sentence(cs, `contact ${f.tower}`, frequencyWords(tf))), pl(`Over to tower, ${frequencyWords(tf)}`)], 5);
        }
        if (!rwy) return null;
        return ex([ctl('tower', sentence(cs, `runway ${rwy}`, 'cleared to land')), pl(`Cleared to land ${rwy}`)], 5);
      case 'rollout': {
        const side = pick(['left', 'right']);
        return ex([ctl('tower', sentence(cs, `turn ${side} next taxiway`, `contact ground, ${frequencyWords(frequenciesFor(rw, ap).ground)}`)), pl(`${side === 'left' ? 'Left' : 'Right'} next taxiway, over to ground`)], 5);
      }
      case 'taxi': {
        if (!rwy) return ex([ctl('ground', sentence(cs, 'taxi to the ramp via Alpha')), pl('To the ramp via Alpha')], 5);
        return ex([ctl('ground', sentence(cs, `runway ${rwy}`, 'taxi via Alpha, Charlie')), pl(`Runway ${rwy} via Alpha, Charlie`)], 5);
      }
      case 'lineup':
        if (!rwy) return null;
        return ex([ctl('tower', sentence(cs, `runway ${rwy}`, 'line up and wait')), pl(`Line up and wait ${rwy}`)], 5);
      case 'hold':
        if (!rwy) return null;
        return ex([ctl('tower', sentence(cs, `hold short runway ${rwy}`, 'traffic on final')), pl(`Holding short ${rwy}`)], 5);
      case 'takeoff':
        if (!rwy) return null;
        return ex([ctl('tower', sentence(cs, `runway ${rwy}`, windWords(st.wind), 'cleared for takeoff')), pl(`Cleared for takeoff ${rwy}`)], 5);
      case 'climb':
        return ex([ctl('tower', sentence(cs, `contact ${NORCAL.departure}`, 'good day')), pl('Over to departure, good day')], 5);
      case 'departure': {
        const alt = a.type === 'ga' ? 3500 : 10000;
        return ex([ctl('departure', sentence(cs, `${NORCAL.departure}, radar contact`, `climb and maintain ${altitudeWords(alt)}`)), pl(`Climb and maintain ${altitudeWords(alt)}`)], 5);
      }
      case 'goaround':
        // the pilot calls first, the tower answers
        return ex([pl('Going around'), ctl('tower', sentence(cs, 'roger, fly runway heading', `climb and maintain ${altitudeWords(3000)}`))], 6);
      case 'tour': {
        if (/heli/i.test(a.type ?? '')) {
          return ex([ctl('approach', sentence(cs, 'proceed along the shoreline', `remain at or below ${altitudeWords(1000)}`, 'report Alcatraz')), pl('Shoreline, at or below one thousand, wilco')], 5);
        }
        return ex([ctl('approach', sentence(cs, 'cleared through the Bravo airspace', `maintain VFR at or below ${altitudeWords(2500)}`)), pl(`Through the Bravo, at or below ${altitudeWords(2500)}`)], 5);
      }
      default:
        return null;
    }
  }

  const freqOut = { freq: 'tower', airport: 'SFO' }; // reused
  /** The frequency the player is tuned to: 'ground' | 'tower' | 'norcal' (+ airport). */
  function playerFreq(p) {
    let ap = 'SFO';
    let d = Infinity;
    for (const k of AIRPORT_IDS) {
      const r = AIRPORT_REF[k];
      const dk = Math.hypot(p.x - r.x, p.z - r.z);
      if (dk < d) {
        d = dk;
        ap = k;
      }
    }
    freqOut.airport = ap;
    if (p.onGround && st.phase === 'taxi') freqOut.freq = 'ground';
    else if ((p.onGround && d < 5 * NM) || (!st.handedOff && d < 8 * NM && p.aglFt < 3000) || (st.clearedToLand && p.aglFt < 3000)) freqOut.freq = 'tower';
    else freqOut.freq = 'norcal';
    return freqOut;
  }

  /**
   * @param {{x:number, z:number, altFt:number, aglFt:number, vsFpm:number, iasKt:number, gsKt:number,
   *          heading:number, track:number, onGround:boolean, crashed:boolean, gearDown?:boolean, groundType?:string}} p player
   * @param {{x:number,y:number,z:number,heading:number,type?:string,callsign?:string,airline?:string,phase?:string,runway?:string,vs?:number}[]} traffic
   * @param {number} dt
   * @param {{visible?: (a) => boolean, busy?: boolean}} [opts]
   * @returns {{kind:string, priority:number, lines:{role:string, text:string, voiceKey:string}[]}[]}
   */
  // reused per call (no per-frame allocation): the caller consumes the exchanges immediately
  const out = [];
  const say = (e) => {
    out.push(e);
    st.lastPlayerMsg = st.t;
    st.contacted = true;
  };
  const NO_TRAFFIC = Object.freeze([]);
  const NO_OPTS = Object.freeze({});
  function update(p, traffic, dt, opts = NO_OPTS) {
    st.t += dt;
    out.length = 0;
    trackTraffic(traffic ?? NO_TRAFFIC, dt);
    if (p.crashed) {
      st.silent = true;
      return out;
    }
    // initial contact after a spawn
    if (st.initDue != null && st.t >= st.initDue) {
      st.initDue = null;
      say(initialMessage(p));
      return out;
    }
    if (st.initDue != null) return out;
    const pf = playerFreq(p);
    st.freq = pf.freq;

    // take-off → hand-off to departure → radar contact. Lift-off counts once the aircraft is 30 ft
    // up after having been on the ground (the AGL grows over several frames after the wheels leave).
    if (p.onGround) st.groundRoll = true;
    if (st.groundRoll && !p.onGround && p.aglFt > 30) {
      st.groundRoll = false;
      st.airborneAt = st.t;
      st.landedAt = null;
      st.taxiGiven = false;
      st.clearedToLand = false;
      st.phase = 'airborne';
    }
    if (p.onGround && !st.wasOnGround) {
      st.landedAt = st.t;
      st.phase = 'landed';
    }
    st.wasOnGround = p.onGround;
    if (st.airborneAt != null && !st.handedOff && !p.onGround && (p.aglFt > 800 || (st.t - st.airborneAt > 30 && p.aglFt > 300))) {
      st.handedOff = true;
      st.departureAt = st.t;
      say(ex([ctl('tower', sentence(csShort(), `contact ${NORCAL.departure}, ${frequencyWords(NORCAL.depFreq)}`, 'good day')), pilotLine(sentence(`Over to departure, ${st.cs.pilot}`, 'good day'), 'player')]));
      return out;
    }
    if (st.departureAt != null && st.t - st.departureAt > 9 && !p.onGround) {
      st.departureAt = null;
      const alt = st.type === 'turbofan' ? 10000 : st.type === 'fighter' ? 15000 : 3500;
      const instr = st.type === 'piston' ? `climb and maintain VFR at or below ${altitudeWords(alt)}` : `climb and maintain ${altitudeWords(alt)}`;
      say(ex([ctl('departure', sentence(st.cs.spoken, `${NORCAL.departure}, radar contact`, instr)), me(st.type === 'piston' ? `At or below ${altitudeWords(alt)}` : `Climb and maintain ${altitudeWords(alt)}`)]));
      return out;
    }
    // taxied out from the gate and lined up: tower clears the take-off
    if (st.phase === 'taxi' && !st.takeoffCleared && st.t - st.lastPlayerMsg > 6) {
      const rw = linedUp(p);
      if (rw) {
        say(takeoffClearance(rw));
        return out;
      }
    }
    // landing clearance when the player sets up on a final by themselves
    if (!p.onGround && !st.clearedToLand && st.t - st.lastPlayerMsg > 8) {
      const fin = nearestFinal(p);
      if (fin && (p.vsFpm < -200 || p.gearDown)) {
        st.clearedToLand = true;
        st.phase = 'landing';
        st.runway = fin.rw;
        const rwy = runwayWords(fin.rw.id);
        const contact = st.handedOff ? `${airportOf(fin.rw).tower}` : null;
        say(ex([ctl('tower', sentence(csShort(), contact, `runway ${rwy}`, 'cleared to land', windWords(st.wind))), me(`Cleared to land ${rwy}`)]));
        return out;
      }
    }
    // after landing: exit + contact ground
    if (p.onGround && st.landedAt != null && !st.taxiGiven && st.t - st.landedAt > 2 && p.gsKt < 70 && /runway/.test(p.groundType ?? 'runway')) {
      st.taxiGiven = true;
      const side = pick(['left', 'right']);
      say(ex([ctl('tower', sentence(csShort(), `turn ${side} next taxiway`, `contact ground, ${frequencyWords(frequenciesFor(st.runway, st.airport).ground)}`)), me(`${side === 'left' ? 'Left' : 'Right'} next taxiway, over to ground`)]));
      return out;
    }
    if (opts.busy) return out;

    // traffic advisories for the player (airborne, nearby, similar altitude)
    if (!p.onGround && p.aglFt > 500 && st.t >= st.nextTraffic && st.t - st.lastPlayerMsg > 10) {
      for (const a of traffic ?? []) {
        const id = a.callsign ?? a.id;
        if (a.onGround) continue;
        const dx = a.x - p.x;
        const dz = a.z - p.z;
        const dist = Math.hypot(dx, dz);
        const dAlt = Math.abs(a.y / FT - p.altFt);
        if (dist > 5 * NM || dist < 0.6 * NM || dAlt > 2000) continue;
        if (st.t - (st.trafficSaid.get(id) ?? -1e9) < 180) continue;
        const clock = clockPosition(headingFromDir(dx, dz), p.heading);
        const alt = Math.round(a.y / FT / 100) * 100;
        st.trafficSaid.set(id, st.t);
        st.nextTraffic = st.t + 60 + rand() * 30;
        const role = pf.freq === 'tower' ? 'tower' : 'approach';
        say(ex([
          ctl(role, sentence(csShort(), `traffic, ${CLOCK[clock]} o'clock, ${milesWords(dist / NM)}, ${directionWords(a.heading ?? 0)}, ${typeWords(a.type)}, ${altitudeWords(alt)}`)),
          me(rand() < 0.5 ? 'Looking for the traffic' : 'Traffic in sight'),
        ], 8, 'traffic'));
        return out;
      }
    }

    // background chatter about visible AI traffic, on the frequency the player is on
    if (st.t >= st.nextChatter && st.t - st.lastPlayerMsg > 8) {
      st.nextChatter = st.t + 22 + rand() * 26;
      const cands = [];
      for (const a of traffic ?? []) {
        const id = a.callsign ?? a.id;
        if (id == null) continue;
        if (opts.visible && !opts.visible(a)) continue;
        if (st.t - (st.chatterSaid.get(id) ?? -1e9) < 150) continue;
        const cls = trafficPhase(a);
        // tower/ground chatter only for the airport the player is at
        if (pf.freq !== 'norcal' && (cls.runway?.airport ?? airportOfTraffic(a)) !== pf.airport) continue;
        const e = chatterFor(a, cls, pf.freq);
        if (e) cands.push({ e, id, d: Math.hypot(a.x - p.x, a.z - p.z) });
      }
      if (cands.length) {
        cands.sort((u, v) => u.d - v.d);
        const c = cands[Math.floor(rand() * Math.min(3, cands.length))];
        st.chatterSaid.set(c.id, st.t);
        out.push(c.e);
      }
    }
    return out;
  }

  return { update, reset, state: st, chatterFor, trafficPhase, playerFreq };
}

const CLOCK = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export { KT };
