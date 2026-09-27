// Display data + helpers shared by the UI screens. The flight model and airport data are owned by
// other agents and may arrive late or incomplete — everything here falls back gracefully.
import { tl, getLang } from './i18n.js';

/** Display fallbacks per aircraft id (used only for fields the real config does not provide). */
export const AIRCRAFT_FALLBACK = {
  c172: {
    id: 'c172',
    name: 'Cessna 172S Skyhawk',
    short: 'C172',
    engine: 'piston',
    engineCount: 1,
    wingspan: 11.0,
    length: 8.28,
    maxRpm: 2700,
    vSpeeds: { vr: 55, vref: 65, vne: 163, stall: 48, stallClean: 53 },
    flapDetents: [0, 10, 20, 30],
    retractableGear: false,
    difficulty: 'easy',
    description: {
      tr: 'Dünyanın en çok üretilen uçağı. Yavaş, affedici ve öğrenmesi kolay — ilk uçuş için ideal.',
      en: 'The most-produced aircraft ever. Slow, forgiving and easy to learn — perfect for a first flight.',
    },
  },
  b737: {
    id: 'b737',
    name: 'Boeing 737-800',
    short: 'B737',
    engine: 'jet',
    engineCount: 2,
    wingspan: 35.8,
    length: 39.5,
    vSpeeds: { vr: 145, vref: 142, vne: 340, stall: 115, stallClean: 150 },
    flapDetents: [0, 1, 5, 15, 30, 40],
    retractableGear: true,
    difficulty: 'medium',
    description: {
      tr: 'Çift motorlu yolcu jeti. Ağır ve ağırbaşlı; SFO’ya ILS yaklaşmaları için birebir.',
      en: 'Twin-engine airliner. Heavy and stately — made for ILS approaches into SFO.',
    },
  },
  fa18: {
    id: 'fa18',
    name: 'F/A-18 Hornet',
    short: 'F/A-18',
    engine: 'jet',
    engineCount: 2,
    wingspan: 12.3,
    length: 17.1,
    afterburner: true,
    vSpeeds: { vr: 150, vref: 140, vne: 750, stall: 110, stallClean: 125 },
    flapDetents: [0, 1, 2],
    retractableGear: true,
    difficulty: 'hard',
    category: 'fighter',
    description: {
      tr: 'Süpersonik avcı uçağı. Art yakıcı, müthiş tırmanma ve jilet gibi keskin manevralar.',
      en: 'Supersonic fighter. Afterburners, a monster climb rate and razor-sharp handling.',
    },
  },
};

const SHORT_NAMES = { c172: 'C172', b737: 'B737', fa18: 'F/A-18' };

/**
 * Merged display info for an aircraft: real config fields win, fallbacks fill the gaps.
 * @returns {{id, name, short, description, engine, engineCount, wingspan, length, vSpeeds, flapDetents,
 *   retractableGear, difficulty, category, afterburner, maxRpm}}
 */
export function aircraftInfo(id, config) {
  const fb = AIRCRAFT_FALLBACK[id] ?? {};
  const c = config ?? {};
  const vs = { ...(fb.vSpeeds ?? {}), ...(c.vSpeeds ?? {}) };
  return {
    id,
    name: c.name ?? fb.name ?? String(id).toUpperCase(),
    short: c.shortName ?? SHORT_NAMES[id] ?? fb.short ?? String(id).toUpperCase(),
    description: c.description ?? fb.description ?? '',
    engine: c.engine ?? fb.engine ?? 'piston',
    engineCount: c.engineCount ?? fb.engineCount ?? 1,
    wingspan: c.wingspan ?? fb.wingspan ?? null,
    length: c.length ?? fb.length ?? null,
    vSpeeds: vs,
    flapDetents: c.flapDetents ?? fb.flapDetents ?? [0],
    retractableGear: c.retractableGear ?? fb.retractableGear ?? false,
    difficulty: c.difficulty ?? fb.difficulty ?? 'medium',
    category: c.category ?? fb.category ?? (id === 'fa18' ? 'fighter' : 'transport'),
    afterburner: c.afterburner ?? c.hasAfterburner ?? fb.afterburner ?? false,
    maxRpm: c.maxRpm ?? c.engineMaxRpm ?? fb.maxRpm ?? 2700,
  };
}

/** Ordered aircraft ids for menus: the flight model's catalog, else the fallbacks. */
export function aircraftIds(catalog) {
  const ids = catalog ? Object.keys(catalog) : [];
  return ids.length ? ids : Object.keys(AIRCRAFT_FALLBACK);
}

// ---- spawns ----------------------------------------------------------------------------------

