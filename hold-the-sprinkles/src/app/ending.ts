// The ending in time (docs/SPEC.md, "The ending"; the timeline is in
// content/ending.ts). One clock for the picture, the sound, the ticket rail
// and the receipt, so that they agree: it starts when the bell ends the shift,
// runs on world time (a break holds it with everything else), and says in
// which frame each beat falls. A game loaded after its ending has nothing to
// stage: its ticket is already on the rail, and its receipt is reprinted from
// the Time Clock.

import { ENDING_SHOW } from '../content/ending.ts';
import type { Sim, SimEvent } from '../sim/state.ts';

/** Beats that fell in a frame (update's result, as bits). */
export const BEAT_LIFT = 1;
export const BEAT_DOWN = 2;
export const BEAT_TICKET = 4;
export const BEAT_RECEIPT = 8;

const BEATS: readonly [number, number][] = [
  [ENDING_SHOW.lift, BEAT_LIFT],
  [ENDING_SHOW.down, BEAT_DOWN],
  [ENDING_SHOW.ticket, BEAT_TICKET],
  [ENDING_SHOW.receipt, BEAT_RECEIPT],
];

export class EndingClock {
  /** Seconds since the bell ended the shift: -1 before it; Infinity for an ending that was not staged here. */
  t = -1;
  /** The new ticket hangs on the rail. */
  ticket = false;
  /** The receipt is due and has not been shown yet (it waits for any screen open to close). */
  receiptDue = false;

  /** A new game or a loaded save: one already ended has its ticket up and nothing to stage. */
  reset(sim: Sim): void {
    const ended = sim.s.endTick >= 0;
    this.t = ended ? Infinity : -1;
    this.ticket = ended;
    this.receiptDue = false;
  }

  event(ev: SimEvent): void {
    if (ev.t !== 'ending') return;
    this.t = 0;
    this.ticket = false;
    this.receiptDue = false;
  }

  /** Is the ending being staged (from the bell until the hand has gone and the receipt has printed)? */
  get staging(): boolean {
    return this.t >= 0 && this.t < Math.max(ENDING_SHOW.gone, ENDING_SHOW.receipt);
  }

  /** World seconds passed; the beats that fell in this frame, as bits. */
  update(dt: number): number {
    if (!this.staging) return 0;
    const t0 = this.t;
    const t1 = t0 + dt;
    this.t = t1;
    let beats = 0;
    for (const [at, bit] of BEATS) if (t0 < at && t1 >= at) beats |= bit;
    if (beats & BEAT_TICKET) this.ticket = true;
    if (beats & BEAT_RECEIPT) this.receiptDue = true;
    return beats;
  }

  /** The receipt is shown now: true once, when it was due. */
  takeReceipt(): boolean {
    if (!this.receiptDue) return false;
    this.receiptDue = false;
    return true;
  }
}
