// Aviation phraseology helpers (pure): numbers, runways, wind, headings, altitudes, frequencies,
// clock positions and callsigns, written so that speech synthesis pronounces them naturally.

const DIGIT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Digit-by-digit: "280" → "two eight zero" (9 = "niner"). */
export function digits(str) {
  return String(str)
    .replace(/[^0-9]/g, '')
    .split('')
    .map((d) => DIGIT[+d])
    .join(' ');
}

/** 0..99 as natural words ("forty-two", "seven"). */
export function words99(n) {
  n = Math.round(Math.abs(n)) % 100;
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
}

/**
 * Airline flight numbers in group form, as pilots say them:
 * 7 → "seven", 42 → "forty-two", 417 → "four seventeen", 1265 → "twelve sixty-five",
 * 1205 → "twelve zero five", 400 → "four hundred", 2000 → "two thousand".
 */
export function groupNumber(numStr) {
  const s = String(numStr).replace(/^0+(?=\d)/, '');
  const n = parseInt(s, 10);
  if (!Number.isFinite(n)) return digits(numStr);
  if (s.length <= 2) return words99(n);
  if (s.length === 3) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    if (r === 0) return `${ONES[h]} hundred`;
    return r < 10 ? `${ONES[h]} zero ${ONES[r]}` : `${ONES[h]} ${words99(r)}`;
  }
  if (s.length === 4) {
    const a = Math.floor(n / 100);
    const b = n % 100;
    if (n % 1000 === 0) return `${ONES[n / 1000]} thousand`;
    if (b === 0) return `${words99(a)} hundred`;
    return `${words99(a)} ${b < 10 ? `zero ${ONES[b]}` : words99(b)}`;
  }
  return digits(s);
}

/** Runway designator: "28R" → "two eight right", "01R" → "one right", "10L" → "one zero left". */
export function runwayWords(id) {
  const m = String(id).toUpperCase().match(/^0*(\d{1,2})([LRC]?)$/);
  if (!m) return String(id);
  const side = { L: ' left', R: ' right', C: ' center' }[m[2]] ?? '';
  return digits(m[1]) + side;
}

/** Heading to 10° as three digits: 287 → "two niner zero". */
export function headingWords(deg) {
  let h = Math.round((((deg % 360) + 360) % 360) / 10) * 10;
  if (h === 0) h = 360;
  return digits(String(h).padStart(3, '0'));
}

/** Wind phrase from settings.wind {speedKt, fromDeg}: "wind two eight zero at eight" / "wind calm". */
export function windWords(wind) {
  const spd = Math.round(wind?.speedKt ?? 0);
  if (!(spd >= 3)) return 'wind calm';
  return `wind ${headingWords(wind.fromDeg ?? 0)} at ${words99(Math.min(spd, 99))}`;
}

/**
 * Altitude in feet as ATC says it: 2500 → "two thousand five hundred", 10000 → "one zero
 * thousand", 11000 → "one one thousand", ≥ 18000 → "flight level two three zero".
 */
export function altitudeWords(ft) {
  const a = Math.max(0, Math.round(ft / 100) * 100);
  if (a >= 18000) return `flight level ${digits(String(Math.round(a / 100)).padStart(3, '0'))}`;
  const th = Math.floor(a / 1000);
  const hu = Math.round((a % 1000) / 100);
  const parts = [];
  if (th > 0) parts.push(`${digits(String(th))} thousand`); // 9 → "niner", 10 → "one zero"
  if (hu > 0) parts.push(`${DIGIT[hu]} hundred`);
  return parts.join(' ') || 'zero';
}

/** Frequency: 120.5 → "one two zero point five", 135.65 → "one three five point six five". */
export function frequencyWords(mhz) {
  const [a, b = '0'] = Number(mhz).toFixed(3).replace(/0+$/, '').replace(/\.$/, '.0').split('.');
  return `${digits(a)} point ${digits(b)}`;
}

/** Relative clock position (1..12) of a bearing relative to the nose heading. */
export function clockPosition(bearingDeg, headingDeg) {
  const rel = (((bearingDeg - headingDeg) % 360) + 360) % 360;
  const c = Math.round(rel / 30) % 12;
  return c === 0 ? 12 : c;
}

const CARDINALS = ['northbound', 'northeast bound', 'eastbound', 'southeast bound', 'southbound', 'southwest bound', 'westbound', 'northwest bound'];
/** Direction of travel word for a heading (8 sectors). */
export function directionWords(headingDeg) {
  return CARDINALS[Math.round((((headingDeg % 360) + 360) % 360) / 45) % 8];
}

