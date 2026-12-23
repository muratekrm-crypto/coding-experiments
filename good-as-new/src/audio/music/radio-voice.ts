/**
 * The radio on the shelf: a band far away, a worn record, medium wave, and at the end of it all a
 * small broken loudspeaker. Between the stations there is weather.
 */
import { CHUNK, Rand, lowpass, pole, sane } from '../dsp/core.ts';
import type { Voice } from '../dsp/core.ts';
import { Band } from './band.ts';
import { Receiver, Speaker } from './speaker.ts';
import { BAND_OUTPUTS } from './take.ts';
import type { Take } from './take.ts';

export interface RadioParams {
  /** What the station plays, or null while it plays nothing. */
  take: Take | null;
  /** Second of the take to come in at. Read together with a new take. */
  from: number;
  /** How well it is tuned in: 1 on the station, 0 between two. */
  signal: number;
  /** Hz of the whistle next to a station, 0 for none. */
  whistle: number;
  /** How worn the record is, 0 to 1: it wavers, and it ticks. */
  worn: number;
  /** The knob, 0 to 1. At 0 the radio is off. */
  volume: number;
  /** 0 to 1, for when somebody needs quiet. */
  present: number;
  /** Seconds `present` takes to get there. */
  fade: number;
}

export const RADIO_OUTPUTS = ['radio'] as const;

/** Turns of the record per second, and how far it is off centre, as a share of its speed. */
const TURN = 0.75;
const WOBBLE = 0.0035;

