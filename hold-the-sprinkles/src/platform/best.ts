// Best times, kept per kind of shift on this device (docs/SPEC.md, "After the
// ending"): the shift clock at the bell, which counts time played plus any
// away time credited, the shortest for each mode. They live beside the
// settings, not in a save, so that clearing a slot never takes one away.

import { MODES } from '../sim/modes.ts';
import type { KeyValueStore } from './settings.ts';

export const BEST_KEY = 'hts.best.v1';

/** What the record says of a finished shift's time. */
export interface BestNote {
  /** The best for its mode now, in ticks of the shift clock. */
  best: number;
  /** This shift's time is the best (it was the first of its mode, or the shortest). */
  mine: boolean;
}

export class BestTimes {
  private readonly store: KeyValueStore | null;
  private readonly best: (number | null)[];

  constructor(store: KeyValueStore | null) {
    this.store = store;
    this.best = MODES.map(() => null);
    if (!store) return;
    try {
      const raw = JSON.parse(store.getItem(BEST_KEY) ?? 'null') as unknown;
      if (Array.isArray(raw)) {
        for (let m = 0; m < this.best.length; m++) {
          const v = raw[m];
          if (typeof v === 'number' && Number.isSafeInteger(v) && v > 0) this.best[m] = v;
        }
      }
    } catch {
      // a record that cannot be read is started again
    }
  }

  /** The best time for a mode, in ticks, or null before one has been finished. */
  get(mode: number): number | null {
    return this.best[mode] ?? null;
  }

  /**
   * A shift of `mode` finished at `ticks` on the shift clock: keep it if it is
   * the best. Recording the same shift again changes nothing.
   */
  record(mode: number, ticks: number): BestNote {
    if (!MODES.includes(mode) || !Number.isSafeInteger(ticks) || ticks <= 0) return { best: ticks, mine: false };
    const was = this.best[mode];
    if (was !== null && was <= ticks) return { best: was, mine: was === ticks };
    this.best[mode] = ticks;
    this.save();
    return { best: ticks, mine: true };
  }

  private save(): void {
    if (!this.store) return;
    try {
      this.store.setItem(BEST_KEY, JSON.stringify(this.best));
    } catch {
      // the record is kept for this visit
    }
  }
}
