// Astronomy for the sky: sun and moon positions, moon phase and the star-field rotation for
// San Francisco in late September 2026. Pure math (no three.js) so Vitest can check it.
//
// Time model: settings.timeOfDay is the PDT wall-clock hour (UTC-7). The sim lives on ONE evening
// and the following morning: hours >= 12 fall on BASE_DATE, hours < 12 on the next day. The date
// therefore advances at noon (moon below the horizon then: it is full), so scrubbing the clock
// through midnight is continuous for the sun, the moon and the stars.
//
// Accuracy: sun ~0.01 deg (Astronomical Almanac low-precision formulae), moon ~0.3 deg
// (main periodic terms + topocentric parallax). Plenty for rendering.
//
// World frame (src/core/geo.js): +X east, +Y up, +Z south.

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** Observer: central San Francisco. */
export const SITE = Object.freeze({ lat: 37.77, lon: -122.42 });
/** Evening of the simulated day (calendar date of the PDT evening): sunrise 07:03, noon 13:00, sunset 18:59; moon just past full (97 %). */
export const BASE_DATE = Object.freeze({ year: 2026, month: 9, day: 27 });
/** PDT = UTC - 7 h. */
export const UTC_OFFSET_H = -7;

const wrap360 = (a) => ((a % 360) + 360) % 360;

/** Julian day (UT) for the sim clock hour h (PDT). */
export function julianDayForClock(h) {
  const hh = ((h % 24) + 24) % 24;
  const dayOffset = hh < 12 ? 1 : 0;
  const ms = Date.UTC(BASE_DATE.year, BASE_DATE.month - 1, BASE_DATE.day + dayOffset) + (hh - UTC_OFFSET_H) * 3600e3;
  return ms / 86400000 + 2440587.5;
}

/** Sun: ecliptic longitude, right ascension, declination (deg) and distance (AU). d = JD - 2451545. */
export function sunEquatorial(d) {
  const g = wrap360(357.529 + 0.98560028 * d) * D2R;
  const q = wrap360(280.459 + 0.98564736 * d);
  const L = wrap360(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const e = (23.439 - 0.00000036 * d) * D2R;
  const Lr = L * D2R;
  const ra = wrap360(Math.atan2(Math.cos(e) * Math.sin(Lr), Math.cos(Lr)) * R2D);
  const dec = Math.asin(Math.sin(e) * Math.sin(Lr)) * R2D;
  return { lambda: L, ra, dec };
}

/** Moon: geocentric ecliptic λ, β, horizontal parallax and equatorial ra/dec (deg). d = JD - 2451545. */
export function moonEquatorial(d) {
  const T = d / 36525;
  const s = (a, b) => Math.sin(wrap360(a + b * T) * D2R);
  const c = (a, b) => Math.cos(wrap360(a + b * T) * D2R);
  const lambda = wrap360(
    218.32 + 481267.881 * T +
      6.29 * s(135.0, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22) +
      0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03),
  );
  const beta =
    5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89) - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21);
  const parallax =
    0.9508 + 0.0518 * c(135.0, 477198.87) + 0.0095 * c(259.3, -413335.36) + 0.0078 * c(235.7, 890534.22) +
    0.0028 * c(269.9, 954397.74);
  const e = (23.439 - 0.00000036 * d) * D2R;
  const l = lambda * D2R;
  const b = beta * D2R;
  const x = Math.cos(b) * Math.cos(l);
  const y = Math.cos(e) * Math.cos(b) * Math.sin(l) - Math.sin(e) * Math.sin(b);
  const z = Math.sin(e) * Math.cos(b) * Math.sin(l) + Math.cos(e) * Math.sin(b);
  return { lambda, beta, parallax, ra: wrap360(Math.atan2(y, x) * R2D), dec: Math.asin(z) * R2D };
}

/** Local sidereal time (deg) at Julian day jd for east longitude lon (deg). */
export function localSiderealTime(jd, lon = SITE.lon) {
  const d = jd - 2451545.0;
  return wrap360(280.46061837 + 360.98564736629 * d + lon);
}

/**
 * Equatorial (ra, dec in deg) -> world-space unit direction {x, y, z} for the observer at `lat`
 * with local sidereal time `lst` (deg).
 */
