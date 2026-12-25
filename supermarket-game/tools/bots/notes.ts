/** Which notes Dot leaves while the shop is open, tick by tick, for somebody who never does what they say. */
import { whatIsNext, type NoteName, type Seen } from '../../src/game/day/guide';
import type { Sim, SimEvent } from '../../src/sim/types';

export interface Said {
  day: number;
  note: NoteName;
  /** The hour at which it came, and how many seconds of ours it stood there. */
  hour: number;
  seconds: number;
}

/** `knows`: they have looked through the opera glasses before. */
export function listenToDot({ state }: Sim, knows: Partial<Seen> = {}): { said: Said[]; hear(events: readonly SimEvent[]): void } {
  const said: Said[] = [];
  let hasServed = false;
  let last: Said | null = null;
  return {
    said,
    hear(events) {
      const { phase, day, time } = state.clock;
      if (events.some(({ type }) => type === 'till.paid')) hasServed = true;
      if (events.some(({ type }) => type === 'day.began')) hasServed = false;
      const note = phase === 'open' ? whatIsNext(state, { hasEmptied: true, hasServed, sheet: 'none', till: null, knowsGlasses: false, hasJustLooked: false, knowsClipboard: true, hasPost: false, ...knows }, () => null).note : null;
      if (note === null) last = null;
      else if (last?.note === note) last.seconds += 0.1;
      else said.push((last = { day, note, hour: time / 3600, seconds: 0.1 }));
    },
  };
}
