// Geographic reference for the whole simulator.
//
// World frame (meters): +X = east, +Y = up, +Z = south (north = -Z). Right-handed, Y up, like three.js.
// Sea level is Y = 0. Heading 0° = north (-Z), 90° = east (+X).
//
// Projection: local equirectangular projection around ORIGIN using WGS84 meters-per-degree at the
// origin latitude. Error < ~0.3% over the map; what matters is that EVERY module uses these same
// functions (Python pipelines replicate them exactly — see tools/README.md).

export const ORIGIN = Object.freeze({ lat: 37.6213, lon: -122.379 }); // SFO airport reference point

const phi = (ORIGIN.lat * Math.PI) / 180;
export const M_PER_DEG_LAT = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
export const M_PER_DEG_LON = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);

/** lat/lon (degrees) -> local { x, z } meters. */
export function latLonToLocal(lat, lon, out = {}) {
  out.x = (lon - ORIGIN.lon) * M_PER_DEG_LON;
  out.z = -(lat - ORIGIN.lat) * M_PER_DEG_LAT;
  return out;
}

/** local x, z (meters) -> { lat, lon } degrees. */
export function localToLatLon(x, z, out = {}) {
  out.lat = ORIGIN.lat - z / M_PER_DEG_LAT;
  out.lon = ORIGIN.lon + x / M_PER_DEG_LON;
  return out;
}

/** Heading in degrees [0, 360) (0 = north, 90 = east) of a world-space direction (dx, dz). */
export function headingFromDir(dx, dz) {
  const h = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return (h + 360) % 360;
}

/** Unit world-space direction {x, z} for a heading in degrees. */
export function dirFromHeading(headingDeg, out = {}) {
  const r = (headingDeg * Math.PI) / 180;
  out.x = Math.sin(r);
  out.z = -Math.cos(r);
  return out;
}

/** Axis-aligned local-meter box of a lat/lon box. minZ is the NORTH edge. */
export function boundsFromLatLon({ south, north, west, east }) {
  const sw = latLonToLocal(south, west);
  const ne = latLonToLocal(north, east);
  return Object.freeze({ minX: sw.x, maxX: ne.x, minZ: ne.z, maxZ: sw.z });
}

// Modelled area: SF peninsula, SFO, the Bay, Marin incl. Mt Tamalpais, Oakland/Berkeley hills.
export const WORLD_LATLON = Object.freeze({ south: 37.45, north: 37.96, west: -122.65, east: -122.1 });
export const WORLD_BOUNDS = boundsFromLatLon(WORLD_LATLON); // ≈ 48.6 km (X) × 56.6 km (Z)

// High-detail core (15 m terrain / 10 m imagery): San Francisco, Golden Gate + Marin Headlands,
// Alcatraz, Treasure Island, SFO. Terrain and imagery pipelines both use exactly this box.
export const HI_LATLON = Object.freeze({ south: 37.585, north: 37.845, west: -122.535, east: -122.345 });
export const HI_BOUNDS = boundsFromLatLon(HI_LATLON);

export const FT = 0.3048; // meters per foot
export const KT = 0.514444; // m/s per knot
export const NM = 1852; // meters per nautical mile
export const FPM = 0.00508; // m/s per foot-per-minute
