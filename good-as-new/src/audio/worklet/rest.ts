/**
 * Whoever says nothing needs no ear. To put a sound where it belongs costs as much for silence as for an engine, and
 * of the forty places in the shop that something can be heard from, most have nothing to say most of the time. So the
 * audio thread tells when a voice has been silent for a while, and the graph takes it off until it sounds again.
 *
 * Nobody may miss how something begins. A voice that has been silent begins because somebody tells it to, and it is
 * joined again before the message goes out. Voices whose outputs have nothing to do with each other are taken `apart`:
 * the one rattle of an engine is heard, and the five empty seats beside it are not. Whoever sits down there while
 * others sound is late by the hundredth of a second that word of it takes.
 *
 * Both sides count what has been said, because a report and a message may pass each other on the way.
 */

/** Seconds without a sound, and without a word that might bring one. */
export const RESTS = 2;
/** Nobody hears less than this. */
const SILENT = 1e-5;

export interface Report {
  /** How much the voice had been told by then. */
  readonly heard: number;
  /** One bit for each output that nobody needs to listen to. */
  readonly silent: number;
}

/** On the audio thread. */
export class Rest {
  readonly #still: number[];
  readonly #all: number;
  readonly #long: number;
  readonly #apart: boolean;
  #since = 0;
  #heard = 0;
  #told = 0;

  constructor(outputs: number, sampleRate: number, apart = false) {
    this.#still = Array.from({ length: outputs }, () => 0);
    this.#all = 2 ** outputs - 1;
    this.#long = RESTS * sampleRate;
    this.#apart = apart;
  }

  /** The voice has been told something. */
  hear(): void {
    this.#heard++;
    this.#since = 0;
    if (this.#told !== this.#all) return;
    this.#told = 0;
    this.#still.fill(0);
  }

  /** After every piece of sound: what is new, or null. */
  step(out: readonly Float32Array[], n: number): Report | null {
    this.#since += n;
    let silent = 0;
    for (let k = 0; k < this.#still.length; k++) {
      const x = out[k]!;
      let i = 0;
      while (i < n && x[i]! < SILENT && x[i]! > -SILENT) i++;
      this.#still[k] = i === n ? this.#still[k]! + n : 0;
      if (this.#still[k]! >= this.#long) silent |= 1 << k;
    }
    if (silent !== this.#all) silent = this.#apart ? silent : 0;
    else if (this.#since < this.#long) return null;
    if (silent === this.#told) return null;
    this.#told = silent;
    return { heard: this.#heard, silent };
  }
}

/** On the other side: which outputs are joined to the rest of the graph. */
export class Joined {
  readonly #on: boolean[];
  readonly #join: (output: number, on: boolean) => void;
  #said = 0;

  constructor(outputs: number, join: (output: number, on: boolean) => void) {
    this.#on = Array.from({ length: outputs }, () => false);
    this.#join = join;
  }

  has(output: number): boolean {
    return this.#on[output]!;
  }

  /** The voice is about to be told something. */
  say(): void {
    this.#said++;
    if (!this.#on.includes(true)) this.#set(0);
  }

  hear({ heard, silent }: Report): void {
    // All of it had been silent, but something is on its way to it that it hadn't heard then.
    this.#set(silent === 2 ** this.#on.length - 1 && heard !== this.#said ? 0 : silent);
  }

  #set(silent: number): void {
    this.#on.forEach((was, k) => {
      const on = (silent >> k & 1) === 0;
      if (on === was) return;
      this.#on[k] = on;
      this.#join(k, on);
    });
  }
}
