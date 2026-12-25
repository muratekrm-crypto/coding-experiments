/**
 * A part in your hands. It answers the way it would in a car: the same bearing, the same smell, the
 * same crack under the lamp (`car/observe/part.ts`). What a way of trying it can't find out it doesn't
 * talk about, so nobody is ever misled by their own fingers.
 */
import type { Air, Observation } from '../car/observe/types.ts';
import { PLAIN, rocksBy, signsOn, turnsLike } from '../car/observe/part.ts';
import type { KindId } from '../car/types.ts';
import { line } from '../num.ts';
import type { TradeShape } from './inside.ts';
import type { Feel, How, Own, Trait } from './types.ts';

type Content = TradeShape['content'];
/** Enough to try something: what sort of part it is, and what it is like. */
export type Held = { kind: KindId; own: Own };

export const HOWS: readonly How[] = ['spin', 'rock', 'look', 'press', 'sniff', 'shake'];
const TRAITS: readonly Trait[] = ['damage', 'wear', 'dirt'];

const feelOf = ({ trade: { table } }: Content, kind: KindId): Feel => table.kinds[kind] ?? {};
const NOTHING: Air = { rubber: 0, petrol: 0, sweet: 0, oil: 0, exhaust: 0, paint: 0 };
/** °C of anything that has lain about since the morning. */
const COOL = 18;

/** How plainly something can be smelled or heard that is wrong with it. As long as it isn't wrong, not at all. */
const plain = (own: Own, trait: Trait): number => line(own[trait], PLAIN[trait], 0.8);

/** Null if there is nothing to be learned that way: a hose doesn't turn. */
export function tryOn(content: Content, { kind, own }: Held, how: How): Observation | null {
  const spec = content.kinds[kind]!;
  const { spins, press, sniff, shake } = feelOf(content, kind);
  const named = { slot: kind, name: spec.name };
  switch (how) {
    case 'spin': return spins ? { test: 'spin', ...named, hiddenBy: [], ...turnsLike(own) } : null;
    case 'rock': return spec.rocks === undefined ? null : { test: 'play', ...named, hiddenBy: [], mm: rocksBy(spec, own) };
    case 'look': return { test: 'look', ...named, fitted: false, hiddenBy: [], signs: signsOn(spec, own), stains: [], missing: 0, things: [], patch: null };
    case 'press': return press === undefined ? null : { test: 'squeeze', ...named, hard: 0, perished: own[press], degrees: COOL, stopped: null };
    case 'sniff': return sniff === undefined ? null : { test: 'smell', smells: { ...NOTHING, [sniff.smells]: plain(own, sniff.of) } };
    case 'shake': return shake === undefined ? null : { test: 'shake', ...named, gives: 0, knocks: plain(own, shake) };
  }
}

/** Whether a number can be found out that way at all, on this sort of part. */
function reaches(content: Content, kind: KindId, trait: Trait, how: How): boolean {
  const { rocks, shows } = content.kinds[kind]!;
  const { spins, press, sniff, shake } = feelOf(content, kind);
  switch (how) {
    case 'spin': return spins === true && trait === 'damage';
    case 'rock': return rocks !== undefined && trait === 'damage';
    case 'look': return shows[trait] !== undefined;
    case 'press': return press === trait;
    case 'sniff': return sniff?.of === trait;
    case 'shake': return shake === trait;
  }
}

/** The ways of finding out about one of its numbers. */
export const waysTo = (content: Content, kind: KindId, trait: Trait): How[] => HOWS.filter((how) => reaches(content, kind, trait, how));
/** What anybody can judge about this sort of part without a car. Rıza talks about these and no others: what you can't hold him to he doesn't mention for any of them. */
export const judged = (content: Content, kind: KindId): Trait[] => TRAITS.filter((trait) => waysTo(content, kind, trait).length > 0);

/** What is wrong with it, for whoever has a thumb like Vahit's: whatever a lamp would show, whether it can be seen on this sort of part or not. */
export const wrongWith = (own: Own): Trait[] => TRAITS.filter((trait) => own[trait] > PLAIN[trait]);

/** Whether somebody who tries it that way feels, sees or smells that something is the matter. */
export function speaks(seen: Observation | null): boolean {
  switch (seen?.test) {
    case 'spin': return seen.rough > 0.1;
    case 'play': return seen.mm > 0.25;
    case 'look': return seen.signs.length > 0;
    case 'squeeze': return seen.perished > PLAIN.wear;
    case 'smell': return Math.max(...Object.values(seen.smells)) > 0.1;
    case 'shake': return seen.knocks > 0.1;
    default: return false;
  }
}

/** What of it somebody finds that way. */
export function finds(content: Content, held: Held, how: How): Trait[] {
  if (!speaks(tryOn(content, held, how))) return [];
  return wrongWith(held.own).filter((trait) => reaches(content, held.kind, trait, how));
}

/** Everything about it is praised except what is wrong with it. He has never lied about a part. */
export function storyOf(content: Content, { kind, own }: Held): { praises: Trait[]; leaves: Trait[] } {
  const wrong = wrongWith(own);
  const about = judged(content, kind);
  return { praises: about.filter((trait) => !wrong.includes(trait)), leaves: about.filter((trait) => wrong.includes(trait)) };
}
