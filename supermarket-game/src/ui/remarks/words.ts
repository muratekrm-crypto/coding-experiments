/** Which of the lines in src/data/text/remarks.ts somebody says, and with which words filled in. No page and no clock here. */
import { createRng, weighted } from '../../shared/rng';
import { capitalise } from '../../shared/text';
import { products } from '../../data/index';
import type { GroupId, ProductId } from '../../data/types';
import { feelings, remarks, spokenGroups, spokenProducts, type Feeling, type Line, type Spoken, type TextKey } from '../../data/text/remarks';
import type { Miss } from '../../sim/state/looks';

export const LONGEST = 40;

/** Said to somebody who waits for it: better the same words again, late on a full day, than none. */
const ANSWERS = new Set<TextKey>([
  'asks', 'thanks', 'waiting', 'greets', 'goodbye', 'excuse', 'points', 'shows', 'unsure', 'short', 'too_much', 'neat', 'misread', 'price_high', 'price_low', 'leaves_out', 'gives_up',
]);

export interface Occasion {
  key: TextKey;
  /** Who says it: a regular by name, and the kind of person. */
  person: string | null;
  kind: string | null;
  product?: ProductId | null;
  group?: GroupId | null;
  /** Cents. */
  price?: number | null;
  reason?: Miss | null;
  at?: 'inside' | 'outside';
  hour?: number;
}

export interface Said {
  text: string;
  feeling: Feeling;
  /** The line it was made from. */
  line: Line;
}

export interface Words {
  /** null if there is no line for it. The same seed chooses the same line, as long as the same things have been said before. */
  choose(occasion: Occasion, day: number, seed: number): Said | null;
  clear(): void;
}

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function spell(number: number): string {
  if (number >= 100) return `${spell(Math.floor(number / 100))} hundred${number % 100 ? ` and ${spell(number % 100)}` : ''}`;
  if (number < 20) return ONES[number] ?? '';
  return `${TENS[Math.floor(number / 10)]}${number % 10 ? `-${ONES[number % 10]}` : ''}`;
}

/** As one says it: 40 "forty", 140 "one forty", 105 "one oh five", 200 "two florins". */
export function spellPrice(cents: number): string {
  const [florins, rest] = [Math.floor(cents / 100), cents % 100];
  if (florins === 0) return `${spell(rest)}${rest < 20 ? ' cents' : ''}`;
  if (rest === 0) return florins === 1 ? 'one florin' : `${spell(florins)} florins`;
  return `${spell(florins)} ${rest < 10 ? 'oh ' : ''}${spell(rest)}`;
}

const inFull = ({ one, many }: Spoken) => ({ name: many ?? one ?? '', isMany: many !== undefined });

/** What one calls it, and whether that is one or many. */
export function nameOf(product: ProductId | null | undefined, group: GroupId | null | undefined): { name: string; isMany: boolean } | null {
  if (product) {
    const known = spokenProducts[product];
    if (known) return inFull(known);
    const { name } = products.get(product);
    return { name: name.toLowerCase(), isMany: /[^s]s$/.test(name) };
  }
  const known = group && spokenGroups[group];
  return known ? inFull(known) : null;
}

/** null if something in braces is not known. */
export function fill(says: string, { product, group, price }: Pick<Occasion, 'product' | 'group' | 'price'>): string | null {
  const thing = nameOf(product, group);
  const pick = (one: string, many: string) => thing && (thing.isMany ? many : one);
  const words: Record<string, string | null> = {
    thing: thing && thing.name,
    price: price ? spellPrice(price) : null,
    is: pick('is', 'are'),
    was: pick('was', 'were'),
    has: pick('has', 'have'),
    it: pick('it', 'them'),
    they: pick('it is', 'they are'),
    'is that': pick('is that', 'are those'),
  };
  let isWhole = true;
  const filled = says.replaceAll(/\{([a-z ]+)\}/g, (_, name: string) => {
    const word = words[name];
    if (!word) isWhole = false;
    return word ?? '';
  });
  // Whatever stands at the beginning of a sentence.
  return isWhole ? filled.replaceAll(/(^|[.?!] )([a-z])/g, (_, before: string, letter: string) => before + capitalise(letter)) : null;
}

/** The line as this person would say it now, or null if it is none for them. */
function fit(line: Line, occasion: Occasion): string | null {
  const { by, after, at, hours } = line;
  if (by && !by.includes(occasion.person ?? '') && !by.includes(occasion.kind ?? '')) return null;
  if (after && (!occasion.reason || !after.includes(occasion.reason))) return null;
  if (at && at !== occasion.at) return null;
  if (hours && (occasion.hour === undefined || occasion.hour < hours[0] || occasion.hour >= hours[1])) return null;
  const text = fill(line.says, occasion);
  return text !== null && text.length <= LONGEST ? text : null;
}

/** What is said about one thing fits better than what fits everything. */
const weightOf = ({ says, by, after, hours }: Line) => (after ? 5 : 1) * (by ? 3 : 1) * (hours ? 3 : 1) * (says.includes('{') ? 1.6 : 1);

export function createWords(): Words {
  /** When each line was said last, counted from the morning. */
  const said = new Map<string, number>();
  let [today, count] = [-1, 0];

  return {
    choose(occasion, day, seed) {
      if (day !== today) {
        said.clear();
        [today, count] = [day, 0];
      }
      const all = remarks[occasion.key].flatMap((line) => {
        const text = fit(line, occasion);
        return text === null ? [] : [{ line, text }];
      });
      const fresh = all.filter(({ line }) => !said.has(line.says));
      if (fresh.length === 0 && (all.length === 0 || !ANSWERS.has(occasion.key))) return null;
      // Of the answers, what was said longest ago comes round again.
      const since = ({ line }: { line: Line }) => said.get(line.says) ?? 0;
      const from = fresh.length > 0 ? fresh : all.toSorted((a, b) => since(a) - since(b)).slice(0, Math.ceil(all.length / 4));
      const { line, text } = weighted(createRng(seed, `words ${occasion.key}`), from, (each) => weightOf(each.line));
      said.set(line.says, ++count);
      return { line, text, feeling: line.feeling ?? (text.endsWith('?') ? 'asks' : feelings[occasion.key]) };
    },
    clear() {
      said.clear();
      today = -1;
    },
  };
}
