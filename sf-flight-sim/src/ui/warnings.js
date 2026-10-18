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

const IDS = Object.freeze(Object.keys(WARNINGS));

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
 * @param {string[]} [out] reused output array (cleared first; no allocation per frame)
 * @returns {string[]} ids in priority order (WARNINGS[id].priority, most important first)
 */
export function evaluateWarnings(w, out = []) {
  out.length = 0;
  if (!w || w.crashed) return out;
  const air = !w.onGround;
  const agl = w.aglFt ?? Infinity;
  const vs = w.vsFpm ?? 0;
  const sink = -vs;
  const stall = air && !!w.stallWarning;
  const overspeed = w.vneKt > 0 && w.iasKt > w.vneKt;
  const bank = air && !!w.bankLimitDeg && agl > 30 && Math.abs(w.rollDeg ?? 0) > w.bankLimitDeg;
  let gear = false;
  if (air && w.retractableGear && (w.gearPosition ?? 1) < 0.99 && agl < 800) {
    const slowKt = w.vrefKt ? w.vrefKt * 1.4 : 190;
    gear = (w.iasKt ?? 0) < slowKt && (vs < -400 || (w.throttle ?? 1) < 0.25);
  }
  let pullUp = false;
  let sinkRate = false;
  if (air && agl < 2500) {
    if (sink > 1600 + 2.0 * agl) pullUp = true;
    else if (sink > 1000 + 1.6 * agl) sinkRate = true;
  }
  let terrain = false;
  if (air && !w.impactSuppressed && Number.isFinite(w.impactTime)) {
    if (w.impactTime <= 10) pullUp = true;
    else if (w.impactTime <= 22) terrain = true;
  }
  // pushed in priority order (WARNINGS) — no sort, no temporary arrays; PULL UP supersedes the
  // TERRAIN and SINK RATE cautions
  if (pullUp) out.push('pullUp');
  if (stall) out.push('stall');
  if (overspeed) out.push('overspeed');
  if (gear) out.push('gear');
  if (terrain && !pullUp) out.push('terrain');
  if (sinkRate && !pullUp) out.push('sinkRate');
  if (bank) out.push('bankAngle');
  return out;
}

/**
 * Latch: a warning stays on for at least `hold` seconds after its condition clears.
 * update(ids, dt) -> sorted active ids.
 */
export function createWarningLatch(hold = 1.2) {
  // fixed per-id timers + one reused output array: no allocation per frame
  const timers = Object.fromEntries(IDS.map((id) => [id, 0]));
  const active = [];
  return {
    /** @returns {string[]} the latch's own array (valid until the next update) */
    update(ids, dt) {
      for (let i = 0; i < IDS.length; i++) {
        const id = IDS[i];
        if (timers[id] > 0) timers[id] = Math.max(0, timers[id] - dt);
      }
      for (let i = 0; i < ids.length; i++) if (ids[i] in timers) timers[ids[i]] = hold;
      active.length = 0;
      // IDS is in declaration order == priority order
      for (let i = 0; i < IDS.length; i++) {
        const id = IDS[i];
        if (timers[id] <= 0) continue;
        // PULL UP supersedes the TERRAIN caution
        if (id === 'terrain' && timers.pullUp > 0) continue;
        active.push(id);
      }
      return active;
    },
    reset() {
      for (let i = 0; i < IDS.length; i++) timers[IDS[i]] = 0;
      active.length = 0;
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

/**
 * Collects warning inputs from a flight state + config (SI → kt/ft/fpm).
 * @param {object} [extra] overrides (e.g. impactTime, impactSuppressed)
 * @param {object} [out] reused output object (no allocation per frame)
 */
export function warningInputs(state, config, extra = null, out = {}) {
  const vs = config?.vSpeeds;
  out.onGround = !!state.onGround;
  out.crashed = !!state.crashed;
  out.stallWarning = !!(state.stallWarning ?? state.stall);
  out.iasKt = (state.ias ?? 0) / KT;
  out.vneKt = vs?.vne ?? 0;
  out.vrefKt = vs?.vref ?? 0;
  out.rollDeg = state.roll ?? 0;
  out.bankLimitDeg = bankLimitFor(config);
  out.retractableGear = !!config?.retractableGear;
  out.gearPosition = state.gearPosition ?? (state.gearDown ? 1 : 0);
  out.aglFt = (state.altitudeAGL ?? 0) / FT;
  out.vsFpm = (state.verticalSpeed ?? 0) / FPM;
  out.throttle = state.throttle ?? 1;
  out.impactTime = Infinity;
  out.impactSuppressed = false;
  if (extra) for (const k in extra) out[k] = extra[k];
  return out;
}
