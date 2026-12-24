/**
 * People doing the noise of their broken car. It is funny when it is right: the beat is the beat of
 * the car, as far as a tongue can keep up, the pitch goes where the noise goes, and yet it is lips,
 * spit, falsetto and a pair of lungs that end too soon.
 *
 * A tongue manages seven or so beats a second. Whatever ticks faster than that, people do every second
 * time, or every third, and nobody has ever noticed. What growls, hums or whines beats faster still,
 * and there people do something better: they flutter as fast as it does, or sing its note.
 */
import { Rand, clamp, mix } from './core.ts';
import { habit } from './mouth-habits.ts';
import { Pen } from './mouth-score.ts';
import type { Score } from './mouth-score.ts';
import { consonant, vowel } from './mouth-sounds.ts';
import type { Consonant } from './mouth-sounds.ts';
import type { Vowel } from './mouth-shapes.ts';
import { onScale } from './mumble-melody.ts';
import type { Speaker } from './mumble.ts';
import { seedOf } from './mumble-words.ts';

export const KINDS = ['tick', 'knock', 'squeal', 'growl', 'hiss', 'hum', 'whine', 'clunk', 'rattle', 'scrape', 'pop', 'miss'] as const;
export type Kind = (typeof KINDS)[number];

/** The same fields as `Impression` in `src/sim/people/lines.ts`, which goes in here as it is. */
export interface Noise {
  kind: Kind;
  rhythm: 'even' | 'drifts' | 'steady' | 'gap' | 'once' | 'ragged';
  rate: number;
  loud: number;
  sure: number;
}

/** What somebody makes of it who is asked to do the noise. */
export interface Mimic extends Speaker {
  /** 0 hardly moves their lips and looks at the floor, 1 gives a performance. */
  show: number;
  /** How well they hit it: pitch, evenness, the shape of each beat. */
  care: number;
  /** Seconds one breath lasts when they blow with all their might. */
  wind: number;
  /** Swells and falls with a sea nobody else hears, 0 to 1. */
  waves?: number;
}

export interface Act {
  score: Score;
  /** Every beat, for head, hands and eyebrows. `stress` 0 where one is missing. */
  beats: { at: number; seconds: number; stress: number }[];
}

export interface Showing {
  /** Seconds, if it has to fit somewhere. Otherwise as long as it takes this person. */
  seconds?: number;
  /** They tread on a pedal that isn't there. */
  pedal?: boolean;
}

/** Beats a second of a tongue that knows how. */
const TONGUE = 7.6;

/** How often per second a mouth does something that happens `rate` times. */
export function cadence(rate: number, most: number): number {
  if (rate <= 0) return Math.min(3, most);
  // Before anybody drops every second beat, they hurry a little.
  return rate / Math.ceil(rate / (1.12 * most));
}

/** From here on nobody hears beats any more, but a flutter, and further up a note. */
const BLUR = 10;
/** So many balls run over a bruise while a bearing turns once, and so many beats of a hum are one turn of a wheel. */
const BALLS = 3.1;
const WHEEL = 5;

/** The same thing twice or half as fast, until lips or tongue can flutter along: `low` to twice that. */
function flutter(hz: number, low: number): number {
  return low * 2 ** ((((Math.log2(hz / low) % 1) + 1) % 1));
}

export function perform(noise: Noise, who: Mimic, id: number, showing: Showing = {}): Act {
  const stage = new Stage(noise, who, showing);
  stage.play();
  return { score: stage.pen.score(id, stage.pen.time + 0.12), beats: stage.beats };
}

/** One beat: when, how strong, and how long until the next may begin. */
interface Beat {
  at: number;
  force: number;
  room: number;
  /** 0 at the beginning of the act, 1 at its end. */
  along: number;
}

class Stage {
  readonly pen = new Pen();
  readonly beats: Act['beats'] = [];
  readonly #noise: Noise;
  readonly #who: Mimic;
  readonly #showing: Showing;
  readonly #rand: Rand;
  /** Pressure they put into it. */
  readonly #push: number;
  readonly #seconds: number;
  /** Highest note of their falsetto, in semitones above the voice. */
  readonly #top: number;
  #from = 0;

  constructor(noise: Noise, who: Mimic, showing: Showing) {
    this.#noise = noise;
    this.#who = who;
    this.#showing = showing;
    this.#rand = new Rand(seedOf(`${noise.kind}/${noise.rhythm}/${noise.rate.toFixed(1)}/${noise.loud.toFixed(1)}`, who.seed));
    for (let i = 0; i < 4; i++) this.#rand.white();
    this.#push = mix(0.5, 1.15, who.show) * mix(0.75, 1.3, noise.loud);
    const usual = mix(0.9, 3.1, who.show) * mix(0.85, 1.1, noise.sure) * mix(0.85, 1.65, clamp((who.wind - 3) / 5, 0, 1));
    this.#seconds = showing.seconds ?? Math.min(who.wind, noise.rhythm === 'once' ? 0.5 : usual);
    this.#top = 12 * Math.log2(mix(1080, 640, clamp((who.size - 14.7) / 2.6, 0, 1)) / who.pitch);
  }