export class Radio implements Voice<RadioParams> {
  readonly outputs = RADIO_OUTPUTS;
  readonly #rate: number;
  readonly #band: Band;
  readonly #parts: readonly Float32Array[];
  readonly #receiver: Receiver;
  readonly #speaker: Speaker;
  readonly #rand = new Rand(1530);
  readonly #x = new Float64Array(CHUNK);
  readonly #groove: Float64Array;
  #at = 0;
  readonly #want = { signal: 1, whistle: 0, worn: 0, volume: 0, present: 1 };
  readonly #is = { signal: 1, whistle: 0, worn: 0, volume: 0, present: 1 };
  readonly #run = { turn: 0, flutter: 0, tone: 0, hum: 0, level: 0.02, air: 0, storm: 0.5, tick: 0, dust: 0 };
  #fade = 0.1;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#band = new Band(sampleRate);
    this.#parts = BAND_OUTPUTS.map(() => new Float32Array(CHUNK));
    this.#receiver = new Receiver(sampleRate);
    this.#speaker = new Speaker(sampleRate);
    this.#groove = new Float64Array(1 << Math.ceil(Math.log2(sampleRate * 0.02)));
  }

  set({ take, from, signal, whistle, worn, volume, present, fade }: Partial<RadioParams>): void {
    const want = this.#want;
    if (take !== undefined) this.#band.set({ take, ...(from !== undefined && { from }) });
    want.signal = sane(signal, 0, 1, want.signal);
    want.whistle = sane(whistle, 0, 4000, want.whistle);
    want.worn = sane(worn, 0, 1, want.worn);
    want.volume = sane(volume, 0, 1, want.volume);
    want.present = sane(present, 0, 1, want.present);
    this.#fade = sane(fade, 0.02, 20, this.#fade);
  }

  render([out]: readonly Float32Array[], n: number): void {
    for (let at = 0; at < n; at += CHUNK) this.#chunk(out!, at, Math.min(CHUNK, n - at));
  }

  #chunk(out: Float32Array, at: number, n: number): void {
    const { rate, rand, x } = { rate: this.#rate, rand: this.#rand, x: this.#x };
    const want = this.#want;
    const is = this.#is;
    const run = this.#run;
    if (want.volume === 0 && is.volume < 1e-4) {
      is.volume = 0;
      return;
    }
    const quick = pole(0.03, rate / n);
    const loudBefore = this.#loud();
    is.volume += quick * (want.volume - is.volume);
    is.signal += quick * (want.signal - is.signal);
    is.whistle += pole(0.05, rate / n) * (want.whistle - is.whistle);
    is.worn = want.worn;
    is.present += pole(this.#fade / 3, rate / n) * (want.present - is.present);
    const loudAfter = this.#loud();

    for (const part of this.#parts) part.fill(0, 0, n);
    this.#band.render(this.#parts, n);
    x.fill(0, 0, n);
    for (const part of this.#parts) for (let i = 0; i < n; i++) x[i] = x[i]! + part[i]!;

    this.#record(x, n);
    // The receiver turns itself up until something is loud enough, be it only the weather.
    const far = 1 - is.signal;
    let power = 0;
    for (let i = 0; i < n; i++) power += x[i]! * x[i]!;
    const level = Math.sqrt(power / n) * is.signal;
    run.level += pole(level > run.level ? 0.09 : 1.4, rate / n) * (level - run.level);
    const turnedUp = 0.052 / Math.max(0.021, run.level + 0.045 * far);

    run.storm += pole(0.12, rate / n) * (rand.unit() - run.storm);
    const thin = lowpass(1900, rate);
    // The hiss belongs to the music: when a station falls silent, it sinks away with it.
    const weather = 0.0006 + 0.055 * Math.min(0.06, run.level) + 0.075 * far ** 1.5 * (0.45 + 1.1 * run.storm);
    const cry = 0.05 * Math.min(1, is.whistle / 120) * Math.min(1, 4 * far) * (0.3 + 0.7 * is.signal);
    const turn = (2 * Math.PI * is.whistle) / rate;
    const mains = (2 * Math.PI * 100) / rate;
    for (let i = 0; i < n; i++) {
      run.air += thin * (rand.white() - run.air);
      // Now and then a tram, a fridge, a thunderstorm over the Black Sea.
      if (rand.unit() < (3 + 60 * far * run.storm) / rate) run.tick = rand.white() * (0.012 + 0.25 * far);
      run.tick *= 0.93;
      run.tone += turn;
      run.hum += mains;
      const hum = 0.0011 * (Math.sin(run.hum) + 0.6 * Math.sin(2 * run.hum + 1) + 0.4 * Math.sin(3 * run.hum));
      x[i] = (x[i]! * is.signal + weather * run.air * 1.8 + cry * Math.sin(run.tone) + run.tick) * turnedUp + hum;
    }
    run.tone %= 2 * Math.PI;
    run.hum %= 2 * Math.PI;
    this.#receiver.run(x, n);
    // The knob sits before the output stage: turned up, the cone has to work, and one hears it.
    const step = (loudAfter - loudBefore) / n;
    let loud = loudBefore;
    for (let i = 0; i < n; i++) x[i] = x[i]! * (loud += step);
    this.#speaker.run(x, n);
    for (let i = 0; i < n; i++) out[at + i] = out[at + i]! + 0.5 * x[i]!;
  }

  #loud(): number {
    const { volume, present } = this.#is;
    return 5 * volume ** 1.6 * present;
  }

  /** A hole that was never quite in the middle, and dust. */
  #record(x: Float64Array, n: number): void {
    const worn = this.#is.worn;
    const { rate, rand } = { rate: this.#rate, rand: this.#rand };
    const run = this.#run;
    const groove = this.#groove;
    const mask = groove.length - 1;
    const slow = (2 * Math.PI * TURN) / rate;
    const fast = (2 * Math.PI * 6.3) / rate;
    // Speed is the slope of the delay, so the delay swings by speed over frequency.
    const wide = (worn * WOBBLE) / slow;
    const narrow = (worn * 0.0005) / fast;
    for (let i = 0; i < n; i++) {
      const here = this.#at;
      groove[here] = x[i]!;
      this.#at = (here + 1) & mask;
      run.turn += slow;
      run.flutter += fast;
      const late = 2 + wide * (1 + Math.sin(run.turn)) + narrow * (1 + Math.sin(run.flutter));
      const whole = late | 0;
      const part = late - whole;
      const a = groove[(here - whole) & mask]!;
      const b = groove[(here - whole - 1) & mask]!;
      if (rand.unit() < (5 * worn) / rate) run.dust = rand.white() * 0.05 * rand.unit();
      run.dust *= 0.8;
      x[i] = a + (b - a) * part + run.dust;
    }
    run.turn %= 2 * Math.PI;
    run.flutter %= 2 * Math.PI;
  }
}
