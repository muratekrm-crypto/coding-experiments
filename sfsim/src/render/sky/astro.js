// Astronomy for the sky system (owner: R). Pure math, no three.js.
//  * Sun: NOAA solar calculator (Meeus-based, ~0.01 deg) + Saemundsson refraction.
//  * Moon: Meeus ch. 47 (main ELP-2000/82 terms, ~0.05 deg) + topocentric parallax + phase.
//  * Sidereal time + IAU-1976 precession -> matrix taking J2000 equatorial unit vectors to the world
//    frame (+X east, +Y up, +Z south) used for stars / Milky Way.
// Angles in degrees unless stated. World direction of (azimuth from north toward east, elevation):
//   (sin az cos el, sin el, -cos az cos el).

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const sinD = (d) => Math.sin(d * D2R), cosD = (d) => Math.cos(d * D2R);
const norm360 = (d) => ((d % 360) + 360) % 360;

/** Julian day from a UTC calendar date (month 1-12) and fractional UTC hours (may exceed 24 / be negative). */
export function julianDay(year, month, day, hoursUTC = 0) {
  let y = year, m = month;
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5 + hoursUTC / 24;
}

/** Greenwich mean sidereal time (deg). */
export function gmst(jd) {
  const T = (jd - 2451545.0) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + T * T * (0.000387933 - T / 38710000));
}

/** Atmospheric refraction (deg) to add to a true (geometric) elevation (deg). Saemundsson, clamped below -2 deg. */
export function refraction(elDeg) {
  const h = Math.max(elDeg, -1.9);
  const R = 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * D2R) / 60;   // deg
  const r = Math.max(0, R);
  return elDeg < -1.9 ? r * Math.max(0, 1 + (elDeg + 1.9) / 2) : r;  // fade out far below the horizon
}

function nutationObliquity(T) {
  const omega = 125.04452 - 1934.136261 * T;
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  return { omega, eps0, eps: eps0 + 0.00256 * cosD(omega) };
}

/** Horizontal coordinates from apparent RA/Dec of date (deg), local sidereal time (deg), latitude (deg). */
function equToHor(raDeg, decDeg, lstDeg, latDeg) {
  const H = lstDeg - raDeg;
  const sd = sinD(decDeg), cd = cosD(decDeg), sp = sinD(latDeg), cp = cosD(latDeg), cH = cosD(H), sH = sinD(H);
  const up = sp * sd + cp * cd * cH;
  const north = cp * sd - sp * cd * cH;
  const east = -cd * sH;
  const el = Math.asin(Math.max(-1, Math.min(1, up))) * R2D;
  const az = norm360(Math.atan2(east, north) * R2D);
  return { az, el };
}

/**
 * Sun position (NOAA). Returns { az, el (geometric), elApparent, ra, dec, distanceAU, eclLon }.
 */
