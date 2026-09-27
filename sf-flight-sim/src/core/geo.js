// Geographic reference for the whole simulator.
//
// World frame (meters, float):  +X = east, +Y = up, +Z = south  (so north is -Z).
// This matches three.js conventions (right-handed, Y up). Heading 0° = north (-Z),
// 90° = east (+X). Sea level is Y = 0.
//
// Projection: local linear (equirectangular) projection around ORIGIN using the
// WGS84 meters-per-degree at the origin latitude. Error is < ~0.3% across the map,
// and — more importantly — every module uses these same functions, so everything
// lines up with everything else.

export const ORIGIN = Object.freeze({ lat: 37.6213, lon: -122.3790 }); // SFO airport reference point

const phi = (ORIGIN.lat * Math.PI) / 180;
export const M_PER_DEG_LAT =
  111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
export const M_PER_DEG_LON =
  111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);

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

/** Heading in degrees (0 = north, 90 = east) from a world-space direction (dx, dz). */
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

// Playable/modelled area: SF peninsula, SFO, the Bay, Marin (incl. Mt Tam), Oakland/Berkeley hills.
export const WORLD_LATLON = Object.freeze({
  south: 37.45,
  north: 37.96,
  west: -122.65,
  east: -122.1,
});

const sw = latLonToLocal(WORLD_LATLON.south, WORLD_LATLON.west);
const ne = latLonToLocal(WORLD_LATLON.north, WORLD_LATLON.east);
/** Same area in local meters. minZ is the NORTH edge (north = -Z). */
export const WORLD_BOUNDS = Object.freeze({
  minX: sw.x,
  maxX: ne.x,
  minZ: ne.z,
  maxZ: sw.z,
  get width() { return this.maxX - this.minX; },
  get depth() { return this.maxZ - this.minZ; },
});

export const FT = 0.3048; // meters per foot
export const KT = 0.514444; // m/s per knot
export const NM = 1852; // meters per nautical mile
