// The sprinkle counter's wheels as numbers, without the page (src/ui/counter.ts draws them). The brief:
// "The sprinkle counter is a mechanical counter with rolling digits"; "Counter digits roll in about
// 400 ms with a slight overshoot"; at a milestone, "Counter digits flip with overshoot"; and pillar 1,
// "The number only goes down, and it is honest".
//
// Honest at every frame: the number read from the wheels, each at its nearest digit, only ever moves
// toward the true count and never past it. Counting down, it is never above what it showed a moment
// before and never below the true count. Three rules make it so:
// - One value drives every wheel, as the last wheel drives the others in a real tally counter: a wheel
//   turns only while every wheel to its right turns over between 0 and 9, and together with them. The
//   value follows the true count on a spring and is held within half a sprinkle of the stretch between
//   what is shown and the count, so the number read is that value rounded.
// - The roll's overshoot, a carry and the milestone's flip keep every wheel less than half a digit
//   (WOBBLE) from the digit it shows, so none of them ever shows another digit.
// - A milestone's flip kicks each wheel toward the next digit and lets it spring back past its own
//   (the overshoot), the last wheel first and each one 35 ms after the one to its right. It never
//   turns a wheel over.
// No DOM here.

export const DIGITS = 8;

/** How far a wheel may stand from the digit it shows, in digits: short of half, so it shows no other. */
export const WOBBLE = 0.49;

/** A milestone's flip: each wheel starts this long after the one to its right, seconds. */
export const FLIP_STAGGER = 0.035;

// One wheel's flip: a damped kick, -FLIP_KICK e^(-FLIP_DECAY t) sin(FLIP_FREQ t) digits. It is 0.45 of
// a digit toward the next one down at 79 ms, 0.11 past its own digit the other way at 292 ms (the
// overshoot), and within 0.01 of rest from about 0.6 s.
const FLIP_KICK = 0.82;
const FLIP_DECAY = 6.5;
const FLIP_FREQ = 14.7;
/** One wheel's flip ends when what is left of it is under 0.002 of a digit, seconds. */
const FLIP_END = Math.log(FLIP_KICK / 0.002) / FLIP_DECAY;

/** A milestone's whole flip, from the last wheel's kick to the first wheel at rest, seconds (about 1.17). */
export const FLIP_SECONDS = (DIGITS - 1) * FLIP_STAGGER + FLIP_END;

/** Where one wheel's flip has it `age` seconds after that wheel started, in digits from its digit (negative: toward the next one down). */
export function flipKick(age: number): number {
  if (age <= 0 || age >= FLIP_END) return 0;
  return -FLIP_KICK * Math.exp(-FLIP_DECAY * age) * Math.sin(FLIP_FREQ * age);
}

// The roll: a spring on the logarithm of the distance still to go, ln(1 + distance), so that one
// sprinkle and a million roll in about the same time. Further out than LOG_NEAR (1.7 sprinkles) it is
// critically damped at ROLL_FAR, so it does not run past the count; on the last digit or so it is a
// little under-damped, at ROLL_NEAR and NEAR_DAMPING (the slight overshoot: 0.07 of a digit after a roll
// of one, 0.26 at most). One sprinkle: the digit read changes after 0.09 s, the overshoot peaks at 0.31 s
// and the wheel is within 0.05 of rest at 0.38 s; a million is within 0.05 at 0.59 s.
const ROLL_FAR = 18;
const ROLL_NEAR = 12.65;
const NEAR_DAMPING = 0.6;
const LOG_NEAR = 1;
/** The spring's longest step, seconds. */
const MAX_STEP = 0.001;
/** At rest when what is left to go and its rate are this small (log scale; about sprinkles near the count). */
const REST_GAP = 0.002;
const REST_RATE = 0.01;
/** Keeps the value off the exact half, where the number read would be a tie. */
const EDGE = 1e-6;

/** The value's distance from the count, from its log scale. */
const fromLog = (g: number): number => (g < 0 ? -Math.expm1(-g) : Math.expm1(g));
/** The log scale of a distance from the count. */
const toLog = (e: number): number => (e < 0 ? -Math.log1p(-e) : Math.log1p(e));

/**
 * Where each wheel stands, left to right, in digits: a wheel at x shows x mod 10 in its window and reads
 * as its nearest digit. `shown` is the number read; `roll` (-0.5 to 0.5) is how far the driving value is
 * past it, which the last wheel and every wheel carrying with it follow; `flips` are the ages of the
 * milestone flips under way, seconds. Every wheel stays within WOBBLE of its digit of `shown`.
 */
