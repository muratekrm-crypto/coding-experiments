// Approach guidance math (pure): ILS-style localizer / glideslope deviations, DME and PAPI for any
// runway from RUNWAYS (runways without an ILS get a virtual 3° approach, like an RNAV/LPV).
//
// Geometry (world frame +X east, +Z south, heading 0 = north):
//   d  = unit landing direction (threshold -> far end);  r = (-d.z, d.x) = right of the landing track
//   localizer antenna 300 m beyond the far end; glideslope origin abeam the aiming point, placed so
//   the glidepath crosses the (landing) threshold at the threshold crossing height (TCH).
// Conventions of the results:
//   locDeg / locDots > 0  -> aircraft is RIGHT of the extended centreline (fly left to correct)
//   gsDeg  / gsDots  > 0  -> aircraft is ABOVE the glidepath (fly down)
//   2 dots = full scale. LOC full scale = the course half-width (≈ 106 m at the threshold, 1°–3°),
//   GS full scale = ±0.7°.
import { dirFromHeading, headingFromDir } from '../../core/geo.js';

const DEG = 180 / Math.PI;
const GS_DOT_DEG = 0.35;
const LOC_RANGE_M = 33000; // ~18 nm
const GS_RANGE_M = 18520; // 10 nm
const PAPI_RANGE_M = 7400; // 4 nm
const PAPI_OFFSETS = [-0.5, -1 / 6, 1 / 6, 0.5]; // left (outer) -> right (inner), relative to the glidepath

const cache = new WeakMap();

/**
 * Derived geometry for a runway record (cached per object). Accepts the airports system format
 * (threshold = landing threshold, start/end = pavement ends, dir, glidepathOrigin, papi) and the
 * minimal contract format (threshold, end, headingTrue, lengthM, displacedM, ils).
 */
export function runwayGeometry(rwy) {
  let g = cache.get(rwy);
  if (g) return g;
  const thr = rwy.threshold;
  let dx;
  let dz;
  if (rwy.dir && Number.isFinite(rwy.dir.x)) {
    dx = rwy.dir.x;
    dz = rwy.dir.z;
  } else if (rwy.end && Number.isFinite(rwy.end.x) && Number.isFinite(rwy.end.z)) {
    dx = rwy.end.x - thr.x;
    dz = rwy.end.z - thr.z;
  } else {
    const d = dirFromHeading(rwy.headingTrue ?? 0);
    dx = d.x;
    dz = d.z;
  }
  const L0 = Math.hypot(dx, dz) || 1;
  dx /= L0;
  dz /= L0;
  const along = (p) => (p.x - thr.x) * dx + (p.z - thr.z) * dz;
  // pavement before the landing threshold (displaced threshold) and landing distance available
  const hasStart = rwy.start && Number.isFinite(rwy.start.x);
  const before = hasStart ? Math.max(0, -along(rwy.start)) : Math.max(0, rwy.displacedM ?? 0);
  const lda =
    rwy.end && Number.isFinite(rwy.end.x) ? along(rwy.end) : (rwy.landingDistanceM ?? Math.max(500, (rwy.lengthM ?? 3000) - before));
  // with the minimal format the threshold is the pavement start: displace it here
  const disp = hasStart ? 0 : before;
  const landX = thr.x + dx * disp;
  const landZ = thr.z + dz * disp;
  const gsDeg = rwy.ils?.glideslopeDeg ?? rwy.papi?.angleDeg ?? 3;
  const tch = rwy.ils?.tchM ?? 15.2;
  let gsX;
  let gsZ;
  if (rwy.glidepathOrigin && Number.isFinite(rwy.glidepathOrigin.x)) {
    gsX = rwy.glidepathOrigin.x;
    gsZ = rwy.glidepathOrigin.z;
  } else {
    const gsDist = tch / Math.tan(gsDeg / DEG);
    gsX = landX + dx * gsDist;
    gsZ = landZ + dz * gsDist;
  }
  const aimDist = (gsX - landX) * dx + (gsZ - landZ) * dz;
  const endX = landX + dx * (lda - disp);
  const endZ = landZ + dz * (lda - disp);
  const locX = endX + dx * 300;
  const locZ = endZ + dz * 300;
  const locToThr = Math.hypot(locX - landX, locZ - landZ);
  const locHalfDeg = Math.min(3, Math.max(1, Math.atan(106.5 / Math.max(locToThr, 1)) * DEG));
  const papi = rwy.papi && Number.isFinite(rwy.papi.x) ? rwy.papi : null;
  g = {
    dx,
    dz,
    rx: -dz,
    rz: dx,
    heading: headingFromDir(dx, dz),
    landX,
    landZ,
    aimDist: Math.max(aimDist, 0),
    gsX,
    gsZ,
    gsDeg,
    tch,
    papiX: papi ? papi.x : gsX,
    papiZ: papi ? papi.z : gsZ,
    papiDeg: papi?.angleDeg ?? gsDeg,
    startX: landX - dx * (before - disp),
    startZ: landZ - dz * (before - disp),
    endX,
    endZ,
    before: before - disp,
    lda: lda - disp,
    locX,
    locZ,
    locHalfDeg,
    elevation: rwy.elevation ?? 0,
    length: before - disp + lda - disp,
    width: rwy.widthM ?? 45,
  };
  cache.set(rwy, g);
  return g;
}

