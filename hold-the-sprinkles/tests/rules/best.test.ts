// Best times, kept per kind of shift on the device (docs/SPEC.md, "After the ending"; D181): the shift
// clock at the bell, the shortest for each mode, beside the settings rather than in a save.

import { describe, expect, it } from 'vitest';
import { BEST_KEY, BestTimes } from '../../src/platform/best.ts';
import type { KeyValueStore } from '../../src/platform/settings.ts';
import { MODE_FIRST, MODE_NO_CREW, MODE_SECONDS } from '../../src/sim/modes.ts';

/** A store in memory, like the browser's local storage. */
function memory(init: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

const H = 60 * 60 * 60;

describe('best times', () => {
  it('keep the shortest shift of each kind, each on its own, and say when this one set it', () => {
    const store = memory();
    const best = new BestTimes(store);
    expect(best.get(MODE_FIRST)).toBeNull();
    expect(best.record(MODE_FIRST, 4.5 * H)).toEqual({ best: 4.5 * H, mine: true });
    // a slower first shift keeps the record as it was
    expect(best.record(MODE_FIRST, 5 * H)).toEqual({ best: 4.5 * H, mine: false });
    // the same shift recorded again (opened once more) changes nothing and is still the best
    expect(best.record(MODE_FIRST, 4.5 * H)).toEqual({ best: 4.5 * H, mine: true });
    // a faster one takes it
    expect(best.record(MODE_FIRST, 4.2 * H)).toEqual({ best: 4.2 * H, mine: true });
    // each kind of shift has its own
    expect(best.get(MODE_SECONDS)).toBeNull();
    expect(best.record(MODE_NO_CREW, 6.5 * H)).toEqual({ best: 6.5 * H, mine: true });
    expect(best.get(MODE_FIRST)).toBe(4.2 * H);
    expect(best.get(MODE_NO_CREW)).toBe(6.5 * H);
    // on the device: a new reading of the same store has them
    expect(JSON.parse(store.data[BEST_KEY])).toEqual([4.2 * H, null, 6.5 * H]);
    const again = new BestTimes(store);
    expect([again.get(MODE_FIRST), again.get(MODE_SECONDS), again.get(MODE_NO_CREW)]).toEqual([4.2 * H, null, 6.5 * H]);
  });

  it('ignore what cannot be a time: no mode, no ticks, a broken or hand-edited record', () => {
    const best = new BestTimes(memory());
    expect(best.record(7, H)).toEqual({ best: H, mine: false });
    expect(best.record(MODE_FIRST, 0)).toEqual({ best: 0, mine: false });
    expect(best.record(MODE_FIRST, 1.5)).toEqual({ best: 1.5, mine: false });
    expect(best.get(MODE_FIRST)).toBeNull();
    expect(new BestTimes(memory({ [BEST_KEY]: '{not json' })).get(MODE_FIRST)).toBeNull();
    const odd = new BestTimes(memory({ [BEST_KEY]: JSON.stringify([-5, 'fast', 2.5, 3 * H]) }));
    expect([odd.get(MODE_FIRST), odd.get(MODE_SECONDS), odd.get(MODE_NO_CREW)]).toEqual([null, null, null]);
    // the fourth entry is no mode at all, and a valid one is kept
    expect(new BestTimes(memory({ [BEST_KEY]: JSON.stringify([null, 2 * H]) })).get(MODE_SECONDS)).toBe(2 * H);
  });

  it('are kept for the visit when there is no store, or the store refuses', () => {
    const none = new BestTimes(null);
    expect(none.record(MODE_FIRST, H)).toEqual({ best: H, mine: true });
    expect(none.get(MODE_FIRST)).toBe(H);
    const full = new BestTimes({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    });
    expect(full.record(MODE_SECONDS, 2 * H)).toEqual({ best: 2 * H, mine: true });
    expect(full.get(MODE_SECONDS)).toBe(2 * H);
  });
});
