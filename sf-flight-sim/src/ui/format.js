// Unit conversion + formatting for the UI. Internal values are SI (m, m/s); the display follows
// settings.units: 'imperial' (kt, ft, fpm, NM) or 'metric' (km/h, m, m/s, km).
import { FT, KT, NM, FPM } from '../core/geo.js';

export const isMetric = (units) => units === 'metric';

/** m/s -> kt | km/h */
export const toSpeed = (ms, units) => (isMetric(units) ? ms * 3.6 : ms / KT);
/** kt -> display speed unit */
export const ktToSpeed = (kt, units) => (isMetric(units) ? kt * KT * 3.6 : kt);
/** m -> ft | m */
export const toAlt = (m, units) => (isMetric(units) ? m : m / FT);
/** m/s -> fpm | m/s */
export const toVs = (ms, units) => (isMetric(units) ? ms : ms / FPM);
/** m -> NM | km */
export const toDist = (m, units) => (isMetric(units) ? m / 1000 : m / NM);

export const speedUnit = (units) => (isMetric(units) ? 'km/h' : 'kt');
export const altUnit = (units) => (isMetric(units) ? 'm' : 'ft');
export const vsUnit = (units) => (isMetric(units) ? 'm/s' : 'fpm');
export const distUnit = (units) => (isMetric(units) ? 'km' : 'NM');

/** Thousands separator for altitudes etc. (locale-independent, thin space). */
export function group(n) {
  const s = String(Math.round(Math.abs(n)));
  const g = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return n < 0 ? `−${g}` : g;
}

export function fmtSpeed(ms, units) {
  return `${Math.round(toSpeed(ms, units))} ${speedUnit(units)}`;
}
export function fmtAlt(m, units) {
  return `${group(toAlt(m, units))} ${altUnit(units)}`;
}
/**
 * Vertical speed as a signed number without the unit ('+700', '−1200', '0'; metric '+2.5', '0.0').
 * Rounds FIRST so a value that rounds to zero never shows a sign ('+0').
 */
export function signedVs(ms, units) {
  const v = toVs(ms, units);
  const metric = isMetric(units);
  const r = metric ? Math.round(v * 10) / 10 : Math.round(v / 10) * 10;
  const a = Math.abs(r);
  const txt = metric ? a.toFixed(1) : String(a);
  return r > 0 ? `+${txt}` : r < 0 ? `−${txt}` : txt;
}
export function fmtVs(ms, units) {
  return `${signedVs(ms, units)} ${vsUnit(units)}`;
}
export function fmtDist(m, units, digits = 1) {
  return `${toDist(m, units).toFixed(digits)} ${distUnit(units)}`;
}

/** 16.5 -> "16:30" */
export function fmtClock(hours) {
  let h = ((hours % 24) + 24) % 24;
  let mm = Math.round((h % 1) * 60);
  h = Math.floor(h);
  if (mm === 60) {
    mm = 0;
    h = (h + 1) % 24;
  }
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** seconds -> "1:05.3" / "0:42.0" */
export function fmtTimer(sec, tenths = true) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  const rs = tenths ? r.toFixed(1).padStart(4, '0') : String(Math.floor(r)).padStart(2, '0');
  return `${m}:${rs}`;
}

/** Heading as a 3-digit string, 0 shown as 360. */
export function fmtHeading(deg) {
  let d = Math.round(((deg % 360) + 360) % 360);
  if (d === 0) d = 360;
  return String(d).padStart(3, '0');
}

/**
 * Sunrise/sunset (local clock hours) with the NOAA solar equations (±2 min).
 * Defaults: San Francisco, 25 September (the sim's "late September"), PDT (UTC−7).
 */
export function sunTimes({ dayOfYear = 268, lat = 37.77, lon = -122.42, tzHours = -7 } = {}) {
  const rad = Math.PI / 180;
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqtime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosHa = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  const ha = Math.acos(Math.min(1, Math.max(-1, cosHa))) / rad;
  const sunrise = (720 - 4 * (lon + ha) - eqtime) / 60 + tzHours;
  const sunset = (720 - 4 * (lon - ha) - eqtime) / 60 + tzHours;
  const wrap = (x) => ((x % 24) + 24) % 24;
  return { sunrise: wrap(sunrise), sunset: wrap(sunset) };
}

/** Smallest signed angle a-b in degrees (-180, 180]. */
export function angleDiff(a, b) {
  let d = (((a - b) % 360) + 540) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
