/**
 * Air that is let out, blown, breathed or sucked up a stove pipe. One voice is one hole, and lives
 * from being told, frame by frame, how hard the air pushes through it. Told no more, it stops.
 */
import { Band, Drift, Hush, Patter } from './air-band.ts';
import { AIRS, draught } from './air-recipes.ts';
import type { AirId, AirRecipe } from './air-recipes.ts';
import { CHUNK, Modes, pole, sane } from './core.ts';
import { soften } from './hit.ts';

export interface AirParams {
  kind: AirId;
  /** 0 to 1. For a leak in sixths of six bar, for lungs how hard they work. */
  force: number;
  /** Millimetres of the hole; what else it can mean is written beside each recipe. */
  size: number;
}

export const AIR_OUTPUTS = ['air'] as const;

const PATIENCE = 0.12;
const MOST_TONES = 8;
const LOUDNESS: Readonly<Record<AirId, number>> = { hiss: 0.07, steam: 0.062, gun: 0.055, breath: 0.026, fire: 0.03 };

export class Air {
  readonly outputs = AIR_OUTPUTS;
  readonly #rate: number;
  readonly #d = draught();
  readonly #low: Band;
  readonly #mid: Band;
  readonly #high: Band;
  readonly #sing: Band;
  readonly #spit: Band;
  readonly #patter: Patter;
  readonly #hush: Hush;
  readonly #body: Modes;
  readonly #shake = new Drift(0x31);
  readonly #wander = new Drift(0x32);
  readonly #mood = new Drift(0x33);
  readonly #noise = new Float64Array(CHUNK);
  readonly #puffs = new Float64Array(CHUNK);
  readonly #struck = new Float64Array(CHUNK);
  readonly #wet = new Float64Array(CHUNK);
  readonly #g = new Float64Array(5);

  #kind: AirId = 'hiss';
  #wanted: AirId = 'hiss';
  readonly #to = { force: 0, size: 2 };
  #silent = Infinity;
  #force = 0;
  #size = 2;
  #open = 0;
  #fresh = true;
  #quiet = 1;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    const band = () => new Band(sampleRate);
    this.#low = band();
    this.#mid = band();
    this.#high = band();
    this.#sing = band();
    this.#spit = band();
    this.#hush = new Hush(sampleRate, 0x6a7f, 3500);
    this.#patter = new Patter(sampleRate, 0x5be0);
    this.#body = new Modes(sampleRate, MOST_TONES);
  }

  set(p: Partial<AirParams>): void {
    if (p.kind !== undefined && p.kind in AIRS) this.#wanted = p.kind;
    this.#to.size = sane(p.size, 0, 200, this.#to.size);
    if (p.force !== undefined) {
      this.#to.force = sane(p.force, 0, 1.2, 0);
      this.#silent = 0;
    }
  }

  render(out: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out[0]!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const seconds = n / this.#rate;
    const perSecond = this.#rate / n;
    this.#silent += seconds;
    const blows = this.#silent < PATIENCE && this.#to.force > 0;
    if (!blows && this.#open < 1e-4 && this.#quiet > 0.05) return;

    const other = this.#wanted !== this.#kind || this.#fresh;
    if (other && this.#open < 0.01) {
      this.#kind = this.#wanted;
      this.#force = this.#to.force;
      this.#size = this.#to.size;
      this.#fresh = false;
      const { tones }: AirRecipe = AIRS[this.#kind];
      for (let k = 0; k < MOST_TONES; k++) {
        const tone = tones?.[k];
        this.#body.tune(k, tone?.[0] ?? 100, tone?.[1] ?? 1, tone?.[2] ?? 0);
      }
    }
    const d = this.#d;
    d.sing = 0;
    d.spit = 0;
    d.body = 0;
    (AIRS[this.#kind] as AirRecipe).set(d, this.#force, this.#size);
    this.#force += (this.#to.force - this.#force) * pole(this.#to.force > this.#force ? Math.min(0.02, d.attack) : 0.03, perSecond);
    this.#size += (this.#to.size - this.#size) * pole(0.03, perSecond);
    const open = blows && this.#wanted === this.#kind ? 1 : 0;
    this.#open += (open - this.#open) * pole(open ? d.attack : d.release, perSecond);

    const noise = this.#noise;
    const wet = this.#wet;
    wet.fill(0, 0, n);
    this.#hush.fill(noise, n);
    const shake = Math.max(0.1, 1 + d.tremble * this.#shake.next(seconds, 1 / d.trembleHz));
    const wander = 1 + 0.1 * this.#wander.next(seconds, 0.16);
    const loud = this.#open * LOUDNESS[this.#kind] * shake;
    this.#band(0, this.#low, noise, wet, n, d.lowHz * wander, d.lowWidth, d.low * loud);
    this.#band(1, this.#mid, noise, wet, n, d.midHz * wander, d.midWidth, d.mid * loud);
    this.#band(2, this.#high, noise, wet, n, d.highHz * wander, d.highWidth, d.high * loud);
    this.#band(3, this.#sing, noise, wet, n, d.singHz * (1 + 0.3 * (wander - 1)), 0.035, 3 * d.sing * loud);
    if (d.spit > 0) {
      const struck = this.#struck;
      struck.fill(0, 0, n);
      // Sparks and drops come in fits.
      const mood = 2.2 ** (1.6 * this.#mood.next(seconds, 0.7));
      this.#patter.run(this.#puffs, n, d.spits * mood, d.spitMillis);
      this.#band(4, this.#spit, this.#puffs, struck, n, d.spitHz, 1.4, d.spit * loud);
      for (let i = 0; i < n; i++) wet[i] = wet[i]! + struck[i]!;
      if (d.body > 0) this.#body.run(struck, wet, n);
    }
    let high = 0;
    for (let i = 0; i < n; i++) {
      const y = wet[i]!;
      high = Math.max(high, Math.abs(y));
      out[at + i] = out[at + i]! + soften(y);
    }
    this.#quiet = high < 2e-5 ? this.#quiet + seconds : 0;
  }

  #band(k: number, band: Band, from: Float64Array, to: Float64Array, n: number, hz: number, width: number, gain: number): void {
    band.run(from, to, n, hz, width, this.#g[k]!, gain);
    this.#g[k] = gain;
  }
}
