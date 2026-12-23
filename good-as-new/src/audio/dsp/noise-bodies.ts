/**
 * What a noise sits in: a piece of a car, struck from inside. A blow of the same strength rings
 * equally loud in all of them; what differs is the colour, which comes from metal and size alone.
 */
import { CHUNK, Modes, lowpass, sane } from './core.ts';

/** One tone: how many times the lowest, share of energy lost per radian, loudness. */
type Tone = readonly [ratio: number, loss: number, gain: number];
interface Metal {
  /** The lowest tone in Hz of a piece one metre long. Half the size rings an octave higher. */
  readonly low: number;
  readonly tones: readonly Tone[];
}

const METALS = {
  /** Pressed and thin, on a soft gasket. */
  tin: {
    low: 420,
    tones: [[1, 0.13, 0.4], [1.53, 0.09, 0.7], [2.03, 0.075, 0.9], [2.65, 0.07, 1], [3.41, 0.065, 0.95], [4.26, 0.06, 0.85], [5.24, 0.055, 0.65], [6.7, 0.055, 0.5], [8.5, 0.055, 0.32]],
  },
  /** The same with litres of oil lying in it. */
  pan: {
    low: 128,
    tones: [[1, 0.2, 1], [1.62, 0.18, 1], [2.45, 0.17, 0.9], [3.6, 0.16, 0.65], [5.1, 0.15, 0.45], [7.2, 0.14, 0.28], [10.4, 0.13, 0.16]],
  },
  /** Thick, bolted down and full of water. */
  iron: {
    low: 108,
    tones: [[1, 0.17, 0.5], [1.57, 0.14, 0.75], [2.3, 0.12, 0.95], [3.2, 0.11, 1], [4.35, 0.095, 0.9], [5.7, 0.08, 0.75], [7.5, 0.07, 0.55], [9.7, 0.065, 0.36], [12.7, 0.06, 0.22]],
  },
  /** Cast thin round something that turns. */
  alloy: {
    low: 152,
    tones: [[1, 0.12, 0.6], [1.7, 0.09, 0.8], [2.6, 0.075, 1], [3.85, 0.065, 1], [5.6, 0.055, 0.85], [8, 0.05, 0.6], [11.4, 0.05, 0.4], [15.5, 0.05, 0.22]],
  },
  /** A long pipe: a few deep tones far apart, and its wall. */
  tube: {
    low: 78,
    tones: [[1, 0.09, 1], [2.76, 0.06, 0.8], [5.4, 0.05, 0.7], [8.9, 0.045, 0.6], [13.3, 0.04, 0.5], [18.6, 0.035, 0.35], [27, 0.035, 0.2]],
  },
  /** Bodywork: large, thin and glad to join in. */
  sheet: {
    low: 88,
    tones: [[1, 0.1, 0.8], [1.9, 0.08, 0.9], [3.1, 0.06, 1], [4.7, 0.05, 0.9], [6.9, 0.045, 0.8], [10.2, 0.04, 0.6], [15, 0.04, 0.45], [22, 0.04, 0.3]],
  },
  rubber: { low: 66, tones: [[1, 0.6, 1], [2.4, 0.55, 0.7], [5.2, 0.5, 0.35], [11, 0.5, 0.15]] },
  /** Small, hard and glued into rubber: dry as a knuckle. */
  china: { low: 230, tones: [[1, 0.2, 0.5], [1.63, 0.17, 0.9], [2.5, 0.15, 1], [3.9, 0.13, 0.8]] },
  /** Thin fins soldered into a frame. */
  fins: {
    low: 190,
    tones: [[1, 0.12, 0.6], [1.45, 0.1, 0.8], [2.2, 0.08, 1], [3.1, 0.07, 0.9], [4.6, 0.06, 0.8], [7.1, 0.06, 0.55], [10.8, 0.06, 0.35]],
  },
} as const satisfies Record<string, Metal>;

export type MetalId = keyof typeof METALS;

export interface Piece {
  readonly metal: MetalId;
  /** Longest side in metres. */
  readonly size: number;
}

/** Tones a piece can have, and two more for the weight that swings when something heavy lands. */
const TONES = 9;
const WEIGHT = 2;
/** Hz, loss, gain. */
export type Weight = readonly [hz: number, loss: number, gain: number];

export class Body {
  readonly #rate: number;
  readonly #modes: Modes;
  readonly #swings: Modes;
  /** Most things have nothing heavy behind them. */
  #heavy = false;

  constructor(rate: number) {
    this.#rate = rate;
    this.#modes = new Modes(rate, TONES);
    this.#swings = new Modes(rate, WEIGHT);
  }

  tune({ metal, size }: Piece, weight: readonly Weight[] = []): void {
    const { low, tones } = METALS[metal] ?? METALS.iron;
    const lowest = low / sane(size, 0.05, 4, 0.3);
    // What a blow of one thousandth of a second leaves behind in all tones together.
    let sum = 0;
    const energy = (hz: number, loss: number, gain: number): number =>
      hz < this.#rate * 0.45 ? ((this.#rate / 48000) * (1 - Math.exp((-2 * Math.PI * hz * loss) / this.#rate)) * gain * gain) / 2 : 0;
    for (const [ratio, loss, gain] of tones) sum += energy(lowest * ratio, loss, gain);
    const even = 0.15 / Math.sqrt(Math.max(1e-9, sum));
    for (let k = 0; k < TONES; k++) {
      const tone = tones[k];
      if (tone) this.#modes.tune(k, lowest * tone[0], tone[1], tone[2] * even);
      else this.#modes.tune(k, 100, 1, 0);
    }
    this.#heavy = weight.length > 0;
    for (let k = 0; k < WEIGHT; k++) {
      const [hz, loss, gain] = weight[k] ?? [100, 1, 0];
      this.#swings.tune(k, hz, loss, gain);
    }
  }