/**
 * Deviation of a position from the runway's approach path.
 * @param {object} rwy RUNWAYS entry ({threshold{x,z}, end?, headingTrue, lengthM, widthM, elevation, displacedM, ils})
 * @param {number} x @param {number} y @param {number} z world position (m)
 * @param {object} [out] reused result object
 */
export function approachGuidance(rwy, x, y, z, out = {}) {
  const g = runwayGeometry(rwy);
  const vx = x - g.locX;
  const vz = z - g.locZ;
  const along = -(vx * g.dx + vz * g.dz);
  const lateral = vx * g.rx + vz * g.rz;
  const locDeg = Math.atan2(lateral, Math.max(along, 1)) * DEG;

  const gvx = x - g.gsX;
  const gvz = z - g.gsZ;
  const alongGs = -(gvx * g.dx + gvz * g.dz);
  const height = y - g.elevation;
  const elevDeg = Math.atan2(height, Math.max(alongGs, 1)) * DEG;
  const gsDev = elevDeg - g.gsDeg;

  // distance to the landing threshold, and signed along-track distance (+ = before the threshold)
  const tx = x - g.landX;
  const tz = z - g.landZ;
  const alongThr = -(tx * g.dx + tz * g.dz);

  out.runway = rwy;
  out.locDeg = locDeg;
  out.locDots = (locDeg / g.locHalfDeg) * 2;
  out.lateralM = lateral;
  out.alongM = alongThr;
  out.gsDeg = gsDev;
  out.gsDots = gsDev / GS_DOT_DEG;
  out.elevDeg = elevDeg;
  out.heightM = height;
  out.distM = Math.hypot(tx, height, tz);
  out.locValid = along > 0 && along < LOC_RANGE_M && Math.abs(locDeg) < 35;
  out.gsValid = out.locValid && alongGs > 30 && alongGs < GS_RANGE_M && Math.abs(locDeg) < 10 && height > -5;
  const px = x - g.papiX;
  const pz = z - g.papiZ;
  const alongPapi = -(px * g.dx + pz * g.dz);
  const papiValid = alongPapi > 60 && alongPapi < PAPI_RANGE_M && Math.abs(locDeg) < 15;
  if (papiValid) {
    const pe = Math.atan2(height, alongPapi) * DEG;
    const lights = (out.papi ??= [false, false, false, false]);
    for (let i = 0; i < 4; i++) lights[i] = pe > g.papiDeg + PAPI_OFFSETS[i];
  } else out.papi = null;
  out.hasIls = !!rwy.ils;
  out.ident = rwy.ils?.ident ?? `RWY ${rwy.id ?? ''}`.trim();
  out.freq = rwy.ils?.freqMHz ?? null;
  out.courseDeg = g.heading;
  return out;
}

