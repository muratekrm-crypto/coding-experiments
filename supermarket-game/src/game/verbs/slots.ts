/** Stocking: pouring from a carton, sweeping back, facing up, and saying what a place is for. */
import type { Ctx } from '../../app';
import { products } from '../../data/index';
import { POUR_PER_SECOND } from '../../render/goods/pace';
import { findSlot, roomIn, type Carton, type FoundSlot } from '../../sim/state/shop';
import { areHandsFree, carriedBy } from '../../sim/systems/cartons';
import { roomInSlot } from '../../sim/systems/slots';
import type { Target } from '../interact/things';
import type { Grip, Verb, Why } from '../interact/verbs';
import { inTurn } from './turns';

type SlotVerb = Verb<'slot'>;
type Aimed = Target<'slot'>;

/** Seconds a hand needs to tear a carton open before the first tin comes out of it. */
const TEARS = 0.35;
/** Seconds from one place to the next one when a row is faced up in one go. */
const FACES = 0.12;

const slotOf = (ctx: Ctx, { slot }: Aimed): FoundSlot | null => findSlot(ctx.sim.state.shop, slot);
const carried = (ctx: Ctx): Carton | null => carriedBy(ctx.sim.state, 0);

/** Whether the goods of this carton can go there. */
function fits(ctx: Ctx, target: Aimed, carton: Carton): true | Why {
  const found = slotOf(ctx, target);
  const room = found ? roomInSlot(found, carton.product) : 'not_found';
  return typeof room === 'number' ? true : room;
}

/** While the button is held one slides along the boards; a place kept for something else is only filled by a press of its own. */
function isMeant(ctx: Ctx, target: Aimed, { seconds }: Grip): boolean {
  const kept = slotOf(ctx, target)?.slot.product;
  return seconds === 0 || !kept || kept === carried(ctx)?.product;
}

function pour(ctx: Ctx, target: Aimed, grip: Grip): void {
  if (!isMeant(ctx, target, grip)) return;
  inTurn(grip, 1 / POUR_PER_SECOND, () => ctx.player.act({ type: 'slot.pour', slot: target.slot, count: 1 }).ok && carried(ctx)?.count !== 0);
}

function sweep(ctx: Ctx, target: Aimed, grip: Grip): void {
  inTurn(grip, 1 / POUR_PER_SECOND, () => ctx.player.act({ type: 'slot.sweep', slot: target.slot, count: 1 }).ok && slotOf(ctx, target)?.slot.count !== 0);
}

const open: SlotVerb = {
  id: 'slot.open', on: 'slot', by: 'take', says: 'Open', chain: 'pour',
  when(ctx, target) {
    const carton = carried(ctx);
    return !!carton && !carton.open && carton.count > 0 && fits(ctx, target, carton);
  },
  press(ctx, _, grip) {
    if (ctx.player.act({ type: 'carton.open' }).ok) grip.wait = TEARS;
  },
};

const pourIn: SlotVerb = {
  id: 'slot.pour', on: 'slot', by: 'take', says: 'Pour', chain: 'pour',
  when(ctx, target) {
    const carton = carried(ctx);
    return !!carton && carton.open && carton.count > 0 && fits(ctx, target, carton);
  },
  press: pour,
  hold: pour,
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

const face: SlotVerb = {
  id: 'slot.face', on: 'slot', by: 'take', says: 'Face up', chain: 'face',
  when(ctx, target) {
    const slot = slotOf(ctx, target)?.slot;
    return !!slot?.product && slot.pulled > 0 && slot.count > 0 && areHandsFree(ctx.sim.state.player.hands);
  },
  press(ctx, { slot }, grip) {
    if (ctx.player.act({ type: 'slot.face', slot }).ok) grip.wait = FACES;
  },
};

const takeBack: SlotVerb = {
  id: 'slot.sweep', on: 'slot', by: 'take_back', says: 'Take back', chain: 'sweep',
  when(ctx, target) {
    const slot = slotOf(ctx, target)?.slot;
    if (!slot?.product || slot.count === 0) return false;
    const carton = carried(ctx);
    if (!carton) return areHandsFree(ctx.sim.state.player.hands) || 'hands_full';
    if (carton.product !== slot.product) return 'other_product';
    if (!carton.open) return 'carton_closed';
    return carton.count < roomIn(carton) || 'carton_full';
  },
  press: sweep,
  hold: sweep,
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
    return carton ? carton.product !== slot.product && fits(ctx, target, carton) === true : slot.product !== null;
  },
  press(ctx, target) {
    const product = carried(ctx)?.product ?? null;
    ctx.player.act({ type: 'slot.reserve', slot: target.slot, product });
  },
};

export const slotVerbs = [open, pourIn, putBack, face, takeBack, keep];