  /** Adds the ringing of `n` samples of force to `out`. */
  run(force: Float64Array, out: Float64Array, n: number): void {
    this.#modes.run(force, out, n);
    if (this.#heavy) this.#swings.run(force, out, n);
  }

  clear(): void {
    this.#modes.clear();
    this.#swings.clear();
  }
}

/** Blows that are still to come, each a smooth push of its own length. */
export class Blows {
  readonly #rate: number;
  readonly #size: number;
  readonly #ring: Float64Array;
  #at = 0;
  /** Samples until the last one is over. */
  #left = 0;

  constructor(rate: number) {
    this.#rate = rate;
    this.#size = 1 << Math.ceil(Math.log2(rate * 0.09));
    this.#ring = new Float64Array(this.#size);
  }

  get busy(): boolean {
    return this.#left > 0;
  }

  /**
   * `from`: samples from the start of the coming chunk, also between two of them. Short and long
   * blows of the same strength carry the same energy, so hardness changes the colour alone.
   */
  add(from: number, strength: number, millis: number): void {
    const width = Math.max(2.5, (millis / 1000) * this.#rate);
    const high = strength * Math.sqrt((0.001 * this.#rate) / width);
    const first = Math.ceil(from);
    const last = Math.min(first + width, this.#size - 1);
    const mask = this.#size - 1;
    for (let i = first; i < last; i++) {
      const k = (this.#at + i) & mask;
      this.#ring[k] = this.#ring[k]! + high * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i - from)) / width));
    }
    this.#left = Math.max(this.#left, last);
  }

  /** Adds the next `n` samples to `out`. */
  run(out: Float64Array, n: number): void {
    if (this.#left <= 0) return;
    const mask = this.#size - 1;
    for (let i = 0; i < n; i++) {
      const k = (this.#at + i) & mask;
      out[i] = out[i]! + this.#ring[k]!;
      this.#ring[k] = 0;
    }
    this.#at = (this.#at + n) & mask;
    this.#left -= n;
  }

  clear(): void {
    this.#ring.fill(0);
    this.#left = 0;
  }
}

/** Gas in motion: noise with a colour, let through in puffs or all the time. */
export class Gas {
  readonly #rate: number;
  /** Puffs that begin somewhere in this chunk. */
  readonly #puffs = new Float64Array(CHUNK);
  /** Charge, loudness, the two memories of the filter and the one that takes off its edge. */
  readonly #s = new Float64Array(5);
  #g = 0.1;
  #edge = 0.5;
  #damp = 1;
  #even = 1;
  #body = 0;
  /** A puff has been ordered that hasn't left yet. */
  #waiting = false;
  #rise = 0.1;
  #fall = 0.001;

  constructor(rate: number) {
    this.#rate = rate;
  }

  /** `hz` where it is loudest, `body` how much of what lies below comes along, 0 to 1. */
  colour(hz: number, sharp: number, body: number): void {
    const at = Math.min(hz, this.#rate * 0.4);
    this.#g = Math.tan((Math.PI * at) / this.#rate);
    this.#edge = lowpass(at * 1.8, this.#rate);
    this.#damp = 1 / sharp;
    this.#body = body;
    // White noise has more in it the higher the band; ears shouldn't have to pay for that.
    this.#even = 0.12 * Math.sqrt((sharp * 2000 * this.#rate) / (at * 48000));
  }

  /** Seconds in which a puff comes and goes. */
  shape(rise: number, fall: number): void {
    this.#rise = 1 - Math.exp(-1 / (rise * this.#rate));
    this.#fall = 1 - Math.exp(-1 / (fall * this.#rate));
  }

  puff(from: number, strength: number): void {
    const i = Math.min(CHUNK - 1, Math.max(0, Math.round(from)));
    this.#puffs[i] = this.#puffs[i]! + strength;
    this.#waiting = true;
  }

  /** Adds to `out`. `steady` is let through all the time; with it the puffs are gone at once. */
  run(out: Float64Array, noise: Float64Array, n: number, steady: Float64Array | null = null): void {
    const s = this.#s;
    const puffs = this.#puffs;
    const g = this.#g;
    const k = this.#damp;
    const a1 = 1 / (1 + g * (g + k));
    const a2 = g * a1;
    const a3 = g * a2;
    let [charge, open, one, two, soft] = s as unknown as [number, number, number, number, number];
    for (let i = 0; i < n; i++) {
      charge += puffs[i]! - charge * this.#fall;
      puffs[i] = 0;
      open += this.#rise * (charge - open);
      const x = noise[i]! * (steady ? steady[i]! : open);
      const v3 = x - two;
      const v1 = a1 * one + a2 * v3;
      const v2 = two + a2 * one + a3 * v3;
      one = 2 * v1 - one;
      two = 2 * v2 - two;
      soft += this.#edge * (k * v1 + this.#body * v2 - soft);
      out[i] = out[i]! + this.#even * soft;
    }
    this.#waiting = false;
    s[0] = charge < 1e-12 ? 0 : charge;
    s[1] = open < 1e-12 ? 0 : open;
    s[2] = Math.abs(one) < 1e-20 ? 0 : one;
    s[3] = Math.abs(two) < 1e-20 ? 0 : two;
    s[4] = Math.abs(soft) < 1e-20 ? 0 : soft;
  }

  get busy(): boolean {
    return this.#s[0]! > 1e-6 || this.#s[1]! > 1e-6 || this.#waiting;
  }

  clear(): void {
    this.#puffs.fill(0);
    this.#s.fill(0);
    this.#waiting = false;
  }
}