const CARDINAL_FROM = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
/** "west" for a bearing (where something is, seen from a reference point). */
export function bearingWords(deg) {
  return CARDINAL_FROM[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Distance in NM: "one mile", "three miles", "one two miles" (≥ 10 digit-wise like ATC). */
export function milesWords(nm) {
  const n = Math.max(1, Math.round(nm));
  if (n === 1) return 'one mile';
  return `${n >= 10 ? digits(String(n)) : ONES[n]} miles`;
}

const PHONETIC = {
  A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot', G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima', M: 'Mike',
  N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo', S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray', Y: 'Yankee', Z: 'Zulu',
};

/** Spells letters/digits phonetically: "SF" → "Sierra Foxtrot". */
export function phonetic(str) {
  return String(str)
    .toUpperCase()
    .split('')
    .map((ch) => PHONETIC[ch] ?? (/\d/.test(ch) ? DIGIT[+ch] : ''))
    .filter(Boolean)
    .join(' ');
}

/**
 * Fictional airlines only (realism rule: no real airline names). ICAO-style codes → spoken
 * telephony. Includes the codes the ambient traffic system uses (src/ambient/airTraffic.js) plus
 * the player's airline (PSD "Presidio"), which no AI flight uses.
 */
export const FICTIONAL_AIRLINES = Object.freeze({
  GGA: 'Golden Gate',
  PCR: 'Pacific Crest',
  BYL: 'Bayline',
  SRA: 'Sierra',
  FGL: 'Fogline',
  CSD: 'Cascadia',
  TPA: 'Transpac',
  AUP: 'Aurora',
  RWX: 'Redwood',
  CCN: 'Coastal',
  PSD: 'Presidio',
  SQX: 'Sequoia',
  CBL: 'Cable Car',
  MRN: 'Marin Air',
  NBX: 'North Bay',
});

/** Telephony from an airline NAME when its code is unknown: "Redwood Express" → "Redwood". */
export function telephonyFromName(name) {
  const w = String(name ?? '')
    .replace(/\b(airways|airlines|air lines|airline|aviation|express|connect|air)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return w || null;
}

/**
 * Spoken form of a callsign. Handles "BYL417", "Bayline 417", "N738SF", "Talon 11".
 * opts.airline (name) is used when the 3-letter code is unknown; opts.type 'ga' | 'heli' turns
 * an N-number into "Cessna …" / "Helicopter …" the way controllers address them.
 * @param {string} cs
 * @param {{airline?: string, type?: string}} [opts]
 */
export function callsignWords(cs, { airline, type } = {}) {
  const s = String(cs ?? '').trim();
  if (!s) return 'traffic';
  // US civil registration: N + digits + optional letters
  const n = s.match(/^N(\d{1,5})([A-Z]{0,2})$/i);
  if (n) {
    const prefix = /heli|copter/i.test(type ?? '') ? 'Helicopter' : /^ga$|cessna|prop/i.test(type ?? '') ? 'Cessna' : 'November';
    return `${prefix} ${digits(n[1])}${n[2] ? ` ${phonetic(n[2])}` : ''}`;
  }
  const code = s.match(/^([A-Z]{3})\s*(\d{1,4}[A-Z]?)$/);
  if (code) {
    const name = FICTIONAL_AIRLINES[code[1]] ?? telephonyFromName(airline) ?? phonetic(code[1]);
    return `${name} ${flightNumberWords(code[2])}`;
  }
  const words = s.split(/\s+/).map((w) => {
    if (/^\d+[A-Z]?$/i.test(w)) return flightNumberWords(w);
    if (/^[A-Z]{3}$/.test(w) && FICTIONAL_AIRLINES[w]) return FICTIONAL_AIRLINES[w];
    return w;
  });
  return words.join(' ');
}

function flightNumberWords(w) {
  const m = String(w).match(/^(\d+)([A-Z]?)$/i);
  if (!m) return w;
  return groupNumber(m[1]) + (m[2] ? ` ${phonetic(m[2])}` : '');
}

/**
 * Sentence-cases and joins phrase parts with commas — speech engines use the punctuation for
 * natural pauses.
 */
export function sentence(...parts) {
  const t = parts.filter(Boolean).join(', ');
  return t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
}
