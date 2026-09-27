// Geographic helpers. THE projection used everywhere (runtime AND the Python data
// pipeline in tools/data/ must use exactly these formulas).
//
// World frame (meters, right-handed, Three.js Y-up):
//   +X = East, +Y = Up (meters above mean sea level), +Z = South  (so -Z = North)
//   Origin (0,0,0) = ORIGIN lat/lon at sea level.
// Projection: local equirectangular about ORIGIN using the WGS84 meters-per-degree
// series at the origin latitude. Accurate to ~0.2% inside the 36 km inner region.

export const ORIGIN = Object.freeze({ lat: 37.725, lon: -122.38 });

const phi = (ORIGIN.lat * Math.PI) / 180;
export const M_PER_DEG_LAT =
  111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi) - 0.0023 * Math.cos(6 * phi);
export const M_PER_DEG_LON =
  111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);

/** Magnetic variation at SFO (degrees, East positive). magnetic = true - MAG_VAR */
export const MAG_VAR = 12.9;

/** lon/lat (degrees) -> local {x, z} meters */
export function lonLatToLocal(lon, lat, out = {}) {
  out.x = (lon - ORIGIN.lon) * M_PER_DEG_LON;
  out.z = -(lat - ORIGIN.lat) * M_PER_DEG_LAT;
  return out;
}

/** local x,z meters -> {lon, lat} degrees */
export function localToLonLat(x, z, out = {}) {
  out.lon = ORIGIN.lon + x / M_PER_DEG_LON;
  out.lat = ORIGIN.lat - z / M_PER_DEG_LAT;
  return out;
}

/** True heading in degrees [0,360) of a horizontal direction (dx east, dz south). 0 = North (-Z), 90 = East (+X). */
export function headingOf(dx, dz) {
  const h = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return (h + 360) % 360;
}

/** Unit horizontal direction {x, z} for a true heading in degrees. */
export function dirOfHeading(deg, out = {}) {
  const r = (deg * Math.PI) / 180;
  out.x = Math.sin(r);
  out.z = -Math.cos(r);
  return out;
}

export const FT = 0.3048;          // meters per foot
export const KT = 0.514444;        // m/s per knot
export const NM = 1852;            // meters per nautical mile
export const FPM = 0.00508;        // m/s per ft/min

// Approximate reference coordinates (WGS84). The data pipeline produces precise,
// data-derived positions in engine.data.landmarks / engine.data.airport — prefer those.
export const PLACES = Object.freeze({
  sfo:               { lat: 37.6189, lon: -122.3750, name: 'SFO' },
  goldenGateCenter:  { lat: 37.8199, lon: -122.4783, name: 'Golden Gate Bridge' },
  goldenGateSouthEnd:{ lat: 37.8073, lon: -122.4747 },   // toll plaza side
  goldenGateNorthEnd:{ lat: 37.8324, lon: -122.4810 },   // Vista Point side
  bayBridgeWestAnch: { lat: 37.7985, lon: -122.3770, name: 'Bay Bridge' },
  yerbaBuena:        { lat: 37.8104, lon: -122.3649, name: 'Yerba Buena Island' },
  treasureIsland:    { lat: 37.8240, lon: -122.3708, name: 'Treasure Island' },
  transamerica:      { lat: 37.79518, lon: -122.40279, name: 'Transamerica Pyramid' },
  salesforce:        { lat: 37.78976, lon: -122.39679, name: 'Salesforce Tower' },
  coitTower:         { lat: 37.80239, lon: -122.40582, name: 'Coit Tower' },
  sutroTower:        { lat: 37.75523, lon: -122.45280, name: 'Sutro Tower' },
  ferryBuilding:     { lat: 37.79551, lon: -122.39346, name: 'Ferry Building' },
  cityHall:          { lat: 37.77927, lon: -122.41925, name: 'City Hall' },
  palaceFineArts:    { lat: 37.80291, lon: -122.44842, name: 'Palace of Fine Arts' },
  alcatraz:          { lat: 37.82658, lon: -122.42292, name: 'Alcatraz' },
  oraclePark:        { lat: 37.77858, lon: -122.38927, name: 'Oracle Park' },
  chaseCenter:       { lat: 37.76797, lon: -122.38751, name: 'Chase Center' },
  twinPeaks:         { lat: 37.75440, lon: -122.44767, name: 'Twin Peaks' },
  fortPoint:         { lat: 37.81065, lon: -122.47701, name: 'Fort Point' },
  pier39:            { lat: 37.80867, lon: -122.40983, name: 'Pier 39' },
  goldenGatePark:    { lat: 37.76938, lon: -122.48621, name: 'Golden Gate Park' },
  presidio:          { lat: 37.79890, lon: -122.46620, name: 'Presidio' },
  angelIsland:       { lat: 37.86087, lon: -122.43293, name: 'Angel Island' },
  sausalito:         { lat: 37.85909, lon: -122.48525, name: 'Sausalito' },
  mountTam:          { lat: 37.92935, lon: -122.57771, name: 'Mt. Tamalpais' },
  mountDiablo:       { lat: 37.88183, lon: -121.91413, name: 'Mt. Diablo' },
  oaklandDowntown:   { lat: 37.80437, lon: -122.27080, name: 'Oakland' },
  oaklandPortCranes: { lat: 37.7970,  lon: -122.3180,  name: 'Port of Oakland' },
  oceanBeach:        { lat: 37.75944, lon: -122.51074, name: 'Ocean Beach' },
});

/** Convenience: PLACES key -> local {x, z}. */
export function placeLocal(key) {
  const p = PLACES[key];
  return p ? lonLatToLocal(p.lon, p.lat) : null;
}
