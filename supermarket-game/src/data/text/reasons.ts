/**
 * Why somebody goes home without a thing, in the fewest words that name what one could do about it. The day sheet, the
 * opera glasses and the people themselves (remarks.ts) call the same thing by the same words.
 */
import type { Miss } from '../../sim/state/looks';

export const reasons: Readonly<Record<Miss, string>> = {
  too_high: 'too high',
  too_low: 'too low',
  dark: 'too dark',
  untidy: 'not faced up',
  few: 'too few left',
  misplaced: 'among other goods',
  overlooked: 'overlooked',
  not_passed: 'off their path',
  not_carried: 'not stocked',
  sold_out: 'sold out',
  dear: 'too dear',
  // Dearer than what they have with them: a lower price helps here, too.
  purse: 'too dear',
  crowded: 'too crowded',
  narrow: 'aisle too narrow',
  waited: 'queue too long',
  closed: 'closing time',
};

/** Whose eyes it is about. What is too high for children stands well for everybody else. */
export const forWhom = { children: 'for children', most: 'for most eyes' } as const;
