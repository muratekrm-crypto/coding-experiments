/** Why something is not possible, as it stands on the prompt: short, and saying what would help where there is room for it. */
import type { Ctx } from '../../app';
import { products } from '../../data/index';
import type { Storage } from '../../data/types';
import { findSlot } from '../../sim/state/shop';
import { carriedBy } from '../../sim/systems/cartons';
import type { ReasonCode } from '../../sim/types';
import type { Target } from './things';

/** Reasons a pair of hands can meet. Whatever else the rules may say means that the game has made a mistake. */
const REASONS: Partial<Record<ReasonCode, string>> = {
  out_of_reach: 'Too far away',
  hands_full: 'Your hands are full',
  hand_full: 'Your hand is full',
  nothing_in_hands: 'You carry nothing',
  carried: 'Somebody carries it',
  something_on_top: 'Take the one on top first',
  too_high: 'The stack would be too high',
  no_support: 'It would not stand there',
  place_taken: 'This place is taken',
  not_empty: 'It is not empty',
  arm_full: 'No more fit under your arm',
  no_cage: 'Take them to the cage, or outside',
  cage_full: 'The cage is full until Monday',
  wrong_storage: 'These goods need another kind of shelf',
  other_product: 'Something else stands here',
  does_not_fit: 'The board is too low for these',
  slot_full: 'It is full',
  slot_empty: 'It is empty',
  carton_closed: 'The carton is closed',
  carton_empty: 'The carton is empty',
  carton_full: 'The carton is full',
  no_basket: 'You have no basket',
  outside: 'Not here',
  blocks_door: 'The doorway has to stay free',
  furniture_in_the_way: 'No room beside the furniture',
  carton_in_the_way: 'A carton stands there',
  somebody_there: 'Somebody stands there',
  blocks_way: 'Nobody could get past',
  not_found: 'It is no longer there',
  nothing_to_do: 'Nothing to do',
  wrong_phase: 'Not at this time of day',
  till_taken: 'Somebody works at this till',
  not_at_till: 'Step up to the till first',
  not_their_turn: 'It is not their turn yet',
  not_wanted: 'They do not want this',
  still_wanted: 'Something is still missing',
  needs_weighing: 'Weigh it first',
  label_torn: 'The label is torn',
};

const isCode = (reason: string): reason is ReasonCode => /^[a-z_]+$/.test(reason);

/** Where goods of a kind belong. */
const NEEDS: Record<Storage, string> = {
  shelf: 'Needs a dry shelf', cold: 'Needs a cold shelf', frozen: 'Needs a freezer', crate: 'Needs a crate for fruit and vegetables', bread: 'Needs a shelf for bread',
  counter: 'Needs a place behind glass', paper: 'Needs a stand for papers', bucket: 'Needs a bucket', carton: 'Stays in its carton',
};

/** With the names of what one carries and of what stands there, when that says more than the rule alone. */
function wordsWithNames({ sim: { state } }: Ctx, reason: ReasonCode, target: Target | null): string | null {
  const carried = carriedBy(state, 0)?.product;
  if (reason === 'wrong_storage' && carried) return NEEDS[products.get(carried).storage];
  if (reason !== 'other_product') return null;
  const there = target && 'slot' in target ? findSlot(state.shop, target.slot)?.slot.product : null;
  if (there && there !== carried) return `This place holds ${products.get(there).name}`;
  return carried ? `Your carton holds ${products.get(carried).name}` : null;
}

/** Words stay what they are, codes of the rules become words. */
export function wordsFor(ctx: Ctx, reason: string, target: Target | null): string {
  if (!isCode(reason)) return reason;
  return wordsWithNames(ctx, reason, target) ?? REASONS[reason] ?? 'Not now';
}
