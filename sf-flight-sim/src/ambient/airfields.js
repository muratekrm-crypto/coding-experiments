// Runway geometry used by the AI traffic. Prefers the airport agent's RUNWAYS (ctx.airports.RUNWAYS,
// src/world/airports/runways.js — one entry per runway END) and falls back to built-in copies of the
// real SFO/OAK ends so the ambient system also works stand-alone (sandbox, tests, missing airport data).
import { latLonToLocal } from '../core/geo.js';

const DEG = Math.PI / 180;

/**
 * Fallback runway ends (FAA data): landing threshold (thr), pavement start (start), heading TRUE,
 * pavement length, width, elevation, ILS glideslope / threshold crossing height.
 */
export const FALLBACK_RUNWAYS = [
  { airport: 'SFO', id: '28R', thr: [37.6139194, -122.3580583], start: [37.6135352, -122.3571421], heading: 297.8, length: 3617.83, width: 60.96, elevation: 4, gs: 3, tch: 16.76 },
  { airport: 'SFO', id: '28L', thr: [37.6120972, -122.3592639], start: [37.6117129, -122.3583477], heading: 297.8, length: 3468.99, width: 60.96, elevation: 4, gs: 2.85, tch: 16.15 },
  { airport: 'SFO', id: '1R', thr: [37.6076917, -122.3801389], start: [37.6063314, -122.3810408], heading: 27.8, length: 2636.31, width: 60.96, elevation: 4, gs: 3, tch: 15.2 },
  { airport: 'SFO', id: '1L', thr: [37.6094528, -122.3818972], start: [37.6078981, -122.3829279], heading: 27.8, length: 2331.65, width: 60.96, elevation: 4, gs: 3, tch: 15.2 },
  { airport: 'OAK', id: '30', thr: [37.7016944, -122.2145611], start: [37.7014933, -122.2142595], heading: 309.97, length: 3208.61, width: 45.72, elevation: 2.8, gs: 3, tch: 16.76 },
];

/**
 * Normalised runway end. (x, z) = LANDING threshold; (sx, sz) = pavement start (take-off start);
 * (ux, uz) = unit landing/take-off direction, (nx, nz) = its right-hand normal; length = pavement
 * length from (sx, sz); lda = landing distance from the threshold; startAlong = along-track position
 * of the pavement start relative to the threshold (≤ 0).
 * @typedef {{airport:string, id:string, x:number, z:number, sx:number, sz:number, heading:number,
 *   ux:number, uz:number, nx:number, nz:number, length:number, lda:number, startAlong:number,
 *   width:number, elevation:number, tch:number, gs:number, source:string}} AmbientRunway
 */

/** '01R' → '1R', 'RW28L' → '28L'. */
export function normalizeRunwayId(id) {
  return String(id ?? '')
    .toUpperCase()
    .replace(/^RWY?\s*/, '')
    .trim()
    .replace(/^0(\d[LRC]?)$/, '$1');
}

function finish(r) {
  const h = r.heading * DEG;
  r.ux = Math.sin(h);
  r.uz = -Math.cos(h);
  r.nx = -r.uz; // right-hand normal (looking along the landing direction)
  r.nz = r.ux;
  r.startAlong = (r.sx - r.x) * r.ux + (r.sz - r.z) * r.uz;
  if (!Number.isFinite(r.lda)) r.lda = r.length + r.startAlong;
  r.endX = r.sx + r.ux * r.length;
  r.endZ = r.sz + r.uz * r.length;
  return r;
}

function fromFallback(f) {
  const t = latLonToLocal(f.thr[0], f.thr[1]);
  const s = latLonToLocal(f.start[0], f.start[1]);
  return finish({
    airport: f.airport,
    id: f.id,
    x: t.x,
    z: t.z,
    sx: s.x,
    sz: s.z,
    heading: f.heading,
    length: f.length,
    lda: NaN,
    width: f.width,
    elevation: f.elevation,
    tch: f.tch,
    gs: f.gs,
    source: 'fallback',
  });
}

const pointXZ = (p) => {
  if (!p) return null;
  if (Number.isFinite(p.x) && Number.isFinite(p.z)) return { x: p.x, z: p.z };
  if (Number.isFinite(p.lat) && Number.isFinite(p.lon)) return latLonToLocal(p.lat, p.lon);
  return null;
};

/** Converts one entry of the airport agent's RUNWAYS (see src/world/airports/runways.js). */
function fromContract(r) {
  const thr = pointXZ(r.threshold);
  if (!thr) return null;
  const start = pointXZ(r.start) ?? thr;
  const end = pointXZ(r.end);
  let heading = r.headingTrue;
  if (!Number.isFinite(heading) && r.dir) heading = (Math.atan2(r.dir.x, -r.dir.z) / DEG + 360) % 360;
  if (!Number.isFinite(heading) && end) heading = (Math.atan2(end.x - start.x, -(end.z - start.z)) / DEG + 360) % 360;
  let length = r.lengthM;
  if (!Number.isFinite(length) && end) length = Math.hypot(end.x - start.x, end.z - start.z);
  if (!Number.isFinite(heading) || !Number.isFinite(length)) return null;
  return finish({
    airport: String(r.airport ?? '').toUpperCase(),
    id: normalizeRunwayId(r.id),
    x: thr.x,
    z: thr.z,
    sx: start.x,
    sz: start.z,
    heading,
    length,
    lda: Number.isFinite(r.landingDistanceM) ? r.landingDistanceM : NaN,
    width: Number.isFinite(r.widthM) ? r.widthM : 45,
    elevation: Number.isFinite(r.elevation) ? r.elevation : 4,
    tch: Number.isFinite(r.ils?.tchM) ? r.ils.tchM : 15.2,
    gs: Number.isFinite(r.ils?.glideslopeDeg) ? r.ils.glideslopeDeg : 3,
    source: 'airports',
  });
}

/**
 * Runway table for the AI: every fallback end, replaced by the contract version when the airport
 * agent provides one with the same airport + id. Extra contract ends are included too.
 * @param {Array<object> | null | undefined} contractRunways ctx.airports?.RUNWAYS
 * @param {{groundAt?: (x:number, z:number) => number}} [opts] exact pavement height sampler
 * @returns {Map<string, AmbientRunway>} keyed 'SFO 28R', 'SFO 1R', 'OAK 30'
 */
export function resolveRunways(contractRunways, { groundAt } = {}) {
  const map = new Map();
  for (const f of FALLBACK_RUNWAYS) map.set(`${f.airport} ${f.id}`, fromFallback(f));
  if (Array.isArray(contractRunways)) {
    for (const r of contractRunways) {
      let n = null;
      try {
        n = fromContract(r);
      } catch {
        n = null;
      }
      if (n && n.airport && n.id) map.set(`${n.airport} ${n.id}`, n);
    }
  }
  if (groundAt) {
    for (const r of map.values()) {
      // sample the pavement a little inside the runway (thresholds sit near the edge of paved areas)
      const h = groundAt(r.x + r.ux * 200, r.z + r.uz * 200);
      if (Number.isFinite(h) && h > -5 && h < 60) r.elevation = h;
    }
  }
  return map;
}

/** Along-track and cross-track coordinates of (x, z) in a runway frame (landing threshold origin). */
export function runwayFrame(r, x, z, out = {}) {
  const dx = x - r.x;
  const dz = z - r.z;
  out.along = dx * r.ux + dz * r.uz;
  out.cross = dx * r.nx + dz * r.nz;
  return out;
}
