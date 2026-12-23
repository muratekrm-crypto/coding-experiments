/**
 * Somebody or something out there. One voice is one mouth of the street: whatever hits, runs,
 * calls or rolls up at one place, and what is left of it after walls, corners and distance. The
 * street hands it from one neighbour to the next.
 */
import { Band } from './air-band.ts';
import type { MachineId } from './air-machines.ts';
import { Motor } from './air-motor.ts';
import { Throat } from './air-throat.ts';
import type { Song } from './air-throat.ts';
import { CHUNK, pole, sane } from './core.ts';
import { Shutter } from './hit-shutter.ts';
import { Hit } from './hit.ts';
import type { Phrase } from './hit.ts';

export interface FarParams {
  phrases: readonly Phrase[];
  songs: readonly Song[];
  machine: MachineId;
  on: boolean;
  speed: number;
  load: number;
  shutter: number;
  /** Above so many Hz nothing arrives. */
  bright: number;
  /** 1 as it was made. */
  loud: number;
  /** How much the fronts of the other houses throw back, 0 to 1. */
  echo: number;
}

export const FAR_OUTPUTS = ['far'] as const;

/** Seconds the nearest and the second front are away, and the long way round behind them. */
const FRONTS = [0.083, 0.147, 0.311] as const;
const BACK = [0.34, 0.24, 0.2] as const;

export class Far {
  readonly outputs = FAR_OUTPUTS;
  readonly #rate: number;
  readonly #hit: Hit;
  readonly #motor: Motor;
  readonly #throat: Throat;
  readonly #shutter: Shutter;
  readonly #sum = new Float32Array(CHUNK);
  readonly #parts: readonly Float32Array[] = [this.#sum];
  readonly #line: Float32Array;
  readonly #taps: readonly number[];
  #at = 0;
  /** Seconds since anything went into the line. */
  #silent = 9;
  readonly #wet = new Float64Array(CHUNK);
  readonly #out = new Float64Array(CHUNK);
  readonly #low: Band;
  readonly #back: Band;
  readonly #backed = new Float64Array(CHUNK);

  readonly #to = { bright: 6000, loud: 1, echo: 0.3 };
  #bright = 6000;
  #loud = 0;
  #echo = 0.3;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#hit = new Hit(sampleRate);
    this.#motor = new Motor(sampleRate);
    this.#throat = new Throat(sampleRate);
    this.#shutter = new Shutter(sampleRate);
    this.#line = new Float32Array(1 << Math.ceil(Math.log2(FRONTS[2] * sampleRate + CHUNK)));
    this.#taps = FRONTS.map((s) => Math.round(s * sampleRate));
    this.#low = new Band(sampleRate);
    this.#back = new Band(sampleRate);
  }

  set(p: Partial<FarParams>): void {
    if (p.phrases) this.#hit.set({ phrases: p.phrases });
    if (p.songs) this.#throat.set({ songs: p.songs });
    if (p.shutter !== undefined) this.#shutter.set({ open: p.shutter, worn: 0.9 });
    this.#motor.set({
      ...(p.machine !== undefined && { kind: p.machine }), ...(p.on !== undefined && { on: p.on }),
      ...(p.speed !== undefined && { speed: p.speed }), ...(p.load !== undefined && { load: p.load }),
    });
    const to = this.#to;
    to.bright = sane(p.bright, 60, 18000, to.bright);
    to.loud = sane(p.loud, 0, 4, to.loud);
    to.echo = sane(p.echo, 0, 1, to.echo);
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const sum = this.#sum;
    const parts = this.#parts;
    sum.fill(0, 0, n);
    this.#hit.render(parts, n);
    this.#motor.render(parts, n);
    this.#throat.render(parts, n);
    this.#shutter.render(parts, n);
    let high = 0;
    for (let i = 0; i < n; i++) high = Math.max(high, Math.abs(sum[i]!));
    const seconds = n / this.#rate;
    const slept = this.#silent > 0.6;
    this.#silent = high < 1e-6 ? this.#silent + seconds : 0;
    if (this.#silent > 0.6) return;

    const to = this.#to;
    // While it was silent it may have gone anywhere.
    const k = slept ? 1 : pole(0.05, 1 / seconds);
    this.#bright += (to.bright - this.#bright) * k;
    this.#echo += (to.echo - this.#echo) * k;
    const loud = slept ? to.loud : this.#loud;
    this.#loud = loud + (to.loud - loud) * k;

    const line = this.#line;
    const mask = line.length - 1;
    const wet = this.#wet;
    const back = this.#backed;
    for (let i = 0; i < n; i++) {
      const now = (this.#at + i) & mask;
      line[now] = sum[i]!;
      wet[i] = sum[i]!;
      let e = 0;
      for (let t = 0; t < 3; t++) e += BACK[t]! * line[(now - this.#taps[t]!) & mask]!;
      back[i] = e * this.#echo;
    }
    this.#at = (this.#at + n) & mask;
    // Walls give back the middle and keep the rest.
    this.#back.run(back, wet, n, 900, 1.6, 1, 1);
    const y = this.#out;
    y.fill(0, 0, n);
    this.#low.run(wet, y, n, this.#bright, 1.3, loud, this.#loud, 'low');
    for (let i = 0; i < n; i++) out[at + i] = out[at + i]! + y[i]!;
  }
}
