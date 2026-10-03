// ATC (pure logic): player-specific clearances derived from the spawn runway and settings.wind,
// hand-offs after take-off, landing clearance on final, taxi instructions after landing, traffic
// advisories, and background chatter that matches the AI traffic the player can actually see
// (ctx.ambient.aircraft) — fictional airline names only. Returns "exchanges" (controller line +
// pilot readback) for the speech queue; never touches WebAudio or speechSynthesis itself.
import { rng } from './buffers.js';
import { latLonToLocal, headingFromDir, FT, NM, KT } from '../core/geo.js';
import {
  runwayWords, windWords, headingWords, altitudeWords, frequencyWords, clockPosition, directionWords, bearingWords,
  milesWords, callsignWords, digits, sentence,
} from './phrases.js';

export const FACILITIES = Object.freeze({
  SFO: Object.freeze({ tower: 'San Francisco Tower', ground: 'San Francisco Ground', towerFreq: 120.5, groundFreq: 121.8, name: 'San Francisco' }),
  OAK: Object.freeze({ tower: 'Oakland Tower', ground: 'Oakland Ground', towerFreq: 118.3, groundFreq: 121.75, name: 'Oakland' }),
});
export const NORCAL = Object.freeze({ departure: 'NorCal Departure', approach: 'NorCal Approach', depFreq: 135.1, appFreq: 134.5 });

/** Player callsigns (fictional). short = the abbreviated form ATC uses after first contact. */
export const PLAYER_CALLSIGNS = Object.freeze({
  c172: { written: 'N738SF', spoken: 'Skyhawk seven three eight Sierra Foxtrot', short: 'Skyhawk eight Sierra Foxtrot', pilot: 'eight Sierra Foxtrot' },
  b737: { written: 'BYL417', spoken: 'Bayline four seventeen', short: 'Bayline four seventeen', pilot: 'Bayline four seventeen' },
  fa18: { written: 'TALON11', spoken: 'Talon one one', short: 'Talon one one', pilot: 'Talon one one' },
});

/** Minimal fallback runway table (used only if ctx.airports is missing). */
export function fallbackRunways() {
  const rw = (airport, id, lat, lon, hdg, lengthM) => {
    const p = latLonToLocal(lat, lon);
    return { airport, id, threshold: { lat, lon, x: p.x, z: p.z }, headingTrue: hdg, lengthM };
  };
  return [
    rw('SFO', '28R', 37.61353, -122.35714, 297.8, 3618),
    rw('SFO', '28L', 37.6117, -122.3584, 297.8, 3231),
    rw('SFO', '01R', 37.60633, -122.38101, 27.8, 2637),
    rw('SFO', '01L', 37.6073, -122.3833, 27.8, 2286),
  ];
}

const angDiff = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);

/**
 * Geometry of a point relative to a runway: along = metres BEFORE the threshold along the final
 * approach course (positive on final), cross = lateral offset (m).
 */
export function runwayGeometry(rw, x, z) {
  const h = (rw.headingTrue * Math.PI) / 180;
  const dx = Math.sin(h);
  const dz = -Math.cos(h);
  const rx = x - rw.threshold.x;
  const rz = z - rw.threshold.z;
  return { along: -(rx * dx + rz * dz), cross: rx * -dz + rz * dx };
}

