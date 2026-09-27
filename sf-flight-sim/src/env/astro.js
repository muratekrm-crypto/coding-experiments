// Astronomy for the sky: sun, moon and sidereal time for San Francisco in late September.
//
// Pure math (no three.js) so it runs in Vitest. Accuracy: sun ≈ 0.01° (NOAA/Meeus low-precision),
// moon ≈ 0.2° (Meeus ch. 47, main periodic terms + topocentric parallax) — far better than the eye
// can tell at a 0.5° disc.
//
// Directions are returned in the WORLD frame of src/core/geo.js: +X east, +Y up, +Z south.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

/** Observer: San Francisco (the whole 50 km map shares one sky). */
export const OBSERVER = Object.freeze({ lat: 37.77, lon: -122.42 });

/**
 * The simulated date: settings.timeOfDay is Pacific Daylight clock time on this day (UTC−7).
 * 2026-09-27: sunrise ≈ 07:02, solar noon ≈ 13:00, sunset ≈ 18:58 PDT, moon one day past full
 * (the Harvest Moon rises in the east around 19:40 — moonlight on the Bay all night).
 */
export const SIM_DATE = Object.freeze({ year: 2026, month: 9, day: 27, utcOffsetHours: -7 });

const wrap360 = (a) => ((a % 360) + 360) % 360;

/** Julian Day for a Gregorian calendar date; `day` may be fractional (UTC). */
export function julianDay(year, month, day) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

/**
 * Julian Day of a local clock time (hours) in the simulated "day": afternoon/evening hours (≥ 12)
 * fall on SIM_DATE, morning hours (< 12) on the NEXT morning — so one continuous night runs from
 * sunset through midnight to sunrise (the moon and stars never jump during a night time-lapse; the
 * seam is at noon, when both are below the horizon / invisible).
 */
export function julianDayForLocalTime(hours, date = SIM_DATE) {
  const h = ((hours % 24) + 24) % 24;
  const utcHours = h - date.utcOffsetHours + (h < 12 ? 24 : 0);
  return julianDay(date.year, date.month, date.day + utcHours / 24);
}

/** Greenwich mean sidereal time in degrees. */
export function gmstDeg(jd) {
  const T = (jd - 2451545.0) / 36525;
  return wrap360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000);
}

/** Local sidereal time in degrees for an east-positive longitude. */
export function lstDeg(jd, lonDeg = OBSERVER.lon) {
  return wrap360(gmstDeg(jd) + lonDeg);
}

function obliquityDeg(T) {
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const omega = 125.04 - 1934.136 * T;
  return eps0 + 0.00256 * Math.cos(omega * RAD);
}

/** Apparent geocentric position of the sun: { ra, dec, lambda (ecliptic longitude), distanceAU } in degrees. */
export function sunEquatorial(jd) {
  const T = (jd - 2451545.0) / 36525;
  const L0 = wrap360(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C =
    Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const v = M + C;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(v * RAD));
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps = obliquityDeg(T) * RAD;
  const lr = lambda * RAD;
  const ra = wrap360(Math.atan2(Math.cos(eps) * Math.sin(lr), Math.cos(lr)) * DEG);
  const dec = Math.asin(Math.sin(eps) * Math.sin(lr)) * DEG;
  return { ra, dec, lambda: wrap360(lambda), distanceAU: R };
}

// Meeus ch. 47 periodic terms (largest ones). [D, M, M', F, coefficient]
// Longitude (1e-6 deg) and distance (1e-3 km) share arguments.
const MOON_LR = [
  [0, 0, 1, 0, 6288774, -20905355],
  [2, 0, -1, 0, 1274027, -3699111],
  [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888],
  [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158],
  [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586],
  [0, 1, -1, 0, -40923, -129620],
  [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755],
  [2, 0, 0, -2, 15327, 10321],
  [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782],
  [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636],
  [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379],
  [1, 1, 0, 0, 4987, -16675],
  [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445],
  [4, 0, 0, 0, 3861, -11650],
  [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003],
  [2, 0, -1, 2, -2602, 0],
  [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322],
  [2, -2, 0, 0, 2236, -9884],
];
const MOON_B = [
  [0, 0, 0, 1, 5128122],
  [0, 0, 1, 1, 280602],
  [0, 0, 1, -1, 277693],
  [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573],
  [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266],
  [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216],
  [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200],
  [2, 1, 0, -1, -3359],
  [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065],
  [0, 1, -1, -1, -1870],
  [4, 0, -1, -1, 1828],
  [0, 1, 0, 1, -1794],
];

