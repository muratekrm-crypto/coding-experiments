// Cockpit warning logic shared by the HUD and the audio system (pure).
import { FT, KT } from '../core/geo.js';
import { MPS_TO_FPM } from './units.js';

/**
 * GPWS mode-1 style excessive sink-rate envelope (simplified, forgiving for normal approaches).
 * @returns 0 = none, 1 = SINK RATE (caution), 2 = PULL UP (warning)
 */
export function sinkRateLevel(aglFt, descentFpm) {
  if (aglFt <= 30 || aglFt > 2500 || descentFpm <= 0) return 0;
  if (descentFpm > 1700 + 2.2 * aglFt) return 2;
  if (descentFpm > 1000 + 1.6 * aglFt) return 1;
  return 0;
}

/**
 * Forward-looking terrain alert. Probes the ground along the current velocity vector.
 * Only terrain that rises well above the ground under the aircraft counts, so a normal descent
 * onto a runway (or the bay) never triggers it.
 * @param {(x:number, z:number) => number} heightAt  terrain height (m MSL)
 * @returns 0 none, 1 TERRAIN (caution, ~20-40 s), 2 PULL UP (< ~20 s)
 */
export function terrainAheadLevel(heightAt, pos, vel, groundHere = 0) {
  const gs = Math.hypot(vel.x, vel.z);
  if (!heightAt || gs < 25) return 0;
  let level = 0;
  const times = [4, 8, 12, 16, 20, 26, 32, 40];
  for (const t of times) {
    const x = pos.x + vel.x * t;
    const z = pos.z + vel.z * t;
    // assume the pilot levels off at worst: use min(current alt, projected alt)
    const y = Math.min(pos.y, pos.y + vel.y * t);
    const th = heightAt(x, z);
    if (!Number.isFinite(th)) continue;
    const rising = th > groundHere + 45; // at least ~150 ft higher than the ground below us
    if (!rising) continue;
    const clearance = y - th;
    if (clearance < 30) {
      level = Math.max(level, t <= 20 ? 2 : 1);
      if (level === 2) break;
    } else if (clearance < 90 && t <= 26) {
      level = Math.max(level, 1);
    }
  }
  return level;
}

const kt = (mps) => mps / KT;

/**
 * Stall speed (knots) for the current flap extension. Config convention (flight agent):
 * vSpeeds.stall = Vs0 (full flaps), vSpeeds.stallClean = Vs1 (flaps up).
 */
export function stallSpeedKt(vs, flaps = 0) {
  if (!vs) return null;
  const full = vs.stall ?? vs.vs0 ?? vs.vs ?? null;
  const clean = vs.stallClean ?? vs.vs1 ?? null;
  if (full == null) return clean;
  if (clean == null) return full;
  const f = Math.max(0, Math.min(1, flaps));
  return clean + (full - clean) * f;
}

/** Flap limit speed (knots) for the current detent, or null. vfe may be a number or per-detent array. */
export function flapLimitKt(vs, detent = 0) {
  const vfe = vs?.vfe;
  if (!detent || vfe == null) return null;
  if (Array.isArray(vfe)) return vfe[Math.min(detent, vfe.length - 1)] ?? null;
  return vfe;
}

/** Critical angle of attack (deg) from the config (FBW alpha limit, or the lift curve). */
export function critAoaDeg(cfg) {
  const fbw = cfg?.controls?.fbw?.alphaMax ?? cfg?.fbw?.alphaMax;
  if (typeof fbw === 'number') return fbw > 1.5 ? fbw : (fbw * 180) / Math.PI;
  const a = cfg?.aero;
  if (a?.CLmax && a?.CLa) return (((a.CLmax - (a.CL0 ?? 0)) / a.CLa) * 180) / Math.PI;
  return cfg?.stallAoa ?? 16;
}

/** True when the aircraft has retractable gear (c172 is fixed). */
export function hasRetractableGear(config, id) {
  if (!config) return id !== 'c172';
  if (config.retractableGear === false || config.fixedGear === true || config.gear === 'fixed') return false;
  if (config.retractableGear === true) return true;
  return (config.id ?? id) !== 'c172';
}

/**
 * Computes the active warnings for a flight state.
 * @param {object} s  flight state (see CONTRACTS.md)
 * @param {object} cfg aircraft config (vSpeeds in knots)
 * @param {{terrainLevel?:number}} extra  result of terrainAheadLevel (computed at a lower rate)
 * @returns {{list: {id:string, level:'warning'|'caution'}[], stall:boolean, pullUp:boolean,
 *            terrain:boolean, sinkRate:boolean, overspeed:boolean, gear:boolean, bankAngle:boolean}}
 */
