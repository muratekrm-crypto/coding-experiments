// Low-precision sun & moon ephemeris for the San Francisco sky (pure math, no three.js).
//
// Accuracy: sun ~0.01°, moon ~0.3° — plenty for lighting and a pretty sky.
// Time convention: `timeOfDay` in the sim is LOCAL CLOCK TIME in San Francisco on a fixed
// late-September date (Pacific Daylight Time, UTC−7). On 2026-09-27: sunrise ≈ 07:03,
// solar noon ≈ 12:59, sunset ≈ 18:56 PDT, and the Harvest full moon rises around sunset.
//
// World frame (see src/core/geo.js): +X east, +Y up, +Z south.

const DEG = Math.PI / 180;

/** The simulated date (late September) and time zone. */
export const SIM_DATE = Object.freeze({ year: 2026, month: 9, day: 27, utcOffsetHours: -7 });

/** San Francisco (city centre) — close enough for the whole Bay Area. */
export const SF_LATLON = Object.freeze({ lat: 37.7749, lon: -122.4194 });

/** Julian day for a Gregorian calendar date + UT hours. */
export function julianDay(year, month, day, utHours = 0) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5 + utHours / 24;
}

/**
 * Night-continuous hours: morning hours (< 12) belong to the *next* day, so the moon and stars
 * move continuously through midnight (the seam sits at noon, when the moon is below the horizon).
 */
export const nightHours = (h) => (h < 12 ? h + 24 : h);

/** Julian day for local clock hours (0..24) on the simulated date. */
export function julianDayForLocalTime(hours, date = SIM_DATE) {
  return julianDay(date.year, date.month, date.day, hours - date.utcOffsetHours);
}

const norm360 = (a) => ((a % 360) + 360) % 360;

/** Greenwich mean sidereal time in degrees. */
export function gmstDeg(jd) {
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0));
}

/** Local sidereal time in radians (east longitude positive). */
export function localSiderealTime(jd, lonDeg) {
  return norm360(gmstDeg(jd) + lonDeg) * DEG;
}

/** Sun equatorial coordinates {ra, dec} (radians) and mean obliquity. */
export function sunEquatorial(jd) {
  const n = jd - 2451545.0;
  const L = norm360(280.46 + 0.9856474 * n);
  const g = norm360(357.528 + 0.9856003 * n) * DEG;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  return { ra, dec, lambda, eps };
}

/** Moon equatorial coordinates {ra, dec} (radians), geocentric, low precision. */
export function moonEquatorial(jd) {
  const d = jd - 2451545.0;
  const L = norm360(218.316 + 13.176396 * d); // mean longitude
  const M = norm360(134.963 + 13.064993 * d) * DEG; // mean anomaly
  const F = norm360(93.272 + 13.22935 * d) * DEG; // argument of latitude
  const D = norm360(297.85 + 12.190749 * d) * DEG; // mean elongation
  const Ms = norm360(357.529 + 0.98560028 * d) * DEG; // sun mean anomaly
  // main periodic terms (longitude, latitude)
  const lambda =
    (L +
      6.289 * Math.sin(M) +
      1.274 * Math.sin(2 * D - M) +
      0.658 * Math.sin(2 * D) +
      0.214 * Math.sin(2 * M) -
      0.186 * Math.sin(Ms) -
      0.114 * Math.sin(2 * F)) *
    DEG;
  const beta = (5.128 * Math.sin(F) + 0.28 * Math.sin(M + F) + 0.277 * Math.sin(M - F)) * DEG;
  const eps = (23.439 - 0.0000004 * d) * DEG;
  const ra = Math.atan2(
    Math.sin(lambda) * Math.cos(eps) - Math.tan(beta) * Math.sin(eps),
    Math.cos(lambda),
  );
  const dec = Math.asin(Math.sin(beta) * Math.cos(eps) + Math.cos(beta) * Math.sin(eps) * Math.sin(lambda));
  return { ra, dec, lambda, beta };
}

/** Equatorial (ra, dec) -> horizontal {altitude, azimuth} (radians; azimuth from north, clockwise). */
export function equatorialToHorizontal(ra, dec, jd, latDeg, lonDeg) {
  const H = localSiderealTime(jd, lonDeg) - ra;
  const phi = latDeg * DEG;
  const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  let azimuth = Math.atan2(
    -Math.cos(dec) * Math.sin(H),
    Math.sin(dec) * Math.cos(phi) - Math.cos(dec) * Math.sin(phi) * Math.cos(H),
  );
  if (azimuth < 0) azimuth += 2 * Math.PI;
  return { altitude, azimuth };
}

