// Aviation radiotelephony wording (US/ICAO style) for speech synthesis: digits with "niner",
// runways ("two eight right"), headings, winds, altitudes, airline flight numbers in group form
// ("fourteen fifty two"), frequencies ("one two zero point five").

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
export const PHONETIC = {
  A: 'alpha', B: 'bravo', C: 'charlie', D: 'delta', E: 'echo', F: 'foxtrot', G: 'golf', H: 'hotel', I: 'india',
  J: 'juliet', K: 'kilo', L: 'lima', M: 'mike', N: 'november', O: 'oscar', P: 'papa', Q: 'quebec', R: 'romeo',
  S: 'sierra', T: 'tango', U: 'uniform', V: 'victor', W: 'whiskey', X: 'x-ray', Y: 'yankee', Z: 'zulu',
};

/** Plain English number words, 0..9999 ("forty two", "three hundred five"). */
export function numberWords(n) {
  n = Math.max(0, Math.round(n));
  if (n < 20) return ONES[n];
  if (n < 100) {
    const t = TENS[Math.floor(n / 10)];
    const o = n % 10;
    return o ? `${t} ${ONES[o]}` : t;
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    return r ? `${ONES[h]} hundred ${numberWords(r)}` : `${ONES[h]} hundred`;
  }
  const th = Math.floor(n / 1000);
  const r = n % 1000;
  return r ? `${numberWords(th)} thousand ${numberWords(r)}` : `${numberWords(th)} thousand`;
}

/** Digit by digit: "2992" → "two niner niner two". Non-digits are skipped. */
export function sayDigits(s) {
  return String(s)
    .split('')
    .filter((c) => c >= '0' && c <= '9')
    .map((c) => DIGITS[c.charCodeAt(0) - 48])
    .join(' ');
}

/** Letters in the phonetic alphabet, digits spoken: "N123AB" → "november one two three alpha bravo". */
export function sayPhonetic(s) {
  return String(s)
    .toUpperCase()
    .split('')
    .map((c) => (c >= '0' && c <= '9' ? DIGITS[c.charCodeAt(0) - 48] : PHONETIC[c] ?? ''))
    .filter(Boolean)
    .join(' ');
}

/** Runway designator: '28R' → 'two eight right', '01L' → 'one left', '30' → 'three zero'. */
export function sayRunway(id) {
  const m = /^0?(\d{1,2})\s*([LRC])?$/i.exec(String(id ?? '').trim());
  if (!m) return String(id ?? '');
  const side = { L: 'left', R: 'right', C: 'center' }[(m[2] ?? '').toUpperCase()];
  return side ? `${sayDigits(m[1])} ${side}` : sayDigits(m[1]);
}

/** Three-digit heading/direction: 280 → 'two eight zero', 0/360 → 'three six zero'. */
export function sayHeading(deg) {
  let d = Math.round(((deg % 360) + 360) % 360);
  if (d === 0) d = 360;
  return sayDigits(String(d).padStart(3, '0'));
}

/** Tower wind: 'wind two eight zero at eight', 'wind two seven zero at one five', 'wind calm'. */
export function sayWind(speedKt, fromDeg) {
  const s = Math.round(Number(speedKt) || 0);
  if (s < 3) return 'wind calm';
  let d = Math.round((Number(fromDeg) || 0) / 10) * 10;
  d = ((d % 360) + 360) % 360;
  if (d === 0) d = 360;
  return `wind ${sayDigits(String(d).padStart(3, '0'))} at ${s < 10 ? ONES[s] : sayDigits(String(s))}`;
}

/** ATC altitude: 4000 → 'four thousand', 3500 → 'three thousand five hundred', 11000 → 'one one thousand', FL. */
export function sayAltitude(ft) {
  ft = Math.max(0, Math.round(ft / 100) * 100);
  if (ft >= 18000) return `flight level ${sayDigits(String(ft / 100))}`;
  const th = Math.floor(ft / 1000);
  const h = Math.round((ft % 1000) / 100);
  const parts = [];
  if (th) parts.push(`${th >= 10 ? sayDigits(String(th)) : ONES[th]} thousand`);
  if (h) parts.push(`${ONES[h]} hundred`);
  return parts.join(' ') || 'zero';
}

/** Airline flight number, group form: 42 → 'forty two', 315 → 'three fifteen', 1452 → 'fourteen fifty two'. */
export function sayFlightNumber(n) {
  n = Math.max(0, Math.round(n));
  if (n < 100) return numberWords(n);
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    if (r === 0) return `${ONES[h]} hundred`;
    return r < 10 ? `${ONES[h]} zero ${ONES[r]}` : `${ONES[h]} ${numberWords(r)}`;
  }
  const hi = Math.floor(n / 100);
  const lo = n % 100;
  if (lo === 0) return n % 1000 === 0 ? `${numberWords(n / 1000)} thousand` : `${numberWords(hi)} hundred`;
  return lo < 10 ? `${numberWords(hi)} zero ${ONES[lo]}` : `${numberWords(hi)} ${numberWords(lo)}`;
}

/** Frequency: 120.5 → 'one two zero point five', 135.65 → 'one three five point six five'. */
export function sayFrequency(mhz) {
  let s = Number(mhz).toFixed(3).replace(/0+$/, '');
  if (s.endsWith('.')) s += '0';
  const [a, b] = s.split('.');
  return `${sayDigits(a)} point ${sayDigits(b)}`;
}

/** Altimeter setting in inHg: 29.92 → 'two niner niner two'. */
export function sayAltimeter(inHg) {
  return sayDigits(String(Math.round(Number(inHg) * 100)).padStart(4, '0'));
}

/** Speed: 180 → 'one eight zero'. */
export function saySpeed(kt) {
  return sayDigits(String(Math.round(kt)));
}
