/** The sample book: small, but it uses every mechanic. For tests, for the text player, and to copy from. */
import words from '../../../tests/strings/story.json' with { type: 'json' };
import { makeStrings } from '../../core/strings.ts';
import type { Book } from '../types.ts';
import { beater, td1, td2, td3 } from './days.ts';
import { t01 } from './t01.ts';
import { t02 } from './t02.ts';

export const sample: Book = {
  id: 'sample', year: 1926,
  strings: makeStrings(words),
  people: [{ id: 'askew' }, { id: 'tripp', mood: 'proud' }, { id: 'mother', mood: 'calm' }, { id: 'nunn', mood: 'calm' }, { id: 'tansley', mood: 'busy' }, { id: 'hask', mood: 'sweet' }, { id: 'orde' }, { id: 'arkwright' }],
  room: [{ id: 'room.drawer', parts: { t: { shows: ['t'], holds: ['t02.oldslip'] } } }],
  shelf: ['shelf.jacket', 'shelf.bell'],
  phones: [{ number: '214', who: 'askew', hints: true, do: [{ say: 'people.askew.phone', by: 'phone' }] }],
  cases: [t01, t02], days: [td1, td2, td3], finds: [beater],
};
