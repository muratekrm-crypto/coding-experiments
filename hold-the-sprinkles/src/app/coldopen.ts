// The cold open in time (docs/SPEC.md, "Onboarding"; the timeline is in content/coldopen.ts). One clock
// for the picture, the counter and the sound, so that they agree. It runs on display time while no tick
// is stepped (the world waits for control), and says in which frame each beat falls. Only a new shift
// plays it; it ends by itself, or at once when skipped. Nothing here decides anything about the game.

import { COLD_OPEN, LIFT_AIR, STAMP_FLASH_SECS, STAMP_JOLT, coldEase as ease, coldTimeline, type ColdTimeline } from '../content/coldopen.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import type { ColdView } from '../render/coldopen.ts';

/** Beats that fell in a frame (update's result, as bits). */
export const COLD_PRINT = 1;
export const COLD_STAMP = 2;
export const COLD_LIFT = 4;
/** The counter's leading wheels turned over (a tick of the tally). */
export const COLD_TALLY = 8;
export const COLD_HAND = 16;
export const COLD_DONE = 32;

/** The number the counter shows at t: from 0 up to 31,415,926, quickly at first and slowing onto it. */
export function coldCount(t: number, line: ColdTimeline): number {
  const [a, b] = line.count;
  if (t >= b) return TOTAL_SPRINKLES;
  if (t <= a) return 0;
  const x = (t - a) / (b - a);
  const k = 1 - (1 - x) ** 3;
  return Math.min(TOTAL_SPRINKLES, Math.floor(TOTAL_SPRINKLES * k));
}

/**
 * How much of the picture is covered by black, 0..1: the fade in at the start, and with reduced motion
 * the plain fade out and back in around each cut.
 */
export function coldFade(t: number, line: ColdTimeline, reduced: boolean): number {
  let f = t < line.fadeIn ? 1 - t / line.fadeIn : 0;
  if (reduced) {
    for (const [a, b] of [line.lift, line.down]) {
      if (t > a && t < b) {
        const m = (a + b) / 2;
        f = Math.max(f, 1 - Math.abs(t - m) / (m - a));
      }
    }
  }
  return Math.min(1, Math.max(0, f));
}

export class ColdOpenClock {
  /** Seconds since it began; -1 when it is not playing. */
  t = -1;
  readonly view: ColdView = { t: 0, reduced: false, print: 0, stamp: 0, flash: 0, jolt: 0, hand: 0 };
  private line: ColdTimeline = COLD_OPEN;
  private calmFlash = false;
  private lastMillions = 0;

  get active(): boolean {
    return this.t >= 0;
  }

  get timeline(): ColdTimeline {
    return this.line;
  }

  /**
   * Begin, with the comfort settings as they are now (they hold for this cold open). The stamp's jolt is
   * made here at its size for a shake setting of 100%; the renderer scales it (render/shake.ts).
   */
  start(reducedMotion: boolean, reduceFlashing: boolean): void {
    this.t = 0;
    this.line = coldTimeline(reducedMotion);
    this.view.reduced = reducedMotion;
    this.calmFlash = reduceFlashing;
    this.lastMillions = 0;
    this.fill();
  }

  /** It is over (ended or skipped). */
  stop(): void {
    this.t = -1;
  }

  /** The counter's number now. */
  get count(): number {
    return coldCount(Math.max(0, this.t), this.line);
  }

  /** The counter is up: from the lift (with reduced motion, from the cut to the donut), not over the ticket. */
  get counterUp(): boolean {
    if (!this.active) return false;
    const [a, b] = this.line.lift;
    return this.t >= (this.view.reduced ? (a + b) / 2 : a);
  }

  /** The black over the picture now. */
  get fade(): number {
    return this.active ? coldFade(this.t, this.line, this.view.reduced) : 0;
  }

  /** Display seconds passed; the beats that fell in this frame, as bits. */
  update(dt: number): number {
    if (!this.active) return 0;
    const line = this.line;
    const t0 = this.t;
    const t1 = t0 + dt;
    this.t = t1;
    const at = (x: number): boolean => t0 < x && t1 >= x;
    let beats = 0;
    if (at(line.print[0])) beats |= COLD_PRINT;
    if (at(line.stamp[1])) beats |= COLD_STAMP;
    if (!this.view.reduced && at(line.lift[0] + LIFT_AIR)) beats |= COLD_LIFT;
    if (at(line.hand[0])) beats |= COLD_HAND;
    const millions = Math.floor(coldCount(t1, line) / 1_000_000);
    if (millions !== this.lastMillions) {
      this.lastMillions = millions;
      beats |= COLD_TALLY;
    }
    if (t1 >= line.end) beats |= COLD_DONE;
    this.fill();
    return beats;
  }

  private fill(): void {
    const v = this.view;
    const line = this.line;
    const t = this.t;
    v.t = t;
    v.print = ease(t, line.print[0], line.print[1]);
    v.stamp = ease(t, line.stamp[0], line.stamp[1]);
    const since = t - line.stamp[1];
    v.flash = !this.calmFlash && since >= 0 && since < STAMP_FLASH_SECS ? 1 : 0;
    v.jolt = !v.reduced && since >= 0 && since < STAMP_JOLT.secs ? STAMP_JOLT.amp * Math.exp(-since * 12) * Math.cos(since * 70) : 0;
    v.hand = ease(t, line.hand[0], line.hand[1]);
  }
}
