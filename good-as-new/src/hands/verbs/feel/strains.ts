/**
 * The blood leaves the knuckles of whoever strains against something that doesn't give. The limb only knows
 * how hard a spanner pulls, so what a bare hand does is kept here and laid on top of that before the picture.
 */
import type { LivingHand } from '../../living.ts';
import type { Side } from '../../limb.ts';
import type { Work } from '../../work.ts';

const now = new WeakMap<LivingHand, number>();

/** For this step, 0 to 1. */
export function strains(work: Work, side: Side, much: number): void {
  const { hand } = work.limbs[side];
  now.set(hand, Math.max(now.get(hand) ?? 0, much));
}

/** Once a picture, after the hands have moved. */
export function pales(work: Work): void {
  for (const { hand } of Object.values(work.limbs)) {
    const much = now.get(hand) ?? 0;
    if (much <= hand.tight) continue;
    hand.tight = much;
    now.delete(hand);
    // No time passes: only the skin is looked at again.
    hand.step(0);
  }
}
