// Cockpit warnings (pure logic, unit-tested). Annunciation texts stay English like real cockpits;
// the HUD adds a localized one-line hint under the big text.
//
// Levels: 'warning' (red, flashing) > 'caution' (amber). The list is sorted by priority; the HUD
// shows the top warning and the top caution.
//
// Rules (simplified EGPWS):
//   PULL UP     mode-1 excessive descent rate (hard boundary) or predicted terrain/obstacle impact < 8 s
//   STALL       flight model stall warning (buffet / stick shaker)
//   OVERSPEED   IAS above Vne / Vmo
//   TERRAIN     predicted terrain/obstacle impact inside the look-ahead window (not a runway)
//   GEAR        retractable gear not down, low, descending, slow
//   SINK RATE   mode-1 caution boundary
//   BANK ANGLE  > 45° (or > 35° below 500 ft); not for aerobatic types

export const WARNINGS = {
  pullUp: { id: 'pullUp', text: 'PULL UP', level: 'warning', priority: 100, hint: 'warn.pullUp' },
  stall: { id: 'stall', text: 'STALL', level: 'warning', priority: 95, hint: 'warn.stall' },
  overspeed: { id: 'overspeed', text: 'OVERSPEED', level: 'warning', priority: 90, hint: 'warn.overspeed' },
  terrain: { id: 'terrain', text: 'TERRAIN', level: 'caution', priority: 85, hint: 'warn.terrain' },
  gear: { id: 'gear', text: 'GEAR', level: 'warning', priority: 80, hint: 'warn.gear' },
  sinkRate: { id: 'sinkRate', text: 'SINK RATE', level: 'caution', priority: 70, hint: 'warn.sinkRate' },
  bankAngle: { id: 'bankAngle', text: 'BANK ANGLE', level: 'caution', priority: 60, hint: 'warn.bankAngle' },
};

/** Mode-1 boundaries (descent rate in fpm as a function of height AGL in ft). */
export const sinkRateLimit = (aglFt) => 1000 + 1.65 * aglFt;
export const pullUpLimit = (aglFt) => 1700 + 2.8 * aglFt;

/**
 * @param {object} s
 * @param {boolean} s.onGround
 * @param {boolean} [s.crashed]
 * @param {number} s.aglFt        height above ground (ft)
 * @param {number} s.vsFpm        vertical speed (fpm, negative = descending)
 * @param {number} s.iasKt
 * @param {number} [s.vneKt]
 * @param {number} [s.vrefKt]
 * @param {number} s.roll         deg
 * @param {boolean} [s.stallWarning]
 * @param {number} [s.gearPosition] 0 up … 1 down
 * @param {boolean} [s.retractable]
 * @param {boolean} [s.aerobatic]  suppresses BANK ANGLE
 * @param {number} [s.timeToImpact] seconds until the predicted flight path hits terrain/obstacles (Infinity = clear)
 * @param {number} [s.lookAhead]   look-ahead window (s) used for TERRAIN
 * @returns {object[]} active WARNINGS entries sorted by priority (highest first)
 */
export function evaluateWarnings(s, out = []) {
  out.length = 0;
  if (!s || s.crashed || s.onGround) return out;
  const agl = Math.max(0, s.aglFt ?? 0);
  const descent = -(s.vsFpm ?? 0);
  const tti = s.timeToImpact ?? Infinity;
  const window = s.lookAhead ?? 25;

  const mode1PullUp = agl < 2450 && descent > pullUpLimit(agl);
  const mode1Sink = agl < 2450 && descent > sinkRateLimit(agl);
  if (mode1PullUp || tti < Math.min(8, window * 0.5)) out.push(WARNINGS.pullUp);
  else if (tti < window) out.push(WARNINGS.terrain);
  if (s.stallWarning) out.push(WARNINGS.stall);
  if (s.vneKt > 0 && s.iasKt > s.vneKt) out.push(WARNINGS.overspeed);
  if (s.retractable && (s.gearPosition ?? 1) < 0.99 && agl < 700 && s.vsFpm < -200) {
    const slow = s.iasKt < Math.max((s.vrefKt ?? 120) * 1.45, 90);
    if (slow) out.push(WARNINGS.gear);
  }
  if (mode1Sink && !mode1PullUp) out.push(WARNINGS.sinkRate);
  const roll = Math.abs(s.roll ?? 0);
  if (!s.aerobatic && agl > 30 && (roll > 45 || (roll > 35 && agl < 500))) out.push(WARNINGS.bankAngle);
  out.sort((a, b) => b.priority - a.priority);
  return out;
}

/**
 * Look-ahead probe along the current velocity: first time (s) at which the straight-line path
 * dips below the ground (+ clearance) or touches an obstacle. Impacts on paved runway / taxiway
 * surfaces don't count (that's a landing). Zero allocations; cheap enough for ~10 Hz.
 * @param {object} world ctx.world (groundAt, collide)
 * @param {{x,y,z}} p position (CG)  @param {{x,y,z}} v velocity (m/s)
 * @param {{window:number, clearance:number, gearHeight?:number}} opts
 */
export function timeToImpact(world, p, v, { window = 25, clearance = 15, gearHeight = 1.5 } = {}, scratch = {}) {
  if (!world || !world.groundAt) return Infinity;
  // Height above ground now: a path only counts as "closing" when it gets nearer to the ground than
  // that, so a deliberate low pass in level flight (under a bridge, over the Bay) stays quiet.
  const h0 = p.y - gearHeight - world.groundAt(p.x, p.z, scratch).height;
  const obstacleT = obstacleSweep(world, p, v);
  let prevT = 0;
  let prevMargin = null;
  for (let i = 0; i < PROBE_TIMES.length; i++) {
    const t = PROBE_TIMES[i];
    if (t > window || t > obstacleT) break;
    const x = p.x + v.x * t;
    const y = p.y + v.y * t;
    const z = p.z + v.z * t;
    const gnd = world.groundAt(x, z, scratch);
    const hAbove = y - gearHeight - gnd.height;
    // required clearance grows with prediction time (near-term predictions are precise)
    const margin = hAbove - clearance * Math.min(1, t / 8);
    if (margin < 0 && hAbove < h0 - 1) {
      if (gnd.type === 'runway' || gnd.type === 'taxiway' || gnd.type === 'apron') return obstacleT;
      if (prevMargin == null || prevMargin <= 0) return Math.min(t, obstacleT);
      const f = prevMargin / (prevMargin - margin); // interpolate between samples
      return Math.min(prevT + (t - prevT) * f, obstacleT);
    }
    prevT = t;
    prevMargin = margin;
  }
  return obstacleT;
}

const OBSTACLE_WINDOW = 8; // s
const OBSTACLE_RADIUS = 16; // m — generous wingspan-ish sphere, but still fits under a bridge deck

/** Dense sweep (~30 m spacing) for thin obstacles (towers, bridge pylons) over the next 8 s. */
function obstacleSweep(world, p, v) {
  if (!world.collide) return Infinity;
  const speed = Math.hypot(v.x, v.y, v.z);
  if (speed < 5) return Infinity;
  const step = Math.min(0.5, Math.max(0.1, 30 / speed));
  for (let t = step; t <= OBSTACLE_WINDOW; t += step) {
    if (world.collide(p.x + v.x * t, p.y + v.y * t, p.z + v.z * t, OBSTACLE_RADIUS)) return t;
  }
  return Infinity;
}

const PROBE_TIMES = [1, 2, 3.5, 5, 7, 9, 12, 15, 19, 24, 30];
