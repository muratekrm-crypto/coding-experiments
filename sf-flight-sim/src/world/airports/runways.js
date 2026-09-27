// Runway table for SFO + OAK, derived from the baked Overture/OSM data (airport-data.js) with
// lengths rescaled to published FAA values. OWNED BY THE AIRPORT AGENT.
//
// RUNWAYS: one entry per landing direction (runway END), e.g. '28R' and '10L' are two entries of
// the same strip. Coordinates are local meters (see src/core/geo.js); every point also has lat/lon.
//
//   {
//     airport: 'SFO', id: '28R', pair: '10L/28R',
//     threshold: {lat, lon, x, z},   // LANDING threshold (displaced when displacedM > 0) — aim here
//     start:     {lat, lon, x, z},   // beginning of the pavement behind the threshold (takeoff start)
//     end:       {lat, lon, x, z},   // far end of the runway (departure end)
//     dir: {x, z},                   // unit vector of the landing/takeoff direction
//     headingTrue,                   // degrees true (0 = north)
//     lengthM, widthM, displacedM,   // lengthM = full pavement length, threshold→end = lengthM - displacedM
//     landingDistanceM, elevation,   // elevation: meters MSL of the (exactly flat) paved surface
//     ils: { glideslopeDeg, tchM, freqMHz, ident, real },  // real=false → synthetic 3° guidance only
//     papi: { x, z, side, distanceM } | null,   // PAPI bar position (left of runway, abeam aiming point)
//     als: 'ALSF-2' | 'MALSR' | null,           // approach lighting system
//   }
//
// Helpers: getRunway(id, airport='SFO'), approachInfo(rwy, x, y, z) for ILS-style guidance.
import { AIRPORT_DATA } from './airport-data.js';
import { latLonToLocal, localToLatLon, headingFromDir } from '../../core/geo.js';

const DEG = Math.PI / 180;

/** Published instrument approaches (ILS frequencies) and lighting per runway end. */
const EXTRAS = {
  SFO: {
    '28R': { ils: { freqMHz: 111.7, ident: 'I-SFO', real: true }, als: 'ALSF-2', papi: true },
    '28L': { ils: { freqMHz: 109.55, ident: 'I-GWQ', real: true }, als: 'ALSF-2', papi: true },
    '19L': { ils: { freqMHz: 108.9, ident: 'I-SIA', real: true }, als: 'MALSR', papi: true },
    '10L': { papi: true },
    '10R': { papi: true },
    '1R': { papi: true },
    '1L': { papi: true },
    '19R': { papi: true },
  },
  OAK: {
    '30': { ils: { freqMHz: 108.7, ident: 'I-INB', real: true }, als: 'ALSF-2', papi: true },
    '12': { papi: true },
    '28L': { papi: true },
    '28R': { papi: true },
  },
};

export const GLIDESLOPE_DEG = 3;
export const TCH_M = 17; // threshold crossing height (~55 ft)
/** Distance from the landing threshold to the PAPI / aiming point for a 3° path at TCH_M. */
export const PAPI_DISTANCE_M = TCH_M / Math.tan(GLIDESLOPE_DEG * DEG);
/** Lateral distance of the PAPI bar's inner unit from the runway edge (FAA: 50 ft). */
export const PAPI_EDGE_OFFSET_M = 15;

function pt(x, z) {
  const ll = localToLatLon(x, z);
  return { lat: +ll.lat.toFixed(7), lon: +ll.lon.toFixed(7), x, z };
}

/**
 * Runway STRIPS (both directions of one paved runway) — used for rendering and surfaces.
 * a/b are the two pavement ends in local meters; ends[i] = {id, displaced, stopway}.
 */
export const RUNWAY_STRIPS = [];
/** @type {object[]} see header comment */
export const RUNWAYS = [];

