/**
 * On-device search over a mall's places.
 *
 * Works offline on the pack's place list. A query is folded with the Turkish
 * normaliser, so "kahve dunyasi", "KAHVE DÜNYASI" and "Kahve Dünyası" are the
 * same query; then
 *
 *  1. facility synonyms are recognised ("tuvalet", "lavabo", "WC" → toilets;
 *     "yürüyen merdiven" → escalators; "çıkış", "kapı" → entrances …), also
 *     when mistyped ("tuvalte", "elevater");
 *  2. the remaining words must each match a place: its name, unit number,
 *     kind of shop, or the category name the app displays for it — exactly, as
 *     a prefix, inside a word, or with a slip of the keyboard.
 *
 * How much of a slip is forgiven depends on the length of the word (see
 * `isTypoOf`): short words sit too close to each other to be guessed at. And
 * a word is only ever treated as mistyped when it is not a word this mall
 * knows: "takı" is jewellery, not a slip for "taksi".
 *
 * Nothing is sent anywhere: the index lives in memory on the device.
 */

import type { Label, PackLevel, Place, UnmatchedDirectoryEntry } from '../pack/types';
import { fold, trCollator } from '../text/turkish';
import { CATEGORY_WORDS, CONCEPT_SYNONYMS, FACILITY_CONCEPTS, type Concept } from './synonyms';

export interface SearchResult {
  place: Place;
  score: number;
  /** Why it matched, for display ("WC", "kahve" …). */
  matched: string[];
}

/**
 * A directory entry the mall lists on a floor whose plan is not digitised
 * yet. It has a name, a floor and a unit number — and no position: it cannot
 * be shown on the map or routed to, and the app must say so.
 */
export interface UnplacedSearchResult {
  entry: UnmatchedDirectoryEntry;
  score: number;
  matched: string[];
  unplaced: true;
}

export interface SearchOptions {
  /** Current floor: places on it, then on nearby floors, are listed first. */
  level?: number;
  limit?: number;
}

export interface SearchIndexOptions {
  /**
   * Category names exactly as the app displays them, keyed by occupant
   * category ("books", "clothing.womens"). Indexed in every language given,
   * so that whatever the screen calls a kind of shop can be typed to find it.
   */
  categoryLabels?: Record<string, Label>;
  /** The same for facilities, keyed by facility type ("wc_male", "transit_link"). */
  facilityLabels?: Record<string, Label>;
  /** The same for groups ("shop", "food", "entrance" …): the headings of the list view. */
  groupLabels?: Record<string, Label>;
  /** Directory entries without a position (`pack.directory_unmatched`), for `searchUnplaced`. */
  unplaced?: UnmatchedDirectoryEntry[];
}

interface Entry<T> {
  item: T;
  level: number | null;
  /** Every floor the place stands on or leads to (an escalator: both ends). */
  levels: number[];
  sortName: string;
  nameTokens: string[];
  nameCompact: string;
  unitTokens: string[];
  unitCompact: string;
  categoryTokens: string[];
  concepts: Set<Concept>;
  /** The concept the place itself is (a parking zone for "parking"), as opposed to one it merely belongs with (a pay station). */
  own: Concept | null;
}

