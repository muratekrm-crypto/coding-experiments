/**
 * When each unit of a pour sets off. A row with a gap at its front is filled behind, slides forward and is filled once
 * more: two events for one pour, and the second goes on where the first one ends. What takes the place of other goods
 * waits until these are on their way. Picture, sound and hands each keep a stream of their own and come to the same numbers.
 */
import { IN_A_ROW, startOf, SWEEP, tippedAt } from './pace';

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
  /** How many trays the player has tipped in a row, this one too. */
  const trays = { tick: -1, row: 0 };
  return {
    poured({ slot, count, tick, by }) {
      // The player pours one by one while the button is held. Several at once: they have tipped a tray.
      const isOne = by === 0 && count === 1;
      const first = !isOne && last.goesOn && last.slot === slot && last.tick === tick ? last.units : 0;
      Object.assign(last, { slot, tick, units: first + count, goesOn: false });
      const waits = empty.slot === slot && empty.tick === tick ? SWEEP * 0.6 : 0;
      if (by !== 0 || isOne) return (n) => waits + startOf(first + n);
      if (tick !== trays.tick) {
        const goesOn = trays.row > 0 && tick > trays.tick && tick - trays.tick < IN_A_ROW.ticks;
        Object.assign(trays, { tick, row: goesOn ? trays.row + 1 : 1 });
      }
      // Whoever rearranges a wall has seen it by the third one.
      const quick = trays.row < IN_A_ROW.from ? 1 : IN_A_ROW.quick;
      return (n) => quick * (waits + tippedAt(first + n));
    },
    faced({ slot, isFull, tick }) {
      last.goesOn = isFull && last.slot === slot && last.tick === tick;
    },
    cleared({ slot, tick }) {
      Object.assign(empty, { slot, tick });
    },
  };
}
