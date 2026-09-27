// ATC radio (pure logic, no audio): runway geometry, player-specific transmissions tied to the
// flight phase, and occasional background chatter between SFO Tower / Oakland Tower / NorCal
// Approach and other traffic. Returns transmission objects for the speech queue:
//   { text, role: 'tower'|'ground'|'approach'|'departure'|'pilot', priority, radio: true,
//     maxDelay, gap, voiceKey }
import {
  sayRunway,
  sayWind,
  sayHeading,
  sayAltitude,
  sayFlightNumber,
  sayFrequency,
  sayAltimeter,
  saySpeed,
  sayPhonetic,
  numberWords,
} from './phonetics.js';
import { PRIORITY } from './callouts.js';

export const PLAYER_CALLSIGN = 'SF Bay one';

const AIRPORT_NAMES = { SFO: 'San Francisco', OAK: 'Oakland', SQL: 'San Carlos', HAF: 'Half Moon Bay', HWD: 'Hayward', SJC: 'San Jose' };
const GROUND_FREQ = { SFO: 121.8, OAK: 121.75 };
const TOWER_FREQ = { SFO: 120.5, OAK: 118.3 };

export function airportCode(a) {
  const s = String(a ?? '').toUpperCase();
  return s.length === 4 && s.startsWith('K') ? s.slice(1) : s;
}

export function airportName(a) {
  return AIRPORT_NAMES[airportCode(a)] ?? String(a ?? '');
}

/** '28R' → '10L', '1L' / '01L' → '19R', '19R' → '1L', '30' → '12' (FAA style, no leading zero). */
export function reciprocalRunway(id) {
  const m = /^0?(\d{1,2})([LRC])?$/i.exec(String(id ?? '').trim());
  if (!m) return String(id ?? '');
  const n = ((Number(m[1]) + 18 - 1) % 36) + 1;
  const side = { L: 'R', R: 'L', C: 'C' }[(m[2] ?? '').toUpperCase()] ?? '';
  return `${n}${side}`;
}

const idKey = (airport, id) => `${airport}:${String(id).toUpperCase().replace(/^0(\d)/, '$1')}`;

const D2R = Math.PI / 180;

/**
 * Normalises RUNWAYS entries ({airport, id, threshold{x,z}, end?{x,z}, headingTrue, lengthM,
 * widthM, elevation}) into landing-direction frames; adds the reciprocal direction when only
 * one end is listed.
 */
export function runwayFrames(runways) {
  const frames = [];
  const seen = new Set();
  const list = Array.isArray(runways) ? runways : [];
  for (const r of list) {
    const thr = r?.threshold;
    if (!thr || !Number.isFinite(thr.x) || !Number.isFinite(thr.z)) continue;
    const hdg = Number.isFinite(r.headingTrue) ? r.headingTrue : null;
    let ux;
    let uz;
    let length = Number.isFinite(r.lengthM) ? r.lengthM : null;
    if (r.end && Number.isFinite(r.end.x) && Number.isFinite(r.end.z)) {
      const dx = r.end.x - thr.x;
      const dz = r.end.z - thr.z;
      const len = Math.hypot(dx, dz) || 1;
      ux = dx / len;
      uz = dz / len;
      length ??= len;
    } else if (hdg !== null) {
      ux = Math.sin(hdg * D2R);
      uz = -Math.cos(hdg * D2R);
    } else continue;
    length ??= 3000;
    const airport = airportCode(r.airport ?? 'SFO');
    // pavement start before a displaced threshold (take-off spawns sit there)
    const st = r.start;
    const startAlong = st && Number.isFinite(st.x) ? Math.min(0, (st.x - thr.x) * ux + (st.z - thr.z) * uz) : 0;
    const f = {
      airport,
      id: String(r.id ?? ''),
      x: thr.x,
      z: thr.z,
      ux,
      uz,
      heading: ((Math.atan2(ux, -uz) / D2R) % 360 + 360) % 360,
      length,
      width: Number.isFinite(r.widthM) ? r.widthM : 45,
      elevation: Number.isFinite(r.elevation) ? r.elevation : 0,
      startAlong,
    };
    frames.push(f);
    seen.add(idKey(airport, f.id));
  }
  for (const f of [...frames]) {
    const rid = reciprocalRunway(f.id);
    if (seen.has(idKey(f.airport, rid))) continue;
    frames.push({
      ...f,
      id: rid,
      x: f.x + f.ux * f.length,
      z: f.z + f.uz * f.length,
      ux: -f.ux,
      uz: -f.uz,
      heading: (f.heading + 180) % 360,
      startAlong: 0,
    });
    seen.add(idKey(f.airport, rid));
  }
  return frames;
}

const angleDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

/** Runway frame whose paved strip contains (x, z) and whose direction matches the heading. */
export function findRunwayAt(frames, x, z, heading, { tolDeg = 35 } = {}) {
  for (const f of frames) {
    const dx = x - f.x;
    const dz = z - f.z;
    const along = dx * f.ux + dz * f.uz;
    const cross = dx * -f.uz + dz * f.ux;
    if (along < (f.startAlong ?? 0) - 60 || along > f.length + 80 || Math.abs(cross) > f.width / 2 + 20) continue;
    if (angleDiff(heading, f.heading) <= tolDeg) return f;
  }
  return null;
}

/**
 * Runway frame the aircraft is on final for: before the threshold (0.4–14 km), within a lateral
 * cone, heading aligned, below ~3500 ft above the threshold and not absurdly high on the slope.
 */
export function findFinal(frames, x, z, heading, altitudeM) {
  let best = null;
  let bestScore = Infinity;
  for (const f of frames) {
    const dx = x - f.x;
    const dz = z - f.z;
    const before = -(dx * f.ux + dz * f.uz);
    if (before < 400 || before > 14000) continue;
    const cross = Math.abs(dx * -f.uz + dz * f.ux);
    const cone = 150 + before * 0.12;
    if (cross > cone) continue;
    if (angleDiff(heading, f.heading) > 25) continue;
    const h = altitudeM - f.elevation;
    if (h > 1070 || h > before * Math.tan(7 * D2R) + 150) continue;
    // parallel runways: the one whose centre line we are lined up with
    const score = cross / cone;
    if (score < bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return best;
}

/** Runway (at the nearest airport) most aligned with the wind. */
export function runwayIntoWind(frames, x, z, windFromDeg) {
  if (!frames.length) return null;
  let nearest = null;
  let nd = Infinity;
  for (const f of frames) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < nd) {
      nd = d;
      nearest = f.airport;
    }
  }
  let best = null;
  let bd = Infinity;
  for (const f of frames) {
    if (f.airport !== nearest) continue;
    const d = angleDiff(f.heading, windFromDeg) + (/[RC]$/i.test(f.id) ? 0 : 0.5);
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best;
}

// --- background traffic ------------------------------------------------------------------------

// Same fictional operators as the AI traffic (src/ambient/flights.js — no real airline branding),
// keyed by their ICAO-style codes so ambient callsigns ("BAY452") can be spoken.
export const AIRLINES = {
  BAY: { name: 'Bayline', min: 10, max: 1989 },
  PCX: { name: 'Pacifica', min: 10, max: 1989 },
  GGA: { name: 'Golden Gate', min: 10, max: 1989 },
  SRA: { name: 'Sierra', min: 10, max: 1989 },
  CSD: { name: 'Cascadia', min: 10, max: 1989 },
  NVA: { name: 'Nova', min: 10, max: 1989 },
  CRX: { name: 'Coast Regional', min: 3000, max: 8999 },
  SEQ: { name: 'Sequoia', min: 3000, max: 8999 },
};

/** Spoken form of an ambient callsign: 'BAY452' → 'Bayline four fifty two', 'N172SF' → 'November one seven two sierra foxtrot'. */
export function sayCallsign(cs) {
  const s = String(cs ?? '').toUpperCase().replace(/\s+/g, '');
  const m = /^([A-Z]{3})(\d{1,4})$/.exec(s);
  if (m && AIRLINES[m[1]]) return `${AIRLINES[m[1]].name} ${sayFlightNumber(Number(m[2]))}`;
  if (/^N\d/.test(s)) return sayPhonetic(s);
  return sayPhonetic(s);
}
const TYPES = [
  'Boeing seven thirty seven',
  'Airbus three twenty',
  'Boeing seven seventy seven',
  'Airbus three fifty',
  'Boeing seven eighty seven',
  'Embraer one seventy five',
];

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

/** Random other-traffic callsign ("United fourteen fifty two", "Cessna two one niner echo romeo"). */
export function randomCallsign(rng) {
  if (rng() < 0.12) {
    const digits = String(100 + Math.floor(rng() * 900));
    const letters = String.fromCharCode(65 + Math.floor(rng() * 26), 65 + Math.floor(rng() * 26));
    return `Cessna ${sayPhonetic(digits + letters)}`;
  }
  const a = pick(rng, Object.values(AIRLINES));
  const n = a.min + Math.floor(rng() * (a.max - a.min + 1));
  return `${a.name} ${sayFlightNumber(n)}`;
}

/** Runways the facility is using (arrivals / departures), by airport. */
function flowFor(airport, frames, windFrom) {
  const code = airportCode(airport);
  if (code === 'SFO') return { arr: ['28L', '28R'], dep: ['01L', '01R'] };
  if (code === 'OAK') return { arr: ['30'], dep: ['30'] };
  const rw = frames.filter((f) => f.airport === code).map((f) => f.id);
  return { arr: rw.length ? rw : ['28R'], dep: rw.length ? rw : ['28R'] };
}

const tx0 = (text, role) => ({ text, role, priority: PRIORITY.chatter, radio: true, maxDelay: 6, gap: 0, voiceKey: role });
const rb0 = (text, cs, rng) => ({ text, role: 'pilot', priority: PRIORITY.chatter, radio: true, maxDelay: 9, gap: 0.6 + rng() * 0.6, voiceKey: cs });

/**
 * A transmission for one of the AI aircraft actually on frequency (ctx.ambient.aircraft: {callsign,
 * phase, runway 'SFO 28L', altitude, …}) that matches what it is doing right now — the tower clears
 * the jet you can see on final. Returns null when nobody suitable is around. `recent` (Map
 * callsign → time) keeps one aircraft from hogging the frequency.
 */
export function chatterFromTraffic(rng, facility, traffic, { wind = { speedKt: 8, fromDeg: 280 }, recent = null, time = 0 } = {}) {
  if (!Array.isArray(traffic) || !traffic.length) return null;
  const code = airportCode(facility.airport);
  const cands = [];
  for (const a of traffic) {
    if (!a?.callsign) continue;
    const [ap, rid] = String(a.runway ?? '').trim().split(/\s+/);
    const altFt = Number(a.altitude ?? a.y ?? 0) / FT;
    let kind = null;
    if (facility.kind === 'tower') {
      if (!rid || airportCode(ap) !== code) continue;
      if (a.phase === 'final') kind = 'land';
      else if (a.phase === 'lineup') kind = 'lineup';
      else if (a.phase === 'takeoff') kind = 'takeoff';
      else if (a.phase === 'climb' && altFt < 2500) kind = 'handoff';
      else if (a.phase === 'rollout') kind = 'exit';
      else if (a.phase === 'go-around') kind = 'goaround';
    } else if (a.phase === 'approach' && altFt > 2500) kind = 'descend';
    else if (a.phase === 'climb' && altFt >= 2500) kind = 'climb';
    if (!kind) continue;
    if (recent?.has(a.callsign) && time - recent.get(a.callsign) < 150) continue;
    cands.push({ a, kind, rid, altFt });
  }
  if (!cands.length) return null;
  const c = pick(rng, cands);
  recent?.set(c.a.callsign, time);
  const cs = sayCallsign(c.a.callsign);
  const rw = sayRunway(c.rid ?? '');
  const w = sayWind(wind.speedKt, wind.fromDeg);
  const name = airportName(code);
  const down = sayAltitude(Math.max(3000, Math.floor((c.altFt - 1000) / 1000) * 1000));
  const up = sayAltitude(Math.max(5000, Math.ceil((c.altFt + 2000) / 1000) * 1000));
  const T = {
    land: [`${cs}, ${name} tower, runway ${rw}, ${w}, cleared to land.`, `Cleared to land ${rw}, ${cs}.`],
    lineup: [`${cs}, runway ${rw}, line up and wait.`, `Line up and wait ${rw}, ${cs}.`],
    takeoff: [`${cs}, runway ${rw}, ${w}, cleared for takeoff.`, `Cleared for takeoff ${rw}, ${cs}.`],
    handoff: [`${cs}, contact NorCal departure. Good day.`, `Over to departure, ${cs}. Good day.`],
    exit: [`${cs}, turn right next available taxiway, contact ground point eight.`, `Ground point eight, ${cs}.`],
    goaround: [`${cs}, go around. Fly runway heading, climb and maintain three thousand.`, `Going around, runway heading, three thousand, ${cs}.`],
    descend: [`${cs}, descend and maintain ${down}.`, `Descend and maintain ${down}, ${cs}.`],
    climb: [`${cs}, climb and maintain ${up}.`, `Climb and maintain ${up}, ${cs}.`],
  }[c.kind];
  const ctl = facility.kind === 'tower' ? 'tower' : c.kind === 'climb' ? 'departure' : 'approach';
  return [tx0(T[0], ctl), rb0(T[1], cs, rng)];
}

/**
 * One background exchange: a controller transmission and usually the pilot's read-back. Uses a
 * live AI aircraft when `traffic` offers a suitable one, otherwise invents plausible traffic.
 * facility: { kind: 'tower'|'approach', airport: 'SFO' }
 */
export function makeChatter(rng, facility, { frames = [], wind = { speedKt: 8, fromDeg: 280 }, traffic = null, recent = null, time = 0 } = {}) {
  const live = chatterFromTraffic(rng, facility, traffic, { wind, recent, time });
  if (live) return live;
  const cs = randomCallsign(rng);
  const flow = flowFor(facility.airport, frames, wind.fromDeg);
  const arr = sayRunway(pick(rng, flow.arr));
  const dep = sayRunway(pick(rng, flow.dep));
  const name = airportName(facility.airport);
  const w = sayWind(wind.speedKt, wind.fromDeg);
  const ctl = facility.kind === 'tower' ? 'tower' : 'approach';
  const pairs =
    facility.kind === 'tower'
      ? [
          [`${cs}, runway ${arr}, cleared to land.`, `Cleared to land ${arr}, ${cs}.`],
          [`${cs}, ${name} tower, runway ${arr}, ${w}, cleared to land.`, `Cleared to land ${arr}, ${cs}.`],
          [`${cs}, runway ${dep}, line up and wait.`, `Line up and wait ${dep}, ${cs}.`],
          [`${cs}, runway ${dep}, ${w}, cleared for takeoff.`, `Cleared for takeoff ${dep}, ${cs}.`],
          [`${cs}, contact NorCal departure. Good day.`, `Over to departure, ${cs}. Good day.`],
          [`${cs}, hold short runway ${arr}.`, `Holding short ${arr}, ${cs}.`],
          [
            `${cs}, ${name} tower, number two, follow the ${pick(rng, TYPES)} on a four mile final.`,
            `Traffic in sight, ${cs}.`,
          ],
        ]
      : [
          [`${cs}, descend and maintain ${sayAltitude(pick(rng, [3000, 4000, 5000, 6000]))}.`, null],
          [`${cs}, turn left heading ${sayHeading(pick(rng, [250, 260, 270, 280, 300]))}.`, null],
          [`${cs}, turn right heading ${sayHeading(pick(rng, [310, 320, 340, 360, 20]))}.`, null],
          [`${cs}, reduce speed to ${saySpeed(pick(rng, [170, 180, 190, 210]))}.`, null],
          [`${cs}, climb and maintain ${sayAltitude(pick(rng, [5000, 7000, 9000, 11000]))}.`, null],
          [`${cs}, contact ${name} tower, ${sayFrequency(TOWER_FREQ[airportCode(facility.airport)] ?? 120.5)}.`, null],
          [
            `${cs}, traffic ${numberWords(pick(rng, [10, 11, 12, 1, 2]))} o'clock, ${numberWords(pick(rng, [3, 4, 5, 6]))} miles, ${pick(rng, ['northbound', 'southbound', 'eastbound', 'westbound'])}, a ${pick(rng, TYPES)}.`,
            `Looking for the traffic, ${cs}.`,
          ],
          [`${cs}, cleared I L S runway ${arr} approach.`, `Cleared I L S ${arr}, ${cs}.`],
        ];
  const [c, pilotReadback] = pick(rng, pairs);
  const msgs = [tx0(c, ctl)];
  // Readback for instructions that have none spelled out: repeat the essence.
  let readback = pilotReadback;
  if (!readback && rng() < 0.85) readback = `${c.slice(cs.length + 2).replace(/\.$/, '')}, ${cs}.`;
  if (readback) msgs.push(rb0(readback, cs, rng));
  return msgs;
}

// --- player director ---------------------------------------------------------------------------

const FT = 0.3048;
const KT = 0.514444;

/**
 * Tracks the player's flight phase and emits the matching transmissions:
 *   spawn on a runway     → tower: "…, runway two eight right, wind …, cleared for takeoff"
 *   spawn off-runway      → ground: taxi instruction;  airborne → approach: "radar contact"
 *   after lift-off        → tower: "contact NorCal departure", then departure: "radar contact"
 *   established on final  → tower: "…, runway …, wind …, cleared to land"
 *   landed, slowed down   → tower: "turn left next taxiway, contact ground …"
 * plus background chatter every ~40–95 s when nothing important is going on.
 */
export function createAtcDirector({ rng = Math.random, callsign = PLAYER_CALLSIGN } = {}) {
  let phase = 'idle';
  let time = 0;
  let spawnAt = 0;
  let chatterAt = 0;
  let airborneFor = 0;
  let groundFor = 0;
  let alignedFor = 0;
  let radarAt = Infinity;
  let finalLostFor = 0;
  let clearedRunway = null;
  const recent = new Map();
  const cs = callsign;
  /** Frequency the player is on, by phase (background chatter comes from the same facility). */
  const PHASE_FACILITY = { spawn: 'tower', taxi: 'tower', departure: 'tower', handoff: 'approach', enroute: 'approach', final: 'tower', rollout: 'tower', landed: 'tower' };

  const tx = (text, role, extra = {}) => ({ text, role, priority: PRIORITY.atc, radio: true, maxDelay: 20, gap: 0, voiceKey: role, ...extra });

  const api = {
    get phase() {
      return phase;
    },
    /** New flight (spawn / reset / aircraft change). */
    reset() {
      phase = 'spawn';
      spawnAt = time + 3.5;
      chatterAt = time + 30 + rng() * 25;
      airborneFor = 0;
      groundFor = 0;
      alignedFor = 0;
      radarAt = Infinity;
      finalLostFor = 0;
      clearedRunway = null;
    },
    /** After a crash the frequency goes quiet until the next reset. */
    silence() {
      phase = 'silent';
    },
    /**
     * @param {number} dt seconds
     * @param {{x:number, z:number, heading:number, onGround:boolean, altitude:number (m MSL),
     *          agl:number (m), gs:number (m/s), gearDown?:boolean, crashed:boolean, frames:object[],
 *          traffic?:object[] (ctx.ambient.aircraft),
     *          wind:{speedKt:number, fromDeg:number}, quiet:boolean}} s
     */
    update(dt, s) {
      time += dt;
      const out = [];
      if (phase === 'idle' || phase === 'silent') return out;
      if (s.crashed) {
        phase = 'silent';
        return out;
      }
      const frames = s.frames ?? [];
      const wind = s.wind ?? { speedKt: 0, fromDeg: 0 };
      const w = sayWind(wind.speedKt, wind.fromDeg);
      if (s.onGround) {
        groundFor += dt;
        airborneFor = 0;
      } else {
        airborneFor += dt;
        groundFor = 0;
      }

      switch (phase) {
        case 'spawn': {
          if (time < spawnAt) break;
          if (s.onGround) {
            const rw = findRunwayAt(frames, s.x, s.z, s.heading);
            if (rw && s.gs < 30) {
              out.push(tx(`${cs}, ${airportName(rw.airport)} tower, runway ${sayRunway(rw.id)}, ${w}, cleared for takeoff.`, 'tower'));
              clearedRunway = rw;
              phase = 'departure';
            } else {
              const rw2 = runwayIntoWind(frames, s.x, s.z, wind.fromDeg);
              if (rw2) out.push(tx(`${cs}, ${airportName(rw2.airport)} ground, runway ${sayRunway(rw2.id)}, taxi via alpha.`, 'ground'));
              phase = 'taxi';
            }
          } else {
            if (!findFinal(frames, s.x, s.z, s.heading, s.altitude)) {
              out.push(tx(`${cs}, NorCal approach, radar contact, altimeter ${sayAltimeter(29.92)}.`, 'approach'));
            }
            phase = 'enroute';
          }
          break;
        }
        case 'taxi': {
          if (!s.onGround && airborneFor > 2) {
            phase = 'departure';
            break;
          }
          const rw = s.onGround ? findRunwayAt(frames, s.x, s.z, s.heading, { tolDeg: 15 }) : null;
          alignedFor = rw && s.gs < 15 ? alignedFor + dt : 0;
          if (rw && alignedFor > 2) {
            out.push(tx(`${cs}, ${airportName(rw.airport)} tower, runway ${sayRunway(rw.id)}, ${w}, cleared for takeoff.`, 'tower'));
            clearedRunway = rw;
            phase = 'departure';
          }
          break;
        }
        case 'departure': {
          if (!s.onGround && airborneFor > 2 && (s.agl > 150 || airborneFor > 25)) {
            out.push(tx(`${cs}, contact NorCal departure. Good day.`, 'tower'));
            radarAt = time + 8 + rng() * 4;
            phase = 'handoff';
          }
          break;
        }
        case 'handoff': {
          if (time >= radarAt) {
            out.push(tx(`${cs}, NorCal departure, radar contact.`, 'departure'));
            phase = 'enroute';
          }
          break;
        }
        case 'enroute': {
          if (s.onGround) {
            if (groundFor > 3) phase = 'landed';
            break;
          }
          const fin = findFinal(frames, s.x, s.z, s.heading, s.altitude);
          // a real approach: gear down (when we know it) and a sane speed — not a 400 kt low pass
          if (fin && s.agl < 1100 && s.gearDown !== false && s.gs < 125) {
            out.push(tx(`${cs}, ${airportName(fin.airport)} tower, runway ${sayRunway(fin.id)}, ${w}, cleared to land.`, 'tower'));
            clearedRunway = fin;
            finalLostFor = 0;
            phase = 'final';
          }
          break;
        }
        case 'final': {
          if (s.onGround) {
            phase = 'rollout';
            break;
          }
          const fin = findFinal(frames, s.x, s.z, s.heading, s.altitude);
          finalLostFor = fin ? 0 : finalLostFor + dt;
          // left the approach (go-around / wandered off): re-arm for the next approach
          if (finalLostFor > 20 && s.agl > 250) phase = 'enroute';
          break;
        }
        case 'rollout': {
          if (!s.onGround && airborneFor > 3) {
            phase = 'departure'; // touch-and-go
            break;
          }
          if (s.onGround && s.gs < 35 * KT && groundFor > 2) {
            const code = clearedRunway?.airport ?? 'SFO';
            const gf = GROUND_FREQ[code];
            out.push(
              tx(`${cs}, turn left next available taxiway, contact ground${gf ? `, ${sayFrequency(gf)}` : ''}.`, 'tower'),
            );
            phase = 'landed';
          }
          break;
        }
        case 'landed': {
          if (!s.onGround && airborneFor > 3) phase = 'departure';
          break;
        }
        default:
          break;
      }

      // Background chatter: only when the frequency would plausibly be free for it, never right
      // after one of our own calls, and from the facility we are talking to.
      if (out.length) chatterAt = Math.max(chatterAt, time + 10 + rng() * 5);
      if (time >= chatterAt && phase !== 'spawn') {
        if (s.quiet) {
          chatterAt = time + 4 + rng() * 6; // try again soon
        } else {
          const near = facilityFor(frames, s);
          const kind = PHASE_FACILITY[phase] ?? near.kind;
          const facility = { kind, airport: clearedRunway?.airport ?? near.airport };
          out.push(...makeChatter(rng, facility, { frames, wind, traffic: s.traffic, recent, time }));
          chatterAt = time + 40 + rng() * 55;
        }
      }
      return out;
    },
  };
  return api;
}

/** Which frequency the player is plausibly on: a tower near its airport when low, else NorCal. */
export function facilityFor(frames, s) {
  let nearest = null;
  let nd = Infinity;
  for (const f of frames) {
    const d = Math.hypot(s.x - f.x, s.z - f.z);
    if (d < nd) {
      nd = d;
      nearest = f.airport;
    }
  }
  if (nearest && nd < 9000 && s.altitude < 2500 * FT) return { kind: 'tower', airport: nearest };
  return { kind: 'approach', airport: nearest ?? 'SFO' };
}
