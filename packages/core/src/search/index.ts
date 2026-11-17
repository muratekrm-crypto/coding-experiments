/**
 * On-device search over a mall's places.
 *
 * Works offline on the pack's place list. A query is folded with the Turkish
 * normaliser, so "kahve dunyasi", "KAHVE DÜNYASI" and "Kahve Dünyası" are the
 * same query; then
 *
 *  1. facility synonyms are recognised ("tuvalet", "lavabo", "WC" → toilets;
 *     "yürüyen merdiven" → escalators; "çıkış", "kapı" → entrances …);
 *  2. the remaining words must each match a place: its name, unit number or
 *     kind of shop — exactly, as a prefix, inside a word, or with a small
 *     typo (one slip in a short word, two in a long one).
 *
 * Nothing is sent anywhere: the index lives in memory on the device.
 */

import type { PackLevel, Place } from '../pack/types';
import { fold, trCollator } from '../text/turkish';
import { CATEGORY_WORDS, CONCEPT_SYNONYMS, FACILITY_CONCEPTS, type Concept } from './synonyms';

export interface SearchResult {
  place: Place;
  score: number;
  /** Why it matched, for display ("WC", "kahve" …). */
  matched: string[];
}

export interface SearchOptions {
  /** Current floor: places on it, then on nearby floors, are listed first. */
  level?: number;
  limit?: number;
}

interface Entry {
  place: Place;
  nameTokens: string[];
  nameCompact: string;
  unitTokens: string[];
  unitCompact: string;
  categoryTokens: string[];
  concepts: Set<Concept>;
}

/** Longest phrases first, so "yuruyen merdiven" wins over "merdiven". */
const PHRASES: Array<{ words: string[]; concept: Concept }> = (Object.entries(CONCEPT_SYNONYMS) as Array<[Concept, string[]]>)
  .flatMap(([concept, phrases]) => phrases.map((p) => ({ words: p.split(' '), concept })))
  .sort((a, b) => b.words.length - a.words.length || b.words.join(' ').length - a.words.join(' ').length);

/** Damerau–Levenshtein distance (adjacent swaps count as one), cut off above `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let prev2: number[] = [];
  let prev: number[] = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    const cur: number[] = [i];
    let best = i;
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2]! + 1);
      }
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[cols - 1]!;
}

function allowedTypos(length: number): number {
  if (length <= 3) return 0;
  if (length <= 8) return 1;
  return 2;
}

/** How well a query word matches one indexed word: 0 = no match. */
function wordScore(query: string, word: string): number {
  if (query === word) return 30;
  if (query.length >= 2 && word.startsWith(query)) return 22;
  if (query.length >= 3 && word.includes(query)) return 12;
  const typos = allowedTypos(query.length);
  if (typos > 0) {
    if (editDistance(query, word, typos) <= typos) return 10;
    // A typo while still typing: compare with the start of the word.
    if (word.length > query.length && editDistance(query, word.slice(0, query.length), typos) <= typos) return 8;
  }
  return 0;
}

export function conceptsOfPlace(place: Place): Concept[] {
  const out = new Set<Concept>();
  if (place.facility) {
    for (const c of FACILITY_CONCEPTS[place.facility] ?? []) out.add(c);
  }
  if (place.group === 'food') out.add('food');
  if (place.category === 'pharmacy') out.add('pharmacy');
  return [...out];
}

export class PlaceSearch {
  private entries: Entry[];

  constructor(places: Place[], _levels: PackLevel[] = []) {
    this.entries = places.map((place) => {
      const names = [place.name?.tr, place.name?.en, place.gate_label ?? undefined, place.parking_zone ?? undefined]
        .filter((n): n is string => Boolean(n));
      const nameTokens = [...new Set(names.flatMap((n) => fold(n).split(' ')).filter(Boolean))];
      const unit = place.unit_number ? fold(place.unit_number) : '';
      const categoryKeys = [place.category, place.category.split('.')[0] ?? ''];
      const categoryTokens = [
        ...new Set(categoryKeys.flatMap((k) => CATEGORY_WORDS[k] ?? []).flatMap((w) => w.split(' '))),
      ];
      return {
        place,
        nameTokens,
        nameCompact: names.length ? fold(names[0]!).replace(/ /g, '') : '',
        unitTokens: unit ? unit.split(' ') : [],
        unitCompact: unit.replace(/ /g, ''),
        categoryTokens,
        concepts: new Set(conceptsOfPlace(place)),
      };
    });
  }

