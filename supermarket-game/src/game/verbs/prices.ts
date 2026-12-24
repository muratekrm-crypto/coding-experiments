/** The price tag: the wheel turns it, five cents a notch, a quarter with Shift. Two buttons do the same for who has no wheel. */
import type { Ctx } from '../../app';
import { economy } from '../../data/economy';
import { priceOf } from '../../sim/state/prices';
import { findSlot } from '../../sim/state/shop';
import { areHandsFree } from '../../sim/systems/cartons';
import type { Target } from '../interact/things';
import type { Grip, Verb } from '../interact/verbs';
import { inTurn } from './turns';

const STEP = 5;
const LONG_STEP = 25;
/** Seconds from the press to the second step, and between those that follow. */
const FIRST = 0.38;
const NEXT = 0.085;

const productAt = (ctx: Ctx, { slot }: Target<'tag'>) => findSlot(ctx.sim.state.shop, slot)?.slot.product ?? null;

function turn(ctx: Ctx, target: Target<'tag'>, steps: number): boolean {
  const product = productAt(ctx, target);
  if (!product) return false;
  const now = priceOf(ctx.sim.state, product);
  const step = ctx.player.isDown('hurry') ? LONG_STEP : STEP;
  const price = Math.min(economy.prices.highestTagCents, Math.max(STEP, now + steps * step));
  if (price === now) ctx.player.refuse(steps < 0 ? 'It costs next to nothing already' : 'No tag has room for more');
  return price !== now && ctx.player.act({ type: 'price.set', product, price, slot: target.slot }).ok;
}

const wheel: Verb<'tag'> = {
  id: 'price.wheel', on: 'tag', by: 'wheel', says: 'Price',
  when: (ctx, target) => productAt(ctx, target) !== null,
  turn: (ctx, target, steps) => void turn(ctx, target, steps),
};

/** Only with free hands: whoever carries a carton wants to pour. */
function button(id: string, by: 'take' | 'take_back', says: string, steps: number): Verb<'tag'> {
  const again = (ctx: Ctx, target: Target<'tag'>, grip: Grip) => inTurn(grip, NEXT, () => turn(ctx, target, steps));
  return {
    id, on: 'tag', by, says, shown: 'free',
    when: (ctx, target) => productAt(ctx, target) !== null && areHandsFree(ctx.sim.state.player.hands),
    press(ctx, target, grip) {
      again(ctx, target, grip);
      grip.wait = FIRST;
    },
    hold: again,
  };
}

export const priceVerbs = [wheel, button('price.dearer', 'take', 'Dearer', 1), button('price.cheaper', 'take_back', 'Cheaper', -1)];
