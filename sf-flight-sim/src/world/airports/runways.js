// Runway ends of SFO and OAK (owner: airport agent). Data: FAA CIFP / NASR via
// tools/airport/build_airport.py -> airport-data.js. Pure data + math: safe to import anywhere
// (main.js, flight model, UI, Vitest) — no three.js, no DOM.
import { AIRPORT_DATA } from './airport-data.js';

const DEG = Math.PI / 180;

/**
 * @typedef {{lat:number, lon:number, x:number, z:number}} GeoPoint
 * @typedef {{
 *   airport: 'SFO'|'OAK', id: string, pair: string, opposite: string,
 *   threshold: GeoPoint,      // landing threshold (displaced when displacedM > 0)
 *   start: GeoPoint,          // beginning of the runway pavement at this end (takeoff start; blast pad excluded)
 *   end: GeoPoint,            // far end of the runway pavement (the opposite end's `start`)
 *   headingTrue: number, lengthM: number, widthM: number,
 *   landingDistanceM: number, // threshold -> end (LDA)
 *   elevation: number,        // modeled pavement elevation, m MSL (the airfield is flat in the sim)
 *   publishedElevationFt: number, displacedM: number, blastPadM: number,
 *   dir: {x:number, z:number}, // unit vector along the landing/takeoff direction
 *   ils: null | {freqMHz:number, ident:string, glideslopeDeg:number, tchM:number, cat:string, courseMag:number},
 *   als: null | 'ALSF2' | 'MALSF' | 'MALSR', tdz: boolean, reil: boolean,
 *   papi: null | {angleDeg:number, x:number, z:number, side:'left'},
 *   glidepathOrigin: {x:number, z:number, distM:number}, // where the 3° path meets the pavement (GS antenna abeam)
 * }} RunwayEnd
 */

function makeEnds() {
  const out = [];
  for (const [airport, ap] of Object.entries(AIRPORT_DATA)) {
    for (const rw of ap.runways) {
      const [a, b] = rw.ends;
      for (const [e, o] of [
        [a, b],
        [b, a],
      ]) {
        const dx = o.pav[0] - e.pav[0];
        const dz = o.pav[1] - e.pav[1];
        const L = Math.hypot(dx, dz);
        const dir = Object.freeze({ x: dx / L, z: dz / L });
        const gp = (lat, lon, x, z) => Object.freeze({ lat, lon, x, z });
        const ils = e.ils ? Object.freeze({ ...e.ils }) : null;
        const gsDeg = ils ? ils.glideslopeDeg : (e.papi ?? 3);
        const tch = ils ? ils.tchM : 15.2; // 50 ft default threshold crossing height
        const gpDist = tch / Math.tan(gsDeg * DEG);
        const disp = e.displacedM;
        // PAPI: left of the runway, abeam the glidepath origin (on-path eye height ~ TCH at threshold)
        let papi = null;
        if (e.papi) {
          const d = disp + gpDist;
          const off = rw.widthM / 2 + 15; // 50 ft from the pavement edge
          // left of the landing direction: (dz, -dx) in x/z (+z = south)
          papi = Object.freeze({
            angleDeg: e.papi,
            x: e.pav[0] + dir.x * d + dir.z * off,
            z: e.pav[1] + dir.z * d - dir.x * off,
            side: 'left',
          });
        }
        out.push(
          Object.freeze({
            airport,
            id: e.id,
            pair: rw.id,
            opposite: o.id,
            threshold: gp(e.thrLatLon[0], e.thrLatLon[1], e.thr[0], e.thr[1]),
            start: gp(e.pavLatLon[0], e.pavLatLon[1], e.pav[0], e.pav[1]),
            end: gp(o.pavLatLon[0], o.pavLatLon[1], o.pav[0], o.pav[1]),
            headingTrue: e.headingTrue,
            lengthM: rw.lengthM,
            widthM: rw.widthM,
            landingDistanceM: +(rw.lengthM - disp).toFixed(2),
            elevation: ap.pavement,
            publishedElevationFt: e.elevationFt,
            displacedM: disp,
            blastPadM: e.blastPadM,
            dir,
            ils,
            als: e.als,
            tdz: e.tdz,
            reil: e.reil,
            papi,
            glidepathOrigin: Object.freeze({
              x: e.thr[0] + dir.x * gpDist,
              z: e.thr[1] + dir.z * gpDist,
              distM: gpDist,
            }),
          }),
        );
      }
    }
  }
  return Object.freeze(out);
}

