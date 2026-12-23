/**
 * The whole game: people, days, cases, finds. Each new file is entered here once; nothing else has to be changed.
 * How to write one: docs/engine/story.md. A complete small book to copy from: src/story/sample/.
 */
import c01words from '../../strings/en/c01.json' with { type: 'json' };
import c02words from '../../strings/en/c02.json' with { type: 'json' };
import c03words from '../../strings/en/c03.json' with { type: 'json' };
import c04words from '../../strings/en/c04.json' with { type: 'json' };
import d01words from '../../strings/en/d01.json' with { type: 'json' };
import finds from '../../strings/en/finds.json' with { type: 'json' };
import office from '../../strings/en/office.json' with { type: 'json' };
import papers1 from '../../strings/en/papers1.json' with { type: 'json' };
import people1 from '../../strings/en/people1.json' with { type: 'json' };
import registry from '../../strings/en/registry.json' with { type: 'json' };
import room from '../../strings/en/room.json' with { type: 'json' };
import { c01 } from '../cases/c01/case.ts';
import { c02 } from '../cases/c02/case.ts';
import { c03 } from '../cases/c03/case.ts';
import { c04 } from '../cases/c04/case.ts';
import { makeStrings } from '../core/strings.ts';
import { d01 } from '../days/d01.ts';
import { cigaretteCase, spectacles } from '../finds/lines.ts';
import type { Book, Phone } from './types.ts';

/** The numbers on the card that have nothing to do with a case: one answer, and another for whoever rings again. */
const elsewhere = (number: string, name: string): Phone => {
  const first = `phone.${name}.first`, again = `phone.${name}.again`;
  return { number, who: 'telephone', do: [{ if: q => q.said(first), then: [{ say: again, who: 'telephone', by: 'phone' }], else: [{ say: first, who: 'telephone', by: 'phone' }] }] };
};

export const game: Book = {
  id: 'held-until-claimed', year: 1926, years: {}, forbidden: [],
  strings: makeStrings(registry, office, room, papers1, people1, finds, d01words, c01words, c02words, c03words, c04words),
  people: [
    { id: 'askew' }, { id: 'telephone' },
    { id: 'sidney' }, { id: 'silas' }, { id: 'tilda' }, { id: 'tom' }, { id: 'pruett' }, { id: 'violet' }, { id: 'nora' }, { id: 'tarrant' },
  ],
  room: [
    { id: 'letter.envelope', parts: { flap: { holds: ['letter.appointment', 'letter.askew'] } } }, 'room.sample', 'room.ninth',
    'room.rules', 'room.fares', 'room.calendar', 'room.certificate', 'room.numbers', 'room.photo', 'courier.1030',
  ],
  shelf: ['shelf.coat', 'shelf.ring', 'shelf.boots', 'shelf.whistle', 'shelf.glasses', 'shelf.umbrella', 'shelf.bottle'],
  phones: [
    { number: '214', who: 'askew', hints: true, do: [{ say: 'people.askew.phone', by: 'phone' }] },
    elsewhere('9', 'depot'), elsewhere('40', 'stores'), elsewhere('1', 'manager'), elsewhere('100', 'courier'),
  ],
  gifts: [{ thing: 'shelf.boots', to: 'tilda', do: [{ say: 'people.tilda.give.shelf.boots' }, { act: 'walks-up-and-down', who: 'tilda' }] }],
  cases: [c01, c02, c03, c04], days: [d01], finds: [spectacles, cigaretteCase],
};
