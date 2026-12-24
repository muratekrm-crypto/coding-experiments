/**
 * Lungs, folds, tongue, lips and jaw as things with weight: told where to go, they set off at once
 * and arrive without overshooting, each at its own speed. The mouth that makes the sound and the
 * face that shows it both use this, so what is seen is what is heard.
 */
import { clamp, mix, pole } from './core.ts';
import { MAN, MAN_LENGTH, POINTS, REST, WOMAN, WOMAN_LENGTH } from './mouth-shapes.ts';
import { PART, PARTS, RESTING, STRIDE } from './mouth-score.ts';
import type { Score } from './mouth-score.ts';

const COUNT = PARTS.length;
const { vowel: VOWEL, reach: REACH, pop: POP, popAt: POP_AT, air: AIR, voice: VOICE, gain: GAIN, lips: LIPS, tip: TIP, back: BACK } = PART;
/** A critically damped movement is nine tenths of the way there after this many of its time constants. */
const NEARLY = 3.89;
/** Fastest that lips or tongue close the last half centimetre, in centimetres a second. */
const TOUCH = 40;

export class Muscles {
  /** Where every part is, in the order of `PARTS`. */
  readonly at = new Float64Array(COUNT);
  /** The tongue's body: a diameter in centimetres at every point along the tube. */
  readonly shape = new Float64Array(POINTS);
  readonly #speed = new Float64Array(COUNT);
  readonly #goal = new Float64Array(COUNT);
  readonly #stiff = new Float64Array(COUNT).fill(60);
  readonly #shapeSpeed = new Float64Array(POINTS);
  readonly #shapeGoal = new Float64Array(POINTS);
  /** 0 a man's throat, 1 a woman's. */
  #woman = 0;

  #score: Score | null = null;
  #next = 0;
  #clock = 0;
  #pace = 1;
  /** How fast time runs in the score. */
  pace = 1;
  /** A click that has just been asked for. Whoever makes the sound sets it back to 0. */
  popped = 0;

  constructor(centimetres = MAN_LENGTH) {
    this.size(centimetres);
  }

  /** Somebody else's throat, at rest. */
  size(centimetres: number): void {
    this.#woman = clamp((MAN_LENGTH - centimetres) / (MAN_LENGTH - WOMAN_LENGTH), 0, 1);
    this.rest();
  }

  /** Everything where it lies between two sentences. */
  rest(): void {
    PARTS.forEach((part, i) => {
      this.at[i] = this.#goal[i] = RESTING[part];
      this.#speed[i] = 0;
    });
    this.#aim(REST, 1);
    this.shape.set(this.#shapeGoal);
    this.#shapeSpeed.fill(0);
  }

  get playing(): Score | null {
    return this.#score;
  }

  /** Seconds into the score. */
  get clock(): number {
    return this.#clock;
  }

  play(score: Score | null): void {
    if (score === null) {
      if (this.#score !== null) this.#hush();
    } else {
      this.#next = 0;
      this.#clock = 0;
      this.#pace = this.pace;
    }
    this.#score = score;
  }

  #hush(): void {
    this.move(AIR, 0, 0.05);
    this.move(VOICE, 0, 0.05);
    this.move(GAIN, 0, 0.06);
  }

  /** Sends one part on its way. Nine tenths of it are done after `seconds`. */
  move(part: number, value: number, seconds: number): void {
    if (part === POP) {
      this.popped = clamp(value, 0, 3);
      return;
    }
    this.#goal[part] = value;
    this.#stiff[part] = NEARLY / Math.max(0.002, seconds);
    if (part === POP_AT) this.at[part] = value;
    if (part === VOWEL || part === REACH) this.#aim(this.#goal[VOWEL]!, this.#goal[REACH]!);
  }

  /** The tongue's goal for a vowel. Between two rows of the table it is between two vowels. */
  #aim(vowel: number, reach: number): void {
    const row = clamp(vowel, 0, REST);
    const k = Math.min(REST - 1, Math.floor(row));
    for (let i = 0; i < POINTS; i++) {
      const at = (table: readonly (readonly number[])[]): number => {
        const rest = table[REST]![i]!;
        return rest + (mix(table[k]![i]!, table[k + 1]![i]!, row - k) - rest) * reach;
      };
      this.#shapeGoal[i] = Math.max(0.3, mix(at(MAN), at(WOMAN), this.#woman) / 100);
    }
  }

  /** Lets `dt` seconds pass. */
  step(dt: number): void {
    this.#pace += pole(0.05, 1 / dt) * (this.pace - this.#pace);
    const score = this.#score;
    if (score !== null) {
      this.#clock += dt * this.#pace;
      const { moves } = score;
      while (this.#next < moves.length && moves[this.#next]! <= this.#clock) {
        this.move(moves[this.#next + 1]!, moves[this.#next + 2]!, moves[this.#next + 3]! / this.#pace);
        this.#next += STRIDE;
      }
      if (this.#clock > score.seconds && this.#next >= moves.length) this.play(null);
    }
    for (let k = 0; k < COUNT; k++) {
      const w = this.#stiff[k]!;
      const goal = this.#goal[k]!;
      const e = Math.exp(-w * dt);
      const away = this.at[k]! - goal;
      const c = (this.#speed[k]! + w * away) * dt;
      const before = this.at[k]!;
      this.at[k] = goal + (away + c) * e;
      this.#speed[k] = (this.#speed[k]! - w * c) * e;
      // Flesh meets flesh softly. If it slams, the air column in front of it bangs like a water pipe.
      if ((k === LIPS || k === TIP || k === BACK) && before < 0.6) this.at[k] = Math.max(this.at[k]!, before - TOUCH * dt);
    }
    const w = this.#stiff[VOWEL]!;
    const e = Math.exp(-w * dt);
    for (let k = 0; k < POINTS; k++) {
      const goal = this.#shapeGoal[k]!;
      const away = this.shape[k]! - goal;
      const c = (this.#shapeSpeed[k]! + w * away) * dt;
      this.shape[k] = goal + (away + c) * e;
      this.#shapeSpeed[k] = (this.#shapeSpeed[k]! - w * c) * e;
    }
  }
}
