/** How many units of goods there are in every kind of place, for tests that compare the state with the picture. */
import type { Hands } from '../../sim/state/people';
import { goodsAtTills } from '../../sim/state/tills';
import type { WorldState } from '../../sim/types';

export interface Counts {
  shelf: number;
  /** Cartons and trays, and the units in them. */
  cartons: number;
  carton: number;
  /** Flat ones under arms and in cages. */
  cards: number;
  hand: number;
  basket: number;
  bag: number;
  /** On belts, in the bags beside them, and what nobody wanted. */
  till: number;
}

export function countState(state: WorldState): Counts {
  const { shop, player, bodies } = state;
  const counts: Counts = { shelf: 0, cartons: 0, carton: 0, cards: 0, hand: 0, basket: 0, bag: 0, till: goodsAtTills(state).length };
  for (const { slots } of Object.values(shop.furniture)) for (const level of slots) for (const { count } of level) counts.shelf += count;
  for (const { count, at } of Object.values(shop.cartons)) {
    if (at.where === 'truck') continue;
    counts.cartons++;
    counts.carton += count;
  }
  for (const inside of Object.values(shop.cages)) counts.cards += inside;
  const hold = ({ left, right }: Hands) => {
    for (const held of [left, right]) {
      if (held?.kind === 'product') counts.hand++;
      else if (held?.kind === 'cards') counts.cards += held.count;
      else if (held?.kind === 'basket') counts.basket += held.goods.length;
      else if (held?.kind === 'bag') counts.bag += held.goods.length;
    }
  };
  hold(player.hands);
  for (const { hands } of Object.values(bodies)) hold(hands);
  return counts;
}