/** Atmospheric refraction (radians) to add to a true altitude (Saemundsson). */
export function refraction(altitude) {
  const a = altitude / DEG;
  if (a < -2) return 0;
  const R = 1.02 / Math.tan((a + 10.3 / (a + 5.11)) * DEG); // arcminutes
  return (Math.max(0, R) / 60) * DEG;
}

/** Horizontal coords -> unit world vector {x, y, z} (x east, y up, z south). */
export function horizontalToWorld(altitude, azimuth, out = {}) {
  const c = Math.cos(altitude);
  out.x = c * Math.sin(azimuth);
  out.y = Math.sin(altitude);
  out.z = -c * Math.cos(azimuth);
  return out;
}

/**
 * Sun position for local clock hours on the simulated date.
 * @returns {{altitude:number, apparentAltitude:number, azimuth:number, dir:{x,y,z}}} radians; dir = unit, towards sun (apparent)
 */
export function sunPosition(hours, { date = SIM_DATE, lat = SF_LATLON.lat, lon = SF_LATLON.lon } = {}) {
  const jd = julianDayForLocalTime(hours, date);
  const { ra, dec } = sunEquatorial(jd);
  const h = equatorialToHorizontal(ra, dec, jd, lat, lon);
  const apparentAltitude = h.altitude + refraction(h.altitude);
  return { ...h, apparentAltitude, dir: horizontalToWorld(apparentAltitude, h.azimuth) };
}

/**
 * Moon position + phase for local clock hours on the simulated date.
 * illumination: lit fraction of the disc 0..1 (0.5 = quarter, 1 = full).
 */
export function moonPosition(hours, { date = SIM_DATE, lat = SF_LATLON.lat, lon = SF_LATLON.lon } = {}) {
  const jd = julianDayForLocalTime(nightHours(hours), date);
  const m = moonEquatorial(jd);
  const s = sunEquatorial(jd);
  const h = equatorialToHorizontal(m.ra, m.dec, jd, lat, lon);
  // topocentric parallax (~0.95° * cos(alt)) lowers the moon a little
  const alt = h.altitude - 0.0166 * Math.cos(h.altitude);
  const apparentAltitude = alt + refraction(alt);
  // elongation between sun and moon (geocentric)
  const cosPsi =
    Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra);
  const illumination = (1 - cosPsi) / 2;
  return { altitude: alt, apparentAltitude, azimuth: h.azimuth, illumination, dir: horizontalToWorld(apparentAltitude, h.azimuth) };
}

/**
 * Rotation that takes equatorial unit vectors (x → RA 0h, y → dec +90° (celestial pole), z → RA 6h)
 * into the world frame for the given time. Returns a column-major 3x3 array (THREE.Matrix3.fromArray compatible).
 */
export function equatorialToWorldMatrix(hours, { date = SIM_DATE, lat = SF_LATLON.lat, lon = SF_LATLON.lon } = {}) {
  const jd = julianDayForLocalTime(nightHours(hours), date);
  // basis images: transform a few directions and read them back
  const col = (ra, dec) => {
    const h = equatorialToHorizontal(ra, dec, jd, lat, lon);
    return horizontalToWorld(h.altitude, h.azimuth);
  };
  const ex = col(0, 0);
  const ey = col(0, Math.PI / 2);
  const ez = col(Math.PI / 2, 0);
  return [ex.x, ex.y, ex.z, ey.x, ey.y, ey.z, ez.x, ez.y, ez.z];
}

/** Degrees helper for tests/UI. */
export const toDeg = (r) => r / DEG;

/**
 * Search the local time (hours) when the sun's apparent upper limb crosses the horizon.
 * kind: 'rise' | 'set'. Used by tests and could be shown by the UI.
 */
export function sunEventTime(kind, opts) {
  const target = -0.833 * DEG; // standard: refraction + semi-diameter
  const f = (t) => {
    const jd = julianDayForLocalTime(t, opts?.date ?? SIM_DATE);
    const { ra, dec } = sunEquatorial(jd);
    return equatorialToHorizontal(ra, dec, jd, opts?.lat ?? SF_LATLON.lat, opts?.lon ?? SF_LATLON.lon).altitude - target;
  };
  let a = kind === 'rise' ? 3 : 13;
  let b = kind === 'rise' ? 11 : 22;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    const rising = kind === 'rise';
    if ((fm > 0) === rising) b = m;
    else a = m;
  }
  return (a + b) / 2;
}