export function equatorialToWorld(ra, dec, lst, lat = SITE.lat, out = {}) {
  const H = (lst - ra) * D2R;
  const d = dec * D2R;
  const p = lat * D2R;
  const east = -Math.cos(d) * Math.sin(H);
  const north = Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(H) * Math.sin(p);
  const up = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(H) * Math.cos(p);
  out.x = east;
  out.y = up;
  out.z = -north;
  return out;
}

/** Elevation (deg) and azimuth (deg from north, clockwise) of a world direction. */
export function altAz(dir) {
  const alt = Math.asin(Math.max(-1, Math.min(1, dir.y))) * R2D;
  const az = wrap360(Math.atan2(dir.x, -dir.z) * R2D);
  return { alt, az };
}

/**
 * Everything the sky needs for the sim clock hour h (PDT).
 * @returns {{ jd:number, sunDir:{x,y,z}, sunElevation:number, sunAzimuth:number,
 *   moonDir:{x,y,z}, moonElevation:number, moonAzimuth:number, moonPhase:number (0 new … 0.5 full … 1),
 *   moonIllumination:number (0..1 lit fraction), lst:number (deg),
 *   celestial:number[9] (column-major 3x3: equatorial cartesian -> world) }}
 */
export function skyState(h) {
  const jd = julianDayForClock(h);
  const d = jd - 2451545.0;
  const lst = localSiderealTime(jd);
  const sun = sunEquatorial(d);
  const sunDir = equatorialToWorld(sun.ra, sun.dec, lst);
  const moon = moonEquatorial(d);
  const moonGeo = equatorialToWorld(moon.ra, moon.dec, lst);
  // topocentric correction: the moon sits lower by ~parallax * cos(alt)
  const mAlt = Math.asin(moonGeo.y);
  const altTopo = mAlt - moon.parallax * D2R * Math.cos(mAlt);
  const horiz = Math.hypot(moonGeo.x, moonGeo.z) || 1;
  const moonDir = {
    x: (moonGeo.x / horiz) * Math.cos(altTopo),
    y: Math.sin(altTopo),
    z: (moonGeo.z / horiz) * Math.cos(altTopo),
  };
  // phase from the elongation along the ecliptic
  const elong = wrap360(moon.lambda - sun.lambda);
  const cosPsi = Math.cos(moon.beta * D2R) * Math.cos(elong * D2R);
  const moonIllumination = (1 - cosPsi) / 2;
  const moonPhase = elong / 360;
  // celestial rotation matrix (columns = images of the equatorial basis vectors)
  const ex = equatorialToWorld(0, 0, lst);
  const ey = equatorialToWorld(90, 0, lst);
  const ez = equatorialToWorld(0, 90, lst);
  const s = altAz(sunDir);
  const m = altAz(moonDir);
  return {
    jd,
    lst,
    sunDir,
    sunElevation: s.alt,
    sunAzimuth: s.az,
    moonDir,
    moonElevation: m.alt,
    moonAzimuth: m.az,
    moonPhase,
    moonIllumination,
    celestial: [ex.x, ex.y, ex.z, ey.x, ey.y, ey.z, ez.x, ez.y, ez.z],
  };
}

/** Sun elevation (deg) at clock hour h. */
export function sunElevationAt(h) {
  return skyState(h).sunElevation;
}

function bisect(f, a, b, iters = 40) {
  let fa = f(a);
  for (let i = 0; i < iters; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fa * fm <= 0) b = m;
    else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

/**
 * Sunrise, solar noon and sunset (PDT clock hours) of the simulated day: sunrise on the morning,
 * sunset on the evening (standard -0.833 deg altitude incl. refraction and the solar radius).
 */
export function sunTimes() {
  const f = (h) => sunElevationAt(h) + 0.833;
  const sunrise = bisect(f, 5, 9);
  const sunset = bisect(f, 17, 21);
  // solar noon = max elevation (golden-section on the afternoon side of the date switch)
  let a = 12;
  let b = 14.5;
  for (let i = 0; i < 60; i++) {
    const m1 = a + (b - a) * 0.382;
    const m2 = a + (b - a) * 0.618;
    if (sunElevationAt(m1) < sunElevationAt(m2)) a = m1;
    else b = m2;
  }
  const noon = (a + b) / 2;
  return { sunrise, noon, sunset, noonElevation: sunElevationAt(noon) };
}

/** "07:03" style formatting of clock hours. */
export function formatClock(h) {
  const t = Math.round((((h % 24) + 24) % 24) * 60);
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