export function sunPosition(jd, latDeg, lonDeg) {
  const T = (jd - 2451545.0) / 36525;
  const L0 = norm360(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C = sinD(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + sinD(2 * M) * (0.019993 - 0.000101 * T) + sinD(3 * M) * 0.000289;
  const trueLon = L0 + C, trueAnom = M + C;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * cosD(trueAnom));
  const { omega, eps } = nutationObliquity(T);
  const lambda = trueLon - 0.00569 - 0.00478 * sinD(omega);
  const ra = norm360(Math.atan2(cosD(eps) * sinD(lambda), cosD(lambda)) * R2D);
  const dec = Math.asin(sinD(eps) * sinD(lambda)) * R2D;
  const lst = gmst(jd) + lonDeg;
  const { az, el } = equToHor(ra, dec, lst, latDeg);
  return { az, el, elApparent: el + refraction(el), ra, dec, distanceAU: R, eclLon: norm360(lambda) };
}

// Meeus table 47.A (longitude + distance) : D, M, M', F, sigma_l (1e-6 deg), sigma_r (1e-3 km)
const MOON_LR = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
  [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
  [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
];
// Meeus table 47.B (latitude): D, M, M', F, sigma_b (1e-6 deg)
const MOON_B = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

/**
 * Moon position (Meeus 47) with topocentric parallax. Returns
 * { az, el (topocentric geometric), elApparent, ra, dec, distanceKm, phaseAngle (deg, 0 = full),
 *   illumination (0..1), elongation (deg) }.
 */
export function moonPosition(jd, latDeg, lonDeg, sun = null) {
  const T = (jd - 2451545.0) / 36525;
  const Lp = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T * T * T / 538841 - T ** 4 / 65194000);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T * T * T / 545868 - T ** 4 / 113065000);
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T * T * T / 24490000);
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T * T * T / 69699 - T ** 4 / 14712000);
  const F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - T * T * T / 3526000 + T ** 4 / 863310000);
  const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.290 * T, A3 = 313.45 + 481266.484 * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  let sl = 0, sr = 0, sb = 0;
  for (const [d, m, mp, f, cl, cr] of MOON_LR) {
    const arg = d * D + m * M + mp * Mp + f * F;
    const ef = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
    sl += cl * ef * sinD(arg); sr += cr * ef * cosD(arg);
  }
  for (const [d, m, mp, f, cb] of MOON_B) {
    const ef = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
    sb += cb * ef * sinD(d * D + m * M + mp * Mp + f * F);
  }
  sl += 3958 * sinD(A1) + 1962 * sinD(Lp - F) + 318 * sinD(A2);
  sb += -2235 * sinD(Lp) + 382 * sinD(A3) + 175 * sinD(A1 - F) + 175 * sinD(A1 + F) + 127 * sinD(Lp - Mp) - 115 * sinD(Lp + Mp);
  const { omega, eps } = nutationObliquity(T);
  const Ls = 280.4665 + 36000.7698 * T;
  const dPsi = (-17.2 * sinD(omega) - 1.32 * sinD(2 * Ls) - 0.23 * sinD(2 * Lp) + 0.21 * sinD(2 * omega)) / 3600;
  const lambda = norm360(Lp + sl / 1e6 + dPsi), beta = sb / 1e6, dist = 385000.56 + sr / 1000;
  const ra = norm360(Math.atan2(sinD(lambda) * cosD(eps) - Math.tan(beta * D2R) * sinD(eps), cosD(lambda)) * R2D);
  const dec = Math.asin(sinD(beta) * cosD(eps) + cosD(beta) * sinD(eps) * sinD(lambda)) * R2D;
  const lst = gmst(jd) + lonDeg;
  const geo = equToHor(ra, dec, lst, latDeg);
  const hp = Math.asin(6378.14 / dist) * R2D;              // horizontal parallax
  const el = geo.el - hp * cosD(geo.el);                    // topocentric (good to ~0.01 deg)
  const s = sun || sunPosition(jd, latDeg, lonDeg);
  const cosPsi = cosD(beta) * cosD(lambda - s.eclLon);
  const psi = Math.acos(Math.max(-1, Math.min(1, cosPsi))) * R2D;
  const Rkm = s.distanceAU * 149597870.7;
  const i = Math.atan2(Rkm * sinD(psi), dist - Rkm * cosD(psi)) * R2D;   // phase angle, 0 = full
  return { az: geo.az, el, elApparent: el + refraction(el), ra, dec, distanceKm: dist, phaseAngle: i, illumination: (1 + cosD(i)) / 2, elongation: psi };
}

/** Relative moon brightness vs. full moon for a phase angle (deg): Allen's magnitude law. */
export function moonPhaseBrightness(phaseAngleDeg) {
  const i = Math.abs(phaseAngleDeg);
  return Math.pow(10, -0.4 * (0.026 * i + 4e-9 * i ** 4));
}

/** World direction (x east, y up, z south) from azimuth/elevation in degrees. */
export function dirFromAzEl(azDeg, elDeg, out = { x: 0, y: 0, z: 0 }) {
  const ce = cosD(elDeg);
  out.x = sinD(azDeg) * ce; out.y = sinD(elDeg); out.z = -cosD(azDeg) * ce;
  return out;
}

/**
 * 3x3 matrix (row-major array of 9) mapping J2000 equatorial unit vectors (x = vernal equinox, z = NCP)
 * to world directions (x east, y up, z south) for the given JD and observer, including IAU-1976 precession.
 */
export function equatorialToWorld(jd, latDeg, lonDeg, out = new Array(9)) {
  const T = (jd - 2451545.0) / 36525;
  const zeta = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) / 3600;
  const z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) / 3600;
  const theta = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) / 3600;
  // P = Rz(-z) * Ry(theta) * Rz(-zeta)  (standard precession, J2000 -> mean of date)
  const cz = cosD(zeta), sz = sinD(zeta), cZ = cosD(z), sZ = sinD(z), ct = cosD(theta), st = sinD(theta);
  const P = [
    cZ * ct * cz - sZ * sz, -cZ * ct * sz - sZ * cz, -cZ * st,
    sZ * ct * cz + cZ * sz, -sZ * ct * sz + cZ * cz, -sZ * st,
    st * cz, -st * sz, ct,
  ];
  const lst = (gmst(jd) + lonDeg) * D2R, sl = Math.sin(lst), cl = Math.cos(lst);
  const sp = sinD(latDeg), cp = cosD(latDeg);
  const H = [
    -sl, cl, 0,
    cp * cl, cp * sl, sp,
    sp * cl, sp * sl, -cp,
  ];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[r * 3 + c] = H[r * 3] * P[c] + H[r * 3 + 1] * P[3 + c] + H[r * 3 + 2] * P[6 + c];
  return out;
}
