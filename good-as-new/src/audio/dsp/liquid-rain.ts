/**
 * Rain, drop by drop. A few on a tin roof can be counted; a cloudburst is the same thing a
 * thousand times over. What it falls on makes the sound: two halves of tin roof, a tarp, the
 * street with its puddles, and the edge of the canopy that goes on dripping when it's over.
 */
import { Band, Drift, Hush, Patter, pause } from './air-band.ts';
import { CHUNK, Modes, Rand, pole, sane, step } from './core.ts';
import { soften } from './hit.ts';
import { Bubbles } from './liquid-bubbles.ts';

export interface RainParams {
  /** 0 is dry, 0.05 the first drops, 0.4 a proper rain, 1 a cloudburst. */
  rain: number;
  /** How much of roof, tarp and street arrives where one stands. */
  roof: number;
  tarp: number;
  street: number;
  /** Above so many Hz nothing of the street arrives. */
  bright: number;
  /** How wet everything is already, 0 to 1, for whoever comes in when it has been raining for a while. */
  wet: number;
}

export const RAIN_OUTPUTS = ['roof_left', 'roof_right', 'tarp', 'street', 'eaves'] as const;

/** Corrugated sheets, nailed where they happened to fit. Two for each half. */
const SHEETS = [
  [[171, 0.045, 0.7], [288, 0.035, 0.9], [431, 0.03, 1], [663, 0.026, 1], [1010, 0.024, 0.9], [1540, 0.022, 0.8], [2370, 0.022, 0.6], [3710, 0.025, 0.42]],
  [[139, 0.045, 0.7], [246, 0.035, 0.9], [502, 0.03, 1], [787, 0.026, 1], [1180, 0.024, 0.9], [1830, 0.022, 0.75], [2890, 0.022, 0.55], [4300, 0.025, 0.36]],
  [[158, 0.045, 0.7], [317, 0.035, 0.9], [468, 0.03, 1], [716, 0.026, 1], [1090, 0.024, 0.9], [1690, 0.022, 0.75], [2590, 0.022, 0.6], [4010, 0.025, 0.4]],
  [[126, 0.045, 0.7], [221, 0.035, 0.9], [389, 0.03, 1], [604, 0.026, 1], [921, 0.024, 0.9], [1410, 0.022, 0.8], [2130, 0.022, 0.6], [3390, 0.025, 0.45]],
] as const;
const CLOTH = [[118, 0.3, 1], [214, 0.26, 0.9], [377, 0.24, 0.6], [690, 0.25, 0.3]] as const;
const EAVES = 5;

