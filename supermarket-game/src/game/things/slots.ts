/** Places on shelves and the price tags in front of them. */
import type { Ctx } from '../../app';
import { slotPacking } from '../../data/fitting';
import { furniture, products } from '../../data/index';
import { headingOfTurn } from '../../shared/heading';
import { formatMoney } from '../../shared/money';
import { slotAt } from '../../sim/state/displays';
import { priceOf } from '../../sim/state/prices';
import type { AimBox, Description, Thing } from '../interact/things';
import { markGoods } from './outline';

/** Half the size of a tag, and where the rail with it is, seen from the middle of the front edge of the board. */
const TAG = { halfW: 0.055, halfH: 0.026, halfD: 0.012, below: 0.021, before: 0.01 };

function describe(ctx: Ctx, id: string): Description | null {
  const { state, derived } = ctx.sim;
  const place = derived.slots.get(id);
  const slot = place && slotAt(state.shop, place);
  const piece = place && state.shop.furniture[place.piece];
  if (!place || !slot || !piece) return null;
  const { product, count } = slot;
  if (!product) return { title: 'Free place' };
  const { capacity } = slotPacking(piece.kind, place.level, product);
  return { title: products.get(product).name, detail: `${count} of ${capacity} · ƒ${formatMoney(priceOf(state, product))}` };
}

export const slots: Thing<'slot'> = {
  kind: 'slot',
  asked: 'layout',
  *boxes({ sim: { state, derived } }) {
    for (const { id, piece, level, front, w } of derived.slots.values()) {
      const kind = state.shop.furniture[piece]?.kind;
      const board = kind && furniture.get(kind).levels?.[level];
      if (!board) continue;
      const heading = headingOfTurn(front.rot);
      const box: AimBox = {
        target: { kind: 'slot', slot: id }, heading, piece, isOpenInFront: true, touch: front,
        x: front.x - (Math.sin(heading) * board.d) / 2, y: front.y + board.h / 2, z: front.z - (Math.cos(heading) * board.d) / 2,
        halfW: w / 2, halfH: board.h / 2, halfD: board.d / 2,
      };
      yield box;
    }
  },
  describe: (ctx, { slot }) => describe(ctx, slot),
  mark: (ctx, target) => markGoods(ctx, target && { slot: target.slot, part: 'all' }),
};

export const tags: Thing<'tag'> = {
  kind: 'tag',
  asked: 'layout',
  *boxes({ sim: { derived } }) {
    for (const { id, piece, front } of derived.slots.values()) {
      const heading = headingOfTurn(front.rot);
      yield {
        target: { kind: 'tag', slot: id }, heading, piece, isOpenInFront: true, isThin: true, touch: front, margin: 0.018,
        x: front.x + Math.sin(heading) * TAG.before, y: front.y - TAG.below, z: front.z + Math.cos(heading) * TAG.before,
        halfW: TAG.halfW, halfH: TAG.halfH, halfD: TAG.halfD,
      };
    }
  },
  describe: (ctx, { slot }) => describe(ctx, slot),
  behind: ({ slot }) => ({ kind: 'slot', slot }),
  mark: (ctx, target) => markGoods(ctx, target && { tag: target.slot }),
};
