import { Rng } from '../../engine/rng.ts';
import { DOUGH } from './act2.ts';
import { PARCELS } from './act3.ts';
import { CITY } from './act4.ts';
import { clap } from '../music/drums.ts';
import * as body from './body.ts';
import { THE_END } from './finale.ts';
import { BOOKS } from './paper.ts';
import { dB, peak, SR, VOICE_SR, type Slow } from './dsp.ts';
import { loudness } from './loudness.ts';
import * as metal from './metal.ts';
import { MOOD_TAKES } from './moods.ts';
import { bed, hiccup, meow, phrase, REACTIONS, snore, together, type ReactionId } from './speech.ts';
import * as tones from './tones.ts';
import { SPEAKER_IDS, SPEAKERS } from './voice.ts';

type Buf = Float32Array<ArrayBuffer>;
type Made = Buf | [Buf, Buf];

export interface Take {
  readonly channels: readonly Buf[];
  readonly sr: number;
  /** Seconds */
  readonly duration: number;
}

export interface Recipe {
  /** How many different takes there are. */
  n: number;
  sr?: number;
  loop?: boolean;
  make(r: Rng, i: number, bank: Bank): Made | Slow<Made>;
}

/** Every take leaves the workshop this loud (the loudest 100 ms), so that levels are set in one place: `MIX` in index.ts. */
export const LEVEL = -18;

const voice = (id: ReactionId, takes: number): Recipe => ({
  n: SPEAKER_IDS.length * takes,
  sr: VOICE_SR,
  make: (r, i) => REACTIONS[id](r, SPEAKERS[SPEAKER_IDS[i % SPEAKER_IDS.length]!]),
});
const phrases = (bank: Bank, name: 'calm' | 'panic'): Buf[] =>
  Array.from({ length: RECIPES[name].n }, (_, i) => bank.take(name, i).channels[0]!);

/** In the order in which a new player needs them. */
export const RECIPES = {
  // The shove
  grab: { n: 3, make: (r) => body.grab(r) },
  rub: { n: 1, loop: true, make: (r) => body.rub(r, 0.05) },
  slosh: { n: 1, loop: true, make: (r) => body.slosh(r) },
  gritty: { n: 1, loop: true, make: (r) => body.rub(r, 1) },
  popPerfect: { n: 4, make: (r, i) => body.pop(r, true, i) },
  popGood: { n: 4, make: (r, i) => body.pop(r, false, i) },
  thud: { n: 4, make: (r) => body.thud(r) },
  oof: voice('oof', 2),
  squelch: { n: 8, make: (r, i) => body.squelch(r, i) },
  step: { n: 6, make: (r) => body.step(r) },
  // Buttons
  dab: { n: 3, make: (r) => body.dab(r) },
  press: { n: 2, make: (r) => body.button(r, false) },
  release: { n: 2, make: (r) => body.button(r, true) },
  clap: { n: 5, make: (r) => clap(r) },
  // The crowd
  calm: { n: 16, sr: VOICE_SR, make: (r, i) => phrase(r, SPEAKERS[SPEAKER_IDS[i % 8]!], 0) },
  air: { n: 1, loop: true, make: (r) => tones.air(r) },
  motor: { n: 1, loop: true, make: (r) => tones.motor(r) },
  few: { n: 1, sr: VOICE_SR, loop: true, make: (r, _, bank) => bed(r, phrases(bank, 'calm'), 7, 7, 1) },
  // Pulling away
  horn: { n: 2, make: (r, i) => tones.horn(r, i === 0 ? 0.13 : 0.42) },
  coin: { n: 4, make: (r) => metal.coin(r, 587.33) },
  chime: { n: 1, make: (r) => tones.chime(r) },
  creak: { n: 6, make: (r, i) => metal.creak(r, i / 5) },
  ay: voice('ay', 1),
  hmm: voice('hmm', 1),
  eh: voice('eh', 2),
  // Strain
  stretch: { n: 4, make: (r, i) => body.stretch(r, i / 3) },
  glass: { n: 4, make: (r, i) => body.glass(r, i) },
  rivet: { n: 4, make: (r) => metal.rivet(r) },
  panic: { n: 8, sr: VOICE_SR, make: (r, i) => phrase(r, SPEAKERS[SPEAKER_IDS[i]!], 1) },
  rattle: { n: 1, loop: true, make: (r) => metal.rattle(r) },
  sputter: { n: 1, loop: true, make: (r) => tones.kettle(r, 0) },
  kettle: { n: 1, loop: true, make: (r) => tones.kettle(r, 1) },
  scream: {
    n: 3, sr: VOICE_SR,
    make: (r, i) => together(r, ([['abi', 'teyze', 'cocuk'], ['usta', 'abla', 'nine'], ['genc', 'dede', 'abla']] as const)[i]!, REACTIONS.scream, 0.05),
  },
  // The burst
  bang: { n: 2, make: (r) => body.bang(r) },
  raspberry: { n: 4, make: (r, i) => body.raspberry(r, i / 3) },
  slide: { n: 2, make: (r) => tones.slideWhistle(r) },
  landing: { n: 6, make: (r) => body.landing(r) },
  grunt: voice('grunt', 2),
  hubcap: { n: 2, make: (r) => metal.hubcap(r) },
  many: { n: 1, sr: VOICE_SR, loop: true, make: (r, _, bank) => bed(r, phrases(bank, 'calm'), 7, 26, 1) },
  alarm: { n: 1, sr: VOICE_SR, loop: true, make: (r, _, bank) => bed(r, phrases(bank, 'panic'), 6, 18, 1.04) },
  // The garage
  ratchet: { n: 2, make: (r) => metal.ratchet(r) },
  clank: { n: 3, make: (r) => metal.clank(r) },
  tongue: { n: 3, make: (r) => tones.tongue(r) },
  no: voice('no', 1),
  brassShort: { n: 1, make: (r) => tones.brass(r, 0.16) },
  brassLong: { n: 1, make: (r) => tones.brass(r, 0.85) },
  dum: { n: 2, make: (r) => tones.drum(r, false) },
  tek: { n: 2, make: (r) => tones.drum(r, true) },
  lid: { n: 1, make: (r) => metal.lid(r) },
  hey: { n: 2, sr: VOICE_SR, make: (r, i) => together(r, i === 0 ? ['abi', 'teyze', 'cocuk', 'genc'] : ['usta', 'abla', 'nine', 'abi', 'cocuk'], REACTIONS.hey, 0.06) },
  brake: { n: 2, make: (r) => tones.brake(r) },
  // The special passengers
  giggle: voice('giggle', 1),
  scold: voice('scold', 1),
  sigh: voice('sigh', 1),
  snore: { n: 2, sr: VOICE_SR, make: (r, i) => snore(r, i) },
  hiccup: { n: 8, sr: VOICE_SR, make: (r, i) => hiccup(r, SPEAKERS[SPEAKER_IDS[i]!]) },
  meow: { n: 4, sr: VOICE_SR, make: (r, i) => meow(r, i < 2 ? 0 : 1) },
  // Stops with a mood
  ...MOOD_TAKES,
  // Act II
  ...DOUGH,
  // Act III
  ...PARCELS,
  // Act IV, and after it
  ...CITY,
  ...THE_END,
  // The stamp album, and Night Shift
  ...BOOKS,
} as const satisfies Record<string, Recipe>;

