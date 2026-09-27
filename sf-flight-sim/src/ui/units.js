// Unit conversion + formatting for the HUD and menus. Internal values are SI (m, m/s).
// 'imperial' = aviation units (KT, FT, FPM, NM); 'metric' = km/h, m, m/s, km.
// Aviation abbreviations stay English in both languages; only the metric speed unit is
// localized (Turkish writes km/h as "km/sa").
import { FT, KT, NM, FPM } from '../core/geo.js';

export const MS_TO_KT = 1 / KT;
export const M_TO_FT = 1 / FT;
export const MS_TO_FPM = 1 / FPM;
export const M_TO_NM = 1 / NM;
export const MS_TO_KMH = 3.6;

/** Speed (m/s) in display units: kt or km/h. */
export function toSpeed(ms, units) {
  return units === 'metric' ? ms * MS_TO_KMH : ms * MS_TO_KT;
}

/** Altitude / height (m) in display units: ft or m. */
export function toAlt(m, units) {
  return units === 'metric' ? m : m * M_TO_FT;
}

/** Vertical speed (m/s) in display units: fpm or m/s. */
export function toVs(ms, units) {
  return units === 'metric' ? ms : ms * MS_TO_FPM;
}

/** Distance (m) in display units: nm or km. */
export function toDist(m, units) {
  return units === 'metric' ? m / 1000 : m * M_TO_NM;
}

/** Short (1-dash) length (m) in display units: ft or m — for centreline deviation etc. */
export function toShort(m, units) {
  return units === 'metric' ? m : m * M_TO_FT;
}

/** Unit labels for the current settings. */
export function unitLabels(units, lang = 'en') {
  if (units === 'metric') {
    return { speed: lang === 'tr' ? 'KM/SA' : 'KM/H', alt: 'M', vs: 'M/S', dist: 'KM', short: 'M' };
  }
  return { speed: 'KT', alt: 'FT', vs: 'FPM', dist: 'NM', short: 'FT' };
}

const round = (v) => Math.round(v);

/** '123' — integer speed. */
export function fmtSpeed(ms, units) {
  return String(round(toSpeed(ms, units)));
}

/** '1250' — integer altitude (no thousands separator: aviation style). */
export function fmtAlt(m, units) {
  return String(round(toAlt(m, units)));
}

/**
 * Vertical speed with sign: imperial rounds to 10 fpm ('+1250', '−340'); metric one decimal m/s.
 * Uses a real minus sign (U+2212) for typographic quality.
 */
export function fmtVs(ms, units) {
  const v = toVs(ms, units);
  const txt = units === 'metric' ? Math.abs(v).toFixed(1) : String(Math.round(Math.abs(v) / 10) * 10);
  if (txt === '0' || txt === '0.0') return txt;
  return `${v < 0 ? '−' : '+'}${txt}`;
}

/** Distance: one decimal below 10, integer above ('4.2', '17'). */
export function fmtDist(m, units) {
  const v = toDist(m, units);
  return v < 9.95 ? v.toFixed(1) : String(round(v));
}

/** Seconds -> 'm:ss.t' (mission timer) or 'm:ss' when decimals = false. */
export function fmtTime(sec, decimals = true) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  if (!decimals) return `${m}:${String(Math.floor(s)).padStart(2, '0')}`;
  const tenths = Math.floor(s * 10) / 10;
  return `${m}:${tenths.toFixed(1).padStart(4, '0')}`;
}

/** Clock hours (0..24) -> 'HH:MM'. */
export function fmtClock(hours) {
  let hh = Math.floor(((hours % 24) + 24) % 24);
  let mm = Math.round((hours - Math.floor(hours)) * 60);
  if (mm === 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Heading -> 3-digit string '005'; north reads '360' like real HDG readouts (001..360). */
export function fmtHeading(deg) {
  let d = Math.round(((deg % 360) + 360) % 360);
  if (d === 0) d = 360;
  return String(d).padStart(3, '0');
}
