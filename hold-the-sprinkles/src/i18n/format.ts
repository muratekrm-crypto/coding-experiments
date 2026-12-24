// Number, money and time formatting for both languages. Pure functions: the
// rule tests run them under Node. Everything is rounded down, never up, so the
// screen never shows more than the player has.

export type Locale = 'en' | 'tr' | 'pseudo';

interface Sep {
  group: string;
  dec: string;
}

const SEP: Record<Locale, Sep> = {
  en: { group: ',', dec: '.' },
  tr: { group: '.', dec: ',' },
  pseudo: { group: ',', dec: '.' },
};

/** 31415926 -> "31,415,926" (en) or "31.415.926" (tr). Negative and fractional input is floored first. */
export function fmtInt(n: number, locale: Locale): string {
  let v = Math.floor(n);
  const neg = v < 0;
  if (neg) v = -v;
  const digits = String(v);
  const g = SEP[locale].group;
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += g;
    out += digits[i];
  }
  return neg ? '-' + out : out;
}

/** A value with a fixed number of decimals, rounded down. */
export function fmtFixed(x: number, decimals: number, locale: Locale): string {
  const scale = 10 ** decimals;
  // The small epsilon keeps 0.35 from printing as 0.34 after binary rounding.
  let v = Math.floor(x * scale + 1e-9);
  const neg = v < 0;
  if (neg) v = -v;
  const whole = Math.floor(v / scale);
  let out = fmtInt(whole, locale);
  if (decimals > 0) out += SEP[locale].dec + String(v % scale).padStart(decimals, '0');
  return neg ? '-' + out : out;
}

const UNITS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

/** Three significant digits with a K / M / B / T suffix, rounded down: 12345 -> "12.3K". */
export function fmtCompact(x: number, locale: Locale): string {
  const v = Math.floor(x);
  for (const [unit, suffix] of UNITS) {
    if (v >= unit) {
      const hundredths = Math.floor(v / (unit / 100));
      const d = SEP[locale].dec;
      if (hundredths < 1000) return Math.floor(hundredths / 100) + d + String(hundredths % 100).padStart(2, '0') + suffix;
      if (hundredths < 10000) return Math.floor(hundredths / 100) + d + (Math.floor(hundredths / 10) % 10) + suffix;
      return Math.floor(hundredths / 100) + suffix;
    }
  }
  return fmtInt(v, locale);
}

/** Thousandths of a cent per dollar. */
export const MC_PER_DOLLAR = 100_000;

/**
 * Money. Under $10,000 it is exact to the cent ("$1,234.56"); from there on it
 * is compact ("$12.3K", "$1.25M"; Turkish "$12,3K").
 */
export function fmtMoney(mc: number, locale: Locale): string {
  const cents = Math.floor(mc / 1000);
  if (cents < 0) return '-' + fmtMoney(-mc, locale);
  if (cents < 1_000_000) {
    return '$' + fmtInt(Math.floor(cents / 100), locale) + SEP[locale].dec + String(cents % 100).padStart(2, '0');
  }
  return '$' + fmtCompact(Math.floor(cents / 100), locale);
}

/** A money rate where there is little room (the heads-up display's rate panel): with cents under $1,000, whole dollars from there on. */
export function fmtMoneyShort(mc: number, locale: Locale): string {
  const cents = Math.floor(mc / 1000);
  return cents < 100_000 ? fmtMoney(mc, locale) : '$' + fmtCount(Math.floor(cents / 100), locale);
}

/** Whether a sum prints as a cent or more: money is rounded down to the cent, and "$0.00" is never worth saying. */
export function aCentOrMore(mc: number): boolean {
  return mc >= MC_PER_DOLLAR / 100;
}

/**
 * How far fmtMoney writes this much out: the same number for two sums exactly when their words are the same, so a sum
 * on screen that grows in every frame is made into words only when they change.
 */
export function moneyStep(mc: number): number {
  const cents = Math.floor(mc / 1000);
  if (cents < 0) return -moneyStep(-mc);
  if (cents < 1_000_000) return cents;
  const v = Math.floor(cents / 100);
  for (let i = 0; i < UNITS.length; i++) {
    const unit = UNITS[i][0];
    if (v < unit) continue;
    const h = Math.floor(v / (unit / 100));
    return (h < 1000 ? h : h < 10_000 ? Math.floor(h / 10) * 10 : Math.floor(h / 100) * 100) * unit;
  }
  return cents;
}

/** Dollars and cents however large, never compact ("$314,159.26"): for a sum written out in full. */
export function fmtMoneyExact(mc: number, locale: Locale): string {
  const cents = Math.floor(mc / 1000);
  if (cents < 0) return '-' + fmtMoneyExact(-mc, locale);
  return '$' + fmtInt(Math.floor(cents / 100), locale) + SEP[locale].dec + String(cents % 100).padStart(2, '0');
}

/** Whole dollars when the cents are zero ("$5"), otherwise as fmtMoney. Used for prices. */
export function fmtPrice(mc: number, locale: Locale): string {
  const cents = Math.floor(mc / 1000);
  if (cents < 1_000_000 && cents % 100 === 0) return '$' + fmtInt(cents / 100, locale);
  return fmtMoney(mc, locale);
}

/** A count that may be large: exact under 10,000, compact above. */
export function fmtCount(n: number, locale: Locale): string {
  return n < 10_000 ? fmtInt(n, locale) : fmtCompact(n, locale);
}

/** A rate per second: one decimal under 100, whole numbers above, compact above 10,000. */
export function fmtRate(x: number, locale: Locale): string {
  if (x < 100) return fmtFixed(x, 1, locale);
  return fmtCount(x, locale);
}

/**
 * Progress as a percentage, rounded down, with more decimals while the number
 * is small so that the first sprinkle already moves it. Returns the bare number;
 * the '%' sign is placed by the string table (it leads in Turkish).
 */
export function fmtPercentNumber(fraction: number, locale: Locale): string {
  const p = fraction * 100;
  if (p >= 100) return '100';
  if (p <= 0) return '0';
  if (p >= 10) return fmtFixed(p, 1, locale);
  if (p >= 1) return fmtFixed(p, 2, locale);
  if (p >= 0.1) return fmtFixed(p, 3, locale);
  if (p >= 0.01) return fmtFixed(p, 4, locale);
  if (p >= 0.001) return fmtFixed(p, 5, locale);
  // One sprinkle is 0.0000032%: six decimals, so that the very first one shows.
  return fmtFixed(p, 6, locale);
}

/**
 * A share of something (of the last few minutes, of a price saved up): whole
 * percent from 10% up, one decimal below, rounded down. Bare number, as above.
 */
export function fmtShareNumber(fraction: number, locale: Locale): string {
  const p = Math.min(1, Math.max(0, fraction)) * 100;
  if (p <= 0) return '0';
  return fmtFixed(p, p >= 10 ? 0 : 1, locale);
}

export interface DurationParts {
  h: number;
  m: number;
  s: number;
}

export function durationParts(seconds: number): DurationParts {
  const t = Math.max(0, Math.floor(seconds));
  return { h: Math.floor(t / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}

/** Shift clock: 1:02:03 or 12:34. */
export function fmtClock(seconds: number): string {
  const { h, m, s } = durationParts(seconds);
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

/** Upper-casing that keeps the Turkish dotted and dotless i apart. */
export function upper(s: string, locale: Locale): string {
  return locale === 'tr' ? s.toLocaleUpperCase('tr-TR') : s.toUpperCase();
}
