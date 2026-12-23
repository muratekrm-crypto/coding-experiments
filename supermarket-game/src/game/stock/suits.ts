/** Which places near the player would take what is in the hands. */
import type { Ctx } from '../../app';
import type { Suit } from '../../render/goods/strips';
import { headingOfTurn } from '../../shared/heading';
import { carried, fits, slotOf } from './hands';

/** Metres from the feet at which one begins to look for a place. */
const NEAR = 3.4;
const NONE: ReadonlyMap<string, Suit> = new Map();

export function suitsFor(ctx: Ctx): ReadonlyMap<string, Suit> {
  const carton = carried(ctx);
  if (!carton || carton.count === 0) return NONE;
  const { pose: { x, z }, aim } = ctx.player;
  const aimed = aim && 'slot' in aim.target ? aim.target.slot : null;
  const suits = new Map<string, Suit>();
  for (const { id, front } of ctx.sim.derived.slots.values()) {
    const [dx, dz] = [x - front.x, z - front.z];
    if (dx * dx + dz * dz > NEAR * NEAR) continue;
    const heading = headingOfTurn(front.rot);
    // Whoever stands behind a shelf sees nothing of its front.
    if (dx * Math.sin(heading) + dz * Math.cos(heading) < 0.1 || fits(ctx, { slot: id }, carton) !== true) continue;
    suits.set(id, id === aimed ? 'aimed' : slotOf(ctx, { slot: id })?.slot.product ? 'own' : 'free');
  }
  return suits;
}
