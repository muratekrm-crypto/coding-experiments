/**
 * Levels that change without a click: in a straight line, because a line ends. The browser goes on working out an
 * exponential glide (`setTargetAtTime`) for ever, long after anybody could hear it.
 */

/** Shares of a level that nobody hears. */
const SAME = 0.002;
/** Seconds in which even the largest change isn't a click. Less than a picture takes on any screen, or it would fall behind. */
const SOFT = 0.004;

/** What of an `AudioParam` is needed here. */
export type Param = Pick<AudioParam, 'value' | 'cancelScheduledValues' | 'setValueAtTime' | 'linearRampToValueAtTime'>;

export class Glides {
  /** Where each of them is on its way to, and when it gets there. */
  readonly #ways = new WeakMap<Param, { to: number; end: number }>();

  /** From `now` on to `value` within some seconds, or at once. Whoever is still on the way gets there first and then goes on. */
  to(param: Param, value: number, now: number, seconds: number): void {
    const { to, end } = this.#ways.get(param) ?? { to: param.value, end: -Infinity };
    if (value === to || (value !== 0 && Math.abs(value - to) < SAME * Math.abs(value))) return;
    if (seconds === 0) {
      param.cancelScheduledValues(now);
      param.setValueAtTime(value, now);
      this.#ways.set(param, { to: value, end: now });
      return;
    }
    // A line begins where the last one ended, which may have been long ago.
    if (end <= now) param.setValueAtTime(to, now);
    const arrives = Math.max(now + seconds, end + SOFT);
    param.linearRampToValueAtTime(value, arrives);
    this.#ways.set(param, { to: value, end: arrives });
  }
}