export type TakeName = keyof typeof RECIPES;
export const TAKE_NAMES = Object.keys(RECIPES) as TakeName[];
const recipe = (name: TakeName): Recipe => RECIPES[name];

/**
 * All takes, made once per visit. `prepare()` makes them a few milliseconds at a time; whatever is asked for earlier is made on
 * the spot, so nothing is ever silent. The same seed always gives the same takes.
 */
export class Bank {
  private readonly takes = new Map<string, Take>();
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly root: Rng;
  private readonly todo: Generator<void, void>;
  private made = 0;
  private readonly total: number;
  /** Time spent so far, in ms. */
  cost = 0;

  constructor(seed = 1) {
    this.root = new Rng(seed);
    this.total = TAKE_NAMES.reduce((sum, name) => sum + recipe(name).n, 0);
    this.todo = this.work();
  }

  count(name: TakeName): number {
    return recipe(name).n;
  }

  /** 0..1 */
  get progress(): number {
    return this.made / this.total;
  }

  /** Works for about `ms` milliseconds; one take is never cut, except the crowds. Returns true when everything is made. */
  prepare(ms = 4): boolean {
    const t0 = performance.now();
    let done = this.made >= this.total;
    while (!done && performance.now() - t0 < ms) done = this.todo.next().done === true;
    this.cost += performance.now() - t0;
    return done;
  }

  take(name: TakeName, i = 0): Take {
    const steps = this.make(name, i);
    for (;;) {
      const s = steps.next();
      if (s.done) return s.value;
    }
  }

  /** The same as something the browser can play. */
  buffer(name: TakeName, i = 0): AudioBuffer {
    const key = `${name}${i}`;
    let b = this.buffers.get(key);
    if (!b) {
      const t = this.take(name, i);
      b = new AudioBuffer({ length: t.channels[0]!.length, numberOfChannels: t.channels.length, sampleRate: t.sr });
      t.channels.forEach((c, k) => b!.copyToChannel(c, k));
      this.buffers.set(key, b);
    }
    return b;
  }

  private *work(): Generator<void, void> {
    for (const name of TAKE_NAMES) {
      for (let i = 0; i < recipe(name).n; i++) {
        yield* this.make(name, i);
        yield;
        if (typeof AudioBuffer !== 'undefined') this.buffer(name, i);
        yield;
      }
    }
  }

  private *make(name: TakeName, i: number): Generator<void, Take> {
    const key = `${name}${i}`;
    const have = this.takes.get(key);
    if (have) return have;
    const { sr = SR, make, loop } = recipe(name);
    const r = make(this.root.fork(key), i, this);
    const out = Array.isArray(r) || r instanceof Float32Array ? r : yield* r;
    yield;
    const channels = out instanceof Float32Array ? [out] : out;
    // Two seconds tell how loud a loop is.
    const heard = loop ? channels.map((c) => c.subarray(0, 2 * sr)) : channels;
    const gain = Math.min(dB(LEVEL - loudness(heard, sr).max), 0.97 / Math.max(...channels.map(peak)));
    for (const c of channels) {
      yield;
      for (let k = 0; k < c.length; k++) c[k]! *= gain;
    }
    const again = this.takes.get(key); // Asked for by someone else while this one was half made.
    if (again) return again;
    const take: Take = { channels, sr, duration: channels[0]!.length / sr };
    this.takes.set(key, take);
    this.made++;
    return take;
  }
}