export function wheelPositions(shown: number, roll: number, flips: readonly number[], out: number[]): void {
  for (let i = 0; i < DIGITS; i++) {
    const place = DIGITS - 1 - i;
    const unit = 10 ** place;
    const digit = Math.floor(shown / unit) % 10;
    // a wheel carries while every wheel to its right turns over: between ...999 and the next number up,
    // or between ...000 and the one below
    const below = shown % unit;
    const carries = place === 0 || (roll >= 0 ? below === unit - 1 : below === 0);
    const base = carries ? Math.max(-WOBBLE, Math.min(WOBBLE, roll)) : 0;
    let kick = 0;
    for (const age of flips) kick += flipKick(age - place * FLIP_STAGGER);
    kick = Math.max(-WOBBLE, Math.min(WOBBLE, kick));
    // the flip takes only the room the roll leaves, so the two never add up to half a digit, and a
    // wheel turning over while it flips does not jump
    out[i] = digit + base + (kick * (WOBBLE - Math.abs(base))) / WOBBLE;
  }
}

/** The number the wheels show, each read at its nearest digit. */
export function readWheels(pos: ArrayLike<number>): number {
  let v = 0;
  for (let i = 0; i < pos.length; i++) v = v * 10 + (((Math.round(pos[i]) % 10) + 10) % 10);
  return v;
}

/**
 * The counter's motion: the true count it rolls to, the number it shows on the way, and the flips under
 * way. Step it with the frame's time; `positions` gives where the wheels stand.
 */
export class CounterMotion {
  /** The true count. */
  private count = 0;
  /** What is left to roll, on the log scale (positive: the wheels show more than the count). */
  private gap = 0;
  /** The gap's rate of change, per second. */
  private rate = 0;
  /** The number read from the wheels now. */
  private shownN = 0;
  /** Ages of the milestone flips under way, seconds. */
  private readonly flips: number[] = [];

  /** The true count the wheels are rolling to. */
  get target(): number {
    return this.count;
  }

  /** The number the wheels show now, each at its nearest digit: it only ever moves toward the target, never past it. */
  get shown(): number {
    return this.shownN;
  }

  /** True while the wheels still roll or flip. */
  get moving(): boolean {
    return this.gap !== 0 || this.rate !== 0 || this.flips.length > 0;
  }

  /** A new true count: rolled to (counting down as a rule; up as a new shift opens), or shown at once, every wheel at rest. */
  set(value: number, instant: boolean): void {
    if (instant) {
      this.count = value;
      this.gap = 0;
      this.rate = 0;
      this.shownN = value;
      this.flips.length = 0;
      return;
    }
    if (value === this.count) return;
    // the wheels go on from where they stand, as fast as they were going
    const e = fromLog(this.gap);
    const speed = Math.exp(Math.abs(this.gap)) * this.rate;
    const next = this.count - value + e;
    this.count = value;
    this.gap = toLog(next);
    this.rate = speed / (1 + Math.abs(next));
    // a value that stands exactly on the new count already reads it
    if (this.gap === 0 && this.rate === 0) this.shownN = value;
  }

  /** A milestone: every wheel flips toward the next digit and back, the last one first. */
  flip(): void {
    this.flips.push(0);
  }

  /** Advance by dt seconds. Returns true while the wheels still move. */
  step(dt: number): boolean {
    if (dt > 0 && (this.gap !== 0 || this.rate !== 0)) {
      const n = Math.max(1, Math.ceil(dt / MAX_STEP - 1e-9));
      const h = dt / n;
      for (let i = 0; i < n; i++) this.spring(h);
      if (Math.abs(this.gap) < REST_GAP && Math.abs(this.rate) < REST_RATE) {
        this.gap = 0;
        this.rate = 0;
        this.shownN = this.count;
      }
    }
    for (let i = this.flips.length - 1; i >= 0; i--) {
      this.flips[i] += dt;
      if (this.flips[i] >= FLIP_SECONDS) this.flips.splice(i, 1);
    }
    return this.moving;
  }

  private spring(h: number): void {
    const far = Math.abs(this.gap) > LOG_NEAR;
    const w = far ? ROLL_FAR : ROLL_NEAR;
    const z = far ? 1 : NEAR_DAMPING;
    this.rate += (-w * w * this.gap - 2 * z * w * this.rate) * h;
    this.gap += this.rate * h;
    // the number read moves only toward the count, and never past it: the value stays within half a
    // sprinkle of the stretch between what was shown and the count
    let e = fromLog(this.gap);
    const lo = Math.min(this.shownN, this.count) - this.count - 0.5 + EDGE;
    const hi = Math.max(this.shownN, this.count) - this.count + 0.5 - EDGE;
    if (e < lo || e > hi) {
      e = Math.max(lo, Math.min(hi, e));
      this.gap = toLog(e);
      this.rate = 0;
    }
    this.shownN = this.count + Math.floor(e + 0.5);
  }

  /** Where the wheels stand now (see wheelPositions). */
  positions(out: number[]): void {
    const e = fromLog(this.gap);
    const roll = e - Math.floor(e + 0.5);
    wheelPositions(this.shownN, roll, this.flips, out);
  }
}
