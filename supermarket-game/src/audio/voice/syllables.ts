/**
 * A sentence in English becomes one in no language: as many beats, the same words that weigh and the same pauses, but
 * other sounds. So it is heard at once that somebody asks for the biscuits, and never what they said.
 */
import type { ConsonantId, Vowel } from './mouth';

export interface Syllable {
  onset: ConsonantId | null;
  vowel: Vowel;
  coda: ConsonantId | null;
  /** 2 the word the sentence is about, 1 a word that counts, 0 everything between. */
  weight: 0 | 1 | 2;
  /** The word ends here. */
  ends: boolean;
}

export interface Part {
  syllables: Syllable[];
  asks: boolean;
}

/** What is said quickly and without weight. */
const LIGHT = new Set(
  `a an the of to in on at by for from with and or but as if so than that this it its is are was be been am i im you your me my we our he she they them their
   has have had do does did can could will would ill id ive lets there theres thats not just up out off some any one back`.split(/\s+/),
);

const ONSETS: readonly (readonly [string, ConsonantId])[] = [
  ['sh', 'f'], ['ch', 'd'], ['th', 'l'], ['wh', 'y'], ['qu', 'g'], ['ph', 'v'], ['kn', 'm'], ['wr', 'l'],
  ['b', 'm'], ['c', 's'], ['d', 'b'], ['f', 'v'], ['g', 'd'], ['h', 'f'], ['j', 'y'], ['k', 'p'], ['l', 'n'], ['m', 'l'], ['n', 'm'],
  ['p', 'k'], ['q', 'g'], ['r', 'y'], ['s', 'sh'], ['t', 'd'], ['v', 'b'], ['w', 'v'], ['x', 'z'], ['y', 'w'], ['z', 's'],
];
const VOWELS: readonly (readonly [RegExp, Vowel])[] = [
  [/^(ee|ea|ie|ei)/, 'oo'], [/^(ai|ay|ey)/, 'a'], [/^oo/, 'i'], [/^(ou|ow|oa)/, 'ay'], [/^(au|aw)/, 'e'],
  [/^a/, 'e'], [/^e/, 'o'], [/^i/, 'oo'], [/^o/, 'i'], [/^u/, 'a'], [/^y/, 'ee'],
];
/** Letters that keep a syllable open or close it with a hum. */
const CODAS: Readonly<Record<string, ConsonantId>> = { n: 'm', m: 'n', l: 'n', r: 'l', g: 'n' };

const NUMBERS: Readonly<Record<string, string>> = { '0': 'oh', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine' };

function onsetOf(letters: string): ConsonantId | null {
  return ONSETS.find(([start]) => letters.startsWith(start))?.[1] ?? null;
}

function readWord(word: string): Syllable[] {
  // The last e of "cake" is only written.
  const spoken = word.length > 3 ? word.replace(/([^aeiouyl])e(s?)$/, '$1$2') : word;
  const pieces = [...spoken.matchAll(/([^aeiouy]*|^y)([aeiouy]+)([^aeiouy]*$)?/g)];
  // "Hm."
  if (pieces.length === 0) return [{ onset: onsetOf(spoken), vowel: 'uh', coda: 'm', weight: 1, ends: true }];
  const isLight = LIGHT.has(word);
  return pieces.map(([, before = '', vowel = '', after], i) => ({
    onset: onsetOf(before.length > 2 ? before.slice(-2) : before),
    vowel: VOWELS.find(([pattern]) => pattern.test(vowel))?.[1] ?? 'uh',
    coda: (after && CODAS[after[0] as string]) || null,
    weight: isLight || i > 0 ? 0 : 1,
    ends: i === pieces.length - 1,
  }));
}

/** Everything between two marks is one breath. */
export function readText(text: string): Part[] {
  const parts: Part[] = [];
  for (const [, words = '', mark = ''] of text.toLowerCase().replaceAll(/['’]/g, '').replaceAll(/\d/g, (digit) => ` ${NUMBERS[digit]} `).matchAll(/([^.?!,;:]+)([.?!,;:]*)/g)) {
    const syllables = words.split(/[^a-z]+/).filter(Boolean).flatMap(readWord);
    if (syllables.length === 0) continue;
    // The last word that counts carries the sentence; without one, the last word does.
    const main = syllables.findLast(({ weight }) => weight === 1) ?? syllables.findLast((_, i) => i === 0 || syllables[i - 1]?.ends);
    if (main) main.weight = 2;
    parts.push({ syllables, asks: mark.includes('?') });
  }
  return parts;
}

/** Leaves out what weighs least until no more than so many are left, as people do in a hurry. */
export function shorten(parts: readonly Part[], most: number): Part[] {
  const all = parts.map(({ syllables, asks }) => ({ syllables: [...syllables], asks }));
  const count = () => all.reduce((sum, { syllables }) => sum + syllables.length, 0);
  for (const weight of [0, 1] as const) {
    for (let guard = 40; guard > 0 && count() > most; guard--) {
      const longest = all.toSorted((a, b) => b.syllables.length - a.syllables.length).find(({ syllables }) => syllables.some((each) => each.weight === weight));
      if (!longest) break;
      // Not the first and not the last one: they frame the melody.
      const inner = longest.syllables.findIndex((each, i) => i > 0 && i < longest.syllables.length - 1 && each.weight === weight);
      const at = inner >= 0 ? inner : longest.syllables.findIndex((each) => each.weight === weight);
      longest.syllables.splice(at, 1);
    }
  }
  return all.filter(({ syllables }) => syllables.length > 0);
}