const SPAWN_TEXT = {
  'sfo-28r': {
    name: { tr: 'SFO 28R', en: 'SFO 28R' },
    description: { tr: 'SFO’nun ana kalkış pisti, batıya doğru', en: 'SFO’s main departure runway, heading west' },
  },
  'sfo-28l': {
    name: { tr: 'SFO 28L', en: 'SFO 28L' },
    description: { tr: 'Paralel pist, batıya kalkış', en: 'Parallel runway, westbound departure' },
  },
  'sfo-01r': {
    name: { tr: 'SFO 01R', en: 'SFO 01R' },
    description: { tr: 'Körfez üzerinden kuzeye kalkış', en: 'Northbound departure out over the Bay' },
  },
  'sfo-gate': {
    name: { tr: 'SFO kapı', en: 'SFO gate' },
    description: { tr: 'Terminalde park halinde — taksi ile başla', en: 'Parked at the terminal — start with a taxi' },
  },
  'final-28r': {
    name: { tr: 'Son yaklaşma 28R', en: 'Final 28R' },
    description: { tr: '4 nm’de, ILS 28R üzerinde', en: '4 nm out on the ILS 28R' },
  },
  'final-28l': {
    name: { tr: 'Son yaklaşma 28L', en: 'Final 28L' },
    description: { tr: '4 nm’de, ILS 28L üzerinde', en: '4 nm out on the ILS 28L' },
  },
  'oak-30': {
    name: { tr: 'Oakland 30', en: 'Oakland 30' },
    description: { tr: 'Körfez’in karşı yakası, OAK pist 30', en: 'Across the Bay, OAK runway 30' },
  },
  'golden-gate': {
    name: { tr: 'Golden Gate yaklaşması', en: 'Golden Gate inbound' },
    description: { tr: 'Pasifik’ten köprüye doğru, 1000 ft', en: 'From the Pacific toward the bridge, 1000 ft' },
  },
  downtown: {
    name: { tr: 'Şehir merkezi', en: 'Downtown' },
    description: { tr: 'San Francisco gökdelenleri üzerinde', en: 'Over the San Francisco skyline' },
  },
  'bay-tour': {
    name: { tr: 'Körfez turu', en: 'Bay tour' },
    description: { tr: 'Alcatraz, Bay Bridge ve Treasure Island', en: 'Alcatraz, the Bay Bridge and Treasure Island' },
  },
};

/** Localized spawn name (spawn.name may be a string or {tr, en}). */
export function spawnName(sp, lang = getLang()) {
  if (!sp) return '';
  if (sp.name && typeof sp.name === 'object') return tl(sp.name, lang);
  const fb = SPAWN_TEXT[sp.id]?.name;
  // stub names are English strings — prefer our localized table when we know the id
  if (fb && lang === 'tr') return tl(fb, lang);
  return sp.name ?? (fb ? tl(fb, lang) : sp.id);
}

/** Localized spawn description (may be missing on stub spawns). */
export function spawnDescription(sp, lang = getLang()) {
  if (!sp) return '';
  if (sp.description) return tl(sp.description, lang);
  const fb = SPAWN_TEXT[sp.id]?.description;
  return fb ? tl(fb, lang) : '';
}

/** 'runway' | 'gate' | 'approach' | 'air' — drives the little icon in the spawn list. */
export function spawnKind(sp) {
  if (!sp) return 'air';
  const id = String(sp.id ?? '');
  if (sp.onGround) return /gate|apron|ramp|park/.test(id) ? 'gate' : 'runway';
  if (/final|approach|ils/.test(id)) return 'approach';
  return 'air';
}

// ---- time of day -----------------------------------------------------------------------------
// Late September at SFO (PDT): sunrise ≈ 07:02, sunset ≈ 18:58, civil twilight ≈ ±26 min.
export const SUNRISE = 7.03;
export const SUNSET = 18.97;

/** i18n key of the day phase for a clock time (hours). */
export function todPhaseKey(hours) {
  const h = ((hours % 24) + 24) % 24;
  if (h < SUNRISE - 0.75 || h >= SUNSET + 1.6) return 'tod.night';
  if (h < SUNRISE - 0.1) return 'tod.dawn';
  if (h < SUNRISE + 0.6) return 'tod.sunrise';
  if (h < 11) return 'tod.morning';
  if (h < 14) return 'tod.noon';
  if (h < SUNSET - 1.1) return 'tod.afternoon';
  if (h < SUNSET - 0.3) return 'tod.golden';
  if (h < SUNSET + 0.35) return 'tod.sunset';
  return 'tod.dusk';
}

/** Presets cycled by the N key. */
export const TIME_PRESETS = [7.1, 9.5, 13, 16.5, 18.3, 19.1, 21.5];

/** Next preset strictly after `hours` (wraps). */
export function nextTimePreset(hours) {
  const h = ((hours % 24) + 24) % 24;
  for (const p of TIME_PRESETS) if (p > h + 0.05) return p;
  return TIME_PRESETS[0];
}

export function fogLabelKey(v) {
  if (v < 0.05) return 'fog.none';
  if (v < 0.3) return 'fog.light';
  if (v < 0.6) return 'fog.moderate';
  if (v < 0.85) return 'fog.thick';
  return 'fog.karl';
}

export function cloudLabelKey(v) {
  if (v < 0.08) return 'clouds.clear';
  if (v < 0.3) return 'clouds.few';
  if (v < 0.55) return 'clouds.scattered';
  if (v < 0.85) return 'clouds.broken';
  return 'clouds.overcast';
}

// ---- keys --------------------------------------------------------------------------------------

const KEY_NAMES = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Period: '.',
  Comma: ',',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '−',
  Equal: '=',
  Backquote: '`',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  Escape: 'Esc',
  Backspace: '⌫',
  Enter: 'Enter',
  Tab: 'Tab',
  Home: 'Home',
  End: 'End',
  Insert: 'Ins',
  Delete: 'Del',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  Shift: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  Ctrl: 'Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Alt',
  Alt: 'Alt',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num −',
};

/**
 * Human label for a KeyboardEvent.code (or a 'Shift+KeyR' combo). Space is localized.
 * @param {string} code
 * @param {(key:string)=>string} t translator
 */
export function keyLabel(code, t) {
  if (!code) return '';
  if (code.includes('+') && code.length > 1) {
    return code
      .split('+')
      .map((c) => keyLabel(c, t))
      .join(' + ');
  }
  if (code === 'Space') return t ? t('keyname.space') : 'Space';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  let m = code.match(/^Key([A-Z])$/);
  if (m) return m[1];
  m = code.match(/^Digit(\d)$/);
  if (m) return m[1];
  m = code.match(/^Numpad(\d)$/);
  if (m) return `Num ${m[1]}`;
  m = code.match(/^F(\d{1,2})$/);
  if (m) return code;
  return code;
}
