// GPWS / EGPWS logic (pure): radio-altitude callouts on approach (1000, 500, minimums, 100,
// 50 … 10 — and NO "retard": that is an Airbus callout, the 737 never says it), Mode 1 sink rate /
// pull up, Mode 2 terrain closure, Mode 3 don't sink, Mode 4 too low gear, bank angle, and the
// look-ahead terrain alert (the look-ahead geometry is computed by the caller).
//
// Altitude callouts are made in the landing configuration (gear down) only.
// Profiles: 'airliner' (737: full Boeing set), 'fighter' (Hornet: altitude callouts with the
// gear down, "Altitude, altitude" low-altitude warning and GCAS-style "Pull up"), 'none' (C172).

export const PRIORITY = Object.freeze({
  pullUp: 100,
  terrain: 90,
  sinkRate: 80,
  tooLowGear: 70,
  dontSink: 60,
  bankAngle: 50,
  minimums: 42,
  altitude: 40,
  callout: 30,
});

export const MINIMUMS_FT = 200;

/** Approach callouts, highest first. word = what is spoken. */
export const CALLOUTS = Object.freeze([
  { ft: 1000, word: 'One thousand', low: false },
  { ft: 500, word: 'Five hundred', low: false },
  { ft: MINIMUMS_FT, word: 'Minimums', low: false, minimums: true },
  { ft: 100, word: 'One hundred', low: true },
  { ft: 50, word: 'Fifty', low: true },
  { ft: 40, word: 'Forty', low: true },
  { ft: 30, word: 'Thirty', low: true },
  { ft: 20, word: 'Twenty', low: true },
  { ft: 10, word: 'Ten', low: true },
]);

const hysteresis = (ft) => (ft >= 500 ? 100 : ft >= 100 ? 40 : 8);

/** Mode 1 envelopes (descent rate fpm vs radio altitude ft), linear approximations. */
export function sinkRateLimit(aglFt) {
  return 964 + Math.max(0, aglFt - 10) * (4043 / 2440);
}
export function pullUpLimit(aglFt) {
  return 1710 + Math.max(0, aglFt - 10) * (5415 / 2440);
}
/** Mode 2A terrain closure-rate envelope (fpm vs ft). */
export function closureLimit(aglFt) {
  return 2038 + Math.max(0, aglFt - 30) * (3696 / 1620);
}

/**
 * @param {'airliner'|'fighter'|'none'} profile
 */