export function computeWarnings(s, cfg = {}, extra = {}) {
  const res = { list: [], stall: false, pullUp: false, terrain: false, sinkRate: false, overspeed: false, gear: false, bankAngle: false };
  if (!s || s.crashed) return res;
  const vs = cfg?.vSpeeds ?? {};
  const ias = kt(s.ias ?? s.airspeed ?? 0);
  const agl = (s.altitudeAGL ?? 1e5) / FT;
  const descentFpm = -(s.verticalSpeed ?? 0) * MPS_TO_FPM;
  const air = !s.onGround;

  // STALL: from the flight model, or 5% above the stall speed when airborne (warning horn margin)
  const vStall = stallSpeedKt(vs, s.flaps ?? 0);
  // the flight model's stallWarning accounts for flaps + load factor; fall back to 5% above Vs
  if (typeof s.stallWarning === 'boolean') res.stall = air && (s.stallWarning || !!s.stall);
  else res.stall = !!s.stall || (air && vStall != null && ias > 20 && ias < vStall * 1.05 && agl > 15);

  // PULL UP / SINK RATE / TERRAIN
  const sink = air ? sinkRateLevel(agl, descentFpm) : 0;
  const terr = air ? extra.terrainLevel ?? 0 : 0;
  res.pullUp = sink === 2 || terr === 2;
  res.sinkRate = sink === 1;
  res.terrain = terr >= 1;

  // OVERSPEED
  const vne = vs.vne ?? vs.vmo ?? vs.vmax ?? null;
  res.overspeed = vne != null && ias > vne;

  // GEAR: retractable gear not down & locked while low, slow and descending (or landing flaps)
  if (air && hasRetractableGear(cfg, s.config?.id)) {
    const gearDownLocked = s.gearDown && (s.gearPosition ?? 1) >= 0.99;
    const slow = ias < (vs.vref ? vs.vref * 1.35 : vStall ? vStall * 1.8 : 160);
    const landingFlaps = (s.flaps ?? 0) > 0.6;
    res.gear = !gearDownLocked && agl < 800 && ((slow && descentFpm > 100) || landingFlaps);
  }

  // BANK ANGLE (airliner only, > 40°)
  res.bankAngle = air && cfg?.engine === 'jet' && (cfg?.id ?? '') !== 'fa18' && Math.abs(s.roll ?? 0) > 40 && agl > 30;

  const L = res.list;
  if (res.pullUp) L.push({ id: 'PULL UP', level: 'warning' });
  if (res.stall) L.push({ id: 'STALL', level: 'warning' });
  if (res.overspeed) L.push({ id: 'OVERSPEED', level: 'warning' });
  if (res.terrain && !res.pullUp) L.push({ id: 'TERRAIN', level: 'caution' });
  if (res.sinkRate) L.push({ id: 'SINK RATE', level: 'caution' });
  if (res.gear) L.push({ id: 'GEAR', level: 'warning' });
  if (res.bankAngle) L.push({ id: 'BANK ANGLE', level: 'caution' });
  return res;
}

/**
 * Stateful helper: evaluates warnings every frame, the (costlier) terrain look-ahead at ~4 Hz.
 * Used by both the HUD and the audio system.
 */
export function createWarningMonitor(ctx) {
  let acc = 1;
  let terrainLevel = 0;
  const pos = { x: 0, y: 0, z: 0 };
  const vel = { x: 0, y: 0, z: 0 };
  const heightAt = (x, z) => {
    const t = ctx.world?.terrain;
    return t?.getHeight ? t.getHeight(x, z) : 0;
  };
  let last = computeWarnings(null);
  return {
    get current() {
      return last;
    },
    update(dt) {
      const a = ctx.aircraft;
      const s = a?.state;
      if (!s) return (last = computeWarnings(null));
      acc += dt;
      if (acc > 0.25) {
        acc = 0;
        terrainLevel = 0;
        if (!s.onGround && s.position && s.velocity && ctx.world?.terrain) {
          pos.x = s.position.x;
          pos.y = s.position.y;
          pos.z = s.position.z;
          vel.x = s.velocity.x;
          vel.y = s.velocity.y;
          vel.z = s.velocity.z;
          const groundHere = s.position.y - (s.altitudeAGL ?? 0);
          try {
            terrainLevel = terrainAheadLevel(heightAt, pos, vel, groundHere);
          } catch {
            terrainLevel = 0;
          }
        }
      }
      last = computeWarnings(s, a.config ?? s.config ?? {}, { terrainLevel });
      return last;
    },
  };
}
