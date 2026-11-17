/**
 * Turkish-aware text handling.
 *
 * Turkish has dotted İ/i and dotless I/ı as four separate letters. JavaScript's
 * default `toLowerCase()` turns "I" into "i" and "İ" into "i" + a combining
 * dot, both wrong for Turkish, so casing is explicit here.
 *
 * `fold` produces a comparison key (case-, diacritic- and punctuation-
 * insensitive, "&" = "ve"). It is used to match text, never to display it:
 * brand names are stored and shown exactly as given.
 *
 * The same rules exist in Python (pipeline/avm_pipeline/textnorm.py); both
 * implementations are tested against data/testvectors/turkish_normalization.json.
 */

const FOLD_MAP: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
  â: 'a',
  î: 'i',
  û: 'u',
  ê: 'e',
  ô: 'o',
};

const APOSTROPHES = /['’‘`´ʼ]/g;
const COMBINING = /[̀-ͯ]/g;

/** Lower-case with Turkish rules: I→ı, İ→i. */
export function trLower(text: string): string {
  return text.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase().replace(/̇/g, '');
}

/** Upper-case with Turkish rules: i→İ, ı→I. */
export function trUpper(text: string): string {
  return text.replace(/i/g, 'İ').replace(/ı/g, 'I').toUpperCase();
}

/** Case-, diacritic- and punctuation-insensitive comparison key. */
export function fold(text: string): string {
  if (!text) return '';
  let s = trLower(text.normalize('NFC'));
  s = s.replace(APOSTROPHES, '');
  s = s.replace(/&/g, ' ve ');
  s = s.replace(/[ışğüöçâîûêô]/g, (ch) => FOLD_MAP[ch] ?? ch);
  s = s.normalize('NFKD').replace(COMBINING, '');
  s = s.replace(/[^a-z0-9]+/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

export function tokens(text: string): string[] {
  const folded = fold(text);
  return folded ? folded.split(' ') : [];
}

const GENERIC_TOKENS = new Set([
  'avm', 'avym', 'alisveris', 'merkezi', 'yasam', 'eglence', 've', 'shopping', 'center', 'centre', 'mall', 'the',
]);

function mergeInitialisms(toks: string[]): string[] {
  const out: string[] = [];
  let run: string[] = [];
  for (const tok of toks) {
    if (tok.length === 1 && /[a-z]/.test(tok)) {
      run.push(tok);
      continue;
    }
    if (run.length) {
      out.push(run.join(''));
      run = [];
    }
    out.push(tok);
  }
  if (run.length) out.push(run.join(''));
  return out;
}

/** Tokens without generic shopping-centre words ("AVM", "Alışveriş Merkezi" …). */
export function coreTokens(text: string): string[] {
  const all = mergeInitialisms(tokens(text));
  const core = all.filter((t) => !GENERIC_TOKENS.has(t));
  return core.length ? core : all;
}

export function coreKey(text: string): string {
  return coreTokens(text).join(' ');
}

export function compactKey(text: string): string {
  return coreTokens(text).join('');
}

const BACK_VOWELS = new Set(['a', 'ı', 'o', 'u']);
const VOWELS = new Set(['a', 'e', 'ı', 'i', 'o', 'ö', 'u', 'ü']);
const HARD_CONSONANTS = new Set(['f', 's', 't', 'k', 'ç', 'ş', 'h', 'p']);

function lastVowel(word: string): string | null {
  const lower = trLower(word);
  for (let i = lower.length - 1; i >= 0; i--) {
    const ch = lower[i]!;
    if (VOWELS.has(ch)) return ch;
  }
  return null;
}

/**
 * Dative ("to …") form of a proper name, written with an apostrophe as Turkish
 * does for names: "2. Kat" → "2. Kat'a", "Alt Zemin" → "Alt Zemin'e".
 * Names without a vowel (codes such as "P2") are returned unchanged.
 */
export function trDative(name: string): string {
  const trimmed = name.trim();
  const vowel = lastVowel(trimmed);
  if (!vowel) return trimmed;
  const last = trLower(trimmed).slice(-1);
  const suffixVowel = BACK_VOWELS.has(vowel) ? 'a' : 'e';
  const buffer = VOWELS.has(last) ? 'y' : '';
  return `${trimmed}'${buffer}${suffixVowel}`;
}

/** Ablative ("from …"): "Kapı 1" has no vowel-final issue; "Zemin Kat" → "Zemin Kat'tan". */
export function trAblative(name: string): string {
  const trimmed = name.trim();
  const vowel = lastVowel(trimmed);
  if (!vowel) return trimmed;
  const last = trLower(trimmed).slice(-1);
  const consonant = HARD_CONSONANTS.has(last) ? 't' : 'd';
  const suffixVowel = BACK_VOWELS.has(vowel) ? 'a' : 'e';
  return `${trimmed}'${consonant}${suffixVowel}n`;
}

/** Turkish-aware alphabetical comparison (ç after c, ı before i, …). */
export const trCollator = new Intl.Collator('tr', { sensitivity: 'base', numeric: true });
