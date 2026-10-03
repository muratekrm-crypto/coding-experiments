// Runway ends of SFO and OAK (OWNED BY THE AIRPORT AGENT).
//
// Source of truth: FAA CIFP landing thresholds + displacements, ILS data from the CIFP final legs
// and localizer frequencies (baked by tools/airport/build_airports.py into data/runway-source.js),
// FAA Chart Supplement lengths/widths. Everything else (local x/z, headings, physical ends) is derived
// here with the shared projection (src/core/geo.js), so it stays consistent with every other module.
//
// Geometry of one runway END (= one landing/take-off direction):
//
//   start ──── displacedM ──── threshold ─────────── landing distance (ldaM) ──────────── end
//   (physical pavement start;  (landing threshold:                                       (physical far
//    take-off roll starts here) piano keys, TCH, PAPI/ILS                                 end of the
//                               reference)                                                 pavement)
//
// `elevation` is the MODELLED pavement height (m MSL) — the airfield is exactly flat in the sim
// (FAA field elevation: SFO 13 ft, OAK 9 ft); `elevationFt` keeps the FAA threshold elevation.
import { RUNWAY_SOURCE } from './data/runway-source.js';
import { latLonToLocal, localToLatLon, headingFromDir, FT, NM } from '../../core/geo.js';

/** Modelled pavement elevation per airport (m MSL). Terrain flatten zones sit 0.1 m below. */
export const AIRPORT_ELEVATION = Object.freeze({
  SFO: RUNWAY_SOURCE.SFO.elevationFt * FT,
  OAK: RUNWAY_SOURCE.OAK.elevationFt * FT,
});

function point(x, z) {
  const ll = localToLatLon(x, z);
  return Object.freeze({ lat: ll.lat, lon: ll.lon, x, z });
}

function buildRunways() {
  const out = [];
  for (const [airport, src] of Object.entries(RUNWAY_SOURCE)) {
    const byId = Object.fromEntries(src.ends.map((e) => [e.id, e]));
    for (const e of src.ends) {
      const o = byId[e.opposite];
      const t = latLonToLocal(e.lat, e.lon);
      const to = latLonToLocal(o.lat, o.lon);
      // direction of landing on this end: from this threshold toward the opposite threshold
      let dx = to.x - t.x;
      let dz = to.z - t.z;
      const dl = Math.hypot(dx, dz);
      dx /= dl;
      dz /= dl;
      const displacedM = e.displacedFt * FT;
      const sx = t.x - dx * displacedM;
      const sz = t.z - dz * displacedM;
      const ex = to.x + dx * o.displacedFt * FT;
      const ez = to.z + dz * o.displacedFt * FT;
      const lengthM = Math.hypot(ex - sx, ez - sz);
      const ils = e.ils
        ? Object.freeze({
            freqMHz: e.ils.freqMHz,
            ident: e.ils.ident,
            glideslopeDeg: e.ils.glideslopeDeg,
            tchM: e.ils.tchFt * FT,
            tchFt: e.ils.tchFt,
            courseMag: e.ils.courseMag,
            localizer: point(latLonToLocal(e.ils.locLat, e.ils.locLon).x, latLonToLocal(e.ils.locLat, e.ils.locLon).z),
          })
        : null;
      out.push(
        Object.freeze({
          airport,
          id: e.id,
          opposite: e.opposite,
          /** landing threshold (displaced when displacedM > 0) */
          threshold: point(t.x, t.z),
          /** physical start of the pavement for this direction (take-off roll start) */
          start: point(sx, sz),
          /** physical far end of the pavement for this direction */
          end: point(ex, ez),
          /** unit world direction of landing / take-off on this end */
          dir: Object.freeze({ x: dx, z: dz }),
          headingTrue: headingFromDir(dx, dz),
          lengthM,
          widthM: e.widthFt * FT,
          lengthFt: e.lengthFt,
          widthFt: e.widthFt,
          displacedM,
          /** landing distance available from the threshold to the far end */
          ldaM: lengthM - displacedM,
          elevation: AIRPORT_ELEVATION[airport],
          elevationFt: e.elevationFt,
          ils,
          /** visual glide path used for PAPI / HUD when there is no ILS */
          glidePathDeg: ils ? ils.glideslopeDeg : 3.0,
          tchM: ils ? ils.tchM : 50 * FT,
        }),
      );
    }
  }
  return Object.freeze(out);
}

/** All runway ends of SFO and OAK. */
export const RUNWAYS = buildRunways();

/**
 * Runway end by designator. Accepts '28R', 'RW28R', '01R' or '1R'.
 * @param {string} id
 * @param {'SFO'|'OAK'} [airport='SFO']
 */
export function getRunway(id, airport = 'SFO') {
  let key = String(id).toUpperCase().replace(/^RW/, '');
  if (/^\d[LRC]?$/.test(key)) key = `0${key}`;
  return RUNWAYS.find((r) => r.airport === airport && r.id === key) ?? null;
}

/**
 * Runway-relative coordinates of a world point: `along` = metres past the landing threshold
 * (negative on the approach), `cross` = metres right of the centreline (looking along `dir`).
 */
export function runwayFrame(rw, x, z, out = {}) {
  const px = x - rw.threshold.x;
  const pz = z - rw.threshold.z;
  out.along = px * rw.dir.x + pz * rw.dir.z;
  // right of heading (dx, dz) in x-east/z-south is (-dz, dx)
  out.cross = px * -rw.dir.z + pz * rw.dir.x;
  return out;
}

/** Glide-path height (m MSL) at `distM` metres before the threshold (ILS/visual path through TCH). */
export function glidePathHeight(rw, distM) {
  return rw.elevation + rw.tchM + distM * Math.tan((rw.glidePathDeg * Math.PI) / 180);
}

/** World point on the extended centreline `distNm` NM before the threshold, on the glide path. */
export function finalApproachPoint(rw, distNm) {
  const d = distNm * NM;
  return { x: rw.threshold.x - rw.dir.x * d, z: rw.threshold.z - rw.dir.z * d, y: glidePathHeight(rw, d) };
}

/** True when (x, z) lies on the runway pavement (physical ends, full width). */
export function onRunway(rw, x, z) {
  const f = runwayFrame(rw, x, z);
  return f.along >= -rw.displacedM && f.along <= rw.ldaM && Math.abs(f.cross) <= rw.widthM / 2;
}

/** Runway end whose pavement contains (x, z) and whose heading is closest to headingDeg, or null. */
export function runwayAt(x, z, headingDeg = null) {
  let best = null;
  let bestDiff = Infinity;
  for (const rw of RUNWAYS) {
    if (!onRunway(rw, x, z)) continue;
    const diff = headingDeg == null ? 0 : Math.abs(((headingDeg - rw.headingTrue + 540) % 360) - 180);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = rw;
    }
  }
  return best;
}
