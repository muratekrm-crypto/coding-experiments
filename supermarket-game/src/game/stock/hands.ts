/** What stocking asks again and again: the place one points at, what one carries, and whether one goes with the other. */
import type { Ctx } from '../../app';
import { findSlot, type Carton, type FoundSlot } from '../../sim/state/shop';
import { carriedBy } from '../../sim/systems/cartons';
import { roomInSlot } from '../../sim/systems/slots';
import type { Target } from '../interact/things';
import type { Verb, Why } from '../interact/verbs';

export type SlotVerb = Verb<'slot'>;
export type Aimed = Target<'slot'>;

export const slotOf = (ctx: Ctx, { slot }: { slot: string }): FoundSlot | null => findSlot(ctx.sim.state.shop, slot);
export const carried = (ctx: Ctx): Carton | null => carriedBy(ctx.sim.state, 0);

/** Whether the goods of this carton can go there. */
export function fits(ctx: Ctx, target: { slot: string }, carton: Carton): true | Why {
  const found = slotOf(ctx, target);
  const room = found ? roomInSlot(found, carton.product) : 'not_found';
  return typeof room === 'number' ? true : room;
}
