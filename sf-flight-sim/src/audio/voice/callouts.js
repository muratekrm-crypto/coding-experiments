// GPWS / radio-altimeter callouts (pure logic, no audio): decides WHAT to say and WHEN from a
// small input snapshot; the speech queue decides how. Modelled on Boeing-style EGPWS:
//   altitude callouts  1000, 500, "minimums" (200), 100, 50, 40, 30, 20, 10 — when descending
//                      through them in landing configuration (gear down); a callout re-arms
//                      once the aircraft is back above threshold + margin (bounces, go-arounds)
//   "retard"           (737, as requested) from 20 ft while the thrust levers are not at idle
//   "pull up"          predicted terrain/obstacle impact within a few seconds, or an excessive
//                      sink rate for the height (mode 1); repeats while the condition persists
//   "terrain, terrain" / "obstacle, obstacle"  impact predicted further out (caution)
//   "sink rate", "too low, gear", "bank angle, bank angle"
// Everything is inhibited on the ground. Warnings suppress the routine altitude callouts.

/** @typedef {{id:string, text:string, priority:number, interrupt:boolean, maxDelay:number, supersede?:boolean}} Callout */

const BOEING_ALTITUDES = [
  [1000, 'one thousand'],
  [500, 'five hundred'],
  [200, 'minimums'],
  [100, 'one hundred'],
  [50, 'fifty'],
  [40, 'forty'],
  [30, 'thirty'],
  [20, 'twenty'],
  [10, 'ten'],
];

export const GPWS_PROFILES = {
  boeing: {
    altitudes: BOEING_ALTITUDES,
    retard: true,
    bankAngle: 35,
    sinkRate: true,
    tooLowGear: true,
    cautionTti: 12,
    pullUpTti: 6.5,
  },
  // Fighter ("Betty"): fewer, terser callouts; no bank-angle or sink-rate nagging during aerobatics.
  betty: {
    altitudes: BOEING_ALTITUDES.filter(([ft]) => ft !== 200 && ft !== 40 && ft !== 20),
    retard: false,
    bankAngle: null,
    sinkRate: false,
    tooLowGear: false,
    cautionTti: null,
    pullUpTti: 4.5,
  },
};

/** Priorities shared with the ATC director (higher wins, may interrupt). */
export const PRIORITY = { chatter: 0, atc: 1, altitude: 2, bank: 2.5, sink: 3, gear: 3.5, terrain: 4, pullUp: 5 };

/** Mode-1 sink-rate envelope (fpm) for a radio height (ft). */
export const sinkRateLimit = (raFt) => 1000 + 1.6 * raFt;

const rearmMargin = (ft) => ft * 0.12 + 12;

/**
 * @param {'boeing'|'betty'|null} kind
 */