/** Geocentric moon: { ra, dec, lambda, beta (ecliptic), distanceKm } in degrees. */
export function moonEquatorial(jd) {
  const T = (jd - 2451545.0) / 36525;
  const Lp = wrap360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
  const D = wrap360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T);
  const M = wrap360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T);
  const Mp = wrap360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T);
  const F = wrap360(93.272095 + 483202.0175233 * T - 0.0036539 * T * T);
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const A1 = wrap360(119.75 + 131.849 * T);
  const A2 = wrap360(53.09 + 479264.29 * T);
  const A3 = wrap360(313.45 + 481266.484 * T);
  let sl = 0;
  let sr = 0;
  for (const [d, m, mp, f, cl, cr] of MOON_LR) {
    const arg = (d * D + m * M + mp * Mp + f * F) * RAD;
    const e = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sl += cl * e * Math.sin(arg);
    sr += cr * e * Math.cos(arg);
  }
  let sb = 0;
  for (const [d, m, mp, f, cb] of MOON_B) {
    const arg = (d * D + m * M + mp * Mp + f * F) * RAD;
    const e = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sb += cb * e * Math.sin(arg);
  }
  sl += 3958 * Math.sin(A1 * RAD) + 1962 * Math.sin((Lp - F) * RAD) + 318 * Math.sin(A2 * RAD);
  sb += -2235 * Math.sin(Lp * RAD) + 382 * Math.sin(A3 * RAD) + 175 * Math.sin((A1 - F) * RAD) +
    175 * Math.sin((A1 + F) * RAD) + 127 * Math.sin((Lp - Mp) * RAD) - 115 * Math.sin((Lp + Mp) * RAD);
  const lambda = wrap360(Lp + sl / 1e6);
  const beta = sb / 1e6;
  const distanceKm = 385000.56 + sr / 1000;
  const eps = obliquityDeg(T) * RAD;
  const lr = lambda * RAD;
  const br = beta * RAD;
  const ra = wrap360(Math.atan2(Math.sin(lr) * Math.cos(eps) - Math.tan(br) * Math.sin(eps), Math.cos(lr)) * DEG);
  const dec = Math.asin(Math.sin(br) * Math.cos(eps) + Math.cos(br) * Math.sin(eps) * Math.sin(lr)) * DEG;
  return { ra, dec, lambda, beta, distanceKm };
}

/**
 * Equatorial (ra, dec in degrees) → horizontal { altitude, azimuth } (degrees; azimuth from north,
 * clockwise through east) for an observer, at sidereal time lst (degrees).
 */
export function equatorialToHorizontal(ra, dec, lst, lat = OBSERVER.lat) {
  const H = (lst - ra) * RAD;
  const d = dec * RAD;
  const p = lat * RAD;
  const sinAlt = Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
  const azimuth = wrap360(
    Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(H)) * DEG,
  );
  return { altitude, azimuth };
}

/** Atmospheric refraction (degrees) to add to a geometric altitude (Sæmundsson, 10 °C, 1010 hPa). */
export function refractionDeg(altitude) {
  if (altitude < -2) return 0;
  const h = Math.max(altitude, -1.9);
  return 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60;
}

/** World-frame unit direction (+X east, +Y up, +Z south) for altitude/azimuth in degrees. */
export function horizontalToWorld(altitude, azimuth, out = { x: 0, y: 0, z: 0 }) {
  const a = altitude * RAD;
  const z = azimuth * RAD;
  out.x = Math.sin(z) * Math.cos(a);
  out.y = Math.sin(a);
  out.z = -Math.cos(z) * Math.cos(a);
  return out;
}

/** Geometric sun altitude/azimuth (degrees) at a local clock time on SIM_DATE. */
export function sunHorizontal(hours, date = SIM_DATE, observer = OBSERVER) {
  const jd = julianDayForLocalTime(hours, date);
  const s = sunEquatorial(jd);
  return equatorialToHorizontal(s.ra, s.dec, lstDeg(jd, observer.lon), observer.lat);
}

/**
 * Full sky state at a local clock time — everything the renderer needs.
 * @returns {{
 *   jd:number, lst:number,
 *   sun:{altitude:number, azimuth:number, apparentAltitude:number, dir:{x,y,z}},
 *   moon:{altitude:number, azimuth:number, apparentAltitude:number, dir:{x,y,z}, distanceKm:number,
 *         elongation:number, phaseAngle:number, illumination:number, waxing:boolean}
 * }}
 */
