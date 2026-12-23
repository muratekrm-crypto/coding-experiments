/**
 * Everything that is wrong with one car, as the air carries it: a handful of noises at once, each
 * with an output of its own, so that each can sound from where it is.
 */
import { CHUNK, lowpass, sane } from './core.ts';
import type { Voice } from './core.ts';
import { Glide, Seat } from './noise-seat.ts';
import type { Note } from './noise-source.ts';

export type { Beat, Note, NoiseVoiceKind } from './noise-source.ts';

export interface AirNote extends Note {
  /** How much of it leaves the metal for the air. */
  share: number;
}

export interface NoiseParams {
  /** One per output, null for silence. */
  notes: readonly (AirNote | null)[];
}

export const NOISE_OUTPUTS = ['noise0', 'noise1', 'noise2', 'noise3', 'noise4', 'noise5'] as const;

/** Small things can't push much air about: nothing gets out below so many Hz per metre of size. */
const SMALL = 95;

export class Noise implements Voice<NoiseParams> {
  readonly outputs = NOISE_OUTPUTS;

  readonly #rate: number;
  readonly #seats: readonly Seat[];
  readonly #shares: readonly Glide[];
  /** Corner of the high-pass of each seat, and its two memories. */
  readonly #corner = new Float64Array(NOISE_OUTPUTS.length).fill(0.02);
  readonly #low = new Float64Array(NOISE_OUTPUTS.length * 2);

  constructor(rate: number) {
    this.#rate = rate;
    this.#seats = NOISE_OUTPUTS.map((_, k) => new Seat(rate, 0x51f + 977 * k));
    this.#shares = NOISE_OUTPUTS.map(() => new Glide(rate, 0.03, 0));
  }

  set({ notes }: Partial<NoiseParams>): void {
    if (notes === undefined) return;
    this.#seats.forEach((seat, k) => {
      const note = notes[k] ?? null;
      seat.set(note);
      if (note === null) return;
      this.#shares[k]!.set(sane(note.share, 0, 2, 0));
      this.#corner[k] = lowpass(SMALL / sane(note.piece.size, 0.1, 1.2, 0.3), this.#rate);
    });
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) {
      const count = Math.min(CHUNK, n - at);
      for (let k = 0; k < this.#seats.length; k++) this.#seat(k, out[k]!, at, count);
    }
  }

  #seat(k: number, out: Float32Array, at: number, n: number): void {
    const seat = this.#seats[k]!;
    const share = this.#shares[k]!;
    if (!seat.run(n)) {
      share.jump();
      return;
    }
    share.run(n);
    const { metal, source: { gas } } = seat;
    const corner = this.#corner[k]!;
    const low = this.#low;
    let a = low[2 * k]!;
    let b = low[2 * k + 1]!;
    for (let i = 0; i < n; i++) {
      const g = share.from + ((share.now - share.from) * (i + 1)) / n;
      const x = metal[i]! + 1e-18;
      a += corner * (x - a);
      const y = x - a;
      b += corner * (y - b);
      out[at + i] = out[at + i]! + round((y - b + gas[i]!) * g);
    }
    low[2 * k] = a;
    low[2 * k + 1] = b;
  }
}

/** Nothing is louder than air can be. Leaves all that is normal alone. */
export function round(x: number): number {
  return x / Math.sqrt(1 + 1.6 * x * x);
}
