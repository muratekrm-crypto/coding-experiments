/**
 * The sentences you have at the door, as data. Two of them belong to every talk about a car: they
 * stand at the same place whatever has happened, so nobody can tell from the cardboard whether there
 * is anything to own up to. One more sentence is one more line in here.
 */
import { AMENDS, OWN, SAY } from '../../content/words/you.ts';
import { SAYING } from '../../content/ui.ts';
import type { Action, Sentence as Goodbye } from '../../sim/people/lines.ts';

export interface Sentence<Id extends string> {
  id: Id;
  text: string;
  /** Is about a part, so you point at one before it is said. */
  points?: boolean;
}

/** Printed letters have the curly kind. */
const said = (text: string): string => text.replaceAll("'", '’');

export type Always = 'own' | 'tomorrow';
export const ALWAYS: readonly Sentence<Always>[] = [
  { id: 'own', text: said(OWN), points: true },
  { id: 'tomorrow', text: SAYING.tomorrow },
];

/** When you give it back. Whoever has said "I don't know yet" can't take money for it, and says why. */
export const goodbyes = (claim: Action | null): Sentence<Goodbye>[] => (['new', 'holds', 'more', 'free'] as const)
  .map((id) => ({ id, text: id === 'free' && claim === 'later' ? SAYING.notFound : said(SAY[id]) }));

type Amends = keyof typeof AMENDS;
/** When something has come back. */
export const amends = (ids: readonly Amends[] = ['fix', 'money', 'sorry', 'deny']): Sentence<Amends>[] => ids.map((id) => ({ id, text: said(AMENDS[id]) }));