/** Runway the spawn sits on (on ground, aligned) or flies a final to. */
export function runwayForSpawn(spawn, runways) {
  if (!spawn || !runways?.length) return null;
  let best = null;
  let bestScore = Infinity;
  for (const rw of runways) {
    if (angDiff(rw.headingTrue, spawn.heading ?? 0) > 25) continue;
    const g = runwayGeometry(rw, spawn.x, spawn.z);
    let score;
    if (spawn.onGround) {
      // on the runway: between ~300 m before the threshold and its length beyond, near centreline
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

/** Runway most aligned with the wind (for ground clearances), preferring the airport's main ones. */
export function runwayForWind(runways, wind, airport = 'SFO') {
  const list = runways.filter((r) => r.airport === airport);
  if (!list.length) return null;
  const from = wind?.speedKt >= 3 ? wind.fromDeg : 284;
  let best = list[0];
  for (const r of list) if (angDiff(r.headingTrue - 13, from) < angDiff(best.headingTrue - 13, from) - 1e-6) best = r;
  return best;
}

/** Spoken aircraft type for traffic advisories. */
export function typeWords(type = '') {
  const t = String(type).toLowerCase();
  if (/737|b73/.test(t)) return 'a Boeing seven thirty-seven';
  if (/777|b77/.test(t)) return 'a triple seven';
  if (/787|b78/.test(t)) return 'a seven eighty-seven';
  if (/a3[0-9]{2}|a32|a33|a35|airbus/.test(t)) return 'an Airbus';
  if (/e1[79]|e17|e19|erj|embraer/.test(t)) return 'an Embraer';
  if (/crj|regional/.test(t)) return 'a regional jet';
  if (/heli|copter/.test(t)) return 'a helicopter';
  if (/cessna|c1[0-9]{2}|skyhawk|piper|prop|ga\b/.test(t)) return 'a Cessna';
  return 'an airliner';
}

/**
 * Classifies an AI aircraft's phase for chatter: 'takeoff' | 'landingRoll' | 'taxi' | 'final' |
 * 'departure' | 'climbing' | 'descending' | 'cruise', with the relevant runway when there is one.
 * a = {x, y, z, heading, vy (m/s), gs (m/s)}.
 */
export function classifyTraffic(a, runways) {
  let near = null;
  for (const rw of runways) {
    const g = runwayGeometry(rw, a.x, a.z);
    const aligned = angDiff(rw.headingTrue, a.heading ?? 0) < 25;
    if (a.y < 25) {
      if (aligned && Math.abs(g.cross) < 60 && g.along < 300 && g.along > -(rw.lengthM ?? 3500) - 300) {
        return { phase: (a.vy ?? 0) < -0.3 || a.recentlyAirborne ? 'landingRoll' : 'takeoff', runway: rw };
      }
      if (Math.abs(g.cross) < 3000 && g.along < 3000 && g.along > -6000) near = rw;
      continue;
    }
    if (aligned && g.along > 0 && g.along < 22000 && Math.abs(g.cross) < 600 + 0.06 * g.along && a.y < g.along * 0.07 + 250 && (a.vy ?? 0) < 1.5) {
      return { phase: 'final', runway: rw, along: g.along };
    }
    if (aligned && g.along < -(rw.lengthM ?? 3500) && g.along > -(rw.lengthM ?? 3500) - 15000 && a.y < 1800 && (a.vy ?? 0) > 1) {
      return { phase: 'departure', runway: rw };
    }
  }
  if (near) return { phase: 'taxi', runway: near };
  const vy = a.vy ?? 0;
  return { phase: vy > 2 ? 'climbing' : vy < -2 ? 'descending' : 'cruise', runway: null };
}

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
    runway: null,
    runways: fallbackRunways(),
    wind: { speedKt: 8, fromDeg: 280 },
    contacted: false,
    wasOnGround: true,
    airborneAt: null,
    handedOff: false,
    departureAt: null,
    clearedToLand: false,
    landedAt: null,
    taxiGiven: false,
    nextChatter: 20,
    nextTraffic: 30,
    lastPlayerMsg: -100,
    trafficSaid: new Map(),
    chatterSaid: new Map(),
    tracks: new Map(),
    silent: false,
  };

  const airportOf = (rw) => FACILITIES[rw?.airport] ?? FACILITIES.SFO;
  const csFull = () => st.cs.spoken;
  const csShort = () => (st.contacted ? st.cs.short : st.cs.spoken);
  const ex = (lines, priority = 10, kind = 'atc') => ({ kind, priority, lines });
  const ctl = (role, text) => ({ role, text, voiceKey: role });
  const pilotLine = (text, key) => ({ role: 'pilot', text, voiceKey: key });

  /** Called on every spawn / reset / aircraft change. */
  function reset({ aircraftId = 'c172', type = 'piston', spawn = null, runways = null, wind = null } = {}) {
    st.aircraftId = aircraftId;
    st.type = type;
    st.cs = PLAYER_CALLSIGNS[aircraftId] ?? PLAYER_CALLSIGNS.c172;
    if (runways?.length) st.runways = runways;
    if (wind) st.wind = wind;
    st.spawn = spawn;
    st.runway = runwayForSpawn(spawn, st.runways);
    st.initDue = st.t + 2.5;
    st.contacted = false;
    st.wasOnGround = !!spawn?.onGround;
    st.airborneAt = null;
    st.handedOff = false;
    st.departureAt = null;
    st.clearedToLand = false;
    st.landedAt = null;
    st.taxiGiven = false;
    st.silent = false;
    st.nextChatter = st.t + 14 + rand() * 10;
    st.nextTraffic = st.t + 25;
  }

  function initialMessage(p) {
    const rw = st.runway;
    const fac = airportOf(rw);
    const wind = windWords(st.wind);
    if (p.onGround && rw) {
      const rwy = runwayWords(rw.id);
      return ex([
        ctl('tower', sentence(csFull(), fac.tower, `runway ${rwy}`, wind, 'cleared for takeoff')),
        pilotLine(sentence(`Cleared for takeoff runway ${rwy}`, st.cs.pilot), 'player'),
      ]);
    }
    if (p.onGround) {
      const dep = runwayForWind(st.runways, st.wind, 'SFO');
      const rwy = dep ? runwayWords(dep.id) : 'two eight right';
      return ex([
        ctl('ground', sentence(csFull(), FACILITIES.SFO.ground, `runway ${rwy}`, 'taxi via Alpha, Bravo', 'hold short of runway two eight left')),
        pilotLine(sentence(`Runway ${rwy}, taxi via Alpha, Bravo, hold short two eight left`, st.cs.pilot), 'player'),
      ]);
    }
    if (rw) {
      st.clearedToLand = true;
      const rwy = runwayWords(rw.id);
      return ex([
        ctl('tower', sentence(csFull(), fac.tower, `runway ${rwy}`, 'cleared to land', wind)),
        pilotLine(sentence(`Cleared to land ${rwy}`, st.cs.pilot), 'player'),
      ]);
    }
    // airborne elsewhere: NorCal radar contact with a position fix relative to SFO
    const pos = positionWords(p.x, p.z);
    const vfr = st.type === 'fighter' ? 'low level transition approved, maintain VFR' : st.type === 'turbofan' ? `maintain ${altitudeWords(Math.max(3000, Math.round(p.altFt / 1000) * 1000 + 1000))}` : 'cleared through the Bravo airspace, maintain VFR';
    return ex([
      ctl('approach', sentence(csFull(), NORCAL.approach, `radar contact, ${pos}`, vfr)),
      pilotLine(sentence(st.type === 'turbofan' ? `Maintain ${altitudeWords(Math.max(3000, Math.round(p.altFt / 1000) * 1000 + 1000))}` : 'Wilco', st.cs.pilot), 'player'),
    ]);
  }

  /** "four miles northwest of San Francisco International". */
  function positionWords(x, z) {
    const d = Math.hypot(x, z) / NM;
    if (d < 1) return 'over San Francisco International';
    const brg = headingFromDir(x, z);
    return `${milesWords(d)} ${bearingWords(brg)} of San Francisco International`;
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

  function trackTraffic(list, dt) {
    const seen = new Set();
    for (const a of list) {
      const id = a.callsign ?? a.id;
      if (id == null) continue;
      seen.add(id);
      let tr = st.tracks.get(id);
      if (!tr) {
        tr = { x: a.x, y: a.y, z: a.z, vy: 0, gs: 0, airborneSeen: a.y > 30 ? st.t : -1e9 };
        st.tracks.set(id, tr);
      } else if (dt > 0) {
        const k = Math.min(1, dt / 1.5);
        tr.vy += ((a.y - tr.y) / dt - tr.vy) * k;
        tr.gs += (Math.hypot(a.x - tr.x, a.z - tr.z) / dt - tr.gs) * k;
        tr.x = a.x;
        tr.y = a.y;
        tr.z = a.z;
        if (a.y > 30) tr.airborneSeen = st.t;
      }
    }
    for (const id of st.tracks.keys()) if (!seen.has(id)) st.tracks.delete(id);
  }

  function chatterFor(a, cls, freq) {
    const cs = callsignWords(a.callsign ?? a.id);
    const key = `ai:${a.callsign ?? a.id}`;
    const rw = cls.runway;
    const rwy = rw ? runwayWords(rw.id) : null;
    const fac = airportOf(rw);
    switch (cls.phase) {
      case 'final':
        if (freq === 'tower' && cls.along < 9000) {
          return ex([ctl('tower', sentence(cs, `runway ${rwy}`, 'cleared to land')), pilotLine(sentence(`Cleared to land ${rwy}`, cs), key)], 5);
        }
        if (freq === 'norcal') {
          return ex([ctl('approach', sentence(cs, `cleared I L S runway ${rwy} approach`, `contact ${fac.tower}, ${frequencyWords(fac.towerFreq)}`)), pilotLine(sentence(`Cleared I L S ${rwy}, over to tower`, cs), key)], 5);
        }
        return null;
      case 'takeoff':
        if (freq !== 'tower') return null;
        return ex([ctl('tower', sentence(cs, `runway ${rwy}`, windWords(st.wind), 'cleared for takeoff')), pilotLine(sentence(`Cleared for takeoff ${rwy}`, cs), key)], 5);
      case 'landingRoll':
        if (freq !== 'tower') return null;
        return ex([ctl('tower', sentence(cs, `turn ${pick(['left', 'right'])} at the next taxiway`, `contact ground point ${digits(String(Math.round((fac.groundFreq % 1) * 100)).replace(/ zero$/, ''))}`)), pilotLine(sentence('Next taxiway, ground', cs), key)], 5);
      case 'departure':
        if (freq === 'tower') return ex([ctl('tower', sentence(cs, `contact ${NORCAL.departure}`, 'good day')), pilotLine(sentence('Over to departure', cs, 'good day'), key)], 5);
        return ex([ctl('departure', sentence(cs, `${NORCAL.departure}, radar contact`, `climb and maintain ${altitudeWords(10000)}`)), pilotLine(sentence(`Climb and maintain ${altitudeWords(10000)}`, cs), key)], 5);
      case 'climbing': {
        if (freq !== 'norcal') return null;
        const alt = Math.ceil((a.y / FT + 3000) / 1000) * 1000;
        return ex([ctl('departure', sentence(cs, `climb and maintain ${altitudeWords(alt)}`)), pilotLine(sentence(`Up to ${altitudeWords(alt)}`, cs), key)], 5);
      }
      case 'descending': {
        if (freq !== 'norcal') return null;
        const alt = Math.max(3000, Math.floor((a.y / FT - 2000) / 1000) * 1000);
        return ex([ctl('approach', sentence(cs, `descend and maintain ${altitudeWords(alt)}`)), pilotLine(sentence(`Down to ${altitudeWords(alt)}`, cs), key)], 5);
      }
      case 'cruise': {
        if (freq !== 'norcal') return null;
        const hdg = Math.round(((a.heading ?? 0) + pick([-20, -10, 10, 20])) / 10) * 10;
        return ex([ctl('approach', sentence(cs, `turn ${hdg > (a.heading ?? 0) ? 'right' : 'left'} heading ${headingWords(hdg)}`, 'vectors for spacing')), pilotLine(sentence(`Heading ${headingWords(hdg)}`, cs), key)], 5);
      }
      case 'taxi':
        if (freq !== 'tower' && freq !== 'ground') return null;
        return ex([ctl('ground', sentence(cs, `${fac.ground}, runway ${rwy}`, 'taxi via Alpha')), pilotLine(sentence(`Runway ${rwy} via Alpha`, cs), key)], 5);
      default:
        return null;
    }
  }

  /**
   * @param {{x:number, z:number, altFt:number, aglFt:number, vsFpm:number, iasKt:number, gsKt:number,
   *          heading:number, track:number, onGround:boolean, crashed:boolean, groundType?:string}} p player
   * @param {{x:number,y:number,z:number,heading:number,type?:string,callsign?:string}[]} traffic AI aircraft
   * @param {number} dt
   * @param {{visible?: (a) => boolean, busy?: boolean}} [opts]
   * @returns {{kind:string, priority:number, lines:{role:string, text:string, voiceKey:string}[]}[]}
   */
  function update(p, traffic, dt, opts = {}) {
    st.t += dt;
    const out = [];
    trackTraffic(traffic ?? [], dt);
    if (p.crashed) {
      st.silent = true;
      return out;
    }
    const say = (e) => {
      out.push(e);
      st.lastPlayerMsg = st.t;
      st.contacted = true;
    };
    // initial contact after a spawn
    if (st.initDue != null && st.t >= st.initDue) {
      st.initDue = null;
      say(initialMessage(p));
      return out;
    }
    if (st.initDue != null) return out;

    // take-off → hand-off to departure → radar contact
    if (st.wasOnGround && !p.onGround && p.aglFt > 30) {
      st.airborneAt = st.t;
      st.landedAt = null;
      st.taxiGiven = false;
      st.clearedToLand = false;
    }
    if (p.onGround && !st.wasOnGround) st.landedAt = st.t;
    st.wasOnGround = p.onGround;
    if (st.airborneAt != null && !st.handedOff && !p.onGround && (p.aglFt > 800 || (st.t - st.airborneAt > 30 && p.aglFt > 300))) {
      st.handedOff = true;
      st.departureAt = st.t;
      const fac = airportOf(st.runway);
      say(ex([ctl('tower', sentence(csShort(), `contact ${NORCAL.departure}, ${frequencyWords(NORCAL.depFreq)}`, 'good day')), pilotLine(sentence(`Over to departure, ${st.cs.pilot}`, 'good day'), 'player')]));
      void fac;
      return out;
    }
    if (st.departureAt != null && st.t - st.departureAt > 9 && !p.onGround) {
      st.departureAt = null;
      const alt = st.type === 'turbofan' ? 10000 : st.type === 'fighter' ? 15000 : 3500;
      const instr = st.type === 'piston' ? `climb and maintain VFR at or below ${altitudeWords(alt)}` : `climb and maintain ${altitudeWords(alt)}`;
      say(ex([ctl('departure', sentence(st.cs.spoken, `${NORCAL.departure}, radar contact`, instr)), pilotLine(sentence(st.type === 'piston' ? `At or below ${altitudeWords(alt)}` : `Climb and maintain ${altitudeWords(alt)}`, st.cs.pilot), 'player')]));
      return out;
    }
    // landing clearance when the player sets up on a final by themselves
    if (!p.onGround && !st.clearedToLand && st.t - st.lastPlayerMsg > 8) {
      const fin = nearestFinal(p);
      if (fin && (p.vsFpm < -200 || p.gearDown)) {
        st.clearedToLand = true;
        st.runway = fin.rw;
        const fac = airportOf(fin.rw);
        const rwy = runwayWords(fin.rw.id);
        say(ex([ctl('tower', sentence(csShort(), fac.tower, `runway ${rwy}`, 'cleared to land', windWords(st.wind))), pilotLine(sentence(`Cleared to land ${rwy}`, st.cs.pilot), 'player')]));
        return out;
      }
    }
    // after landing: exit + contact ground
    if (p.onGround && st.landedAt != null && !st.taxiGiven && st.t - st.landedAt > 2 && p.gsKt < 70 && /runway/.test(p.groundType ?? 'runway')) {
      st.taxiGiven = true;
      const fac = airportOf(st.runway);
      const side = pick(['left', 'right']);
      say(ex([ctl('tower', sentence(csShort(), `turn ${side} at the next taxiway`, `contact ground, ${frequencyWords(fac.groundFreq)}`)), pilotLine(sentence(`${side === 'left' ? 'Left' : 'Right'} next taxiway, over to ground`, st.cs.pilot), 'player')]));
      return out;
    }
    if (opts.busy) return out;

    // traffic advisories for the player
    if (!p.onGround && st.t >= st.nextTraffic && st.t - st.lastPlayerMsg > 10) {
      for (const a of traffic ?? []) {
        const id = a.callsign ?? a.id;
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
        const facRole = p.aglFt < 2500 && Math.hypot(p.x, p.z) < 8 * NM ? 'tower' : 'approach';
        say(ex([
          ctl(facRole, sentence(csShort(), `traffic, ${clock === 1 ? 'one' : clockWords(clock)} o'clock, ${milesWords(dist / NM)}, ${directionWords(a.heading ?? 0)}, ${typeWords(a.type)}, ${altitudeWords(alt)}`)),
          pilotLine(sentence(rand() < 0.5 ? 'Looking for the traffic' : 'Traffic in sight', st.cs.pilot), 'player'),
        ], 8, 'traffic'));
        return out;
      }
    }

    // background chatter about visible AI traffic, on the frequency the player is on
    if (st.t >= st.nextChatter && st.t - st.lastPlayerMsg > 8) {
      st.nextChatter = st.t + 22 + rand() * 26;
      const nearSfo = Math.hypot(p.x, p.z) < 10 * NM && p.altFt < 4000;
      const oak = latLonToLocal(37.7213, -122.2208);
      const nearOak = Math.hypot(p.x - oak.x, p.z - oak.z) < 6 * NM && p.altFt < 3000;
      const freq = p.onGround && !st.handedOff ? 'tower' : nearSfo || nearOak ? 'tower' : 'norcal';
      const cands = [];
      for (const a of traffic ?? []) {
        const id = a.callsign ?? a.id;
        if (id == null) continue;
        if (opts.visible && !opts.visible(a)) continue;
        if (st.t - (st.chatterSaid.get(id) ?? -1e9) < 120) continue;
        const tr = st.tracks.get(id);
        const cls = classifyTraffic({ ...a, vy: tr?.vy ?? 0, recentlyAirborne: tr && st.t - tr.airborneSeen < 60 }, st.runways);
        if (freq === 'tower' && cls.runway && airportOf(cls.runway) !== (nearOak ? FACILITIES.OAK : FACILITIES.SFO) && cls.phase !== 'final') continue;
        const e = chatterFor(a, cls, freq);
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

  return { update, reset, state: st };
}

function clockWords(c) {
  return ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][c];
}

export { KT };
