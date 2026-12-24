/** Round things on a dashboard: turned about y like everything else, but looking out of it. */
import { turned } from '../../corner/shape.ts';
import type { P2, Shape } from '../../corner/shape.ts';

/** Points [radius, height] from the middle outwards, in the order in which one sees them from the front. */
export const facing = (profile: readonly P2[], options: Parameters<typeof turned>[1] = {}): Shape =>
  turned(profile.toReversed(), options).at(0, 0, 0, 90);