interface Hit<T> {
  entry: Entry<T>;
  score: number;
  matched: string[];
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

/** `long` with exactly one letter taken out. */
function isOneLetterShort(short: string, long: string): boolean {
  if (long.length !== short.length + 1) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(i) === long.slice(i + 1);
}

/** The same letters with two neighbours swapped. */
function isSwap(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i < a.length - 1 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

/**
 * Is `typed` the word `word` with a slip of the keyboard?
 *
 * The tolerance grows with the length of what was typed, because short words
 * sit close to each other: "kapı", "katı" and "yapı" are one letter apart and
 * mean a gate, a floor and a builder's yard.
 *
 *   up to 3 letters   never
 *   4 letters         one letter missing or one too many, or two neighbours
 *                     swapped ("khve" for "kahve") — never a wrong letter
 *   5 to 8 letters    one slip of any kind ("lavobo", "tuvalte", "eczne")
 *   9 or more         two slips
 *
 * The first letter always has to be right.
 */
export function isTypoOf(typed: string, word: string): boolean {
  const n = typed.length;
  if (n < 4 || typed === word || typed[0] !== word[0]) return false;
  if (n === 4) {
    if (word.length === 4) return isSwap(typed, word);
    return isOneLetterShort(typed, word) || isOneLetterShort(word, typed);
  }
  const max = n <= 8 ? 1 : 2;
  return editDistance(typed, word, max) <= max;
}

/** A slip in a word that is not finished yet: "resturan" while typing "restoranlar". */
function isTypoOfStart(typed: string, word: string): boolean {
  const n = typed.length;
  if (n < 5 || word.length < n + 2) return false;
  for (const length of [n, n + 1, n - 1]) {
    if (isTypoOf(typed, word.slice(0, length))) return true;
  }
  return false;
}

/** Every word of the built-in tables: a query word found here is a word, not a typing error. */
const TABLE_WORDS: ReadonlySet<string> = new Set(
  [...Object.values(CONCEPT_SYNONYMS), ...Object.values(CATEGORY_WORDS)].flat().flatMap((phrase) => phrase.split(' ')),
);

/**
 * How well a query word matches one word of a name: 0 = no match.
 * `mayBeTypo` is false for a query word the mall knows as it stands.
 */
function wordScore(query: string, word: string, mayBeTypo: boolean): number {
  if (query === word) return 30;
  if (query.length >= 2 && word.startsWith(query)) return 22;
  // Inside a word ("park" in "otopark") — from four letters on: "men" is not "women".
  if (query.length >= 4 && word.includes(query)) return 12;
  if (!mayBeTypo) return 0;
  if (isTypoOf(query, word)) return 10;
  if (isTypoOfStart(query, word)) return 8;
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

function labelTokens(labels: Array<Label | null | undefined>): string[] {
  const out: string[] = [];
  for (const label of labels) {
    if (!label) continue;
    for (const text of Object.values(label)) {
      if (text) out.push(...fold(text).split(' '));
    }
  }
  return out.filter(Boolean);
}

function categoryWords(category: string): string[] {
  const keys = [category, category.split('.')[0] ?? ''];
  return keys.flatMap((k) => CATEGORY_WORDS[k] ?? []).flatMap((w) => w.split(' '));
}

function categoryLabelsOf(category: string, options: SearchIndexOptions): Array<Label | undefined> {
  return [options.categoryLabels?.[category], options.categoryLabels?.[category.split('.')[0] ?? '']];
}

export class PlaceSearch {
  private entries: Array<Entry<Place>>;
  private unplacedEntries: Array<Entry<UnmatchedDirectoryEntry>>;
  /** Every word this mall's index holds, plus the built-in tables. */
  private vocabulary: Set<string>;
  /** The mall's own floor names, as word sequences, longest first. */
  private levelPhrases: Array<{ words: string[]; ordinal: number }>;

  /**
   * `new PlaceSearch(places)`, `new PlaceSearch(places, levels)` and
   * `new PlaceSearch(places, levels, options)` all work, as does
   * `new PlaceSearch(places, options)`.
   */
  constructor(places: Place[], levelsOrOptions: PackLevel[] | SearchIndexOptions = [], maybeOptions: SearchIndexOptions = {}) {
    const options = Array.isArray(levelsOrOptions) ? maybeOptions : levelsOrOptions;
    const levels = Array.isArray(levelsOrOptions) ? levelsOrOptions : [];

    // A floor is recognised in a query by its own name of two words or more
    // ("2. Kat", "Alt Zemin", "-2 Otopark"). A single word ("Teras") may just
    // as well be part of a shop's name, and the short labels ("Z", "1") of a
    // unit number.
    this.levelPhrases = levels
      .flatMap((lv) =>
        [...new Set([lv.label?.tr, lv.label?.en].filter((n): n is string => Boolean(n)).map(fold))].map((name) => ({
          words: name.split(' ').filter(Boolean),
          ordinal: lv.ordinal,
        })),
      )
      .filter((phrase) => phrase.words.length >= 2)
      .sort((a, b) => b.words.length - a.words.length);

    this.entries = places.map((place) => {
      const names = [place.name?.tr, place.name?.en, place.gate_label ?? undefined, place.parking_zone ?? undefined]
        .filter((n): n is string => Boolean(n));
      const unit = place.unit_number ? fold(place.unit_number) : '';
      const concepts = conceptsOfPlace(place);
      return {
        item: place,
        level: place.level,
        levels: [...new Set([place.level, place.from_level, place.to_level].filter((l): l is number => typeof l === 'number'))],
        sortName: place.name?.tr ?? place.name?.en ?? '',
        nameTokens: [...new Set(names.flatMap((n) => fold(n).split(' ')).filter(Boolean))],
        nameCompact: names.length ? fold(names[0]!).replace(/ /g, '') : '',
        unitTokens: unit ? unit.split(' ') : [],
        unitCompact: unit.replace(/ /g, ''),
        categoryTokens: [
          ...new Set([
            ...categoryWords(place.category),
            ...labelTokens([
              ...(place.kind === 'tenant' ? categoryLabelsOf(place.category, options) : []),
              place.facility ? options.facilityLabels?.[place.facility] : undefined,
              options.groupLabels?.[place.kind === 'entrance' ? 'entrance' : place.group],
            ]),
          ]),
        ],
        concepts: new Set(concepts),
        own: concepts.find((c) => c === place.facility) ?? null,
      };
    });

    // A directory entry has a category but no group. Whether it is somewhere
    // to eat is read off the placed shops of the same kind in this mall,
    // unless the pack says so itself.
    const foodCategories = new Set(places.filter((p) => p.group === 'food').map((p) => p.category));
    this.unplacedEntries = (options.unplaced ?? []).map((item) => {
      const unit = item.unit_number ? fold(item.unit_number) : '';
      const group = item.group ?? (foodCategories.has(item.category) ? 'food' : undefined);
      const concepts: Concept[] = [];
      if (group === 'food') concepts.push('food');
      if (item.category === 'pharmacy') concepts.push('pharmacy');
      return {
        item,
        level: item.level_ordinal,
        levels: typeof item.level_ordinal === 'number' ? [item.level_ordinal] : [],
        sortName: item.name,
        nameTokens: [...new Set(fold(item.name).split(' ').filter(Boolean))],
        nameCompact: fold(item.name).replace(/ /g, ''),
        unitTokens: unit ? unit.split(' ') : [],
        unitCompact: unit.replace(/ /g, ''),
        categoryTokens: [
          ...new Set([
            ...categoryWords(item.category),
            ...labelTokens([...categoryLabelsOf(item.category, options), group ? options.groupLabels?.[group] : undefined]),
          ]),
        ],
        concepts: new Set(concepts),
        own: null,
      };
    });

    this.vocabulary = new Set(TABLE_WORDS);
    for (const entry of [...this.entries, ...this.unplacedEntries]) {
      for (const token of [...entry.nameTokens, ...entry.unitTokens, ...entry.categoryTokens]) this.vocabulary.add(token);
    }
  }

  /** Places that answer to a facility concept (quick chips: WC, lift, exits …). */
  byConcept(concept: Concept, options: SearchOptions = {}): SearchResult[] {
    return rank(conceptHits(this.entries, concept), options).map((h) => ({ place: h.entry.item, score: h.score, matched: h.matched }));
  }

  search(query: string, options: SearchOptions = {}): SearchResult[] {
    return rank(this.matchWithFloor(this.entries, query), options).map((h) => ({ place: h.entry.item, score: h.score, matched: h.matched }));
  }

  /**
   * A query may name a floor: "wc 2. kat", "alt zemin eczane". The query is
   * first read as it stands, so that nothing which was found before is lost.
   * Only when that finds nothing is the floor's name taken out and used as
   * what it is: the rest is searched, and only places on that floor (or, for
   * an escalator, leading to it) are returned.
   */
  private matchWithFloor<T>(entries: Array<Entry<T>>, query: string): Array<Hit<T>> {
    const asWritten = match(entries, query, this.vocabulary);
    if (asWritten.length || !this.levelPhrases.length) return asWritten;
    const words = fold(query).split(' ').filter(Boolean);
    for (const phrase of this.levelPhrases) {
      const at = indexOfSequence(words, phrase.words, (word, expected) => word === expected);
      if (at < 0) continue;
      const rest = [...words.slice(0, at), ...words.slice(at + phrase.words.length)];
      // The name of a floor alone is not a search for something on it.
      if (!rest.length) return asWritten;
      return match(entries, rest.join(' '), this.vocabulary).filter((hit) => hit.entry.levels.includes(phrase.ordinal));
    }
    return asWritten;
  }

  /**
   * The same search over the directory entries that have no position (see
   * `SearchIndexOptions.unplaced`). Kept apart from `search` on purpose: a
   * result of this method has nothing to show on the map and nowhere to route
   * to, and the screen has to present it as such.
   */
  searchUnplaced(query: string, options: SearchOptions = {}): UnplacedSearchResult[] {
    return rank(this.matchWithFloor(this.unplacedEntries, query), options).map(unplacedResult);
  }

  /** Quick-chip counterpart of `searchUnplaced`: an unplaced café answers to "food". */
  unplacedByConcept(concept: Concept, options: SearchOptions = {}): UnplacedSearchResult[] {
    return rank(conceptHits(this.unplacedEntries, concept), options).map(unplacedResult);
  }
}

function unplacedResult(hit: Hit<UnmatchedDirectoryEntry>): UnplacedSearchResult {
  return { entry: hit.entry.item, score: hit.score, matched: hit.matched, unplaced: true };
}

/** What a concept is worth: the thing itself before the things that go with it, a mistyped word below both. */
function conceptScore(entry: Entry<unknown>, concepts: Concept[], exact: boolean): number {
  const own = entry.own !== null && concepts.includes(entry.own);
  // 120 keeps a parking zone above a pay station called "Otopark …" for the
  // query "otopark": 60 + an exact name word (30) + the compact-name bonus (15).
  if (exact) return own ? 120 : 60;
  return own ? 25 : 15;
}

function conceptHits<T>(entries: Array<Entry<T>>, concept: Concept): Array<Hit<T>> {
  return entries
    .filter((e) => e.concepts.has(concept))
    .map((entry) => ({ entry, score: conceptScore(entry, [concept], true), matched: [concept] }));
}

interface ParsedQuery {
  /** Every word of the query. */
  all: string[];
  /** The words left once facility words are taken out. */
  rest: string[];
  exact: Concept[];
  /** Concepts recognised through a typing error ("tuvalte"). */
  fuzzy: Concept[];
}

function parseQuery(folded: string, vocabulary: ReadonlySet<string>): ParsedQuery {
  const all = folded.split(' ');
  let rest = all;
  const exact: Concept[] = [];
  const fuzzy: Concept[] = [];
  const same = (a: string, b: string) => a === b;
  const sameOrTypo = (typed: string, word: string) => typed === word || (!vocabulary.has(typed) && isTypoOf(typed, word));
  for (const [found, equal] of [[exact, same], [fuzzy, sameOrTypo]] as const) {
    let changed = true;
    while (changed) {
      changed = false;
      for (const phrase of PHRASES) {
        const at = indexOfSequence(rest, phrase.words, equal);
        if (at < 0) continue;
        if (!exact.includes(phrase.concept) && !fuzzy.includes(phrase.concept)) found.push(phrase.concept);
        rest = [...rest.slice(0, at), ...rest.slice(at + phrase.words.length)];
        changed = true;
        break;
      }
    }
  }
  return { all, rest, exact, fuzzy };
}

function match<T>(entries: Array<Entry<T>>, query: string, vocabulary: ReadonlySet<string>): Array<Hit<T>> {
  const folded = fold(query);
  if (!folded) return [];
  const parsed = parseQuery(folded, vocabulary);
  const compactQuery = folded.replace(/ /g, '');

  const hits: Array<Hit<T>> = [];
  for (const entry of entries) {
    let score = 0;
    let ok = false;
    const matched: string[] = [];

    // A facility word in the query may also be part of a shop's name
    // ("Kafe" in "Kule Kitap Kafe"), so names are tried against the whole query too.
    const whole = scoreWords(parsed.all, entry, vocabulary);
    const exact = parsed.exact.filter((c) => entry.concepts.has(c));
    const fuzzy = parsed.fuzzy.filter((c) => entry.concepts.has(c));

    if (exact.length || fuzzy.length) {
      const rest = scoreWords(parsed.rest, entry, vocabulary);
      if (rest !== null) {
        ok = true;
        score += conceptScore(entry, exact.length ? exact : fuzzy, exact.length > 0) + rest;
        matched.push(...exact, ...fuzzy);
        // "kafe" is a facility word, but a place actually called "… Kafe" goes first.
        if (whole) score += whole;
      }
    } else if (whole !== null && whole > 0) {
      ok = true;
      score += whole;
    }

    if (compactQuery.length >= 4 && entry.nameCompact && entry.nameCompact.startsWith(compactQuery)) {
      score += 15; // "istinyepark" for "İstinye Park"
      ok = true;
    }
    if (entry.unitCompact && entry.unitCompact === compactQuery) {
      score += 40; // exact unit number: "Z-10", "z10"
      ok = true;
    }
    if (ok && score > 0) hits.push({ entry, score, matched });
  }
  return hits;
}

function rank<T>(hits: Array<Hit<T>>, options: SearchOptions): Array<Hit<T>> {
  const level = options.level;
  const sorted = hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (level !== undefined) {
      const da = a.entry.level === null ? 99 : Math.abs(a.entry.level - level);
      const db = b.entry.level === null ? 99 : Math.abs(b.entry.level - level);
      if (da !== db) return da - db;
    }
    return trCollator.compare(a.entry.sortName, b.entry.sortName) || (a.entry.level ?? 0) - (b.entry.level ?? 0);
  });
  return options.limit ? sorted.slice(0, options.limit) : sorted;
}

function indexOfSequence(words: string[], sequence: string[], equal: (word: string, expected: string) => boolean): number {
  outer: for (let i = 0; i + sequence.length <= words.length; i++) {
    for (let j = 0; j < sequence.length; j++) {
      if (!equal(words[i + j]!, sequence[j]!)) continue outer;
    }
    return i;
  }
  return -1;
}

/** Sum of the best match per query word; null when a word matches nothing. */
function scoreWords(words: string[], entry: Entry<unknown>, vocabulary: ReadonlySet<string>): number | null {
  let total = 0;
  for (const word of words) {
    if (word === 've' || word === 'and') continue; // "&" folds to "ve"; never decisive
    const mayBeTypo = !vocabulary.has(word);
    let best = 0;
    for (const token of entry.nameTokens) best = Math.max(best, wordScore(word, token, mayBeTypo));
    for (const token of entry.unitTokens) if (token === word) best = Math.max(best, 26);
    for (const token of entry.categoryTokens) {
      if (token === word) best = Math.max(best, 14);
      else if (word.length >= 3 && token.startsWith(word)) best = Math.max(best, 10);
      else if (mayBeTypo && isTypoOf(word, token)) best = Math.max(best, 8);
    }
    if (best === 0) return null;
    total += best;
  }
  return total;
}
