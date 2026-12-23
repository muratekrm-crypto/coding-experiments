/**
 * A long casting with four cylinders in a row, struck from inside. Every natural frequency has
 * its own shape along the metal: here it swings wide, there it hardly moves. So each cylinder
 * wakes the same frequencies in another mixture, and a practised ear can tell them apart.
 */
import { CHUNK, Rand, clamp, lowpass, pole } from './core.ts';

const PLACES = 4;

/** One natural frequency: Hz, loss factor, loudness, and how many times it bends along the length. */
export type Resonance = readonly [hz: number, loss: number, gain: number, bends: number];

/** Loudness above and below this many Hz is shared out evenly among the cylinders, each half by itself. */
const DARK = 1100;
/** What is left of everything above so many Hz at cylinder 4: it sits against the bulkhead, wrapped in felt. */
const FELT = { hz: 2200, gain: 0.45 } as const;
/** How much the shapes differ along the metal, below and above. Below, too much would sound like a limp. */
const LUMPY = { dark: 0.25, bright: 0.45 } as const;

/** Share by which iron gets flatter from cold to hot. */
export const WARM = 0.022;
/** Share by which each frequency wanders on its own. */
const WANDER = 0.014;

export class Casting {
  readonly #rate: number;
  readonly #rand: Rand;
  readonly #list: readonly Resonance[];
  readonly #count: number;
  /** One row per place, one sample longer than a chunk: a blow between two samples is shared by both. */
  readonly #hits: Float64Array[] = [];
  readonly #blow: Float64Array[] = [];
  readonly #a1: Float64Array;
  readonly #a2: Float64Array;
  readonly #b: Float64Array;
  readonly #y1: Float64Array;
  readonly #y2: Float64Array;
  /** Share of each place in each frequency. */
  readonly #shape: Float64Array;
  readonly #wander: Float64Array;
  /** Per place: two smoothers for the contact, the scatter, and the last two inputs. */
  readonly #a = new Float64Array(PLACES);
  readonly #c = new Float64Array(PLACES);
  readonly #dust = new Float64Array(PLACES);
  readonly #x1 = new Float64Array(PLACES);
  readonly #x2 = new Float64Array(PLACES);
  #hard = 1;
  #pitch = 1;
  #turn = 0;

