// Runway geometry for AI traffic. Prefers the airport agent's RUNWAYS (ctx.airports.RUNWAYS or
// src/world/airports/runways.js); falls back to built-in thresholds (FAA/OurAirports data) so the
// ambient system and its tests work even when that module is missing or late.
import { latLonToLocal, dirFromHeading, headingFromDir, FT } from '../core/geo.js';

// Optional module: import.meta.glob keeps the build working when the file does not exist yet.
const RUNWAY_MODULES = import.meta.glob('../world/airports/runways.js', { eager: true });

/** Built-in fallback: runway END thresholds (lat/lon), true heading, length, displaced threshold. */
export const FALLBACK_RUNWAYS = [
  { airport: 'SFO', id: '28R', lat: 37.613538, lon: -122.35716, hdg: 297.8, lengthM: 11870 * FT, widthM: 61, elevation: 4, displacedM: 300 * FT },
  { airport: 'SFO', id: '28L', lat: 37.61172, lon: -122.358367, hdg: 297.8, lengthM: 11381 * FT, widthM: 61, elevation: 4, displacedM: 300 * FT },
  { airport: 'SFO', id: '01R', lat: 37.606333, lon: -122.381061, hdg: 27.8, lengthM: 8660 * FT, widthM: 61, elevation: 4, displacedM: 560 * FT },
  { airport: 'SFO', id: '01L', lat: 37.607898, lon: -122.38295, hdg: 27.8, lengthM: 7650 * FT, widthM: 61, elevation: 3, displacedM: 645 * FT },
  { airport: 'OAK', id: '30', lat: 37.7015, lon: -122.214, hdg: 310.9, lengthM: 10520 * FT, widthM: 46, elevation: 3, displacedM: 0 },
];

/**
 * @typedef {object} AmbientRunway
 * @property {string} key       'SFO-28R'
 * @property {string} airport
 * @property {string} id
 * @property {number} x         runway END (start of the full length) local x
 * @property {number} z
 * @property {number} hdg       true heading, degrees
 * @property {number} dx        unit direction along the runway (world x)
 * @property {number} dz
 * @property {number} length    full length, m
 * @property {number} width
 * @property {number} elevation m MSL (pavement)
 * @property {number} displaced landing threshold distance from the end, m
 * @property {number} tch       glide-slope threshold crossing height, m
 * @property {number} gs        glide-slope angle, degrees
 */

function normalize(src) {
  // airport agent: `start` = physical pavement start (take-off roll), `threshold` = landing threshold
  const thr = src.start ?? src.threshold ?? src;
  let x = thr.x;
  let z = thr.z;
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    const p = latLonToLocal(thr.lat ?? src.lat, thr.lon ?? src.lon);
    x = p.x;
    z = p.z;
  }
  let hdg = src.headingTrue ?? src.hdg ?? src.heading;
  let length = src.lengthM ?? src.length;
  const end = src.end;
  if (end) {
    let ex = end.x;
    let ez = end.z;
    if (!Number.isFinite(ex) && Number.isFinite(end.lat)) {
      const p = latLonToLocal(end.lat, end.lon);
      ex = p.x;
      ez = p.z;
    }
    if (Number.isFinite(ex) && Number.isFinite(ez)) {
      const L = Math.hypot(ex - x, ez - z);
      if (L > 500) {
        hdg = headingFromDir(ex - x, ez - z);
        length = length ?? L;
      }
    }
  }
  if (src.dir && Number.isFinite(src.dir.x) && Number.isFinite(src.dir.z)) hdg = headingFromDir(src.dir.x, src.dir.z);
  const d = dirFromHeading(hdg);
  const ils = src.ils ?? null;
  return {
    key: `${src.airport ?? 'SFO'}-${src.id}`,
    airport: src.airport ?? 'SFO',
    id: String(src.id),
    x,
    z,
    hdg,
    dx: d.x,
    dz: d.z,
    length: length ?? 3000,
    width: src.widthM ?? src.width ?? 45,
    elevation: src.elevation ?? src.elevationM ?? 4,
    displaced: src.displacedM ?? 0,
    tch: ils?.tchM ?? src.tchM ?? 15,
    gs: ils?.glideslopeDeg ?? src.glidePathDeg ?? 3,
  };
}

/**
 * Runways used by AI traffic, keyed 'SFO-28R', 'SFO-28L', 'SFO-01R', 'SFO-01L', 'OAK-30'.
 * @param {object} [ctx] engine context (uses ctx.airports.RUNWAYS when present)
 * @returns {Record<string, AmbientRunway>}
 */
export function getAmbientRunways(ctx) {
  const out = {};
  for (const r of FALLBACK_RUNWAYS) out[`${r.airport}-${r.id}`] = normalize(r);
  let list = ctx?.airports?.RUNWAYS;
  if (!Array.isArray(list)) {
    const mod = Object.values(RUNWAY_MODULES)[0];
    list = Array.isArray(mod?.RUNWAYS) ? mod.RUNWAYS : null;
  }
  if (list) {
    for (const r of list) {
      try {
        const id = String(r.id ?? '').toUpperCase().replace(/^0?(\d)([LRC]?)$/, '0$1$2');
        const airport = String(r.airport ?? '').toUpperCase().replace(/^K/, '');
        const key = `${airport}-${id}`;
        if (!(key in out)) continue;
        const n = normalize({ ...r, airport, id });
        // sanity: accept only data close to the known runway (protects against unit/frame mixups)
        const ref = out[key];
        if (Math.hypot(n.x - ref.x, n.z - ref.z) < 400 && Math.abs(((n.hdg - ref.hdg + 540) % 360) - 180) < 5) {
          if (!(n.length > 1000)) n.length = ref.length;
          if (!(n.displaced >= 0 && n.displaced < 600)) n.displaced = ref.displaced;
          if (!(n.elevation > -5 && n.elevation < 30)) n.elevation = ref.elevation;
          out[key] = n;
        }
      } catch {
        /* keep fallback */
      }
    }
  }
  return out;
}

/** Point along runway centreline: distance `s` from the END, lateral offset `off` (+ = right). */
export function runwayPoint(rw, s, off = 0, out = {}) {
  out.x = rw.x + rw.dx * s - rw.dz * off;
  out.z = rw.z + rw.dz * s + rw.dx * off;
  return out;
}

/** Distance along runway `a` (from its END) where it crosses runway `b`'s centreline, or null. */
export function runwayIntersection(a, b) {
  const den = a.dx * b.dz - a.dz * b.dx;
  if (Math.abs(den) < 1e-6) return null;
  const wx = b.x - a.x;
  const wz = b.z - a.z;
  const s = (wx * b.dz - wz * b.dx) / den;
  const t = (wx * a.dz - wz * a.dx) / den;
  if (s < 0 || s > a.length || t < 0 || t > b.length) return null;
  return s;
}
