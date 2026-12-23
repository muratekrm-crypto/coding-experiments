/**
 * A row with a gap at its front is filled behind, slides forward and is filled once more: two events for one pour. The
 * second goes on where the first one ends. Picture and sound each keep a stream of their own and come to the same numbers.
 */
export interface Stream {
  /** How many units have left the hands before the first one of this event. */
  poured(event: { slot: string; count: number; tick: number }): number;
  faced(event: { slot: string; isFull: boolean; tick: number }): void;
}

export function createStream(): Stream {
  const last = { slot: '', tick: -1, units: 0, goesOn: false };
  return {
    poured({ slot, count, tick }) {
      const before = last.goesOn && last.slot === slot && last.tick === tick ? last.units : 0;
      Object.assign(last, { slot, tick, units: before + count, goesOn: false });
      return before;
    },
    faced({ slot, isFull, tick }) {
      last.goesOn = isFull && last.slot === slot && last.tick === tick;
    },
  };
}
