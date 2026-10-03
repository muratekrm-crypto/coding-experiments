// Cockpit warnings (annunciator logic). Pure functions + a small latch for hysteresis so warnings
// don't flicker; the HUD renders the active list. Annunciations stay English (aviation convention).
import { FPM, FT, KT } from '../core/geo.js';

/** id -> { text, level 'warning' (red) | 'caution' (amber), priority (lower = more important) } */
export const WARNINGS = Object.freeze({
  pullUp: { text: 'PULL UP', level: 'warning', priority: 0 },
  stall: { text: 'STALL', level: 'warning', priority: 1 },
  overspeed: { text: 'OVERSPEED', level: 'warning', priority: 2 },
  gear: { text: 'GEAR', level: 'warning', priority: 3 },
  terrain: { text: 'TERRAIN', level: 'caution', priority: 4 },
  sinkRate: { text: 'SINK RATE', level: 'caution', priority: 5 },
  bankAngle: { text: 'BANK ANGLE', level: 'caution', priority: 6 },
});

/** Bank-angle alert threshold for an aircraft config (deg) or null for none (aerobatic jets). */
export function bankLimitFor(config) {
  if (!config) return 60;
  if (Number.isFinite(config.bankAngleWarnDeg)) return config.bankAngleWarnDeg;
  if (config.id === 'fa18' || config.aerobatic) return null;
  if (config.engine === 'jet' && (config.engineCount ?? 1) >= 2) return 35;
  return 60;
}

/**
 * Raw (un-latched) evaluation.
 * @param {object} w inputs (all optional): onGround, crashed, stallWarning, iasKt, vneKt, vrefKt, rollDeg,
 *   bankLimitDeg, retractableGear, gearPosition 0..1, aglFt, vsFpm, throttle,
 *   impactTime (s to predicted terrain/water impact, Infinity if none), impactSuppressed (landing config)
 * @returns {string[]} ids sorted by priority
 */
export function evaluateWarnings(w) {
  const out = [];
  if (!w || w.crashed) return out;
  const air = !w.onGround;
  const agl = w.aglFt ?? Infinity;
  const vs = w.vsFpm ?? 0;
  const sink = -vs;
  if (air && w.stallWarning) out.push('stall');
  if (w.vneKt > 0 && w.iasKt > w.vneKt) out.push('overspeed');
  if (air && w.bankLimitDeg && agl > 30 && Math.abs(w.rollDeg ?? 0) > w.bankLimitDeg) out.push('bankAngle');
  if (air && w.retractableGear && (w.gearPosition ?? 1) < 0.99 && agl < 800) {
    const slowKt = w.vrefKt ? w.vrefKt * 1.4 : 190;
    if ((w.iasKt ?? 0) < slowKt && (vs < -400 || (w.throttle ?? 1) < 0.25)) out.push('gear');
  }
  let pullUp = false;
  if (air && agl < 2500) {
    if (sink > 1600 + 2.0 * agl) pullUp = true;
    else if (sink > 1000 + 1.6 * agl) out.push('sinkRate');
  }
  if (air && !w.impactSuppressed && Number.isFinite(w.impactTime)) {
    if (w.impactTime <= 10) pullUp = true;
    else if (w.impactTime <= 22) out.push('terrain');
  }
  if (pullUp) {
    out.push('pullUp');
    const i = out.indexOf('terrain');
    if (i >= 0) out.splice(i, 1);
    const j = out.indexOf('sinkRate');
    if (j >= 0) out.splice(j, 1);
  }
  return out.sort((a, b) => WARNINGS[a].priority - WARNINGS[b].priority);
}

/**
 * Latch: a warning stays on for at least `hold` seconds after its condition clears.
 * update(ids, dt) -> sorted active ids.
 */
export function createWarningLatch(hold = 1.2) {
  const timers = new Map();
  return {
    update(ids, dt) {
      for (const [id, t] of timers) {
        const left = t - dt;
        if (left <= 0) timers.delete(id);
        else timers.set(id, left);
      }
      for (const id of ids) timers.set(id, hold);
      const active = [...timers.keys()];
      // PULL UP supersedes the TERRAIN caution
      if (timers.has('pullUp')) {
        const i = active.indexOf('terrain');
        if (i >= 0) active.splice(i, 1);
      }
      return active.sort((a, b) => WARNINGS[a].priority - WARNINGS[b].priority);
    },
    reset() {
      timers.clear();
    },
  };
}

const PROBE_TIMES = [1, 2, 3, 4.5, 6, 8, 10, 12.5, 15, 18, 22, 26];
const _g = { height: 0, type: 'ground', friction: 0.8 };

/**
 * Predictive terrain/water look-ahead along the current velocity (straight line).
 * @param {{groundAt(x,z,out):{height,type}}} world
 * @returns {{time:number, type:string, x:number, z:number} | null}
 */
export function predictImpact(world, px, py, pz, vx, vy, vz, gearHeight = 1.5, margin = 8) {
  if (!world?.groundAt) return null;
  const sp = Math.hypot(vx, vy, vz);
  if (sp < 15) return null;
  let prevT = 0;
  let prevClear = null;
  for (const t of PROBE_TIMES) {
    const x = px + vx * t;
    const z = pz + vz * t;
    const y = py + vy * t - gearHeight;
    const g = world.groundAt(x, z, _g);
    const clear = y - (g.height + margin);
    if (clear < 0) {
      // linear refinement inside the step
      const f = prevClear != null && prevClear > 0 ? prevClear / (prevClear - clear) : 1;
      return { time: prevT + (t - prevT) * f, type: g.type, x, z };
    }
    prevT = t;
    prevClear = clear;
  }
  return null;
}

/** Collects warning inputs from a flight state + config (SI → kt/ft/fpm). */
export function warningInputs(state, config, extra = {}) {
  const vs = config?.vSpeeds ?? {};
  return {
    onGround: !!state.onGround,
    crashed: !!state.crashed,
    stallWarning: !!(state.stallWarning ?? state.stall),
    iasKt: (state.ias ?? 0) / KT,
    vneKt: vs.vne ?? 0,
    vrefKt: vs.vref ?? 0,
    rollDeg: state.roll ?? 0,
    bankLimitDeg: bankLimitFor(config),
    retractableGear: !!config?.retractableGear,
    gearPosition: state.gearPosition ?? (state.gearDown ? 1 : 0),
    aglFt: (state.altitudeAGL ?? 0) / FT,
    vsFpm: (state.verticalSpeed ?? 0) / FPM,
    throttle: state.throttle ?? 1,
    impactTime: Infinity,
    impactSuppressed: false,
    ...extra,
  };
}