export class Rain {
  readonly outputs = RAIN_OUTPUTS;
  readonly #rate: number;
  readonly #chance = new Rand(0x2a1b);
  readonly #to: RainParams = { rain: 0, roof: 1, tarp: 1, street: 1, bright: 9000, wet: 0 };
  readonly #is: RainParams = { ...this.#to };
  readonly #sheets: readonly Modes[];
  readonly #cloth: Modes;
  readonly #drops: readonly Float64Array[];
  readonly #splat: readonly Patter[];
  readonly #bands: readonly Band[];
  readonly #g = new Float64Array(12);
  readonly #squall = new Drift(0x21);
  readonly #shower = new Drift(0x22);
  readonly #hush: Hush;
  readonly #puddles: Bubbles;
  readonly #edge: Bubbles;
  readonly #wet: readonly Float64Array[] = Array.from({ length: 5 }, () => new Float64Array(CHUNK));
  readonly #puffs = new Float64Array(CHUNK);
  readonly #noise = new Float64Array(CHUNK);
  readonly #heard = new Float64Array(CHUNK);
  /** Seconds until each spot at the edge lets go of its next drop. */
  readonly #hangs = Float64Array.from({ length: EAVES }, (_, k) => 0.3 + 0.47 * k);
  #soaked = 0;
  readonly #smooth = new Float64Array(5);
  /** Samples until the next blow, and how dense they were when that was drawn. */
  readonly #next = new Float64Array(5);
  readonly #dense = new Float64Array(5);

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    const bank = (list: readonly (readonly [number, number, number])[]): Modes => {
      const modes = new Modes(sampleRate, list.length);
      list.forEach(([hz, loss, gain], k) => modes.tune(k, hz, loss, gain));
      return modes;
    };
    this.#sheets = SHEETS.map(bank);
    this.#cloth = bank(CLOTH);
    this.#drops = Array.from({ length: 5 }, () => new Float64Array(CHUNK));
    this.#splat = Array.from({ length: 4 }, (_, k) => new Patter(sampleRate, 0x100 + k));
    this.#bands = Array.from({ length: 12 }, () => new Band(sampleRate));
    this.#hush = new Hush(sampleRate, 0x35, 1800);
    this.#puddles = new Bubbles(sampleRate, 0x33);
    this.#edge = new Bubbles(sampleRate, 0x34);
  }

  /** 0 to 1: how much water stands about. It comes with the rain and goes much later. */
  get soaked(): number {
    return this.#soaked;
  }

  set(p: Partial<RainParams>): void {
    const to = this.#to;
    to.rain = sane(p.rain, 0, 1, to.rain);
    for (const key of ['roof', 'tarp', 'street'] as const) to[key] = sane(p[key], 0, 4, to[key]);
    to.bright = sane(p.bright, 60, 18000, to.bright);
    if (p.wet !== undefined) this.#soaked = Math.max(this.#soaked, sane(p.wet, 0, 1, 0));
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: readonly Float32Array[], at: number, n: number): void {
    const is = this.#is;
    const to = this.#to;
    if (to.rain === 0 && is.rain < 1e-3 && this.#soaked < 0.004) return;
    const seconds = n / this.#rate;
    is.rain += pole(0.8, 1 / seconds) * (to.rain - is.rain);
    const quick = pole(0.06, 1 / seconds);
    for (const key of ['roof', 'tarp', 'street', 'bright'] as const) is[key] += quick * (to[key] - is[key]);
    // It never rains evenly.
    const rain = is.rain * Math.max(0.1, 1 + 0.3 * this.#shower.next(seconds, 9) + 0.22 * this.#squall.next(seconds, 1.1));
    this.#soaked += (Math.min(1, rain * 1.8) - this.#soaked) * pole(rain * 1.8 > this.#soaked ? 18 : 55, 1 / seconds);

    for (const list of this.#wet) list.fill(0, 0, n);
    this.#hush.fill(this.#noise, n);
    this.#tin(rain, n);
    this.#tarp(rain, n);
    this.#road(rain, n);
    this.#drip(n, seconds);

    for (let k = 0; k < 5; k++) {
      const from = this.#wet[k]!;
      const target = out[k]!;
      if (k < 3) {
        const loud = k < 2 ? is.roof : is.tarp;
        for (let i = 0; i < n; i++) target[at + i] = target[at + i]! + soften(from[i]! * loud);
        continue;
      }
      const heard = this.#heard;
      heard.fill(0, 0, n);
      this.#band(k + 6, from, heard, n, is.bright, 1.3, is.street, 'low');
      for (let i = 0; i < n; i++) target[at + i] = target[at + i]! + heard[i]!;
    }
  }

  #band(k: number, from: Float64Array, to: Float64Array, n: number, hz: number, width: number, gain: number, pass: 'band' | 'low' = 'band'): void {
    this.#bands[k]!.run(from, to, n, hz, width, this.#g[k]!, gain, pass);
    this.#g[k] = gain;
  }

  /** Fills `into` with single blows: `often` a second, most of them small. */
  #blows(into: Float64Array, k: number, n: number, often: number, high: number, soft: number): void {
    const rand = this.#chance;
    const p = Math.min(0.2, often / this.#rate);
    let y = this.#smooth[k]!;
    const move = pole(soft, this.#rate);
    let next = this.#next[k]!;
    if (p > this.#dense[k]! * 1.3 || p < this.#dense[k]! * 0.7) {
      next = pause(rand, p);
      this.#dense[k] = p;
    }
    for (let i = 0; i < n; i++) {
      y -= move * y;
      if (next-- <= 0) {
        y += high * (0.12 + 0.88 * rand.unit() ** 3);
        next = pause(rand, p);
      }
      into[i] = y;
    }
    this.#next[k] = next;
    this.#smooth[k] = y < 1e-15 ? 0 : y;
  }

  #tin(rain: number, n: number): void {
    const often = 4 * rain ** 0.5 * step(0, 0.02, rain) + 620 * rain ** 1.9;
    // Fat drops only fall when there are many.
    const high = 0.45 + 0.85 * rain;
    for (let k = 0; k < 4; k++) {
      this.#blows(this.#drops[k]!, k, n, often, high, 0.00016 + 0.0001 * (k % 3));
      this.#sheets[k]!.run(this.#drops[k]!, this.#wet[k >> 1]!, n);
    }
    for (let side = 0; side < 2; side++) {
      const wet = this.#wet[side]!;
      this.#splat[side]!.run(this.#puffs, n, Math.max(1, often * 2), 1.1);
      this.#band(side, this.#puffs, wet, n, 3100 + 500 * side, 1.5, 0.0075 * Math.sqrt(often / 12) * step(0, 0.03, rain));
      // So many at once that they run together into one long roar.
      this.#band(2 + side, this.#noise, wet, n, 560 + 90 * side, 1.7, 0.13 * step(0.3, 1.1, rain) ** 1.6);
    }
  }

  #tarp(rain: number, n: number): void {
    const wet = this.#wet[2]!;
    const often = 3 * rain ** 0.5 * step(0, 0.02, rain) + 420 * rain ** 1.7;
    this.#blows(this.#drops[4]!, 4, n, often, 0.16 + 0.12 * rain, 0.0007);
    this.#cloth.run(this.#drops[4]!, wet, n);
    this.#splat[2]!.run(this.#puffs, n, Math.max(1, often), 2.2);
    this.#band(4, this.#puffs, wet, n, 1050, 1.5, 0.003 * Math.sqrt(often / 12) * step(0, 0.03, rain));
  }

  /** Asphalt hisses, puddles pluck, and the drain drinks. */
  #road(rain: number, n: number): void {
    const wet = this.#wet[3]!;
    const some = step(0, 0.03, rain);
    this.#splat[3]!.run(this.#puffs, n, 30 + 7000 * rain, 1.6);
    this.#band(5, this.#puffs, wet, n, 4600 - 1500 * rain, 1.6, 0.042 * some * rain ** 0.75);
    this.#band(6, this.#noise, wet, n, 1050, 1.6, 0.034 * rain ** 1.7);
    this.#puddles.shower(n, 80 * rain * this.#soaked, 0.55, 2.4, 0.011, 0.4);
    // What has fallen has to go somewhere, also when it has stopped.
    const runs = step(0.25, 1, this.#soaked);
    if (runs > 0) this.#puddles.shower(n, 240 * runs, 1, 6.5, 0.006 * runs, 0.12);
    this.#puddles.run(wet, n);
  }

  /** The edge of the canopy: a few places where drops gather, each in its own time. */
  #drip(n: number, seconds: number): void {
    if (this.#soaked < 0.004) return;
    const rand = this.#chance;
    for (let k = 0; k < EAVES; k++) {
      this.#hangs[k] = this.#hangs[k]! - seconds * (0.25 + 5 * this.#soaked) * (0.6 + 0.2 * k);
      if (this.#hangs[k]! > 0) continue;
      this.#hangs[k] = 0.75 + 0.5 * rand.unit();
      const at = rand.unit() * n;
      const size = 3.6 + 1.6 * rand.unit();
      // Every place has its own puddle under it by now.
      this.#edge.add(0.5, 0.006, 0, at);
      this.#edge.add(size * (0.28 + 0.07 * k) * (0.85 + 0.3 * rand.unit()), 0.02 + 0.018 * rand.unit(), 0.2 + 0.5 * rand.unit(), at + this.#rate * (0.012 + 0.014 * rand.unit()));
    }
    this.#edge.run(this.#wet[4]!, n);
  }
}
