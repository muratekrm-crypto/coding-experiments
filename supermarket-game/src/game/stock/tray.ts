/**
 * Rearranging, in two presses. With empty hands the right button takes all that stands in a place onto a tray; the left
 * one tips it out where one points: onto a free place, or where something else stands, and then both change places.
 */
import type { Ctx } from '../../app';
import type { Carton } from '../../sim/state/shop';
import { areHandsFree } from '../../sim/systems/cartons';
import { roomIn } from '../../sim/state/shop';
import { canExchange } from '../../sim/systems/slots';
import { carried, fits, slotOf, type Aimed, type SlotVerb } from './hands';

/** Where the goods on a tray stood. Goods they drive out go there. */
const cameFrom = new WeakMap<Carton, string>();

const trayOf = (ctx: Ctx): Carton | null => {
  const carton = carried(ctx);
  return carton?.kind === 'tray' ? carton : null;
};

const takeAll: SlotVerb = {
  id: 'tray.take', on: 'slot', by: 'take_back', says: 'Take all',
  when(ctx, target) {
    const slot = slotOf(ctx, target)?.slot;
    if (!slot?.product || slot.count === 0) return false;
    const carton = carried(ctx);
    if (!carton) return areHandsFree(ctx.sim.state.player.hands) || 'hands_full';
    if (carton.kind !== 'tray') return false;
    if (carton.product !== slot.product) return 'other_product';
    return carton.count < roomIn(carton) || 'carton_full';
  },
  press(ctx, { slot }) {
    const isFirst = carried(ctx) === null;
    if (!ctx.player.act({ type: 'slot.sweep', slot }).ok) return;
    const tray = trayOf(ctx);
    if (tray && isFirst) cameFrom.set(tray, slot);
  },
};

/** The old place of what has moved on is nobody's any more, unless something else has come there. */
function giveUp(ctx: Ctx, from: string | undefined, to: string): void {
  const slot = from === undefined || from === to ? undefined : slotOf(ctx, { slot: from })?.slot;
  if (from !== undefined && slot?.product && slot.count === 0) ctx.do({ type: 'slot.reserve', slot: from, product: null });
}

const tip: SlotVerb = {
  id: 'tray.tip', on: 'slot', by: 'take', says: 'Set out',
  when(ctx, target) {
    const tray = trayOf(ctx);
    if (!tray) return false;
    const answer = fits(ctx, target, tray);
    // If something else stands there, that is a matter for the next verb.
    return answer === 'other_product' ? false : answer;
  },
  press(ctx, { slot }) {
    const tray = trayOf(ctx);
    if (tray && ctx.player.act({ type: 'slot.pour', slot }).ok && tray.count === 0) giveUp(ctx, cameFrom.get(tray), slot);
  },
};

const swap: SlotVerb = {
  id: 'tray.swap', on: 'slot', by: 'take', says: 'Change places',
  when: (ctx, { slot }) => trayOf(ctx) !== null && canExchange(ctx.sim.state, slot),
  press(ctx, { slot }: Aimed) {
    const tray = trayOf(ctx);
    if (!tray) return;
    const to = cameFrom.get(tray);
    if (!ctx.player.act({ type: 'slot.exchange', slot, ...(to !== undefined && { to }) }).ok) return;
    giveUp(ctx, to, slot);
    // Their old place was too far away or is taken: now those are on the tray, and come from here.
    const next = trayOf(ctx);
    if (next && to !== undefined) cameFrom.set(next, to);
  },
};

export const trayVerbs = [takeAll, tip, swap];
