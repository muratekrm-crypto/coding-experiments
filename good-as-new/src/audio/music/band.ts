/** The band as one voice: gets a take, plays it to the sample, one output per player. */
import { CHUNK, pole, sane } from '../dsp/core.ts';
import type { Voice } from '../dsp/core.ts';
import { Drums } from '../dsp/drums.ts';
import { Organ } from '../dsp/reeds-organ.ts';
import { Clarinet } from '../dsp/reeds.ts';
import { BAGLAMA, BASS } from '../dsp/strings-builds.ts';
import { Strings } from '../dsp/strings.ts';
import { BAND_OUTPUTS } from './take.ts';
import type { Deed, Take } from './take.ts';

export interface BandParams {
  /** The latest take, or null to stop. */
  take: Take | null;
  /** Second of the take to come in at. Read together with a new take. */
  from: number;
  /** 0 to 1, for coming and going. */
  loud: number;
  /** Seconds the loudness takes to get there. */
  fade: number;
}

/** What each player gives at a normal stroke, so that the band is balanced at 1. */
const LEVEL = [1.05, 0.95, 1.2, 0.62, 0.55, 0.42] as const;

const TAPE = 1.7;

export class Band implements Voice<BandParams> {
  readonly outputs = BAND_OUTPUTS;
  readonly #rate: number;
  readonly #saz: Strings;
  readonly #bass: Strings;
  readonly #reed: Clarinet;
  readonly #organ: Organ;
  readonly #drums: Drums;
  readonly #dry: readonly Float32Array[];
  readonly #levels = new Float64Array(BAND_OUTPUTS.length).fill(1);
  #take: Take | null = null;
  #last = 0;
  #next = 0;
  /** Samples since the take began. */
  #now = 0;
  #want = 1;
  #loud = 1;
  #ease: number;

  constructor(sampleRate: number) {
    this.#rate = sampleRate;
    this.#saz = new Strings(sampleRate, BAGLAMA);
    this.#bass = new Strings(sampleRate, BASS, 5);
    this.#reed = new Clarinet(sampleRate);
    this.#organ = new Organ(sampleRate);
    this.#drums = new Drums(sampleRate);
    this.#dry = BAND_OUTPUTS.map(() => new Float32Array(CHUNK));
    this.#ease = pole(0.02, sampleRate / CHUNK);
  }

  set({ take, from, loud, fade }: Partial<BandParams>): void {
    if (fade !== undefined) this.#ease = pole(sane(fade, 0.01, 30, 0.02) / 3, this.#rate / CHUNK);
    if (loud !== undefined) this.#want = sane(loud, 0, 1, this.#want);
    if (take === null) {
      this.#take = null;
      this.#rest();
    } else if (take && take.id > this.#last) {
      this.#last = take.id;
      this.#take = take;
      this.#now = Math.round(sane(from, 0, take.seconds, 0) * this.#rate);
      this.#next = 0;
      while (this.#next < take.deeds.length && take.deeds[this.#next]!.at * this.#rate < this.#now) this.#next++;
      this.#rest();
      BAND_OUTPUTS.forEach((part, i) => { this.#levels[i] = LEVEL[i]! * sane(take.mix[part], 0, 4, 1); });
    }
  }

  /** Hands off. What rings dies away by itself, quickly. */
  #rest(): void {
    for (let course = 0; course < 4; course++) {
      this.#saz.damp(course, 0.6);
      this.#bass.damp(course, 0.6);
    }
    this.#reed.stop();
  }

  #do(deed: Deed): void {
    switch (deed.do) {
      case 'pluck': (deed.who === 'saz' ? this.#saz : this.#bass).pluck(deed); break;
      case 'fret': (deed.who === 'saz' ? this.#saz : this.#bass).fret(deed.course, deed.hz, deed.seconds, deed.force); break;
      case 'damp': (deed.who === 'saz' ? this.#saz : this.#bass).damp(deed.course, deed.firmly); break;
      case 'blow': this.#reed.play(deed); break;
      case 'breathe': this.#reed.stop(); break;
      case 'press': this.#organ.press(deed.hz, deed.force, deed.seconds); break;
      case 'strike': this.#drums.strike(deed.stroke, deed.force); break;
    }
  }

  render(out: readonly Float32Array[], n: number): void {
    let at = 0;
    while (at < n) {
      let size = Math.min(CHUNK, n - at);
      const take = this.#take;
      if (take) {
        // Everything due now, then no further than the next one: the strings of one stroke are
        // only a hundred samples apart, and that is what makes it a stroke.
        const { deeds } = take;
        while (this.#next < deeds.length && deeds[this.#next]!.at * this.#rate <= this.#now) this.#do(deeds[this.#next++]!);
        if (this.#next < deeds.length) size = Math.min(size, Math.max(1, Math.ceil(deeds[this.#next]!.at * this.#rate - this.#now)));
        else if (this.#now > take.seconds * this.#rate) this.#take = null;
      }
      this.#chunk(out, at, size);
      this.#now += size;
      at += size;
    }
  }

  #chunk(out: readonly Float32Array[], at: number, n: number): void {
    const before = this.#loud;
    this.#loud += this.#ease * (n / CHUNK) * (this.#want - this.#loud);
    if (Math.abs(this.#want - this.#loud) < 1e-5) this.#loud = this.#want;
    const [saz, reed, bass, organ, drum, metal] = this.#dry as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    for (const x of this.#dry) x.fill(0, 0, n);
    this.#saz.render(saz, 0, n);
    this.#reed.render(reed, 0, n);
    this.#bass.render(bass, 0, n);
    this.#organ.render(organ, 0, n);
    this.#drums.render(drum, metal, 0, n);
    const step = (this.#loud - before) / n;
    for (let k = 0; k < this.#dry.length; k++) {
      const x = this.#dry[k]!;
      const y = out[k]!;
      const level = this.#levels[k]!;
      let gain = before;
      for (let i = 0; i < n; i++) {
        gain += step;
        // As on tape: the tip of a stroke gives way a little, the rest stays as it is.
        const v = x[i]! * level;
        y[at + i] = y[at + i]! + (v / (1 + Math.abs(v) * TAPE)) * gain;
      }
    }
  }
}
