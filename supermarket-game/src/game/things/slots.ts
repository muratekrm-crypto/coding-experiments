/** Places on shelves and the price tags in front of them. */
import { furniture } from '../../data/index';
import { headingOfTurn } from '../../shared/heading';
import { aboutSlot, aboutTag } from '../stock/words';
import type { AimBox, Thing } from '../interact/things';
import { markGoods } from './outline';

/** Half the size of a tag, and where the rail with it is, seen from the middle of the front edge of the board. */
const TAG = { halfW: 0.055, halfH: 0.026, halfD: 0.012, below: 0.021, before: 0.01 };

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
  describe: (ctx, { slot }) => aboutSlot(ctx, slot),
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
  describe: (ctx, { slot }) => aboutTag(ctx, slot),
  behind: ({ slot }) => ({ kind: 'slot', slot }),
  mark: (ctx, target) => markGoods(ctx, target && { tag: target.slot }),
};
