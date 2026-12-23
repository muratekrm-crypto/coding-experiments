/**
 * When each unit of a pour sets off. A row with a gap at its front is filled behind, slides forward and is filled once
 * more: two events for one pour, and the second goes on where the first one ends. What takes the place of other goods
 * waits until these are on their way. Picture, sound and hands each keep a stream of their own and come to the same numbers.
 */
import { startOf, SWEEP, tippedAt } from './pace';

export interface Stream {
  /** Seconds from the event until its nth unit sets off. */
  poured(event: { slot: string; count: number; tick: number; by: number }): (n: number) => number;
  faced(event: { slot: string; isFull: boolean; tick: number }): void;
  /** Everything has left this slot, for a tray or for another slot. */
  cleared(event: { slot: string; tick: number }): void;
}

export function createStream(): Stream {
  const last = { slot: '', tick: -1, units: 0, goesOn: false };
  const empty = { slot: '', tick: -1 };
  return {
    poured({ slot, count, tick, by }) {
      // The player pours one by one while the button is held. Several at once: they have tipped a tray.
      const isOne = by === 0 && count === 1;
      const first = !isOne && last.goesOn && last.slot === slot && last.tick === tick ? last.units : 0;
      Object.assign(last, { slot, tick, units: first + count, goesOn: false });
      const waits = empty.slot === slot && empty.tick === tick ? SWEEP * 0.6 : 0;
      const isTipped = by === 0 && !isOne;
      return (n) => waits + (isTipped ? tippedAt : startOf)(first + n);
    },
    faced({ slot, isFull, tick }) {
      last.goesOn = isFull && last.slot === slot && last.tick === tick;
    },
    cleared({ slot, tick }) {
      Object.assign(empty, { slot, tick });
    },
  };
}