  /** Places that answer to a facility concept (quick chips: WC, lift, exits …). */
  byConcept(concept: Concept, options: SearchOptions = {}): SearchResult[] {
    const results = this.entries
      .filter((e) => e.concepts.has(concept))
      .map((e) => ({ place: e.place, score: 60, matched: [concept] }));
    return this.rank(results, options);
  }

  search(query: string, options: SearchOptions = {}): SearchResult[] {
    const folded = fold(query);
    if (!folded) return [];
    let words = folded.split(' ');

    // 1. facility synonyms
    const concepts: Concept[] = [];
    let changed = true;
    while (changed) {
      changed = false;
      for (const phrase of PHRASES) {
        const at = indexOfSequence(words, phrase.words);
        if (at >= 0) {
          if (!concepts.includes(phrase.concept)) concepts.push(phrase.concept);
          words = [...words.slice(0, at), ...words.slice(at + phrase.words.length)];
          changed = true;
          break;
        }
      }
    }
    const compactQuery = folded.replace(/ /g, '');

    const results: SearchResult[] = [];
    for (const entry of this.entries) {
      let score = 0;
      const matched: string[] = [];
      let ok = true;

      // A facility word in the query may also be part of a shop's name
      // ("Kahve" in "Kahve Limanı"), so names are tried against the whole query too.
      const nameHit = scoreWords(folded.split(' '), entry);
      const conceptHit = concepts.some((c) => entry.concepts.has(c));

      if (concepts.length && conceptHit) {
        score += 60;
        matched.push(...concepts.filter((c) => entry.concepts.has(c)));
        const rest = scoreWords(words, entry);
        if (rest === null) ok = false;
        else score += rest;
        // "kafe" is a facility word, but a place actually called "… Kafe" goes first.
        if (nameHit) score += nameHit;
      } else if (nameHit !== null && nameHit > 0) {
        score += nameHit;
      } else {
        ok = false;
      }

      if (compactQuery.length >= 4 && entry.nameCompact && entry.nameCompact.startsWith(compactQuery)) {
        score += 15; // "istinyepark" for "İstinye Park"
        ok = true;
      }
      if (entry.unitCompact && entry.unitCompact === compactQuery) {
        score += 40; // exact unit number: "Z-10", "z10"
        ok = true;
      }
      if (ok && score > 0) results.push({ place: entry.place, score, matched });
    }
    return this.rank(results, options);
  }

  private rank(results: SearchResult[], options: SearchOptions): SearchResult[] {
    const level = options.level;
    const key = (p: Place) => p.name?.tr ?? p.name?.en ?? '';
    const sorted = results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (level !== undefined) {
        const da = a.place.level === null ? 99 : Math.abs(a.place.level - level);
        const db = b.place.level === null ? 99 : Math.abs(b.place.level - level);
        if (da !== db) return da - db;
      }
      return trCollator.compare(key(a.place), key(b.place)) || (a.place.level ?? 0) - (b.place.level ?? 0);
    });
    return options.limit ? sorted.slice(0, options.limit) : sorted;
  }
}

function indexOfSequence(words: string[], sequence: string[]): number {
  outer: for (let i = 0; i + sequence.length <= words.length; i++) {
    for (let j = 0; j < sequence.length; j++) {
      if (words[i + j] !== sequence[j]) continue outer;
    }
    return i;
  }
  return -1;
}

/** Sum of the best match per query word; null when a word matches nothing. */
function scoreWords(words: string[], entry: Entry): number | null {
  let total = 0;
  for (const word of words) {
    if (word === 've' || word === 'and') continue; // "&" folds to "ve"; never decisive
    let best = 0;
    for (const token of entry.nameTokens) best = Math.max(best, wordScore(word, token));
    for (const token of entry.unitTokens) if (token === word) best = Math.max(best, 26);
    for (const token of entry.categoryTokens) {
      if (token === word) best = Math.max(best, 14);
      else if (word.length >= 3 && token.startsWith(word)) best = Math.max(best, 10);
    }
    if (best === 0) return null;
    total += best;
  }
  return total;
}
