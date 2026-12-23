// Local world frame: x = east, y = up (MSL), z = south, metres.
// Origin is downtown San Francisco; the projection is a scaled plate carrée,
// which stays within a few metres of true distance over the play area.
export const LAT0 = 37.78, LON0 = -122.42;
export const MLAT = 110992.3, MLON = 88094.3;
export const R_EARTH = 6371000;
export const ll2xz = (lat, lon) => [(lon - LON0) * MLON, -(lat - LAT0) * MLAT];
export const xz2ll = (x, z) => [LAT0 - z / MLAT, LON0 + x / MLON];

export const KT = 0.514444;          // knots -> m/s
export const FT = 0.3048;            // feet  -> m
export const NM = 1852;
export const DEG = Math.PI / 180;
export const G0 = 9.80665;
export const MAG_VAR = 13.1 * DEG;   // easterly variation around the Bay

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapPi = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export const wrap360 = a => { a %= 360; return a < 0 ? a + 360 : a; };
export const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

// small deterministic generator so every session builds the same city
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
