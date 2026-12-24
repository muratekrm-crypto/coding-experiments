/**
 * How a run of the engine sounded to somebody who has heard ten thousand of them. It knows the
 * noises that arrive at the air and nothing else: not the belt, not the bolts, not what was done.
 * That somebody has had their hands in there meanwhile is all it is told.
 */
import type { Signals } from '../../../sim/index.ts';

/** `wait`: not long enough to say. `eased`: it made a noise, somebody did something, and now it doesn't any more. */
export type Verdict = 'wait' | 'quiet' | 'chirps' | 'squeals' | 'whines' | 'eased';

/** Seconds from the first turn: before that every engine makes a noise, and after that he knows. */
const EARLY = 0.25;
const ENOUGH = 5;
/** So loud somebody across the room turns round, and so loud only he hears it. */
const LOUD = 0.12;
const FAINT = 0.025;
/** Seconds it has to be quiet before he believes it. */
const BELIEVES = 2.5;

export class Listener {
  /** Seconds it has run in one go. */
  runs = 0;
  /** Of the noise that doesn't belong to an engine, right now. */
  noise = 0;
  #squealed = 0;
  #last = 0;
  #whine = 0;
  #whined = 0;
  /** Somebody has had a hand in there since it made a noise, and seconds it has been quiet. */
  #touched = false;
  #quiet = 0;
  #eased = false;

  touch(): void {
    this.#touched ||= this.#squealed > FAINT || this.#whined > FAINT;
  }

  hear(dt: number, { rpm, noises }: Signals): void {
    if (rpm < 420) {
      this.runs = this.noise = this.#squealed = this.#last = this.#whine = this.#whined = this.#quiet = 0;
      this.#touched = this.#eased = false;
      return;
    }
    this.runs += dt;
    const loudest = (kind: string) => Math.max(0, ...noises.filter((one) => one.kind === kind && one.at === 'belt').map(({ loud }) => loud));
    const [squeal, whine] = [loudest('squeal'), loudest('whine')];
    this.noise = Math.max(squeal, whine);
    if (this.runs < EARLY) return;
    this.#squealed = Math.max(this.#squealed, squeal);
    if (squeal > FAINT) this.#last = this.runs;
    this.#whine += (whine - this.#whine) * Math.min(1, dt / 0.5);
    this.#whined = Math.max(this.#whined, this.#whine);
    this.#quiet = this.noise > FAINT ? 0 : this.#quiet + dt;
    // Pulled right through the quiet and out at the other end: the scream is over, and the whine is what there is.
    if (this.#touched && this.#squealed > FAINT && this.#whine > FAINT && this.runs - this.#last > BELIEVES) this.#squealed = this.#last = 0;
    if (!this.#touched || this.#quiet < BELIEVES) return;
    // What was, was: he listens anew from here.
    this.#touched = false;
    this.#eased = true;
    this.#squealed = this.#last = this.#whine = this.#whined = 0;
  }

  /** Of this start, not of this moment: a belt that has stopped screaming by itself has still screamed. Unless somebody has seen to it. */
  get verdict(): Verdict {
    if (this.#squealed > LOUD && this.#last > 1.2) return 'squeals';
    if (this.runs >= ENOUGH && this.#whined > FAINT) return 'whines';
    if (this.#eased) return 'eased';
    if (this.runs < ENOUGH) return 'wait';
    return this.#squealed > FAINT ? 'chirps' : 'quiet';
  }
}
