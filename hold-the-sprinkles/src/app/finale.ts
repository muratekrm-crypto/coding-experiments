// The last sprinkle in time (docs/SPEC.md, feedback table: "The last sprinkle |
// Everything else stops; a spotlight; the counter reads 1 | After the pluck,
// 1.2 s of silence, then the bell"). One clock for the sound, the heads-up
// display and Interact, so that they agree: when the protected sprinkle is
// plucked, everything falls silent for SILENCE_SECONDS; then the bell at the
// Pass rings once by itself, and from then until the player rings it (which
// ends the shift, docs/SPEC.md "The ending") the bell is due. During the
// silence a press at the bell is not sent, so that nothing breaks it (D170). The
// clock runs on world time: a break stops it with everything else.

import type { Sim, SimEvent } from '../sim/state.ts';

/** How long everything is silent after the last pluck, seconds. */
export const SILENCE_SECONDS = 1.2;

export class FinaleClock {
  /** Seconds of silence still to run since the last pluck (0: none). */
  hush = 0;
  /** The silence is over and the bell has not been rung yet: the shift waits for it. */
  bellDue = false;

  /** A new game or a loaded save: a donut cleared before the bell was rung has it due at once, with no silence. */
  reset(sim: Sim): void {
    this.hush = 0;
    this.bellDue = sim.s.remaining === 0 && sim.s.endTick < 0;
  }

  event(ev: SimEvent): void {
    if (ev.t === 'cleared') {
      this.hush = SILENCE_SECONDS;
      this.bellDue = false;
    } else if (ev.t === 'ending') {
      this.hush = 0;
      this.bellDue = false;
    }
  }

  /** World seconds passed; true in the frame the silence ends (the bell rings by itself then). */
  update(dt: number): boolean {
    if (this.hush <= 0) return false;
    this.hush -= dt;
    if (this.hush > 0) return false;
    this.hush = 0;
    this.bellDue = true;
    return true;
  }
}
