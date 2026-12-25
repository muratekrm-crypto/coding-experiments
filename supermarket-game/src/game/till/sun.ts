/**
 * What the card of a customer says: how many suns are on it, and what the new one is for. That is what this customer liked
 * best as the rules know it; and if it was not enough for a sun, what was missing.
 */
import { tillRules } from '../../data/tills';
import type { Shopper } from '../../sim/state/shoppers';
import { patienceOf, type Mistake, type Visit } from '../../sim/state/tills';
import type { EventOf } from '../../sim/types';
import { askew } from './places';

/** Fields on a card. */
export const FIELDS = 5;

const LIKED = { found: 'Found it all', waited: 'No waiting', neat: 'Neat change', quick: 'Quick hands', else: 'Well served' } as const;
const MISSED = { waited: 'Long wait', wrong_key: 'Wrong goods', price_high: 'Wrong price', price_low: 'Wrong price', short: 'Wrong change', over: 'Wrong change', over_kept: 'Long wait' } as const satisfies Record<Mistake | 'waited', string>;

/** Things rung up in one go from which on that is something to talk about, and the share of patience above which nobody has waited. */
const QUICK = 5;
const CALM = 0.9;
/** What a mistake and all the patience are worth to them: sim/till/customer.ts. */
const COSTS = { mistake: 0.12, patience: 0.75 };

/**
 * Suns from the days before. Nobody keeps these cards yet; but one visit a day is one sun at the most, so on the first day
 * a card is empty, and on the third nobody has more than two. Always the same for the same person.
 */
export const sunsBefore = (customer: number, day: number): number => Math.floor((askew(customer, 0) + 0.5) * Math.min(day, FIELDS));

export interface Sun {
  isEarned: boolean;
  /** Two or three words. */
  why: string;
}

type Paid = Pick<EventOf<'till.paid'>, 'customer' | 'neat' | 'streak' | 'service'>;

/** `shopper`: what they came for and how long they stood in line, if they have a mind. */
export function sunFor({ customer, neat, streak, service }: Paid, visit: Visit, shopper?: Pick<Shopper, 'needs' | 'record'>): Sun {
  const calm = patienceOf(visit);
  if (service < tillRules.customer.pleasedFrom) {
    // What they have not noticed does not annoy them.
    const mistakes = visit.record.mistakes.filter((one) => one !== 'over_kept');
    const last = mistakes.length * COSTS.mistake > (1 - calm) * COSTS.patience ? mistakes.at(-1) : undefined;
    return { isEarned: false, why: MISSED[last ?? 'waited'] };
  }
  const liked: string[] = [];
  if (neat) liked.push(LIKED.neat);
  if (shopper && shopper.needs.length > 1 && shopper.needs.every(({ end }) => end === 'got')) liked.push(LIKED.found);
  if (streak >= QUICK) liked.push(LIKED.quick);
  if (visit.signs === 0 && calm > CALM && (shopper?.record.waiting ?? 1) > CALM) liked.push(LIKED.waited);
  // Each of them has something they care for.
  return { isEarned: true, why: liked[Math.floor((askew(customer, 1) + 0.5) * liked.length)] ?? LIKED.else };
}
