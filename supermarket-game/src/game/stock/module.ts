/** Stocking: what one feels of it beyond what hands, goods and sounds do by themselves, and where there is room for what one carries. */
import type { Module } from '../../app';
import { createStream } from '../../render/goods/stream';
import { partly } from '../player';
import { slapped, stamped, thumpsOf, type Due } from './feel';
import { suitsFor } from './suits';

export function createStocking(): Module {
  const stream = createStream();
  let due: Due[] = [];
  let looked: { tick: number; key: string } | null = null;

  return {
    id: 'stocking',
    reset() {
      due = [];
      looked = null;
    },
    event(ctx, event) {
      looked = null;
      switch (event.type) {
        case 'slot.poured': {
          const thumps = thumpsOf(ctx, event, stream);
          if (event.by === 0) due.push(...thumps);
          return;
        }
        case 'slot.faced':
          stream.faced(event);
          return;
        case 'slot.swept':
          if (event.total === 0) stream.cleared(event);
          return;
        case 'slots.swapped':
          stream.cleared({ slot: event.b.slot, tick: event.tick });
          return;
        case 'carton.flattened':
          if (event.by === 0) due.push(stamped(event));
          return;
        case 'cards.dropped':
          if (event.by === 0) due.push(slapped(event));
          return;
        default:
      }
    },
    frame(ctx, dt) {
      const { aim } = ctx.player;
      const key = aim && 'slot' in aim.target ? aim.target.slot : '';
      // Ten times a second is enough while one walks; what one points at and what has changed is seen at once.
      if (looked?.tick !== ctx.sim.state.tick || looked.key !== key) {
        looked = { tick: ctx.sim.state.tick, key };
        partly(ctx).view?.goods?.suit(suitsFor(ctx));
      }
      if (due.length === 0) return;
      for (const one of due) if ((one.left -= dt) <= 0) one.happen(ctx);
      due = due.filter(({ left }) => left > 0);
    },
  };
}
