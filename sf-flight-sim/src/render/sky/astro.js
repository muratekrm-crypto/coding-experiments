// Astronomy for the sky: sun (NOAA solar position algorithm), moon (Schlyter's low-precision
// lunar theory with the main perturbation terms + topocentric parallax, ~0.1-0.2 deg), local
// sidereal time and the equatorial -> world rotation used for the star field.
//
// World frame (see ARCHITECTURE.md §3): +X East, +Y Up, +Z South. Directions returned are unit
// vectors pointing FROM the observer TOWARD the body.

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const norm360 = (a) => ((a % 360) + 360) % 360;

/** Julian day for a UTC calendar date + fractional hours (valid 1901-2099). */
export function julianDay(year, month, day, utHours) {
  return 367 * year - Math.floor((7 * (year + Math.floor((month + 9) / 12))) / 4)
    + Math.floor((275 * month) / 9) + day + 1721013.5 + utHours / 24;
}

/**
 * Julian day for a LOCAL clock time. `tz` = hours offset from UTC (PDT = -7).
 * Hours outside 0..24 roll over naturally (JD is continuous).
 */
export function julianDayLocal(date, localHours, tz = -7) {
  return julianDay(date.year, date.month, date.day, localHours - tz);
}

/** Horizontal (elevation, azimuth) in degrees -> world unit vector. Azimuth clockwise from North. */
export function dirFromAltAz(elDeg, azDeg, out) {
  const el = elDeg * D2R, az = azDeg * D2R;
  const c = Math.cos(el);
  out.x = Math.sin(az) * c;
  out.y = Math.sin(el);
  out.z = -Math.cos(az) * c;
  return out;
}

/**
 * NOAA solar position (the spreadsheet algorithm). Returns elevation (refraction-corrected,
 * i.e. the apparent sun), azimuth, declination and equation of time.
 */
export function sunPosition(jd, latDeg, lonDeg, out = {}) {
  const T = (jd - 2451545) / 36525;
  const L0 = norm360(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * D2R;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const appLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * D2R);
  const meanObliq = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const obliq = (meanObliq + 0.00256 * Math.cos(omega * D2R)) * D2R;
  const decl = Math.asin(Math.sin(obliq) * Math.sin(appLong * D2R));
  const ra = Math.atan2(Math.cos(obliq) * Math.sin(appLong * D2R), Math.cos(appLong * D2R));
  const y = Math.tan(obliq / 2) ** 2;
  const L0r = L0 * D2R;
  const eqTime = 4 * R2D * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r)
    - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr)); // minutes
  // UTC minutes of day from jd
  const utMin = (((jd + 0.5) % 1) + 1) % 1 * 1440;
  const tst = (((utMin + eqTime + 4 * lonDeg) % 1440) + 1440) % 1440;
  const ha = (tst / 4 < 0 ? tst / 4 + 180 : tst / 4 - 180) * D2R;
  const lat = latDeg * D2R;
  const cosZ = Math.min(1, Math.max(-1, Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha)));
  const zen = Math.acos(cosZ);
  const elev = 90 - zen * R2D;
  let refr = 0;
  if (elev <= 85) {
    const te = Math.tan(elev * D2R);
    if (elev > 5) refr = 58.1 / te - 0.07 / te ** 3 + 0.000086 / te ** 5;
    else if (elev > -0.575) refr = 1735 + elev * (-518.2 + elev * (103.4 + elev * (-12.79 + elev * 0.711)));
    else refr = -20.772 / te;
    refr /= 3600;
  }
  const sz = Math.sin(zen);
  let az;
  if (sz < 1e-9) az = 180;
  else {
    const c = Math.min(1, Math.max(-1, (Math.sin(lat) * cosZ - Math.sin(decl)) / (Math.cos(lat) * sz)));
    az = ha > 0 ? norm360(Math.acos(c) * R2D + 180) : norm360(540 - Math.acos(c) * R2D);
  }
  out.elevation = elev + refr;
  out.elevationGeometric = elev;
  out.azimuth = az;
  out.declination = decl * R2D;
  out.rightAscension = norm360(ra * R2D);
  out.eqTime = eqTime;
  out.eclipticLongitude = norm360(appLong);
  return out;
}

/** Greenwich mean sidereal time in degrees. */
export function gmstDeg(jd) {
  const T = (jd - 2451545) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - (T * T * T) / 38710000);
}

/**
 * 3x3 rotation (row-major array of 9) taking an equatorial J2000-ish unit vector
 * (x -> RA 0h, z -> north celestial pole) to the world frame for an observer at latDeg/lonDeg.
 */
export function equatorialToWorldMatrix(jd, latDeg, lonDeg, out = new Array(9)) {
  const lst = (gmstDeg(jd) + lonDeg) * D2R;
  const phi = latDeg * D2R;
  const cl = Math.cos(lst), sl = Math.sin(lst), cp = Math.cos(phi), sp = Math.sin(phi);
  // e' = Rz(-lst) e : e'x = cl*ex + sl*ey ; e'y = -sl*ex + cl*ey ; e'z = ez
  // world.x = e'y ; world.y = cp*e'x + sp*e'z ; world.z = sp*e'x - cp*e'z
  out[0] = -sl; out[1] = cl; out[2] = 0;
  out[3] = cp * cl; out[4] = cp * sl; out[5] = sp;
  out[6] = sp * cl; out[7] = sp * sl; out[8] = -cp;
  return out;
}