/** @type {readonly RunwayEnd[]} one entry per runway END (SFO 10L, 28R, 10R, 28L, 1R, 19L, 1L, 19R; OAK …). */
export const RUNWAYS = makeEnds();

/** Airport info: { SFO: {icao, name, elevation (m MSL pavement), fieldElevFt}, OAK: … }. */
export const AIRPORTS = Object.freeze(
  Object.fromEntries(
    Object.entries(AIRPORT_DATA).map(([k, v]) => [
      k,
      Object.freeze({ id: k, icao: v.icao, name: v.name, elevation: v.pavement, fieldElevFt: v.fieldElevFt }),
    ]),
  ),
);

/**
 * Runway end by designator. Accepts '28R', '01R' or '1R', 'RW28R'; airport 'SFO' (default) or 'OAK'.
 * @returns {RunwayEnd | null}
 */
export function getRunway(id, airport = 'SFO') {
  if (!id) return null;
  let key = String(id).toUpperCase().replace(/^RWY?\s*/, '').trim();
  key = key.replace(/^0(\d[LRC]?)$/, '$1');
  const ap = String(airport).toUpperCase().replace(/^K(SFO|OAK)$/, '$1');
  return RUNWAYS.find((r) => r.airport === ap && r.id === key) ?? null;
}

/**
 * Position of (x, z) in a runway end's frame: along = meters past the landing threshold along the
 * landing direction (negative = before it, on final), cross = meters right of the centerline.
 */
export function runwayFrame(rwy, x, z, out = {}) {
  const dx = x - rwy.threshold.x;
  const dz = z - rwy.threshold.z;
  out.along = dx * rwy.dir.x + dz * rwy.dir.z;
  // right of the landing direction = (-dir.z, dir.x) in x/z (+z = south)
  out.cross = -dx * rwy.dir.z + dz * rwy.dir.x;
  return out;
}

/**
 * ILS (or synthetic 3° path for non-ILS runways) deviation for a point in world space.
 * loc: degrees, positive = aircraft is RIGHT of the extended centerline (fly left).
 * gs: degrees, positive = aircraft is ABOVE the glide path (fly down).
 * Localizer antenna ~300 m beyond the far end; glide path origin abeam the touchdown point.
 * @returns {{loc:number, gs:number, distM:number, alongM:number, crossM:number, heightM:number, onFrontCourse:boolean}}
 */
export function ilsDeviation(rwy, x, y, z, out = {}) {
  const f = runwayFrame(rwy, x, z, _frame);
  const locDist = rwy.landingDistanceM + 300 - f.along; // distance to the localizer antenna
  out.loc = (Math.atan2(f.cross, Math.max(locDist, 1)) * 180) / Math.PI;
  const gsDeg = rwy.ils ? rwy.ils.glideslopeDeg : (rwy.papi?.angleDeg ?? 3);
  const dOrigin = rwy.glidepathOrigin.distM - f.along; // horizontal distance to the GS origin
  const h = y - rwy.elevation;
  out.gs = (Math.atan2(h, Math.max(Math.hypot(dOrigin, f.cross), 1)) * 180) / Math.PI - gsDeg;
  out.distM = Math.hypot(f.along, f.cross);
  out.alongM = f.along;
  out.crossM = f.cross;
  out.heightM = h;
  out.onFrontCourse = f.along < rwy.landingDistanceM;
  return out;
}
const _frame = {};

/** Nearest runway end whose extended centerline you are lined up with (within 3 km of the pavement), or null. */
export function runwayAt(x, z, airport = null) {
  let best = null;
  let bestD = Infinity;
  for (const r of RUNWAYS) {
    if (airport && r.airport !== airport) continue;
    const f = runwayFrame(r, x, z, _frame);
    const beforeStart = -r.displacedM;
    if (f.along < beforeStart - 3000 || f.along > r.landingDistanceM) continue;
    const d = Math.abs(f.cross);
    if (d < r.widthM / 2 + 150 && d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}