for (const [airport, ap] of Object.entries(AIRPORT_DATA)) {
  for (const r of ap.runways) {
    const a = latLonToLocal(r.ends[0].lat, r.ends[0].lon);
    const b = latLonToLocal(r.ends[1].lat, r.ends[1].lon);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    const strip = {
      airport,
      ref: r.ref,
      a: { x: a.x, z: a.z },
      b: { x: b.x, z: b.z },
      u: { x: ux, z: uz },
      lengthM: len,
      widthM: r.width,
      elevation: ap.elevation,
      ends: r.ends.map((e) => ({ id: e.id, displaced: e.displaced, stopway: e.stopway })),
    };
    RUNWAY_STRIPS.push(strip);
    for (let i = 0; i < 2; i++) {
      const e = r.ends[i];
      const sgn = i === 0 ? 1 : -1; // landing direction along +u for end 0
      const start = i === 0 ? a : b;
      const far = i === 0 ? b : a;
      const dir = { x: ux * sgn, z: uz * sgn };
      const thr = { x: start.x + dir.x * e.displaced, z: start.z + dir.z * e.displaced };
      const ex = EXTRAS[airport]?.[e.id] ?? {};
      let papi = null;
      if (ex.papi) {
        // left of the runway when looking in the landing direction: left = (dir.z, -dir.x)
        const lx = dir.z;
        const lz = -dir.x;
        const off = r.width / 2 + PAPI_EDGE_OFFSET_M;
        papi = {
          x: thr.x + dir.x * PAPI_DISTANCE_M + lx * off,
          z: thr.z + dir.z * PAPI_DISTANCE_M + lz * off,
          side: 'left',
          distanceM: PAPI_DISTANCE_M,
        };
      }
      RUNWAYS.push({
        airport,
        id: e.id,
        pair: r.ref,
        threshold: pt(thr.x, thr.z),
        start: pt(start.x, start.z),
        end: pt(far.x, far.z),
        dir,
        headingTrue: +headingFromDir(dir.x, dir.z).toFixed(2),
        lengthM: +len.toFixed(1),
        widthM: r.width,
        displacedM: e.displaced,
        landingDistanceM: +(len - e.displaced).toFixed(1),
        stopwayM: e.stopway,
        elevation: ap.elevation,
        ils: {
          glideslopeDeg: GLIDESLOPE_DEG,
          tchM: TCH_M,
          freqMHz: ex.ils?.freqMHz ?? null,
          ident: ex.ils?.ident ?? null,
          real: !!ex.ils?.real,
        },
        papi,
        als: ex.als ?? null,
      });
    }
  }
}

/** Runway end by id ('28R', '1R' or '01R') at an airport ('SFO' default). */
export function getRunway(id, airport = 'SFO') {
  const norm = String(id).replace(/^0+/, '').toUpperCase();
  return RUNWAYS.find((r) => r.airport === airport && r.id === norm) ?? null;
}

/**
 * ILS-style guidance relative to a runway end's 3° glide path.
 * Returns {
 *   distanceM        horizontal distance to the threshold along the approach course (>0 = before it),
 *   lateralM         lateral offset from the extended centerline (+ = right of course),
 *   glidepathAltM    altitude (m MSL) of the glide path at this distance,
 *   verticalDevM     altitude above (+) / below (-) the glide path,
 *   glideAngleDeg    current elevation angle seen from the glide-path origin,
 *   verticalDevDeg   glideAngleDeg - glideslopeDeg (+ = high),
 *   lateralDevDeg    course deviation seen from the far end of the runway (localizer antenna; + = right)
 * }
 */
export function approachInfo(rwy, x, y, z, out = {}) {
  const gs = rwy.ils.glideslopeDeg;
  const dx = x - rwy.threshold.x;
  const dz = z - rwy.threshold.z;
  // along = distance before the threshold (positive on approach)
  const along = -(dx * rwy.dir.x + dz * rwy.dir.z);
  // right of course when facing dir: right = (-dir.z, dir.x)
  const lateral = dx * -rwy.dir.z + dz * rwy.dir.x;
  // glide path origin (GPI) sits TCH/tan(gs) past the threshold
  const gpi = rwy.ils.tchM / Math.tan(gs * DEG);
  const fromGpi = along + gpi;
  const gpAlt = rwy.elevation + fromGpi * Math.tan(gs * DEG);
  const angle = Math.atan2(y - rwy.elevation, Math.max(fromGpi, 1)) / DEG;
  // localizer at the far end of the runway
  const locDist = along + (rwy.lengthM - rwy.displacedM) + 300;
  out.distanceM = along;
  out.lateralM = lateral;
  out.glidepathAltM = gpAlt;
  out.verticalDevM = y - gpAlt;
  out.glideAngleDeg = angle;
  out.verticalDevDeg = angle - gs;
  out.lateralDevDeg = Math.atan2(lateral, Math.max(locDist, 1)) / DEG;
  return out;
}
