/**
 * Reading a line: which parts, bolts, sides and amounts it speaks of. Whatever nobody can make sense of
 * stops everything before a hand has moved.
 */
import type { Fluid, Grade, PlaceKind, SlotId, Spot } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import type { Hands } from './hands.ts';
import type { Line } from './line.ts';
import type { Trying } from './tests.ts';
import { cap, list, together } from './vary.ts';
import type { Visits } from './visit.ts';
import type { Week } from './week.ts';

/** Something in a line that nobody could make sense of. Nothing has been done. */
export class Strange extends Error {
  readonly words: string;
  constructor(words: string) {
    super(`What is ${words}?`);
    this.words = words;
  }
}

/** What has to be known before anything can be done. Nothing has been. */
export class Unclear extends Error {}

export interface Shopful {
  bench: Bench;
  hands: Hands;
  trying: Trying;
  visits: Visits;
  /** Null: one car after the other, and no calendar. */
  week: Week | null;
  notes(): string;
  /** The same line once more, now that something else is true. */
  redo(line: Line): string;
}

export interface Rule {
  /** How one would say it. Offered when something nearly like it was typed. */
  say: string;
  /** Where the line has to begin, or what has to be in it. */
  on: RegExp;
  do(line: Line, shop: Shopful): string | null;
  /** Works without a car over the pit. */
  anytime?: boolean;
}

export const rule = (say: string, on: RegExp, does: Rule['do'], anytime = false): Rule => ({ say, on, do: does, anytime });

// -- Finding out what is meant ------------------------------------------------------------------

export const SPOTS: readonly (readonly [RegExp, Spot])[] = [
  [/\bunder (bonnet|hood)\b/, 'front'],
  [/\b(under(neath)?( car| engine| it)?|below|pit|beneath)\b/, 'under'],
  [/\b(cabin|inside( car)?|wheel|drivers seat|in car|behind wheel|dashboard|steering wheel|interior)\b/, 'cabin'],
  [/\b(rear|back|behind( car)?|boot|exhaust end)\b/, 'rear'],
  [/\b(left|drivers side|carburettor side|carb side)( hand)?( side)?\b/, 'left'],
  [/\b(right|exhaust side|passenger side)( hand)?( side)?\b/, 'right'],
  [/\b(front|bonnet|hood|nose|engine bay|engine compartment|engine|motor|car|it|here|around)\b/, 'front'],
];

export function spotIn(line: Line): Spot | null {
  for (const [words, spot] of SPOTS) if (line.take(words) !== null) return spot;
  return null;
}

/** "From the left and the back", in the order in which it was said. */
export function spotsIn(line: Line): Spot[] {
  const found: [at: number, spot: Spot][] = [];
  if (line.take(/\b(either|both|each) sides?\b/) !== null) return ['left', 'right'];
  for (const [words, spot] of SPOTS) {
    // "The engine" and "here" only mean the front if nothing else is named.
    const at = line.at(spot === 'front' && found.length > 0 ? /\b(front|nose)\b/ : words);
    if (at < 0) continue;
    line.take(spot === 'front' && found.length > 0 ? /\b(front|nose)\b/ : words);
    found.push([at, spot]);
  }
  return found.sort(([a], [b]) => a - b).map(([, spot]) => spot);
}

/** Nothing is done while there is a word left that nobody understood. */
export function clear(line: Line): void {
  const strange = line.strange();
  if (strange.length > 0) throw new Strange(strange.join(' '));
}

export const IT = /\b(it|them|they|one|ones|both|all)\b/;

/** "Them" after one plug: all plugs that lie on the cloth. */
export function them({ bench }: Shopful): readonly SlotId[] {
  const { it } = bench.book;
  if (it.length !== 1) return it;
  const lying = bench.onCloth.filter((slot) => bench.slot(slot).kind === bench.slot(it[0]!).kind);
  return lying.length > 1 ? lying : it;
}

/** The parts a line speaks of, or the last ones if it says "it". */
export function parts(line: Line, shop: Shopful, sure = true, near = shop.bench.book.it): SlotId[] {
  const { bench } = shop;
  line.purpose();
  const found = bench.names.all(line, near);
  if (found.length === 0 && (line.has(IT) || line.strange().length === 0)) found.push(...(line.has(/\b(them|both|they)\b/) ? them(shop) : bench.book.it));
  if (sure) clear(line);
  if (found.length > 0) bench.book.it = found;
  return found;
}

/** Does something to each of them, up to the first that something is in the way of. */
export function each({ bench }: Shopful, slots: readonly SlotId[], does: (slot: SlotId) => string, short?: (told: string) => string): string {
  const told: string[] = [];
  for (const slot of slots) if (!bench.stuck) told.push(does(slot));
  // "Them" is all of these now, not only the last.
  if (slots.length > 1) bench.book.it = [...slots];
  // The same with each plug: nobody wants to hear that four times.
  const row = slots.length > 2 && slots.every((slot) => /^(plug|lead)_/.test(slot)) && !bench.stuck;
  return row && short !== undefined ? short(told.join(' ')) : together(...told);
}

export const what = (verb: string): never => { throw new Unclear(`${cap(verb)} what?`); };

/** How well somebody means to do it. */
export function care(line: Line): number {
  if (line.take(/\b(very )?(carefully|properly|neatly|thoroughly|tightly|well|really well|firmly|patiently|with care|as well as i can|several times|2 layers|3 layers)\b/) !== null) return 0.97;
  if (line.take(/\b(quickly|roughly|sloppily|any old how|badly|hastily|loosely|bit)\b/) !== null) return 0.4;
  return 0.8;
}