  constructor(rate: number, seed: number, list: readonly Resonance[]) {
    this.#rate = rate;
    this.#rand = new Rand(seed);
    this.#list = list;
    this.#count = list.length;
    this.#a1 = new Float64Array(this.#count);
    this.#a2 = new Float64Array(this.#count);
    this.#b = new Float64Array(this.#count);
    this.#y1 = new Float64Array(this.#count);
    this.#y2 = new Float64Array(this.#count);
    this.#wander = new Float64Array(this.#count);
    this.#shape = new Float64Array(this.#count * PLACES).fill(1);
    for (let k = 0; k < PLACES; k++) {
      this.#hits.push(new Float64Array(CHUNK + 1));
      this.#blow.push(new Float64Array(CHUNK));
    }
    // No cylinder is louder than another, they only speak with different voices. A limp has to come
    // from a push that is missing.
    for (const dark of [true, false]) {
      // What doesn't bend moves as a whole and is the same everywhere.
      const mine = list.map((_, m) => m).filter((m) => list[m]![0] < DARK === dark && list[m]![3] > 0);
      const all = mine.reduce((sum, m) => sum + list[m]![2] ** 2, 0);
      for (let k = 0; k < PLACES; k++) {
        const shape = mine.map((m) => {
          const [hz, , , bends] = list[m]!;
          const felt = k === PLACES - 1 && hz > FELT.hz ? FELT.gain : 1;
          return felt * (1 + LUMPY[dark ? 'dark' : 'bright'] * Math.cos((Math.PI * bends * (k + 0.5)) / PLACES + 0.7 * m));
        });
        const own = mine.reduce((sum, m, i) => sum + (shape[i]! * list[m]![2]) ** 2, 0);
        mine.forEach((m, i) => (this.#shape[m * PLACES + k] = shape[i]! * Math.sqrt(all / own)));
      }
    }
  }

  /** `hard`: corner of the contact in Hz. */
  build(pitch: number, hard: number): void {
    this.#pitch = pitch;
    this.#hard = lowpass(hard, this.#rate);
    for (let m = 0; m < this.#count; m++) this.#tune(m, 1);
  }

  /** Iron gets a little flatter as it warms, and nothing in an engine stays put for long. */
  #tune(m: number, heat: number): void {
    const [hz, loss, gain] = this.#list[m]!;
    // Called for one frequency per chunk, so each gets its turn every few hundredths of a second.
    this.#wander[m] = this.#wander[m]! * 0.995 + 0.1 * this.#rand.bell();
    const at = hz * this.#pitch * (1 + WARM * (0.5 - heat) + WANDER * clamp(this.#wander[m]!, -2, 2));
    const w = (2 * Math.PI * Math.min(at, this.#rate * 0.45)) / this.#rate;
    const r = Math.exp((-w * loss) / 2);
    this.#a1[m] = 2 * r * Math.cos(w);
    this.#a2[m] = -r * r;
    this.#b[m] = ((1 - r * r) / 2) * gain;
  }

  /** A blow at cylinder `k`, somewhere between two samples of the coming chunk. */
  hit(k: number, when: number, force: number): void {
    const hits = this.#hits[k]!;
    const i = Math.floor(when);
    const f = when - i;
    // Contact smoothing takes most of a one-sample blow away. This gives it back.
    const scale = force * 14;
    hits[i] = hits[i]! + scale * (1 - f);
    hits[i + 1] = hits[i + 1]! + scale * f;
  }

  /** A force that goes on. */
  press(k: number, i: number, force: number): void {
    const hits = this.#hits[k]!;
    hits[i] = hits[i]! + force;
  }

  /** Adds the ringing to `out`. `rattle`: seconds the scatter after a blow takes to die away. */
  run(out: Float64Array, n: number, heat: number, rattle: number): void {
    const rand = this.#rand;
    const fade = 1 - pole(rattle, this.#rate);
    const hard = this.#hard;
    this.#turn = (this.#turn + 1) % this.#count;
    this.#tune(this.#turn, heat);

    for (let k = 0; k < PLACES; k++) {
      const hits = this.#hits[k]!;
      const blow = this.#blow[k]!;
      let a = this.#a[k]!;
      let c = this.#c[k]!;
      let dust = this.#dust[k]!;
      let p = this.#x1[k]!;
      let q = this.#x2[k]!;
      for (let i = 0; i < n; i++) {
        const h = hits[i]!;
        // Every blow shakes loose a short scatter of smaller ones.
        dust = dust * fade + (h < 0 ? -h : h) * 0.09;
        a += hard * (h + dust * rand.white() - a);
        c += hard * (a - c);
        // Against the last but one: a zero that keeps steady pressure out of the resonances.
        blow[i] = c - q;
        q = p;
        p = c;
      }
      this.#a[k] = Math.abs(a) < 1e-20 ? 0 : a;
      this.#c[k] = Math.abs(c) < 1e-20 ? 0 : c;
      this.#dust[k] = dust < 1e-20 ? 0 : dust;
      this.#x1[k] = p;
      this.#x2[k] = q;
      hits[0] = hits[n]!;
      hits.fill(0, 1);
    }

    const [one, two, three, four] = this.#blow as [Float64Array, Float64Array, Float64Array, Float64Array];
    for (let m = 0; m < this.#count; m++) {
      const c1 = this.#a1[m]!;
      const c2 = this.#a2[m]!;
      const g = this.#b[m]!;
      const g1 = g * this.#shape[m * PLACES]!;
      const g2 = g * this.#shape[m * PLACES + 1]!;
      const g3 = g * this.#shape[m * PLACES + 2]!;
      const g4 = g * this.#shape[m * PLACES + 3]!;
      let u = this.#y1[m]!;
      let v = this.#y2[m]!;
      for (let i = 0; i < n; i++) {
        const y = c1 * u + c2 * v + g1 * one[i]! + g2 * two[i]! + g3 * three[i]! + g4 * four[i]!;
        v = u;
        u = y;
        out[i] = out[i]! + y;
      }
      // Numbers near the smallest a double can hold are a hundred times slower to work with.
      this.#y1[m] = Math.abs(u) < 1e-20 ? 0 : u;
      this.#y2[m] = Math.abs(v) < 1e-20 ? 0 : v;
    }
  }
}
