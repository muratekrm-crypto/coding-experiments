// Unit conversion + formatting helpers for the UI (pure, no DOM).
// Internally the sim is SI (m, m/s); the UI shows imperial (KT/FT/FPM/NM) or metric (KM/H, M, M/S, KM).
import { FT, KT, NM } from '../core/geo.js';

export const MPS_TO_FPM = 60 / FT; // 196.85

export const isMetric = (units) => units === 'metric';

/** Airspeed / groundspeed: m/s -> KT or KM/H */
export function speedValue(mps, units) {
  return isMetric(units) ? mps * 3.6 : mps / KT;
}
export function speedUnit(units) {
  return isMetric(units) ? 'KM/H' : 'KT';
}
/** Knots (config vSpeeds) -> display speed units. */
export function knotsTo(kt, units) {
  return isMetric(units) ? kt * KT * 3.6 : kt;
}

/** Altitude: m -> FT or M */
export function altValue(m, units) {
  return isMetric(units) ? m : m / FT;
}
export function altUnit(units) {
  return isMetric(units) ? 'M' : 'FT';
}

/** Vertical speed: m/s -> FPM or M/S */
export function vsValue(mps, units) {
  return isMetric(units) ? mps : mps * MPS_TO_FPM;
}
export function vsUnit(units) {
  return isMetric(units) ? 'M/S' : 'FPM';
}

/** Distance: m -> NM or KM */
export function distValue(m, units) {
  return isMetric(units) ? m / 1000 : m / NM;
}
export function distUnit(units) {
  return isMetric(units) ? 'KM' : 'NM';
}

/** Normalises an angle to [0, 360). */
export function wrap360(deg) {
  const d = deg % 360;
  return d < 0 ? d + 360 : d;
}
/** Signed smallest difference a - b in (-180, 180]. */
export function angleDiff(a, b) {
  let d = wrap360(a - b);
  if (d > 180) d -= 360;
  return d;
}

/** "HHH" heading text, 360 instead of 000 (aviation style). */
export function formatHeading(deg) {
  const h = Math.round(wrap360(deg));
  return String(h === 0 ? 360 : h).padStart(3, '0');
}

/** 16.5 -> "16:30" */
export function formatClock(hours) {
  const h = ((hours % 24) + 24) % 24;
  let hh = Math.floor(h);
  let mm = Math.round((h - hh) * 60);
  if (mm === 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Time-of-day presets cycled by the N key. */
export const TIME_PRESETS = [
  { h: 6.25, key: 'tod_dawn' },
  { h: 9, key: 'tod_morning' },
  { h: 12.5, key: 'tod_noon' },
  { h: 16.5, key: 'tod_afternoon' },
  { h: 19.25, key: 'tod_sunset' },
  { h: 20.25, key: 'tod_dusk' },
  { h: 23, key: 'tod_night' },
];

/** Next preset strictly after `hours` (wraps around). */
export function nextTimePreset(hours) {
  const h = ((hours % 24) + 24) % 24;
  return TIME_PRESETS.find((p) => p.h > h + 0.01) ?? TIME_PRESETS[0];
}

/** Name key of the time-of-day band containing `hours`. */
export function timeBandKey(hours) {
  const h = ((hours % 24) + 24) % 24;
  if (h < 5.5 || h >= 21.5) return 'tod_night';
  if (h < 7.5) return 'tod_dawn';
  if (h < 11) return 'tod_morning';
  if (h < 14) return 'tod_noon';
  if (h < 18.5) return 'tod_afternoon';
  if (h < 20) return 'tod_sunset';
  return 'tod_dusk';
}

/** Integer with a thin grouping separator ("1,250" / "1.250"). */
export function groupInt(n, lang = 'en') {
  const s = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'tr' ? '.' : ',');
  return n < 0 && Math.round(Math.abs(n)) !== 0 ? `−${s}` : s;
}

/** Touchdown rating key from sink rate (m/s, sign ignored). */
export function touchdownRating(verticalSpeedMps) {
  const fpm = Math.abs(verticalSpeedMps) * MPS_TO_FPM;
  if (fpm < 90) return 'td_butter';
  if (fpm < 240) return 'td_smooth';
  if (fpm < 420) return 'td_firm';
  if (fpm < 650) return 'td_hard';
  return 'td_ouch';
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
