/** A seat for one noise: the source, the piece it sits in, and doors that open and close without a click. */
import { CHUNK, pole } from './core.ts';
import { Body } from './noise-bodies.ts';
import { Source } from './noise-source.ts';
import type { Note, NoiseVoiceKind } from './noise-source.ts';

export class Seat {
  /** What the metal sings, what the gas says, and the bare blow, for the chunk just run. */
  readonly metal = new Float64Array(CHUNK);
  readonly source: Source;

  readonly #rate: number;
  readonly #body: Body;
  #note: Note | null = null;
  #waiting: Note | null = null;
  /** 1 while it may be heard. Goes to 0 before another noise takes the seat. */
  #open = 0;
  /** Loudness at the end of the last chunk. */
  #gain = 0;
  /** Seconds since anything was heard. */
  #quiet = 1;

  constructor(rate: number, seed: number) {
    this.#rate = rate;
    this.source = new Source(rate, seed);
    this.#body = new Body(rate);
  }

  set(note: Note | null): void {
    this.#waiting = null;
    if (note === null) return this.source.hush();
    if (this.#note !== null && this.#note.id === note.id) {
      this.source.set(note);
      this.#note = note;
    } else this.#waiting = note;
  }

  get kind(): NoiseVoiceKind {
    return this.#note?.kind ?? 'tick';
  }

  /** Runs one chunk. False when there is nothing to hear. */
  run(n: number): boolean {
    const step = n / (0.006 * this.#rate);
    if (this.#waiting !== null) {
      // The last noise is let out first.
      if (this.#open > 0 && this.#quiet < 0.03) this.#open = Math.max(0, this.#open - step);
      else {
        const note = this.#waiting;
        this.#waiting = null;
        this.#note = note;
        this.source.begin(note);
        this.#body.clear();
        this.#body.tune(note.piece, this.source.weight);
        this.#open = 1;
        this.#gain = this.source.volume;
        this.#quiet = 0;
      }
    }
    if (this.#note === null || (this.#quiet > 0.03 && !this.source.busy)) return false;
    const { source, metal } = this;
    source.run(n);
    // Between two beats, once the metal has gone quiet, there is nothing to do.
    if (this.#quiet > 0.03 && source.still) return false;
    metal.fill(0, 0, n);
    this.#body.run(source.force, metal, n);
    const to = source.volume * this.#open;
    const from = this.#gain;
    this.#gain = to;
    let top = 0;
    for (let i = 0; i < n; i++) {
      const g = from + ((to - from) * (i + 1)) / n;
      const y = metal[i]! * g;
      const z = source.gas[i]! * g;
      metal[i] = y;
      source.gas[i] = z;
      source.force[i] = source.force[i]! * g;
      top = Math.max(top, y, -y, z, -z);
    }
    this.#quiet = top < 1e-5 ? this.#quiet + n / this.#rate : 0;
    return true;
  }
}

/** A number that arrives instead of jumping. */
export class Glide {
  readonly #rate: number;
  readonly #seconds: number;
  #to: number;
  /** Where it was at the start of the chunk, and where it is at its end. */
  from: number;
  now: number;

  constructor(rate: number, seconds: number, first: number) {
    this.#rate = rate;
    this.#seconds = seconds;
    this.#to = first;
    this.from = first;
    this.now = first;
  }

  set(to: number): void {
    this.#to = to;
  }

  jump(): void {
    this.from = this.#to;
    this.now = this.#to;
  }

  run(n: number): void {
    this.from = this.now;
    this.now += pole(this.#seconds, this.#rate / n) * (this.#to - this.now);
  }
}
