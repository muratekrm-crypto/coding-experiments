/** What hangs in the light that comes in at the door. */
import { Lint } from '../../looks/motion/lint.ts';
import type { Opening } from '../../render/place.ts';
import type { Shop } from '../shop.ts';
import type { Part } from './parts.ts';

export function lint({ stage, room }: Shop): Part {
  const fluff = new Lint(stage, room.place.opening as Opening, 90);
  return {
    lit: (light) => void (fluff.light = light),
    step: (dt) => fluff.pass(dt),
  };
}