/**
 * Geocentric moon: ecliptic longitude/latitude (deg) and distance (Earth radii), after
 * Paul Schlyter ("How to compute planetary positions") with the main perturbations.
 */
export function moonEcliptic(jd) {
  const d = jd - 2451543.5;
  const N = 125.1228 - 0.0529538083 * d;
  const i = 5.1454 * D2R;
  const w = 318.0634 + 0.1643573223 * d;
  const a = 60.2666;
  const e = 0.0549;
  const M = norm360(115.3654 + 13.0649929509 * d);
  const ws = 282.9404 + 4.70935e-5 * d;
  const Ms = norm360(356.047 + 0.9856002585 * d);
  let E = M + R2D * e * Math.sin(M * D2R) * (1 + e * Math.cos(M * D2R));
  for (let k = 0; k < 5; k++) E = E - (E - R2D * e * Math.sin(E * D2R) - M) / (1 - e * Math.cos(E * D2R));
  const xv = a * (Math.cos(E * D2R) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E * D2R);
  const v = Math.atan2(yv, xv) * R2D;
  let r = Math.hypot(xv, yv);
  const Nr = N * D2R, vw = (v + w) * D2R;
  const xh = r * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(i));
  const yh = r * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(i));
  const zh = r * Math.sin(vw) * Math.sin(i);
  let lon = Math.atan2(yh, xh) * R2D;
  let lat = Math.atan2(zh, Math.hypot(xh, yh)) * R2D;
  const Ls = Ms + ws, Lm = M + w + N;
  const D = (Lm - Ls) * D2R, F = (Lm - N) * D2R, Mm = M * D2R, Msr = Ms * D2R;
  lon += -1.274 * Math.sin(Mm - 2 * D) + 0.658 * Math.sin(2 * D) - 0.186 * Math.sin(Msr)
    - 0.059 * Math.sin(2 * Mm - 2 * D) - 0.057 * Math.sin(Mm - 2 * D + Msr) + 0.053 * Math.sin(Mm + 2 * D)
    + 0.046 * Math.sin(2 * D - Msr) + 0.041 * Math.sin(Mm - Msr) - 0.035 * Math.sin(D)
    - 0.031 * Math.sin(Mm + Msr) - 0.015 * Math.sin(2 * F - 2 * D) + 0.011 * Math.sin(Mm - 4 * D);
  lat += -0.173 * Math.sin(F - 2 * D) - 0.055 * Math.sin(Mm - F - 2 * D) - 0.046 * Math.sin(Mm + F - 2 * D)
    + 0.033 * Math.sin(F + 2 * D) + 0.017 * Math.sin(2 * Mm + F);
  r += -0.58 * Math.cos(Mm - 2 * D) - 0.46 * Math.cos(2 * D);
  const ecl = (23.4393 - 3.563e-7 * d) * D2R;
  return { lon: norm360(lon), lat, r, ecl };
}

/**
 * Topocentric moon direction in the world frame + phase data.
 * Returns { dir (x,y,z), elevation, azimuth, distanceKm, angularRadius (rad), illumination (0..1), elongation (deg) }.
 */
export function moonPosition(jd, latDeg, lonDeg, eqToWorld, sunEclLonDeg, out = {}) {
  const m = moonEcliptic(jd);
  const lo = m.lon * D2R, la = m.lat * D2R;
  // ecliptic -> equatorial unit vector
  const xe = Math.cos(la) * Math.cos(lo);
  const ye0 = Math.cos(la) * Math.sin(lo);
  const ze0 = Math.sin(la);
  const ye = ye0 * Math.cos(m.ecl) - ze0 * Math.sin(m.ecl);
  const ze = ye0 * Math.sin(m.ecl) + ze0 * Math.cos(m.ecl);
  const M = eqToWorld;
  // geocentric vector in world frame, Earth radii
  let x = (M[0] * xe + M[1] * ye + M[2] * ze) * m.r;
  let y = (M[3] * xe + M[4] * ye + M[5] * ze) * m.r;
  let z = (M[6] * xe + M[7] * ye + M[8] * ze) * m.r;
  y -= 1.0; // observer sits one Earth radius "up" from the centre (topocentric parallax)
  const len = Math.hypot(x, y, z);
  x /= len; y /= len; z /= len;
  out.dir = out.dir || { x: 0, y: 0, z: 0 };
  out.dir.x = x; out.dir.y = y; out.dir.z = z;
  out.elevation = Math.asin(y) * R2D;
  out.azimuth = norm360(Math.atan2(x, -z) * R2D);
  out.distanceKm = len * 6378.14;
  out.angularRadius = Math.asin(1737.4 / out.distanceKm);
  // Elongation from the sun (geocentric, ecliptic approx.) -> illuminated fraction
  const dl = (m.lon - sunEclLonDeg) * D2R;
  const cosE = Math.cos(la) * Math.cos(dl);
  out.elongation = Math.acos(Math.max(-1, Math.min(1, cosE))) * R2D;
  out.illumination = (1 - Math.cos(out.elongation * D2R)) / 2;
  out.waxing = Math.sin(dl) > 0;
  return out;
}
