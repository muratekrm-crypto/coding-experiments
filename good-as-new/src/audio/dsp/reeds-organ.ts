/**
 * The cheap electric organ of the sixties, the one with coloured tabs. Twelve small oscillators
 * and dividers, no two of them quite in tune, a filter, a shaky vibrato, and keys that click.
 */
import { CHUNK, Rand, lowpass, pole } from './core.ts';

const KEYS = 6;
const TABLE = 2048;
/** Overtones of the tabs that are down: a flute with a little reed in it. */
const TABS = [1, 0.42, 0.34, 0.16, 0.2, 0.06, 0.12, 0.05, 0.08, 0.02, 0.05, 0, 0.03];
const VIBRATO = 6.1;

export class Organ {
  readonly #rate: number;
  readonly #wave = new Float64Array(TABLE + 1);
  readonly #hz = new Float64Array(KEYS);
  readonly #phase = new Float64Array(KEYS);
  readonly #level = new Float64Array(KEYS);
  readonly #want = new Float64Array(KEYS);
  /** Samples until the key comes up by itself. */
  readonly #left = new Float64Array(KEYS);
  readonly #rand: Rand;
  readonly #s = new Float64Array(4);
  readonly #wet = new Float64Array(CHUNK);

  constructor(sampleRate: number, seed = 1966) {
    this.#rate = sampleRate;
    this.#rand = new Rand(seed);
    for (let i = 0; i <= TABLE; i++) {
      let y = 0;
      TABS.forEach((gain, k) => { y += gain * Math.sin((2 * Math.PI * (k + 1) * i) / TABLE + 0.7 * k); });
      this.#wave[i] = y / 2;
    }
  }

  press(hz: number, force: number, seconds: number): void {
    // The same key again, else a free one, else the one that is nearly over.
    let key = 0;
    let least = Infinity;
    for (let k = 0; k < KEYS; k++) {
      const same = Math.abs(this.#hz[k]! - hz) < 0.01 && this.#want[k]! > 0;
      const left = same ? -1 : this.#want[k] === 0 ? this.#level[k]! : 1 + this.#left[k]!;
      if (left < least) {
        least = left;
        key = k;
      }
    }
    this.#hz[key] = hz;
    this.#want[key] = force;
    this.#left[key] = seconds * this.#rate;
    this.#s[1] = Math.max(this.#s[1]!, 0.05 * force);
  }

  /** Adds `n` samples, at most `CHUNK`. */
  render(out: Float32Array, at: number, n: number): void {
    const s = this.#s;
    const wet = this.#wet;
    let any = s[1]! > 1e-6;
    for (let k = 0; k < KEYS; k++) any ||= this.#want[k]! > 0 || this.#level[k]! > 1e-5;
    if (!any) return;
    s[0] = (s[0]! + (VIBRATO * n) / this.#rate) % 1;
    const swing = Math.sin(2 * Math.PI * s[0]);
    const bend = 1 + 0.0052 * swing;
    wet.fill(0, 0, n);
    const wave = this.#wave;
    for (let k = 0; k < KEYS; k++) {
      this.#left[k] = this.#left[k]! - n;
      if (this.#left[k]! <= 0) this.#want[k] = 0;
      const want = this.#want[k]!;
      let level = this.#level[k]!;
      if (want === 0 && level < 1e-5) continue;
      const ease = pole(want > level ? 0.003 : 0.022, this.#rate);
      const step = (this.#hz[k]! * bend * TABLE) / this.#rate;
      let phase = this.#phase[k]!;
      for (let i = 0; i < n; i++) {
        level += ease * (want - level);
        phase += step;
        if (phase >= TABLE) phase -= TABLE;
        const whole = phase | 0;
        const a = wave[whole]!;
        wet[i] = wet[i]! + level * (a + (wave[whole + 1]! - a) * (phase - whole));
      }
      this.#phase[k] = phase;
      this.#level[k] = level;
    }
    const click = Math.exp(-1 / (0.0012 * this.#rate));
    const soft = lowpass(2600, this.#rate);
    const shiver = 1 + 0.12 * swing;
    for (let i = 0; i < n; i++) {
      s[1] = s[1]! * click;
      s[2] = s[2]! + soft * (wet[i]! * shiver + s[1]! * this.#rand.white() - s[2]!);
      out[at + i] = out[at + i]! + s[2]! * 0.16;
    }
  }
}