/** Approach guidance is offered only inside this box (hysteresis: ×1.25 for the current runway). */
export const APPROACH_LIMITS = Object.freeze({
  distM: 12 * 1852, // ≤ 12 NM from the landing threshold
  headingDeg: 35, // track within ±35° of the final course
  centrelineDeg: 15, // within ±15° of the extended centreline, seen from the threshold
  heightM: 6000 * 0.3048, // ≤ 6000 ft above the runway
});

/**
 * Picks the runway the aircraft is approaching. A runway qualifies only when the aircraft is within
 * APPROACH_LIMITS (distance, heading vs final course, angle off the extended centreline seen from
 * the threshold, height) — or when it is the `preferred` runway (landing mission), which only needs a
 * valid localizer. Prefers ILS runways and keeps the previous selection unless another is clearly
 * better (hysteresis against 28L/28R flip-flop and against flicker at the limits).
 * @returns {null | object} guidance result (see approachGuidance) with `.runway`
 */
export function selectApproach(runways, x, y, z, headingDeg, prevRunway = null, out = {}, preferred = null) {
  if (!runways || !runways.length) return null;
  let best = null;
  let bestScore = Infinity;
  const tmp = {};
  const L = APPROACH_LIMITS;
  for (const rwy of runways) {
    if (!rwy || !rwy.threshold || !Number.isFinite(rwy.threshold.x)) continue;
    const g = runwayGeometry(rwy);
    const hdgErr = Math.abs(((headingDeg - g.heading + 540) % 360) - 180);
    approachGuidance(rwy, x, y, z, tmp);
    const isPref = rwy === preferred;
    const k = rwy === prevRunway ? 1.25 : 1;
    if (tmp.alongM < -g.lda - 50) continue; // beyond the far end
    if (isPref) {
      if (!tmp.locValid || hdgErr > 90) continue;
    } else {
      if (hdgErr > L.headingDeg * k || tmp.distM > L.distM * k || tmp.heightM > L.heightM * k) continue;
      const lat = Math.abs(tmp.lateralM);
      // angle off the extended centreline as seen from the threshold (over the runway: lateral only)
      const clDeg = tmp.alongM > 60 ? Math.atan2(lat, tmp.alongM) * (180 / Math.PI) : lat < g.width / 2 + 60 ? 0 : 90;
      if (clDeg > L.centrelineDeg * k) continue;
    }
    let score = Math.abs(tmp.locDeg) + hdgErr * 0.05 + tmp.distM / 25000 + (rwy.ils ? 0 : 1.5);
    if (rwy === prevRunway) score -= 0.75;
    if (isPref) score -= 1000;
    if (score < bestScore) {
      bestScore = score;
      best = rwy;
    }
  }
  if (!best) return null;
  return approachGuidance(best, x, y, z, out);
}

/**
 * Signed centreline offset (m, + right) and along-runway distance from the aiming point
 * (m, + = beyond it, i.e. long) of a ground position — used to score landings.
 */
export function runwayPosition(rwy, x, z) {
  const g = runwayGeometry(rwy);
  const tx = x - g.landX;
  const tz = z - g.landZ;
  const fromThr = tx * g.dx + tz * g.dz; // + = past the landing threshold
  const lateral = tx * g.rx + tz * g.rz;
  return {
    lateralM: lateral,
    fromThresholdM: fromThr,
    fromAimM: fromThr - g.aimDist,
    onRunway: Math.abs(lateral) <= g.width / 2 + 2 && fromThr >= -g.before - 5 && fromThr <= g.lda + 5,
  };
}