export function createGpws(profile = 'airliner') {
  const s = {
    t: 0,
    init: false,
    prevAgl: 0,
    armed: CALLOUTS.map(() => false),
    last: {}, // kind -> time of last announcement
    closure: 0,
    airborneFor: 0,
    takeoff: null, // { maxAgl, t } while in the take-off phase
    bankStage: 0,
  };

  const ready = (kind, every) => s.t - (s.last[kind] ?? -1e9) >= every;
  const mark = (kind) => (s.last[kind] = s.t);
  // reused per call (no per-frame allocation): the caller consumes the messages immediately
  const out = [];
  let warned = false;
  /** Issues at most one warning per frame (the first, i.e. most important, that is due). */
  const warn = (kind, text, every, priority, whoop) => {
    if (warned || !ready(kind, every)) return;
    warned = true;
    mark(kind);
    out.push(whoop ? { text, kind, priority, whoop: true } : { text, kind, priority });
  };

  /**
   * @param {{aglFt:number, vsFpm:number, gearDown:boolean, onGround:boolean, rollDeg:number,
   *          iasKt:number, crashed?:boolean, flapsLanding?:boolean, nearRunway?:boolean,
   *          terrainAhead?: null | {seconds:number}}} inp
   * @param {number} dt
   * @returns {{text:string, kind:string, priority:number, whoop?:boolean}[]}
   */
  function update(inp, dt) {
    out.length = 0;
    warned = false;
    s.t += dt;
    const agl = Math.max(0, inp.aglFt);
    if (!s.init) {
      s.init = true;
      s.prevAgl = agl;
      s.armed = CALLOUTS.map((c) => agl > c.ft + hysteresis(c.ft));
      s.airborneFor = inp.onGround ? 0 : 10;
    }
    if (dt > 0) s.closure += ((-(agl - s.prevAgl) / dt) * 60 - s.closure) * Math.min(1, dt / 0.6);
    if (profile === 'none' || inp.crashed) {
      s.prevAgl = agl;
      return out;
    }
    if (inp.onGround) {
      s.airborneFor = 0;
      s.takeoff = { maxAgl: 0, t: 0 };
      s.prevAgl = agl;
      s.bankStage = 0;
      for (let i = 0; i < CALLOUTS.length; i++) s.armed[i] = false;
      return out;
    }
    s.airborneFor += dt;
    const descending = inp.vsFpm < -60 || agl < s.prevAgl - 0.01;
    const sink = -inp.vsFpm;
    const fighter = profile === 'fighter';

    // --- warnings (highest priority first; only the most important one per frame) ---
    if (s.airborneFor > 2) {
      // look-ahead terrain (EGPWS) / fighter GCAS
      const ahead = inp.terrainAhead;
      if (ahead && ahead.seconds <= (fighter ? 10 : 30)) warn('pullUp', fighter ? 'Pull up. Pull up.' : 'Terrain ahead. Pull up.', 3.5, PRIORITY.pullUp, !fighter);
      // Mode 1: excessive descent rate
      if (agl > 10 && agl < 2450) {
        if (sink > pullUpLimit(agl)) warn('pullUp', 'Pull up', fighter ? 2.5 : 2.2, PRIORITY.pullUp, !fighter);
        else if (!fighter && sink > sinkRateLimit(agl)) warn('sinkRate', 'Sink rate. Sink rate.', 3.5, PRIORITY.sinkRate);
      }
      // Mode 2A: terrain closure (gear up, not landing)
      if (!fighter && !inp.gearDown && agl > 30 && agl < 1650 && s.closure > closureLimit(agl)) {
        if (ready('terrain', 6)) warn('terrain', 'Terrain. Terrain.', 6, PRIORITY.terrain);
        else warn('pullUp', 'Pull up', 2.2, PRIORITY.pullUp, true);
      }
      if (!fighter && ahead && ahead.seconds <= 60 && ahead.seconds > 30) warn('cautionTerrain', 'Caution, terrain. Caution, terrain.', 8, PRIORITY.terrain);
      // Mode 3: don't sink (altitude loss after take-off)
      if (!fighter && s.takeoff) {
        s.takeoff.t += dt;
        s.takeoff.maxAgl = Math.max(s.takeoff.maxAgl, agl);
        const loss = s.takeoff.maxAgl - agl;
        if (agl > 1500 || s.takeoff.t > 150) s.takeoff = null;
        else if (agl > 50 && loss > Math.max(30, 0.1 * s.takeoff.maxAgl) && descending) warn('dontSink', "Don't sink. Don't sink.", 4, PRIORITY.dontSink);
      }
      // Mode 4A: too low, gear (approach without the gear)
      if (!fighter && !s.takeoff && !inp.gearDown && agl < 500 && agl > 30 && inp.iasKt < 190 && descending) warn('tooLowGear', 'Too low. Gear.', 5, PRIORITY.tooLowGear);
      // bank angle (airliner): 35°, then again at 40° and 45°
      if (!fighter) {
        const r = Math.abs(inp.rollDeg);
        const stage = r > 45 ? 3 : r > 40 ? 2 : r > 35 ? 1 : 0;
        if (agl > 30 && stage > 0 && (stage > s.bankStage || ready('bankAngle', 6))) {
          if (!warned) {
            s.bankStage = Math.max(s.bankStage, stage);
            warn('bankAngle', 'Bank angle. Bank angle.', 0, PRIORITY.bankAngle);
          }
        }
        if (r < 30) s.bankStage = 0;
      }
      // fighter low-altitude warning
      if (fighter && !inp.gearDown && agl < 300 && s.prevAgl >= 300 && descending) warn('altitude', 'Altitude. Altitude.', 12, PRIORITY.altitude);
    }

    // --- approach altitude callouts ---
    let fire = -1;
    for (let i = 0; i < CALLOUTS.length; i++) {
      const c = CALLOUTS[i];
      if (agl > c.ft + hysteresis(c.ft)) s.armed[i] = true;
      // only in the landing configuration (gear down): no "five hundred" while sightseeing low over the Bay
      const eligible = !!inp.gearDown;
      if (s.armed[i] && agl <= c.ft && s.prevAgl > c.ft && descending) {
        s.armed[i] = false;
        if (eligible && s.airborneFor > 3) fire = i; // keep the lowest one crossed this frame
      }
    }
    if (fire >= 0 && !warned) {
      const c = CALLOUTS[fire];
      out.push({ text: c.word, kind: c.minimums ? 'minimums' : 'callout', priority: c.minimums ? PRIORITY.minimums : PRIORITY.callout, ft: c.ft });
    }
    s.prevAgl = agl;
    return out;
  }

  return { update, state: s, profile };
}

/** GPWS profile for an engine type ('piston' | 'turbofan' | 'fighter'). */
export function gpwsProfileFor(type) {
  return type === 'turbofan' ? 'airliner' : type === 'fighter' ? 'fighter' : 'none';
}