export function skyState(hours, date = SIM_DATE, observer = OBSERVER) {
  const jd = julianDayForLocalTime(hours, date);
  const lst = lstDeg(jd, observer.lon);
  const s = sunEquatorial(jd);
  const sh = equatorialToHorizontal(s.ra, s.dec, lst, observer.lat);
  const sunApp = sh.altitude + refractionDeg(sh.altitude);

  const m = moonEquatorial(jd);
  const mh = equatorialToHorizontal(m.ra, m.dec, lst, observer.lat);
  // topocentric parallax (the moon is close: up to ~1° lower near the horizon)
  const parallax = Math.asin(6378.14 / m.distanceKm) * DEG;
  const moonTopo = mh.altitude - parallax * Math.cos(mh.altitude * RAD);
  const moonApp = moonTopo + refractionDeg(moonTopo);

  // phase: geocentric elongation between sun and moon
  const cosPsi = Math.cos(m.beta * RAD) * Math.cos((m.lambda - s.lambda) * RAD);
  const elongation = Math.acos(Math.max(-1, Math.min(1, cosPsi))) * DEG;
  const sunKm = s.distanceAU * 149597870.7;
  const phaseAngle =
    Math.atan2(sunKm * Math.sin(elongation * RAD), m.distanceKm - sunKm * Math.cos(elongation * RAD)) * DEG;
  const illumination = (1 + Math.cos(phaseAngle * RAD)) / 2;
  const waxing = wrap360(m.lambda - s.lambda) < 180;

  return {
    jd,
    lst,
    sun: { altitude: sh.altitude, azimuth: sh.azimuth, apparentAltitude: sunApp, dir: horizontalToWorld(sunApp, sh.azimuth) },
    moon: {
      altitude: moonTopo,
      azimuth: mh.azimuth,
      apparentAltitude: moonApp,
      dir: horizontalToWorld(moonApp, mh.azimuth),
      distanceKm: m.distanceKm,
      elongation,
      phaseAngle,
      illumination,
      waxing,
    },
  };
}

/**
 * Finds the local clock time (hours) in [h0, h1] at which fn(hours) crosses zero (bisection).
 * Returns NaN when there is no sign change.
 */
export function findCrossing(fn, h0, h1, iterations = 40) {
  let a = h0;
  let b = h1;
  let fa = fn(a);
  const fb = fn(b);
  if (Math.sign(fa) === Math.sign(fb)) return NaN;
  for (let i = 0; i < iterations; i++) {
    const m = (a + b) / 2;
    const fm = fn(m);
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else {
      b = m;
    }
  }
  return (a + b) / 2;
}

/** Sunrise / solar noon / sunset (local clock hours) on SIM_DATE; standard −0.833° horizon. */
export function sunTimes(date = SIM_DATE, observer = OBSERVER) {
  const alt = (h) => sunHorizontal(h, date, observer).altitude + 0.833;
  const sunrise = findCrossing(alt, 3, 12);
  const sunset = findCrossing(alt, 14, 23);
  // solar noon: azimuth crosses 180°
  const noon = findCrossing((h) => sunHorizontal(h, date, observer).azimuth - 180, 10, 16);
  return { sunrise, noon, sunset };
}

/**
 * Column-major 3×3 matrix (array of 9) rotating equatorial unit vectors
 * (x → RA 0h, y → RA 6h, z → north celestial pole) into the WORLD frame for sidereal time lst.
 */
export function equatorialToWorldMatrix(lst, lat = OBSERVER.lat, out = new Array(9)) {
  const t = lst * RAD;
  const p = lat * RAD;
  // local frame: M = meridian point on the celestial equator (south, up by 90°−lat), E = east, P = pole
  const Mx = 0;
  const My = Math.cos(p);
  const Mz = Math.sin(p);
  const Px = 0;
  const Py = Math.sin(p);
  const Pz = -Math.cos(p);
  const c = Math.cos(t);
  const s = Math.sin(t);
  // column for equatorial x: cos(t)·M − sin(t)·E
  out[0] = c * Mx - s;
  out[1] = c * My;
  out[2] = c * Mz;
  // column for equatorial y: sin(t)·M + cos(t)·E
  out[3] = s * Mx + c;
  out[4] = s * My;
  out[5] = s * Mz;
  // column for equatorial z: P
  out[6] = Px;
  out[7] = Py;
  out[8] = Pz;
  return out;
}

export const ASTRO_DEG = DEG;
export const ASTRO_RAD = RAD;
