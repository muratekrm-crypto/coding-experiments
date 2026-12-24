/** Out of a carton onto a shelf, one after the other, and the way back. */
import type { Ctx } from '../../app';
import { products } from '../../data/index';
import { roomIn } from '../../sim/state/shop';
import { roomInSlot } from '../../sim/systems/slots';
import type { Grip } from '../interact/verbs';
import { carried, fits, slotOf, type Aimed, type SlotVerb } from './hands';
import { stream } from './stream';

/** Seconds a hand needs to tear a carton open before the first tin comes out of it. */
const TEARS = 0.3;

/** While the button is held one slides along the boards; a place kept for something else is only filled by a press of its own. */
function isMeant(ctx: Ctx, target: Aimed, { seconds }: Grip): boolean {
  const kept = slotOf(ctx, target)?.slot.product;
  return seconds === 0 || !kept || kept === carried(ctx)?.product;
}

function pour(ctx: Ctx, target: Aimed, grip: Grip): void {
  if (!isMeant(ctx, target, grip)) return;
  stream(grip, () => ctx.player.act({ type: 'slot.pour', slot: target.slot, count: 1 }).ok && carried(ctx)?.count !== 0);
}

function takeBack(ctx: Ctx, target: Aimed, grip: Grip): void {
  stream(grip, () => ctx.player.act({ type: 'slot.sweep', slot: target.slot, count: 1 }).ok && slotOf(ctx, target)?.slot.count !== 0);
}

/** And after that the same press goes on into pouring. */
export function tearOpen(ctx: Ctx, _: unknown, grip: Grip): void {
  if (ctx.player.act({ type: 'carton.open' }).ok) grip.wait = TEARS;
}

const open: SlotVerb = {
  id: 'slot.open', on: 'slot', by: 'take', says: 'Open and pour', chain: 'pour', isHeld: true,
  when(ctx, target) {
    const carton = carried(ctx);
    return !!carton && !carton.open && carton.count > 0 && fits(ctx, target, carton);
  },
  press: tearOpen,
};

const pourIn: SlotVerb = {
  id: 'slot.pour', on: 'slot', by: 'take', says: 'Pour', chain: 'pour',
  when(ctx, target) {
    const carton = carried(ctx);
    return carton?.kind === 'carton' && carton.open && carton.count > 0 && fits(ctx, target, carton);
  },
  press: pour,
  hold: pour,
};

const back: SlotVerb = {
  id: 'slot.sweep', on: 'slot', by: 'take_back', says: 'Take back', chain: 'sweep',
  when(ctx, target) {
    const slot = slotOf(ctx, target)?.slot;
    const carton = carried(ctx);
    if (carton?.kind !== 'carton' || !slot?.product || slot.count === 0) return false;
    if (carton.product !== slot.product) return 'other_product';
    if (!carton.open) return 'carton_closed';
    return carton.count < roomIn(carton) || 'carton_full';
  },
  press: takeBack,
  hold: takeBack,
};

/** One package in the hand, or one in the basket that belongs here: what nobody wanted at the till. */
const putBack: SlotVerb = {
  id: 'slot.putBack', on: 'slot', by: 'take', says: 'Put back',
  when(ctx, target) {
    const found = slotOf(ctx, target);
    const { left, right } = ctx.sim.state.player.hands;
    if (!found) return false;
    if (right?.kind === 'product') {
      const room = roomInSlot(found, right.product);
      return typeof room === 'number' ? true : room;
    }
    return right === null && left?.kind === 'basket' && left.goods.some(({ product }) => product === found.slot.product);
  },
  press: (ctx, { slot }) => void ctx.player.act({ type: 'slot.putBack', slot }),
};

const keep: SlotVerb = {
  id: 'slot.reserve', on: 'slot', by: 'use',
  says(ctx, target) {
    const carton = carried(ctx);
    const kept = slotOf(ctx, target)?.slot.product;
    return carton && carton.product !== kept ? `Keep for ${products.get(carton.product).name}` : 'Free this place';
  },
  when(ctx, target) {
    const slot = slotOf(ctx, target)?.slot;
    if (!slot || slot.count > 0) return false;
    const carton = carried(ctx);
    // With a closed one the key would open it anywhere else.
    if (carton) return carton.open && carton.product !== slot.product && fits(ctx, target, carton) === true;
    return slot.product !== null;
  },
  press(ctx, target) {
    const product = carried(ctx)?.product ?? null;
    ctx.player.act({ type: 'slot.reserve', slot: target.slot, product });
  },
};

export const pourVerbs = [open, pourIn, putBack, back, keep];
