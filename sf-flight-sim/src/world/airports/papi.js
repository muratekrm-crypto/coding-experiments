// Precision Approach Path Indicator geometry + indication (pure JS; the light shader mirrors it).
//
// Four units on the LEFT of the runway, the inner one 15 m outside the edge, 9 m apart. Unit
// settings are glide-path + [-30', -10', +10', +30'] from the OUTER unit to the INNER one (FAA: the
// unit nearest the runway has the highest setting). A unit shows WHITE when the viewer is above its
// setting, RED below — on the glide path: white-white-red-red (outer -> inner, i.e. left to right).
// The bar sits where its on-path ray, tilted at the glide-path angle, crosses the threshold at the
// runway's TCH, so PAPI and ILS agree.

export const PAPI_OFFSETS_DEG = Object.freeze([-0.5, -1 / 6, 1 / 6, 0.5]); // outer -> inner
export const PAPI_UNIT_HEIGHT = 0.9; // lens centre above the pavement (m)
export const PAPI_EDGE_OFFSET = 15; // inner unit: metres outside the runway edge
export const PAPI_SPACING = 9; // metres between units
/** Width of the pink transition band (deg) — real PAPIs switch within ~3 arc-minutes. */
export const PAPI_TRANSITION_DEG = 0.05;

/**
 * PAPI bar of a runway end.
 * @param {object} rw RUNWAYS entry
 * @returns {{ runway:string, airport:string, distM:number, glideDeg:number,
 *   units: {x:number, y:number, z:number, angleDeg:number}[] }} units ordered outer -> inner
 */
export function papiFor(rw) {
  const g = (rw.glidePathDeg * Math.PI) / 180;
  const distM = (rw.tchM - PAPI_UNIT_HEIGHT) / Math.tan(g);
  // left of the landing direction (dx, dz) in x-east/z-south is (dz, -dx)
  const lx = rw.dir.z;
  const lz = -rw.dir.x;
  const units = PAPI_OFFSETS_DEG.map((off, i) => {
    const lat = rw.widthM / 2 + PAPI_EDGE_OFFSET + (3 - i) * PAPI_SPACING;
    return {
      x: rw.threshold.x + rw.dir.x * distM + lx * lat,
      y: rw.elevation + PAPI_UNIT_HEIGHT,
      z: rw.threshold.z + rw.dir.z * distM + lz * lat,
      angleDeg: rw.glidePathDeg + off,
    };
  });
  return { runway: rw.id, airport: rw.airport, distM, glideDeg: rw.glidePathDeg, units };
}

/** Elevation angle (deg) of the viewer seen from a unit. */
export function viewerAngleDeg(unit, viewer) {
  const dx = viewer.x - unit.x;
  const dz = viewer.z - unit.z;
  return (Math.atan2(viewer.y - unit.y, Math.hypot(dx, dz)) * 180) / Math.PI;
}

/**
 * What the viewer sees: 'W' / 'R' per unit, outer -> inner (left -> right from the approach).
 * @returns {string} e.g. 'WWRR' (on path), 'WWWW' (high), 'RRRR' (low)
 */
export function papiIndication(papi, viewer) {
  let s = '';
  for (const u of papi.units) s += viewerAngleDeg(u, viewer) > u.angleDeg ? 'W' : 'R';
  return s;
}