export function createCallouts(kind) {
  const prof = GPWS_PROFILES[kind] ?? null;
  const armed = new Map();
  const last = {};
  let lastRa = null;
  let bankArmed = true;

  const every = (id, t, interval) => {
    if (last[id] !== undefined && t - last[id] < interval) return false;
    last[id] = t;
    return true;
  };

  const api = {
    profile: prof,
    /** True while a GPWS warning is being annunciated (ATC chatter should stay quiet). */
    warningActive: false,

    /** Re-arms callouts for a new flight at radio height raFt (only thresholds below it). */
    reset(raFt = 0) {
      armed.clear();
      if (prof) for (const [ft] of prof.altitudes) armed.set(ft, raFt > ft + rearmMargin(ft));
      for (const k of Object.keys(last)) delete last[k];
      lastRa = raFt;
      bankArmed = true;
      api.warningActive = false;
    },

    /**
     * @param {{ra:number, vsFpm:number, onGround:boolean, gearDown:boolean, throttle:number,
     *          iasKt:number, roll:number, tti:number, ttiKind:string|null, crashed:boolean,
     *          landingConfig:boolean}} s
     * @param {number} t seconds (monotonic)
     * @returns {Callout[]}
     */
    update(s, t) {
      const out = [];
      if (!prof || s.crashed) return out;
      const ra = Math.max(0, s.ra);
      for (const [ft] of prof.altitudes) if (!armed.get(ft) && ra > ft + rearmMargin(ft)) armed.set(ft, true);
      if (s.onGround) {
        for (const [ft] of prof.altitudes) if (ra <= ft) armed.set(ft, false);
        lastRa = ra;
        api.warningActive = false;
        return out;
      }
      const descending = s.vsFpm < -60;

      // --- warnings (highest first) ----------------------------------------------------------
      const sinkLimit = sinkRateLimit(ra);
      const mode1 = prof.sinkRate && ra > 50 && ra < 2450 && -s.vsFpm > sinkLimit;
      const mode1PullUp = mode1 && -s.vsFpm > 1.4 * sinkLimit;
      const pullUp = s.tti < prof.pullUpTti || mode1PullUp;
      const caution = !pullUp && prof.cautionTti !== null && s.tti < prof.cautionTti;
      let warning = false;
      if (pullUp) {
        warning = true;
        if (every('pullUp', t, 1.6)) out.push(item('pullUp', 'pull up', PRIORITY.pullUp, 0.8));
      } else if (caution) {
        warning = true;
        const text = s.ttiKind === 'obstacle' ? 'obstacle, obstacle' : 'terrain, terrain';
        if (every('terrain', t, 3.2)) out.push(item('terrain', text, PRIORITY.terrain, 1.0));
      } else if (prof.tooLowGear && ra > 30 && ra < 500 && !s.gearDown && s.vsFpm < -250 && s.iasKt < 190) {
        warning = true;
        if (every('gear', t, 3.2)) out.push(item('gear', 'too low, gear', PRIORITY.gear, 1.0));
      } else if (mode1) {
        warning = true;
        if (every('sink', t, 2.6)) out.push(item('sink', 'sink rate', PRIORITY.sink, 1.0));
      }
      if (prof.bankAngle) {
        // first exceedance speaks at once, then every 4 s while the bank stays excessive;
        // re-arms once the wings come back within 5° of the limit
        const bank = Math.abs(s.roll);
        if (bank < prof.bankAngle - 5) bankArmed = true;
        if (ra > 30 && bank > prof.bankAngle && (bankArmed || t - (last.bank ?? -Infinity) >= 4)) {
          bankArmed = false;
          last.bank = t;
          if (!warning) out.push(item('bank', 'bank angle, bank angle', PRIORITY.bank, 1.0));
        }
      }
      api.warningActive = warning;

      // --- altitude callouts -----------------------------------------------------------------
      let crossed = null;
      if (s.gearDown && descending && lastRa !== null) {
        for (const [ft, text] of prof.altitudes) {
          if (armed.get(ft) && lastRa > ft && ra <= ft) {
            armed.set(ft, false);
            crossed = [ft, text]; // keep the lowest one crossed this update
          }
        }
      }
      const retardDue = prof.retard && s.gearDown && ra <= 21 && descending && s.throttle > 0.12;
      if (!warning) {
        if (retardDue) {
          if (every('retard', t, 1.3)) out.push({ ...item('retard', 'retard', PRIORITY.altitude, 0.5), supersede: true });
        } else if (crossed) {
          out.push({ ...item(`alt${crossed[0]}`, crossed[1], PRIORITY.altitude, 0.6), supersede: true });
        }
      }
      lastRa = ra;
      return out;
    },
  };
  api.reset(0);
  return api;
}

function item(id, text, priority, maxDelay) {
  return { id, text, priority, interrupt: true, maxDelay };
}

/**
 * Builds the callout input from a mapping snapshot (readState output) and a terrain probe.
 * ra is radio height in feet (gear-bottom AGL), vs in fpm.
 */
export function calloutInput(s, probe, out = {}) {
  out.ra = s.agl / 0.3048;
  out.vsFpm = s.vs / 0.00508;
  out.onGround = s.onGround;
  out.gearDown = s.gearPosition > 0.95;
  out.throttle = s.throttle;
  out.iasKt = s.ias / 0.514444;
  out.roll = s.roll;
  out.tti = probe?.tti ?? Infinity;
  out.ttiKind = probe?.kind ?? null;
  out.crashed = s.crashed;
  return out;
}