/** How far a bolt is turned, by what people say. */
export function howFar(line: Line, verb: 'loose' | 'tight'): number | ((from: number) => number) {
  if (line.take(/\b(quarter|half|1\/4|1\/2|eighth)( of)?( turn)?( more| further)?\b/) !== null) return (from) => from + (verb === 'tight' ? 0.2 : -0.2);
  if (verb === 'loose') return line.take(/\b(bit|little|slightly|touch|partly|halfway|half way|just enough|not all way|so (it|they) (can )?moves?)\b/) !== null ? 0.4 : 0;
  if (line.take(/\b(until (it|they) (creaks?|strips?|breaks?|gives?|wont go further)|as (hard|tight) as (i can|possible|it goes|they go)|with all (weight|force|strength)|to death|brutally)\b/) !== null) return 1.4;
  if (line.take(/\b(very|extra|really|super) (hard|tight|firmly|tightly)\b|\bhard\b/) !== null) return 1.2;
  if (line.take(/\b(finger ?-?(tight|s)|by hand|with fingers|hand ?-?tight)\b/) !== null) return 0.15;
  if (line.take(/\b(lightly|gently|bit|little|slightly|loosely|softly|not too (hard|tight|much))\b/) !== null) return 0.7;
  return 1;
}

export const BOLT = /\b(clamp (?:bolts?|nuts?|screws?)|wheel (?:nuts?|bolts?)|nuts?|bolts?|screws?|studs?|clips?|jubilee clips?|fasteners?|thumbscrews?|wing nuts?|lock ?nuts?|threads?)\b/;

/** Bolts, by the part they hold, their number or their end. */
export function bolts(line: Line, shop: Shopful): string[] | null {
  const { bench } = shop;
  line.purpose();
  if (line.take(/\b(pivot( bolts?| nuts?)?|swivel bolts?)\b/) !== null) { const more = line.take(/\b(arm|slot(ted)? arm|slider|adjuster|adjusting)( bolts?| nuts?)?\b/) !== null; line.take(/\balternators?\b/); clear(line); bench.book.it = ['alternator']; return more ? ['alt_arm', 'alt_pivot'] : ['alt_pivot']; }
  if (line.take(/\b((slotted )?arm|slider|adjuster|adjusting|adjustment|slotted)( bolts?| nuts?)?\b/) !== null) { line.take(/\balternators?\b/); clear(line); bench.book.it = ['alternator']; return ['alt_arm']; }
  line.take(/\b(?:both|all|\d)(?: of)?(?= (?:\w+ )?(?:nuts|bolts|screws|clips|studs))/);
  const number = line.take(/\b(?:nut|bolt|screw|stud|clip)s? (\d)(?: (?:and|&|,)? ?(\d))?\b/);
  const named = number !== null || line.take(BOLT) !== null;
  while (line.take(BOLT) !== null);
  const end = line.take(/\b((front|rear|back|last|first|end|outer|both end)(most)? ?(ones?|nuts?|bolts?|ends?)?)\b(?! ?(left|right|wheel|bearing|damper|exhaust))/);
  const slots = bench.names.all(line, bench.book.it);
  if (slots.length === 0) slots.push(...bench.book.it);
  clear(line);
  if (slots.length === 0) return null;
  bench.book.it = slots;
  let all = [...new Set(slots.flatMap((slot) => bench.bolts(slot)))];
  if (all.length === 0 && named) return [];
  if (number !== null) all = all.filter((_, i) => [number[1], number[2]].includes(String(i + 1)));
  else if (end !== null && all.length > 2) all = /front|first/.test(end[0]) ? all.slice(0, 1) : /rear|back|last/.test(end[0]) ? all.slice(-1) : [all[0]!, all.at(-1)!];
  return all;
}

export const nobolts = (shop: Shopful): string => `No bolt and no nut holds ${list(shop.bench.book.it.map((slot) => shop.bench.the(slot)))}.`;

export const FLUIDS: readonly (readonly [RegExp, Fluid])[] = [
  [/\b(water|coolant|antifreeze|radiator water|cooling water)\b/, 'coolant'], [/\b(brake fluid)\b/, 'brake'], [/\b(engine oil|motor oil|oil)\b/, 'oil'], [/\b(petrol|fuel|gas|gasoline)\b/, 'fuel'],
];
export function fluidIn(line: Line): Fluid | null {
  for (const [words, fluid] of FLUIDS) if (line.take(words) !== null) return fluid;
  return null;
}

export const PLACES: readonly (readonly [RegExp, PlaceKind])[] = [
  [/\b(gap|between|behind)\b/, 'gap'], [/\b(joint|seam|flange|as gasket|seat)\b/, 'joint'], [/\b(contact|terminal|post|pole)\b/, 'contact'],
  [/\b(round|around|about)\b/, 'tube'], [/\b(hole|over)\b/, 'hole'], [/\b(instead|together|link)\b/, 'link'],
];

export function grade(line: Line): Grade {
  if (line.take(/\b(used|second ?-?hand|scrap|old 1|from (riza|scrap ?yard|scrap))\b/) !== null) return 'used';
  if (line.take(/\b(copy|copies|cheap|cheaper|aftermarket|not original|non original|imitation|pattern part)\b/) !== null) return 'copy';
  line.take(/\b(brand new|new|original|genuine|fresh|replacement|from nurten)\b/);
  return 'original';
}

/** To look into a line without eating it. */
export function copy(line: Line): Line { return Object.assign(Object.create(Object.getPrototypeOf(line) as object) as Line, line); }
export function copyOf(line: Line, text: string): Line { return new (line.constructor as new (text: string) => Line)(text); }

export const haggling = ({ bench }: Shopful): boolean => bench.job?.stage === 'haggle';
