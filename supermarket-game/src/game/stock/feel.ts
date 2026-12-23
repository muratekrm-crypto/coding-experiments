/**
 * What one feels of stocking: a board gives way a little under every row and more under the last one, the knees with it, and
 * dust rises along its edge; an empty carton goes flat in a cloud of its own. All of it at the moment at which it is seen
 * and heard to happen.
 */
import type { Ctx } from '../../app';
import { cartonPacking, slotPacking } from '../../data/fitting';
import type { Fx } from '../../render/fx/types';
import { POURS, STAMPS, TOSS } from '../../render/goods/pace';
import { sizeOf, wholeAt } from '../../render/goods/rows';
import type { Stream } from '../../render/goods/stream';
import { headingOfTurn } from '../../shared/heading';
import { findSlot } from '../../sim/state/shop';
import type { EventOf } from '../../sim/types';
import { partly } from '../player';

export interface Due {
  /** Seconds until it is time. */
  left: number;
  happen(ctx: Ctx): void;
}

const fxOf = (ctx: Ctx): Fx | undefined => partly(ctx).view?.fx;

/** What comes of this pour: a thump for each row that gets full. */
export function thumpsOf({ sim }: Ctx, event: EventOf<'slot.poured'>, stream: Stream): Due[] {
  const startOf = stream.poured(event);
  const { slot, product, places, total } = event;
  const found = findSlot(sim.state.shop, slot);
  if (!found) return [];
  const packing = slotPacking(found.piece.kind, found.level, product);
  const thumps = places.flatMap((_, i): Due[] => {
    const whole = wholeAt(packing, places, total, i);
    if (whole === null) return [];
    const isLast = whole === 'slot';
    const strength = isLast ? 1 : 0.2 + 0.25 * sizeOf(packing);
    return [{ left: POURS + startOf(i), happen: (ctx) => thump(ctx, slot, strength, isLast) }];
  });
  // Of a tray that is tipped one feels the end, not the rows that go by.
  return places.length > 1 ? thumps.slice(-1) : thumps;
}

function thump(ctx: Ctx, slot: string, strength: number, isLast: boolean): void {
  ctx.player.dip(strength * 0.55);
  partly(ctx).view?.goods?.knock(slot, strength);
  const place = ctx.sim.derived.slots.get(slot);
  if (!place) return;
  const { front, w } = place;
  const heading = headingOfTurn(front.rot);
  const out = { x: Math.sin(heading) * 0.5, y: 0.04, z: Math.cos(heading) * 0.5 };
  fxOf(ctx)?.puff({ x: front.x, y: front.y + 0.004, z: front.z }, {
    out, wide: w * (isLast ? 0.42 : 0.3), count: isLast ? 5 : 3, size: isLast ? 0.09 : 0.05, strength: isLast ? 0.5 : 0.3, lasts: isLast ? 0.8 : 0.55,
  });
}

/** Where the dust comes out, from the middle of a carton at 0 to its wall at 1: from under the flaps that fall outwards. */
const SIDES = 1.35;

/** The heel of the hand comes down on an empty carton. */
export function stamped(event: EventOf<'carton.flattened'>): Due {
  const { at, product } = event;
  return {
    left: STAMPS,
    happen(ctx) {
      const fx = fxOf(ctx);
      ctx.player.dip(0.3);
      const { h, w } = cartonPacking(product);
      const { pose, eye } = ctx.player;
      const [sin, cos] = [Math.sin(pose.heading), Math.cos(pose.heading)];
      const spot = 'x' in at ? { x: at.x, y: at.y + h * 0.2, z: at.z } : { x: eye.x + sin * 0.5, y: eye.y - 0.62, z: eye.z + cos * 0.5 };
      // Pressed out on both sides, and over the front edge.
      for (const side of [-1, 1]) {
        fx?.puff({ x: spot.x + cos * side * w * 0.5 * SIDES, y: spot.y, z: spot.z - sin * side * w * 0.5 * SIDES }, { size: 0.36, count: 2, out: { x: cos * side * 1.1, y: 0.5, z: -sin * side * 1.1 }, strength: 0.7, lasts: 0.85 });
      }
      fx?.scraps(spot, { of: 'card', count: 4, out: { x: sin * 0.5, y: 0.8, z: cos * 0.5 }, floor: 'x' in at ? at.y : 0 });
    },
  };
}

/** A pack of flat cartons slaps against those that are in the cage. */
export function slapped({ piece, count }: EventOf<'cards.dropped'>): Due {
  return {
    left: TOSS,
    happen(ctx) {
      const cage = piece === null ? undefined : ctx.sim.state.shop.furniture[piece];
      ctx.player.dip(0.1 + 0.05 * count);
      if (!cage) return;
      fxOf(ctx)?.puff({ x: cage.x, y: 0.76, z: cage.z }, { size: 0.2 + 0.015 * count, count: 2 + Math.floor(count / 3), wide: 0.25, out: { x: 0, y: 0.9, z: 0 }, strength: 0.6 });
    },
  };
}
