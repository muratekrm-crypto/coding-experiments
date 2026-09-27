// ILS / approach guidance math (pure). Coordinates: local meters, x east, z south, y up.
import { angleDiff } from './units.js';

export const LOC_FULL_SCALE_DEG = 2.5; // 2 dots = full scale (typical 5° course width)
export const GS_FULL_SCALE_DEG = 0.7; // 2 dots = full scale
const GS_ANTENNA_M = 300; // glideslope antenna ~1000 ft past the threshold
const TO_RAD = Math.PI / 180;
const TO_DEG = 180 / Math.PI;

/**
 * Geometry of an aircraft at (x, y, z) relative to a runway landing end.
 * @returns {{
 *   along: number,      // m before the threshold along the approach course (+ = on approach side)
 *   cross: number,      // m right of the extended centerline (looking along the landing course)
 *   dist: number,       // horizontal distance to the threshold (m)
 *   height: number,     // height above threshold elevation (m)
 *   locDevDeg: number,  // + = aircraft right of course (so the LOC needle/diamond sits LEFT)
 *   gsDevDeg: number,   // + = aircraft above the glidepath (diamond sits BELOW centre)
 *   locDots: number, gsDots: number,   // -2..+2 display dots, clamped to ±2.5
 *   gsTargetHeight: number             // height (m above thr) of the glidepath at this distance
 * }}
 */
export function approachGeometry(end, x, y, z) {
  const h = end.heading * TO_RAD;
  const dx = Math.sin(h);
  const dz = -Math.cos(h); // unit landing direction
  const rx = x - end.x;
  const rz = z - end.z;
  const along = -(rx * dx + rz * dz);
  // right-hand normal of the landing direction (heading + 90°)
  const nx = Math.cos(h);
  const nz = Math.sin(h);
  const cross = rx * nx + rz * nz;
  const locDist = along + (end.length ?? 3000); // localizer antenna at the far end
  const locDevDeg = Math.atan2(cross, Math.max(locDist, 1)) * TO_DEG;
  const height = y - (end.elev ?? 0);
  const gsDist = Math.max(along + (end.gsOrigin ?? GS_ANTENNA_M), 1);
  const gsDeg = end.gsDeg ?? 3;
  const gsDevDeg = Math.atan2(height, gsDist) * TO_DEG - gsDeg;
  const clampDots = (v) => Math.max(-2.5, Math.min(2.5, v));
  return {
    along,
    cross,
    dist: Math.hypot(rx, rz),
    height,
    locDevDeg,
    gsDevDeg,
    locDots: clampDots((locDevDeg / LOC_FULL_SCALE_DEG) * 2),
    gsDots: clampDots((gsDevDeg / GS_FULL_SCALE_DEG) * 2),
    gsTargetHeight: Math.tan(gsDeg * TO_RAD) * gsDist,
  };
}

/**
 * Picks the runway end the aircraft is approaching (or null).
 * Conditions: within `maxDist` of the threshold, on the approach side (or rolling out on the runway),
 * inside the localizer coverage (±35°), and pointing roughly along the landing course.
 */
export function selectApproach(ends, pos, trackDeg, opts = {}) {
  const maxDist = opts.maxDist ?? 33000; // ~18 NM
  const maxCourseDiff = opts.maxCourseDiff ?? 45;
  let best = null;
  let bestScore = Infinity;
  for (const end of ends ?? []) {
    const g = approachGeometry(end, pos.x, pos.y, pos.z);
    if (g.dist > maxDist) continue;
    if (g.along < -(end.length ?? 3000)) continue; // past the far end
    const courseDiff = Math.abs(angleDiff(trackDeg, end.heading));
    if (courseDiff > maxCourseDiff) continue;
    const coverage = g.along > 0 ? Math.abs(Math.atan2(g.cross, g.along) * TO_DEG) : Math.abs(g.cross) < 80 ? 0 : 99;
    // localizer service volume: ±35° out to 10 NM, ±10° out to 18 NM
    if (coverage > (g.dist <= 18520 ? 35 : 10)) continue;
    const score = coverage * 2 + courseDiff + g.dist / 2000;
    if (score < bestScore) {
      bestScore = score;
      best = { end, geom: g };
    }
  }
  return best;
}

/** Glideslope is usable within ±8° of the course and when on the approach side. */
export function glideslopeValid(geom) {
  return geom.along > -150 && Math.abs(geom.locDevDeg) < 8 && geom.height > -30;
}
