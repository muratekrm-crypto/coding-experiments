/**
 * The game's own book. Every case, day, find and strings file is entered here once:
 *   import c01words from '../../strings/en/c01.json' with { type: 'json' };
 *   import { c01 } from '../cases/c01/case.ts';
 */
import { makeStrings } from '../core/strings.ts';
import type { Book } from './types.ts';

export const game: Book = {
  id: 'held-until-claimed', year: 1926, years: {}, forbidden: [],
  strings: makeStrings(),
  people: [], room: [], shelf: [], phones: [],
  cases: [], days: [], finds: [],
};