  play(): void {
    const { pen } = this;
    const who = this.#who;
    const { kind, sure } = this.#noise;
    const long = kind === 'hiss' || kind === 'growl' || kind === 'hum' || kind === 'whine' || this.#noise.rhythm === 'steady';
    let t = 0.04;
    pen.moves(0, { voice: 1, apart: 0.02, lips: 3, gain: 1, round: 0, air: 0 }, 0.02);
    // Whoever performs fills the lungs first. Whoever isn't sure looks for it: "ııı…"
    if (who.show > 0.7 && this.#seconds > 1) t = habit(pen, 'gasp', t, who) + 0.03;
    else if (sure < 0.45 && who.show > 0.12) {
      vowel(pen, 'ı', t, { reach: 0.8 });
      pen.moves(t, { air: 0.55, pitch: 0 }, 0.05);
      pen.move(t + 0.12, 'pitch', -1, 0.2);
      pen.move(t + 0.26, 'air', 0, 0.06);
      t += 0.42;
    }
    // Breath grows with the square of the push, so whoever is shy is quiet enough with it already.
    const shy = kind === 'tick' || kind === 'growl' || kind === 'hiss' || kind === 'scrape' ? 0.95 : 0.45;
    pen.moves(t, { voice: 1, apart: 0.02, gain: PUSH[kind] * mix(shy, 1.15, who.show) }, 0.03);
    this.#from = t;
    const end = ACTS[kind](this, t);
    // Nobody comes off a long note without having to breathe.
    if (long && this.#seconds > 0.55 * who.wind) {
      pen.moves(end + 0.05, { apart: 0.95, voice: 0, lips: 3, tip: 3, back: 3, vowel: 8, rough: 0, creak: 0, nose: 0 }, 0.06);
      pen.move(end + 0.1, 'air', -0.85, 0.07);
      pen.move(end + 0.36, 'air', 0, 0.08);
      pen.time = end + 0.5;
    } else if (who.show < 0.3 && sure < 0.75) {
      // Small, and sorry about it.
      pen.time = habit(pen, 'smack', end + 0.12, who);
    } else pen.time = end + 0.1;
    pen.moves(pen.time - 0.04, { air: 0, voice: 0, rough: 0, creak: 0, press: 0, pitch: 0, round: 0, nose: 0, jaw: 1, teeth: 1, lips: 3, tip: 3, back: 3, flapLips: 0, flapTip: 0, flapBack: 0, flapRate: 26, gain: 1 }, 0.06);
  }

  get from(): number { return this.#from; }
  get noise(): Noise { return this.#noise; }
  get who(): Mimic { return this.#who; }
  get push(): number { return this.#push; }
  get seconds(): number { return this.#seconds; }
  get top(): number { return this.#top; }
  get rand(): Rand { return this.#rand; }

  /** Small mouths for shy people, wide ones for those who enjoy it. */
  get reach(): number { return mix(0.7, 1.15, this.#who.show); }

  /** The pedal, 0 to 1, at a moment of the act: down, and slowly up again. */
  revs(at: number): number {
    if (this.#showing.pedal !== true) return 0;
    const x = clamp((at - this.#from) / this.#seconds, 0, 1);
    const down = clamp((x - 0.3) / 0.22, 0, 1);
    const up = clamp((x - 0.58) / 0.36, 0, 1);
    return down * down * (3 - 2 * down) * (1 - up * up * (3 - 2 * up));
  }

  /** A pitch the way this person hits it: near it, on the note, or read off. */
  note(semitones: number): number {
    const { tune, care } = this.#who;
    const off = (1 - care) * 2.2 * this.#rand.white();
    if (tune === 'sings') return onScale(semitones);
    if (tune === 'reads') return semitones * 0.45;
    return semitones + off;
  }

  /** The note of the car itself, in the octave next to `wish`. People hit that without thinking about it. */
  tuned(hz: number, wish: number): number {
    if (hz < 2 * BLUR) return this.note(wish);
    const there = 12 * Math.log2(hz / this.#who.pitch);
    const near = there + 12 * Math.round((wish - there) / 12);
    return (near > this.#top - 1 ? near - 12 : near) + (1 - this.#who.care) * 1.5 * this.#rand.white();
  }

  move(...args: Parameters<Pen['move']>): void { this.pen.move(...args); }

  /** Lungs over a long note: full at once, holding, and then there is nothing left. */
  breathe(at: number, seconds: number, strength = 1): void {
    const { pen } = this;
    const push = this.#push * strength;
    pen.move(at, 'air', push * 1.05, 0.05);
    const empty = seconds / this.#who.wind;
    for (let x = 0.15; x * seconds < seconds - 0.18; x += 0.12) {
      // Half a breath costs nothing. The last quarter shakes.
      const left = 1 - 0.45 * clamp((x * empty - 0.45) / 0.55, 0, 1) ** 1.5;
      const shaky = 0.1 * clamp(x * empty * 1.6 - 0.8, 0, 1) * this.#rand.white();
      pen.move(at + x * seconds, 'air', push * (left + shaky) * this.sea(at + x * seconds), 0.12);
    }
    if (empty > 0.6) pen.move(at + 0.7 * seconds, 'apart', 0.2 * empty, 0.3 * seconds);
  }

  /** One wave in about two and a half seconds. */
  sea(at: number): number {
    return 1 + 0.35 * (this.#who.waves ?? 0) * Math.sin(2 * Math.PI * 0.4 * at);
  }

  /** All beats of the act, in the rhythm of the car. */
  each(most: number, draw: (beat: Beat) => void): number {
    const { rhythm, rate } = this.#noise;
    const { care, tune } = this.#who;
    const rand = this.#rand;
    const pace = cadence(rate, most * mix(0.8, 1, care));
    if (rhythm === 'once') {
      draw({ at: this.#from, force: 1, room: 0.4, along: 0 });
      this.beats.push({ at: this.#from, seconds: 0.2, stress: 1 });
      return this.#from + 0.3;
    }
    const end = this.#from + this.#seconds;
    let t = this.#from;
    // Nobody stops in the middle of a group.
    for (let k = 0; t < end - 0.4 / pace || (rhythm === 'gap' && k % 4 !== 0); k++) {
      const along = clamp((t - this.#from) / this.#seconds, 0, 1);
      const drift = rhythm === 'drifts' ? 1 + 0.08 * Math.sin(2 * Math.PI * (0.45 * (t - this.#from) + 0.1)) : 1;
      const ragged = rhythm === 'ragged' ? 0.6 + 1.1 * rand.unit() : 1;
      const human = 1 + (tune === 'reads' ? 0.004 : mix(0.07, 0.015, care)) * rand.bell();
      const room = clamp((ragged * human) / (pace * drift * (1 + 1.1 * this.revs(t))), 1 / (most * 1.25), 1.5);
      const missing = rhythm === 'gap' && k % 4 === 2;
      const first = k === 0 ? 1.12 : rhythm === 'gap' ? (k % 4 === 3 ? 1.15 : 0.95) : 1 + 0.08 * rand.white();
      if (missing) this.beats.push({ at: t, seconds: room, stress: 0 });
      else {
        const force = first * (rhythm === 'ragged' ? 0.65 + 0.5 * rand.unit() : 1) * this.sea(t);
        draw({ at: t, force, room, along });
        this.beats.push({ at: t, seconds: Math.min(room, 0.15), stress: clamp(0.4 + 0.5 * force, 0, 1) });
      }
      t += room;
    }
    return t;
  }

  /** Ends the vowel of a beat: tongue or lips shut again at `at`, with a little air left. `free` seconds until the next. */
  shut(at: number, part: 'lips' | 'tip' | 'back', where: number, loose: number, free = 0): void {
    const { pen } = this;
    if (part === 'back') pen.move(at - 0.02, 'backAt', where, 0.02);
    if (part === 'tip') pen.move(at - 0.02, 'tipAt', where, 0.02);
    pen.move(at, part, -0.25, 0.022);
    pen.move(at + 0.015, 'air', this.#push * loose, 0.03);
    // The folds come apart as for any k or t, or the voice would hum on between the beats.
    pen.move(at + 0.01, 'apart', 0.5, 0.03);
    if (free > 0.2) pen.move(at + 0.07, 'air', 0, 0.03);
  }

  /** Brrp brrp brrp: three beats of the lips and a hole, as fast as the engine does it. */
  limp(from: number): number {
    const { pen } = this;
    const { show, care } = this.#who;
    const push = this.#push;
    const turn = cadence(this.#noise.rate > 0 ? this.#noise.rate : 1.6, TONGUE);
    pen.moves(from - 0.06, { press: 0.5, round: -0.1, teeth: 0.5, voice: 1, apart: 0.16, lips: -0.25 }, 0.03);
    vowel(pen, 'e', from - 0.06, { reach: this.reach });
    pen.move(from - 0.04, 'air', push * 1.35, 0.03);
    let t = from;
    while (t < from + this.#seconds) {
      const revs = this.revs(t);
      const room = (1 / turn / (1 + 0.7 * revs)) * (1 + mix(0.04, 0.012, care) * this.#rand.bell());
      for (let k = 0; k < 3; k++) {
        const at = t + (k * room) / 4;
        pen.move(at, 'lips', 1.6, 0.01);
        pen.move(at + 0.55 * (room / 4), 'lips', k === 2 ? 0.1 : 0.2, 0.01);
        pen.move(at, 'pitch', this.note((k === 0 ? -4 : -7) + 6 * revs), 0.03);
      }
      // The other three don't stop while the fourth is out.
      pen.moves(t + 0.7 * room, { air: push * 0.55, lips: 0.7 }, 0.015);
      pen.move(t + 0.9 * room, 'air', push * (1.25 + 0.2 * show), 0.02);
      this.beats.push({ at: t, seconds: 0.7 * room, stress: 0.8 }, { at: t + 0.75 * room, seconds: 0.25 * room, stress: 0 });
      t += room;
    }
    pen.move(t - 0.04, 'air', 0, 0.06);
    return t;
  }

  hit(letter: Consonant, at: number, beside: Vowel, quick: number): number {
    return consonant(this.pen, letter, at, beside, { slow: quick, crisp: mix(0.85, 1.15, this.#who.care) });
  }
}

/** Mouths can't do everything equally loud. People turn towards you for the quiet ones. */
const PUSH: Readonly<Record<Kind, number>> = {
  tick: 0.6, knock: 2, squeal: 0.55, growl: 7, hiss: 1.8, hum: 2, whine: 1.4, clunk: 0.75, rattle: 1, scrape: 8, pop: 1.15, miss: 1.1,
};

type Play = (stage: Stage, from: number) => number;

const ACTS: Readonly<Record<Kind, Play>> = {
  /** Tık. Tongue tip and hardly any voice behind it, lips drawn back: small, dry, up in the front teeth. */
  tick(stage) {
    const { pen, who, push } = stage;
    // Precise and shy people don't even use their voice for it. A tongue is enough.
    const dry = who.show < 0.3 && who.care > 0.85;
    pen.moves(0, { round: -0.5, jaw: mix(0.45, 0.65, who.show), press: 0.5 }, 0.04);
    if (dry) pen.move(stage.from, 'gain', 1.3);
    return stage.each(TONGUE, ({ at, force, room }) => {
      const open = Math.min(0.036, room * 0.3);
      pen.moves(at - 0.045, { tip: -0.3, tipAt: 0.9, apart: 0.55 }, 0.025);
      vowel(pen, 'ı', at - 0.05, { reach: stage.reach, slow: 0.4 });
      pen.move(at - 0.03, 'air', dry ? 0 : push * 1.15 * force, 0.02);
      pen.move(at, 'tip', 3, 0.02);
      pen.move(at, 'back', 3, 0.02);
      // The snap of the tongue itself, on top of the breath.
      pen.move(at, 'popAt', 0.87);
      pen.move(at, 'pop', dry ? 1.3 * force : 0.6 * force * mix(0.5, 1, who.care) * mix(0.6, 1, who.show));
      pen.move(at, 'pitch', stage.note(5 + 6 * stage.revs(at)), 0.02);
      // Half whispered. A valve has no voice.
      pen.move(at + 0.008, 'apart', dry ? 0.12 : 0.55, 0.022);
      if (!dry) stage.shut(at + open, 'back', 0.72, 0.35, room - open);
    });
  },

  /** Tok, nearly a tuk. The same with the whole head: rounded lips, a low voice, something hollow behind it. */
  knock(stage) {
    const { pen, who, push } = stage;
    pen.moves(0, { round: 0.65, press: 0.25 }, 0.04);
    return stage.each(TONGUE, ({ at, force, room }) => {
      const open = Math.min(0.045, room * 0.42);
      pen.moves(at - 0.05, { tip: -0.25, tipAt: 0.88, apart: 0.3 }, 0.028);
      vowel(pen, 'u', at - 0.06, { reach: stage.reach * 1.05, slow: 0.4 });
      pen.move(at - 0.03, 'air', push * 1.7 * force, 0.02);
      pen.move(at, 'tip', 3, 0.02);
      pen.move(at, 'back', 3, 0.02);
      // Deep in the throat. Further in front it would be a tongue and not a crankshaft.
      pen.move(at, 'popAt', 0.5);
      pen.move(at, 'pop', 0.8 * force * mix(0.5, 1, who.show));
      pen.move(at, 'pitch', stage.note(-1 + 4 * stage.revs(at)), 0.02);
      pen.move(at + 0.02, 'pitch', stage.note(-10 + 4 * stage.revs(at)), 0.07);
      pen.move(at + 0.004, 'apart', 0.2, 0.018);
      pen.move(at + 0.02, 'air', push * 0.4 * force, 0.04);
      stage.shut(at + open, 'back', 0.6, 0.3, room - open);
    });
  },

  /** Cıyk. All the way up into the falsetto, squeezed through a grin, and bitten off. */
  squeal(stage, from) {
    const { pen, who, push, noise, rand } = stage;
    const top = Math.min(stage.top, mix(stage.top - 9, stage.top, who.show) + 1.5);
    // Falsetto is thin: loose folds, hardly more than their lowest tone. So is a belt.
    pen.moves(0, { round: -0.8, press: -0.65, backAt: 0.77 }, 0.04);
    if (noise.rhythm === 'steady') {
      // One belt, one breath: it bends upwards, wavers where the pulley isn't round, and gives out.
      const end = from + stage.seconds;
      stage.hit('c', from, 'ı', 0.6);
      vowel(pen, 'i', from + 0.05, { reach: 1.05, slow: 1.2 });
      pen.move(from + 0.06, 'pitch', stage.note(top - 9), 0.03);
      stage.breathe(from, stage.seconds, 1.05);
      for (let t = 0.12; t < stage.seconds; t += 0.085) {
        const x = t / stage.seconds;
        const bend = top - 4 + 4 * Math.min(1, x * 3) - 3.5 * Math.max(0, x - 0.75) * 4 * 0.5 + 3 * stage.revs(from + t);
        pen.move(from + t, 'pitch', bend + (0.5 + 1.1 * (1 - who.care)) * rand.white() + 0.5 * Math.sin(2 * Math.PI * 3.1 * t), 0.07);
        pen.move(from + t, 'back', 0.5 + 0.12 * rand.white(), 0.06);
        // Now and then the voice breaks. That is the belt.
        if (rand.unit() < 0.14) pen.move(from + t, 'rough', 0.6, 0.02), pen.move(from + t + 0.06, 'rough', 0.08, 0.04);
      }
      stage.shut(end, 'back', 0.74, 0);
      stage.beats.push({ at: from, seconds: stage.seconds, stress: 1 });
      return end + 0.04;
    }
    // One that slips badly doesn't stop between two rounds, it only dips a little. Then so do they.
    const joined = noise.loud > 0.5 && noise.rhythm !== 'once' && noise.rate > 2;
    const over = stage.each(5.2, ({ at, force, room, along }) => {
      if (joined && at > from) {
        const peak = stage.note(top - rand.unit() - 2 * along + 2 * stage.revs(at));
        pen.moves(at - 0.03, { pitch: peak - 3.5, air: push * 0.65 * force }, 0.03);
        pen.move(at + 0.02, 'pitch', peak, 0.35 * room);
        pen.move(at + 0.02, 'air', push * 1.1 * force, 0.04);
        return;
      }
      // The mouth has to be shut and full again before the next one.
      const long = Math.max(0.06, Math.min(room * 0.72, room - 0.1, mix(0.13, 0.26, who.show)));
      const peak = stage.note(top - 1.5 * rand.unit() - 2 * along + 2 * stage.revs(at));
      const open = stage.hit('c', at - 0.035, 'ı', clamp(room * 2.2, 0.35, 0.8));
      vowel(pen, 'ı', at - 0.03, { reach: 1, slow: 0.5 });
      pen.move(at - 0.03, 'air', push * 1.1 * force, 0.025);
      pen.move(at - 0.03, 'apart', 0.03, 0.025);
      pen.move(at - 0.02, 'pitch', peak - 10, 0.02);
      pen.move(open - 0.005, 'pitch', peak, Math.max(0.035, long * 0.55));
      vowel(pen, 'i', open + long * 0.25, { reach: joined ? 0.45 : 1.1, slow: 0.6 });
      if (joined) {
        // Halfway up the voice meets the mouth, and would shout.
        pen.move(at - 0.03, 'air', push * 0.7 * force, 0.025);
        pen.move(open + 0.05, 'air', push * 1.1 * force, 0.05);
        return;
      }
      pen.move(open + long * 0.35, 'back', 0.48, 0.05);
      if (who.care < 0.95) pen.move(open + long * 0.8, 'pitch', peak - 2.5, 0.04);
      stage.shut(open + long, 'back', 0.74, 0.3, room - long);
      pen.move(Math.max(open + long + 0.02, at + room - 0.05), 'back', 3, 0.02);
    });
    if (joined) stage.shut(over - 0.03, 'back', 0.74, 0.1);
    return over + 0.02;
  },

  /** Hırr. A dog with a dry bearing. The tongue flutters once per turn of the shaft, and the breath has rust in it. */
  growl(stage, from) {
    const { pen, who, noise, rand } = stage;
    const end = from + stage.seconds;
    const uvula = who.size > 16.6 && who.care < 0.75;
    const turning = noise.rate > BLUR ? Math.min(30, flutter(noise.rate / BALLS, 18)) : 24;
    pen.moves(from - 0.03, { apart: 0.5, rough: 0.5, press: 0.9, round: 0.4, lips: 3, teeth: 0.2, flapRate: turning }, 0.03);
    vowel(pen, 'e', from - 0.03, { reach: stage.reach });
    // Half of it is made further back, where the breath scrapes along the palate.
    if (uvula) pen.moves(from - 0.02, { back: 0.5, backAt: 0.6, flapBack: 0.85 }, 0.02);
    else pen.moves(from - 0.02, { back: 0.34, backAt: 0.66, tip: 1, tipAt: 0.87, flapTip: 0.9 }, 0.02);
    stage.breathe(from, stage.seconds, 1.12);
    // With all the breath and the whole voice at once it would be a bark.
    pen.move(from, 'air', 0.8 * stage.push, 0.08);
    pen.move(from, 'voice', 0.5, 0.01);
    pen.move(from + 0.05, 'apart', 0.58, 0.05);
    pen.move(from + 0.05, 'rough', mix(0.55, 0.95, who.show), 0.08);
    const swell = noise.rhythm !== 'steady' && noise.rate > 0 && noise.rate <= BLUR ? cadence(noise.rate, 5) : 0;
    for (let t = 0.05; t < stage.seconds; t += 0.07) {
      const x = t / stage.seconds;
      const revs = stage.revs(from + t);
      const climb = 3.5 * x * who.show + 9 * revs;
      const wave = swell > 0 ? Math.sin(2 * Math.PI * swell * t) : 0;
      pen.move(from + t, 'pitch', stage.note(-4 + climb + 0.8 * wave) + 0.4 * rand.white(), 0.09);
      pen.move(from + t, 'flapRate', turning + 1.3 * climb + 1.5 * rand.white(), 0.06);
      // There is more breath than voice in it, so the place where it scrapes has to climb as well.
      if (revs > 0) pen.move(from + t, 'backAt', (uvula ? 0.6 : 0.66) + 0.16 * revs, 0.06);
      if (swell > 0) pen.move(from + t, 'lips', 1.1 + 0.65 * wave, 0.07);
    }
    if (swell > 0) for (let k = 0; k / swell < stage.seconds; k++) stage.beats.push({ at: from + (k + 0.25) / swell, seconds: 0.5 / swell, stress: 0.6 });
    else stage.beats.push({ at: from, seconds: stage.seconds, stress: 0.7 });
    pen.move(end - 0.04, 'air', 0, 0.09);
    return end + 0.04;
  },

  /** Tfss. Nothing but teeth and lips, and in the end nothing but spit. */
  hiss(stage, from) {
    const { pen, who, rand } = stage;
    const end = from + stage.seconds;
    // Not everybody has the teeth for an s.
    const sharp = who.care > 0.45;
    // Steam is wider than any s. So the lower lip is up at the teeth from the start and blows along.
    pen.moves(from - 0.06, { tip: -0.3, tipAt: 0.9, lips: 0.5, flapLips: 0.5, flapRate: 30, apart: 0.75, voice: 0, jaw: 0.25, round: sharp ? 0.1 : 0.3, teeth: sharp ? 0.8 : 0.7, press: 0 }, 0.03);
    vowel(pen, 'ı', from - 0.05, { reach: 0.8 });
    stage.breathe(from - 0.03, stage.seconds, 1.75);
    pen.moves(from, { tip: 0.6, tipAt: sharp ? 0.87 : 0.84, voice: 0, apart: 0.9 }, 0.015);
    for (let t = 0.1; t < stage.seconds; t += 0.06) {
      const x = t / stage.seconds;
      const revs = stage.revs(from + t);
      pen.move(from + t, 'tip', 0.62 * (1 - 0.1 * revs) + 0.04 * rand.white(), 0.03);
      // It comes in gusts, as out of a split hose. Never wider than the gap at the teeth, or that would whistle.
      pen.move(from + t, 'lips', 0.46 + 0.08 * rand.white(), 0.05);
      // Spit collects behind the teeth and bubbles, more towards the end.
      if (rand.unit() < 0.1 + 0.3 * x * x) pen.move(from + t, 'flapTip', 0.1 + 0.2 * rand.unit(), 0.015), pen.move(from + t + 0.05, 'flapTip', 0, 0.03);
      pen.move(from + t, 'flapRate', 30 + 14 * rand.white(), 0.04);
    }
    stage.beats.push({ at: from, seconds: stage.seconds, stress: 0.8 });
    pen.move(end - 0.12, 'air', 0, 0.14);
    return end + 0.05;
  },

  /** Vuuu. A wheel: chest, round lips that buzz along, and something that comes by once a turn. */
  hum(stage, from) {
    const { pen, who, noise, rand } = stage;
    const end = from + stage.seconds;
    const rolls = noise.rate > BLUR;
    const turn = cadence(noise.rate <= 0 ? 2.4 : rolls ? noise.rate / WHEEL : noise.rate, 5.5);
    pen.moves(from - 0.03, { round: 0.6, press: -0.15, lips: 0.42, teeth: 0.3, apart: 0.12, rough: 0.35, flapLips: 0.7, flapRate: rolls ? flutter(noise.rate, 14) : 21 }, 0.04);
    vowel(pen, 'u', from - 0.05, { reach: stage.reach });
    stage.breathe(from, stage.seconds, 0.95);
    let phase = 0;
    for (let t = 0.04; t < stage.seconds; t += 0.04) {
      const revs = stage.revs(from + t);
      phase += 0.04 * turn * (1 + 0.8 * revs) * (noise.rhythm === 'ragged' ? 0.6 + 0.8 * rand.unit() : noise.rhythm === 'drifts' ? 1 + 0.08 * Math.sin(2.6 * t) : 1);
      const wave = Math.sin(2 * Math.PI * phase);
      const x = t / stage.seconds;
      pen.move(from + t, 'pitch', stage.note(-1 + 2.5 * x * who.show + 7 * revs) + 0.8 * wave, 0.09);
      pen.move(from + t, 'lips', 0.4 + 0.22 * wave, 0.04);
      if (Math.floor(phase) > Math.floor(phase - 0.04 * turn)) stage.beats.push({ at: from + t, seconds: 0.4 / turn, stress: 0.55 });
    }
    pen.move(end - 0.1, 'air', 0, 0.14);
    return end + 0.05;
  },

  /** Vınn. A gearbox lives in the nose. Whoever has an ear sings its very note, some octaves away. */
  whine(stage, from) {
    const { pen, who, noise, rand } = stage;
    const end = from + stage.seconds;
    const high = stage.tuned(noise.rate, Math.min(stage.top - 3, mix(5, 11, who.show)));
    pen.moves(from - 0.03, { round: -0.2, press: -0.2, lips: 0.4, teeth: 0.3, apart: 0.02, nose: 0.5 }, 0.04);
    vowel(pen, 'i', from - 0.04, { reach: 0.9 });
    stage.breathe(from, stage.seconds, 0.95);
    pen.move(from, 'air', 0.6 * stage.push, 0.05);
    pen.move(from, 'pitch', high - 5, 0.02);
    pen.move(from + 0.05, 'lips', 3, 0.05);
    // Closed in front, so all of it has to go through the nose.
    pen.moves(from + 0.05, { tip: -0.15, tipAt: 0.88, jaw: 0.5, nose: 1 }, 0.06);
    for (let t = 0.05; t < stage.seconds; t += 0.08) {
      const x = t / stage.seconds;
      const revs = stage.revs(from + t);
      pen.move(from + t, 'pitch', high - 4 * Math.exp(-t / 0.08) - 2 * Math.max(0, x - 0.85) * 5 + 6 * revs + 0.35 * rand.white(), 0.08);
    }
    stage.beats.push({ at: from, seconds: stage.seconds, stress: 0.7 });
    pen.move(end - 0.1, 'air', 0, 0.14);
    return end + 0.05;
  },

  /** Tak! Once, with everything there is, and then a look. */
  clunk(stage) {
    const { pen, who, push } = stage;
    pen.moves(0, { press: 0.3, round: 0.25 }, 0.04);
    return stage.each(4.5, ({ at, force, room }) => {
      const open = Math.min(0.085, room * 0.45);
      pen.moves(at - 0.075, { tip: -0.35, tipAt: 0.9, apart: 0.5, jaw: 0.6 }, 0.03);
      vowel(pen, 'a', at - 0.05, { reach: stage.reach * 1.12, slow: 0.5 });
      pen.move(at - 0.06, 'air', push * 1.7 * force, 0.03);
      pen.moves(at, { tip: 3, back: 3 }, 0.016);
      pen.move(at, 'jaw', mix(0.9, 1.35, who.show), 0.04);
      pen.move(at, 'popAt', 0.8);
      pen.move(at, 'pop', 1.1 * force * mix(0.5, 1, who.show));
      // Something heavy lands: down at once, and what is left of it dies away.
      pen.move(at, 'pitch', stage.note(1), 0.015);
      pen.move(at + 0.015, 'pitch', stage.note(-8), 0.07);
      pen.move(at + 0.012, 'apart', 0.02, 0.02);
      pen.move(at + 0.02, 'air', push * 0.7 * force, 0.07);
      stage.shut(at + open, 'back', 0.64, 1.1);
      // And the k is let go: that is the exclamation mark.
      pen.move(at + open + 0.03, 'apart', 0.75, 0.03);
      pen.move(at + open + 0.065, 'back', 3, 0.016);
      pen.move(at + open + 0.09, 'air', 0, 0.05);
    });
  },

  /** Zangır zıngır. Something loose in the boot: the jaw hangs and is shaken. */
  rattle(stage, from) {
    const { pen, who, push, noise, rand } = stage;
    const words: readonly (readonly [Consonant, Vowel, Consonant])[] = [['z', 'a', 'n'], ['g', 'ı', 'r'], ['z', 'ı', 'n'], ['g', 'ı', 'r']];
    const beat = noise.rhythm === 'steady' ? 6.6 : Math.max(4.6, cadence(noise.rate, 8.2));
    const end = from + Math.max(4 / beat, stage.seconds);
    pen.moves(0, { press: 0.8, rough: 0.25, round: -0.4 }, 0.05);
    let t = from;
    for (let k = 0; t < end || k % 2 === 1; k++) {
      const [a, v, b] = words[k % 4]!;
      const force = (k % 2 === 0 ? 1.12 : 0.92) * (1 + 0.12 * rand.white());
      const room = (1 / beat) * (1 + mix(0.24, 0.1, who.care) * rand.bell()) / (1 + 0.6 * stage.revs(t));
      pen.move(t, 'air', push * force, 0.03);
      pen.move(t, 'pitch', stage.note((k % 2 === 0 ? 2.5 : -1) + 5 * stage.revs(t)) + 1.4 * rand.white(), 0.05);
      const open = stage.hit(a, t, v, 0.45);
      vowel(pen, v, t + 0.01, { reach: stage.reach * 0.9, slow: 0.4 });
      // The cheeks join in.
      for (let j = 0; j < 3; j++) pen.move(open + j * 0.018, 'jaw', j % 2 === 0 ? 0.65 : 1.15, 0.015);
      stage.hit(b, Math.max(open + 0.035, t + room - 0.05), v, 0.4);
      stage.beats.push({ at: t, seconds: room * 0.6, stress: k % 2 === 0 ? 0.8 : 0.45 });
      t += room;
    }
    pen.move(t - 0.03, 'air', 0, 0.07);
    return t + 0.04;
  },

  /** Gıırç. A door in the throat, opened slowly. */
  scrape(stage, from) {
    const { pen, who, push, rand, noise } = stage;
    const one = (at: number, seconds: number, force: number): number => {
      stage.hit('g', at - 0.05, 'ı', 0.7);
      vowel(pen, 'ı', at - 0.03, { reach: stage.reach, slow: 0.7 });
      pen.moves(at - 0.02, { press: 0.8, creak: 0.85, rough: 0.55, round: -0.3 }, 0.03);
      pen.move(at - 0.03, 'air', push * 1.2 * force, 0.03);
      pen.move(at, 'pitch', stage.note(-7), 0.03);
      // The back of the tongue rubs along the palate, so breath scrapes beside the voice.
      pen.moves(at + 0.02, { back: 0.34, backAt: 0.6, apart: 0.16 }, 0.05);
      pen.move(at + 0.05, 'backAt', 0.76, seconds);
      for (let t = 0.03; t < seconds; t += 0.05) {
        const x = t / seconds;
        pen.move(at + t, 'pitch', -7 + 15 * x ** 1.4 * mix(0.6, 1, who.show) + 1.8 * rand.white(), 0.05);
        pen.move(at + t, 'creak', 0.85 - 0.75 * x, 0.05);
        pen.move(at + t, 'back', 0.34 + 0.07 * rand.white(), 0.03);
      }
      pen.move(at + seconds - 0.03, 'back', 3, 0.04);
      const done = stage.hit('r', at + seconds - 0.03, 'ı', 0.5);
      const over = stage.hit('ç', done, 'ı', 0.6);
      pen.move(over - 0.01, 'air', 0, 0.05);
      stage.beats.push({ at, seconds, stress: 0.9 });
      return over + 0.02;
    };
    if (noise.rhythm === 'steady' || noise.rhythm === 'once') return one(from + 0.04, clamp(stage.seconds * 0.8, 0.3, 1.2), 1);
    // A door has time. A fan that rubs has none: short strokes, all palate and grit.
    if (noise.rate > 3) {
      // The tip of the tongue is up as for an ş, or it would spray like steam.
      pen.moves(from, { voice: 0.2, press: 0.6, creak: 0.35, rough: 0.8, round: 0.55, back: 0.34, backAt: 0.62, tip: 0.9, tipAt: 0.9, apart: 0.55 }, 0.01);
      vowel(pen, 'ı', from - 0.05, { reach: stage.reach });
      return stage.each(6.6, ({ at, force, room }) => {
        pen.move(at - 0.03, 'backAt', 0.62, 0.03);
        pen.move(at - 0.03, 'air', push * 1.35 * force, 0.07);
        pen.move(at - 0.02, 'pitch', stage.note(-5 + 5 * stage.revs(at)), 0.02);
        pen.move(at + 0.01, 'pitch', stage.note(-1 + 5 * stage.revs(at)), 0.6 * room);
        pen.move(at + 0.02, 'backAt', 0.68, 0.6 * room);
        pen.move(at + 0.45 * room, 'air', push * 0.15, 0.05);
      });
    }
    const pace = cadence(noise.rate, 2.6);
    let t = from + 0.04;
    const end = from + stage.seconds;
    do {
      const room = (1 / pace) * (noise.rhythm === 'ragged' ? 0.7 + 0.7 * rand.unit() : 1);
      const over = one(t, clamp(room * 0.55, 0.12, 0.7), 1 + 0.1 * rand.white());
      t = Math.max(over + 0.05, t + room);
    } while (t < end - 0.3);
    return t;
  },

  /** Pat. Cheeks full, lips tight, and let go: more breath than voice, and all of it at once. */
  pop(stage) {
    const { pen, who, push } = stage;
    pen.moves(0, { press: 0, teeth: 0.7 }, 0.04);
    return stage.each(5.4, ({ at, force, room }) => {
      const open = Math.min(0.1, room * 0.45);
      pen.moves(at - 0.09, { lips: -0.45, round: 0.55, apart: 0.65, jaw: 0.8 }, 0.035);
      vowel(pen, 'o', at - 0.07, { reach: stage.reach, slow: 0.5 });
      pen.move(at - 0.08, 'air', push * 1.9 * force, 0.04);
      pen.move(at, 'lips', 3, 0.012);
      pen.move(at, 'popAt', 0.97);
      pen.move(at, 'pop', 1.3 * force * mix(0.4, 1, who.show));
      pen.move(at, 'pitch', stage.note(-3), 0.01);
      pen.move(at + 0.01, 'pitch', stage.note(-11), 0.07);
      pen.move(at - 0.01, 'apart', 0.3, 0.02);
      // What was in the cheeks is gone in a moment. The rest is only wind.
      pen.move(at + 0.012, 'air', push * 0.5 * force, 0.07);
      pen.move(at + 0.03, 'apart', 0.6, 0.06);
      stage.shut(at + open, 'tip', 0.9, 0.1, room - open);
      pen.move(at + open + 0.05, 'tip', 3, 0.03);
    });
  },

  /**
   * Pe pe … pe. An engine on three legs. Whoever knows how flutters the lips as fast as it fires, and
   * leaves the hole; the others spell it out, much too slowly, and nod where nothing comes.
   */
  miss(stage, from) {
    const { pen, who, push, noise, rand } = stage;
    const four = noise.rhythm === 'gap';
    if (four && who.care > 0.85 && who.show > 0.45) return stage.limp(from);
    const beat = cadence(4 * (noise.rate > 0 ? noise.rate : 1.6), 6.8);
    pen.moves(0, { press: 0.1, round: 0.45, teeth: 0.4, voice: 1 }, 0.04);
    const end = from + Math.max(8 / beat, stage.seconds);
    let t = from;
    for (let k = 0; t < end || k % 4 !== 0; k++) {
      const revs = stage.revs(t);
      const room = (1 / beat / (1 + 0.7 * revs)) * (1 + mix(0.06, 0.015, who.care) * rand.bell()) * (four ? 1 : 0.6 + 0.9 * rand.unit());
      const missing = four ? k % 4 === 2 : rand.unit() < 0.22;
      if (missing) {
        // The lips stay shut and the body falls into the hole.
        pen.move(t - 0.01, 'lips', -0.3, 0.02);
        pen.move(t - 0.01, 'air', 0.12, 0.03);
        stage.beats.push({ at: t, seconds: room, stress: 0 });
      } else {
        const force = k % 4 === 3 ? 1.2 : 1;
        vowel(pen, 'e', t - 0.03, { reach: stage.reach, slow: 0.4 });
        pen.move(t - 0.05, 'lips', -0.3, 0.022);
        pen.move(t - 0.05, 'apart', 0.4, 0.02);
        pen.move(t - 0.04, 'air', push * 1.35 * force, 0.025);
        pen.move(t, 'lips', 2, 0.016);
        pen.move(t, 'pitch', stage.note(-5 + 6 * revs), 0.02);
        pen.move(t + 0.03, 'pitch', stage.note(-8 + 6 * revs), 0.06);
        pen.move(t + 0.012, 'apart', 0.03, 0.02);
        stage.shut(t + Math.min(0.06, room * 0.45), 'tip', 0.9, 0.3, room * 0.55);
        pen.move(t + room - 0.05, 'tip', 3, 0.03);
        stage.beats.push({ at: t, seconds: room * 0.5, stress: k % 4 === 3 ? 0.9 : 0.55 });
      }
      t += room;
    }
    pen.move(t - 0.04, 'air', 0, 0.06);
    return t;
  },
};
