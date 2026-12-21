// Time away, measured on the wall clock (docs/SPEC.md, "Time away"): from the
// moment the page was hidden, or the shift last saved when the page was closed,
// to the moment the shift is back on screen. The brief: it "treats a clock that
// went backwards or jumped by days as zero or as the cap". A clock that went
// backwards, by a second or by a year, counts as no time; one that jumped
// forward by days, or a year, is held to a day here, and the rules cap every
// absence at the crew time it may be credited with (30 minutes; the night-shift
// perk doubles it), which is all the shift clock gains. These two readings of
// the clock only measure; nothing is ordered by them (saves are ordered by
// app/slots.ts, SaveOrder).

/** Ticks of simulation in a second. */
const HZ = 60;
/** Longest absence sent to the rules (a day); anything longer is a clock jump or a very long lunch. */
export const MAX_ABSENCE_TICKS = 24 * 3600 * HZ;
/** Shorter absences are not sent at all (a flicker of the tab is not time away). */
export const MIN_ABSENCE_TICKS = HZ;

/** Ticks between two wall-clock readings in ms; 0 when the clock went backwards or a reading is not a number. */
export function absenceTicks(fromMs: number, toMs: number): number {
  const ms = toMs - fromMs;
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  const ticks = Math.min(MAX_ABSENCE_TICKS, Math.floor((ms * HZ) / 1000));
  return ticks < MIN_ABSENCE_TICKS ? 0 : ticks;
}

/** Notes when the shift was left and says how long it was gone when it is back. */
export class AwayWatch {
  private since: number | null = null;
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  /** The shift was left now, or at `at` (a saved shift's last save). The first note of an absence counts. */
  leave(at: number = this.now()): void {
    if (this.since === null) this.since = at;
  }

  /** The shift is back: how long it was gone, in ticks (0 if nothing was noted or the clock went backwards). */
  back(): number {
    if (this.since === null) return 0;
    const ticks = absenceTicks(this.since, this.now());
    this.since = null;
    return ticks;
  }

  /** Forget a noted absence (the shift was closed for good, or another one started). */
  cancel(): void {
    this.since = null;
  }
}
