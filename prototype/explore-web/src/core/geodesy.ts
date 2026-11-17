// WGS84 geodesy. Portable: no engine, DOM or Cesium imports allowed in src/core.
// All heights here are ELLIPSOIDAL (h). Orthometric heights (H = h - N) need a geoid
// model (EGM2008 / Turkish national geoid); that is tracked as P1-GEO-03 and is NOT
// implemented in this spike.

/** WGS84 defining constants (NIMA TR8350.2). */
export const WGS84_A = 6378137.0;
export const WGS84_F = 1 / 298.257223563;
export const WGS84_B = WGS84_A * (1 - WGS84_F);
export const WGS84_E2 = WGS84_F * (2 - WGS84_F);

export interface Geodetic {
  latRad: number;
  lonRad: number;
  /** Ellipsoidal height, metres. */
  hM: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Prime-vertical radius of curvature N(lat). */
export function primeVerticalRadius(latRad: number): number {
  const s = Math.sin(latRad);
  return WGS84_A / Math.sqrt(1 - WGS84_E2 * s * s);
}

/** Meridian radius of curvature M(lat). */
export function meridianRadius(latRad: number): number {
  const s = Math.sin(latRad);
  return (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * s * s, 1.5);
}

export function geodeticToEcef(g: Geodetic): Vec3 {
  const n = primeVerticalRadius(g.latRad);
  const cl = Math.cos(g.latRad);
  return {
    x: (n + g.hM) * cl * Math.cos(g.lonRad),
    y: (n + g.hM) * cl * Math.sin(g.lonRad),
    z: (n * (1 - WGS84_E2) + g.hM) * Math.sin(g.latRad),
  };
}

/** Iterative ECEF -> geodetic; converges to sub-millimetre for |h| < 100 km. */
export function ecefToGeodetic(p: Vec3): Geodetic {
  const lonRad = Math.atan2(p.y, p.x);
  const rho = Math.hypot(p.x, p.y);
  let latRad = Math.atan2(p.z, rho * (1 - WGS84_E2));
  let hM = 0;
  for (let i = 0; i < 8; i++) {
    const n = primeVerticalRadius(latRad);
    hM = rho / Math.cos(latRad) - n;
    latRad = Math.atan2(p.z, rho * (1 - (WGS84_E2 * n) / (n + hM)));
  }
  return { latRad, lonRad, hM };
}

/** Vector from `origin` to `target` expressed in the local East-North-Up frame at `origin`. */
export function enuFromTo(origin: Geodetic, target: Geodetic): Vec3 {
  const o = geodeticToEcef(origin);
  const t = geodeticToEcef(target);
  const dx = t.x - o.x;
  const dy = t.y - o.y;
  const dz = t.z - o.z;
  const sl = Math.sin(origin.latRad);
  const cl = Math.cos(origin.latRad);
  const so = Math.sin(origin.lonRad);
  const co = Math.cos(origin.lonRad);
  return {
    x: -so * dx + co * dy,
    y: -sl * co * dx - sl * so * dy + cl * dz,
    z: cl * co * dx + cl * so * dy + sl * dz,
  };
}

/** Advance a geodetic position by a local ENU velocity (m/s) over dt seconds. */
export function stepGeodetic(g: Geodetic, vE: number, vN: number, vU: number, dt: number): Geodetic {
  const m = meridianRadius(g.latRad);
  const n = primeVerticalRadius(g.latRad);
  return {
    latRad: g.latRad + (vN * dt) / (m + g.hM),
    lonRad: g.lonRad + (vE * dt) / ((n + g.hM) * Math.cos(g.latRad)),
    hM: g.hM + vU * dt,
  };
}
