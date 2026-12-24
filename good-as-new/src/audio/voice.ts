/**
 * Everybody in the street has one of these. Give it a line and it mumbles, give it an impression
 * and it does the noise, and at any moment it can say what the mouth looks like:
 *
 *   const fikret = new Speaker(sound, voices.fikret, { at: hisMouthInTheWorld });
 *   const line = fikret.say("I've had passengers push.", { mood: 'cross' });
 *   line.seconds                               // how long the bubble has to stay
 *   line.beats                                 // when the hands and the head move
 *   fikret.noise(impression)                   // what `tell` made of the fault
 *   fikret.habit();                            // cracks a seed
 *   fikret.hush();                             // breaks off, within a syllable
 *   const look = fikret.update(dt);            // every frame: open, round, shape, loud, stress
 *
 * The same line in the same mood is the same mumble every time. Without sound (locked, muted, none)
 * everything goes on as if there were: bubbles, faces and hands don't wait for a loudspeaker.
 *
 *   const mine = new OwnMouth(sound, yours);
 *   const look = mine.update({ x, y, down }, dt);   // the player does the noise
 *   if (mine.heard) zeyno.noise(mine.heard); // "like this?"
 */
import type { Impression } from '../sim/people/lines.ts';
import { Rand, clamp } from './dsp/core.ts';
import { habit } from './dsp/mouth-habits.ts';
import type { HabitId } from './dsp/mouth-habits.ts';
import { Face } from './dsp/mouth-face.ts';
import type { Look } from './dsp/mouth-face.ts';
import { Listener } from './dsp/mouth-guess.ts';
import { perform } from './dsp/mouth-noises.ts';
import type { Mimic, Showing } from './dsp/mouth-noises.ts';
import { Player } from './dsp/mouth-play.ts';
import type { Touch } from './dsp/mouth-play.ts';
import { Pen } from './dsp/mouth-score.ts';
import type { Score } from './dsp/mouth-score.ts';
import type { Throat } from './dsp/mouth.ts';
import { mumble } from './dsp/mumble.ts';
import type { Beat, Mood as Air } from './dsp/mumble.ts';
import type { AudioGraph, Spot, VoiceHandle } from './graph.ts';

export { MOUTH_SHAPES } from './dsp/mouth-face.ts';
export type { MouthShape } from './dsp/mouth-face.ts';
export type { HabitId } from './dsp/mouth-habits.ts';

/** Moods of the written lines (`src/content/words`), and the ones only the voice knows. */
export type Mood = Air | 'plain' | 'cross' | 'sad' | 'loud' | 'quiet';
const AIR: Readonly<Record<Mood, Air>> = {
  plain: 'neutral', cross: 'annoyed', sad: 'sighing', loud: 'shouting', quiet: 'whispering',
  neutral: 'neutral', warm: 'warm', annoyed: 'annoyed', worried: 'worried', sly: 'sly', embarrassed: 'embarrassed',
  shouting: 'shouting', whispering: 'whispering', laughing: 'laughing', sighing: 'sighing',
};

/** What `src/content/voices.ts` has for each of the twenty. */
export interface Traits extends Mimic {
  /** Can't hear himself: loud when it's quiet and quiet when it's loud. */
  deaf?: boolean;
}

/** A moment of a face. `stress` rises towards the syllables that matter, a little ahead of them. */
export interface Moment extends Look {
  stress: number;
}

export interface Performance {
  readonly seconds: number;
  /** Syllables or beats: when, how long, how much they matter. */
  readonly beats: readonly Pick<Beat, 'at' | 'seconds' | 'stress'>[];
  /** Any moment of it, so a picture or a loaded game can begin in the middle. */
  at(seconds: number): Moment;
}

const SHUT: Moment = { open: 0, round: 0, shape: 'closed', loud: 0, pitch: 0, stress: 0 };
/** Heads and hands move this many seconds before the word. */
const AHEAD = 0.09;

let scores = 0;

function throatOf({ size, pitch, breath, press, rough, nasal, shake, vibrato, teeth, level }: Throat): Throat {
  return { size, pitch, breath, press, rough, nasal, shake, vibrato, teeth, level };
}

function performance(score: Score, beats: Performance['beats'], size: number): Performance {
  const face = new Face(score, size);
  return {
    seconds: score.seconds,
    beats,
    at: (seconds) => {
      let stress = 0;
      for (const beat of beats) {
        const t = seconds - beat.at + AHEAD;
        if (t > 0) stress = Math.max(stress, beat.stress * Math.min(1, t / 0.06) * Math.exp(-Math.max(0, t - AHEAD - beat.seconds) / 0.12));
      }
      return { ...face.at(seconds), stress };
    },
  };
}

export interface Saying {
  mood?: Mood;
  habit?: 'before' | 'after' | 'none';
  /** How loud it is around them, 0 a quiet shop to 1 a compressor beside the ear. People raise their voices. */
  din?: number;
}

export class Speaker {
  readonly #graph: AudioGraph;
  readonly #voice: VoiceHandle<'mouth'>;
  readonly #traits: Traits;
  #now: Performance | null = null;
  #clock = 0;
  #pace = 1;

  constructor(graph: AudioGraph, traits: Traits, { at }: { at?: Spot } = {}) {
    this.#graph = graph;
    this.#traits = traits;
    this.#voice = graph.voice('mouth', at ? { spots: { mouth: at } } : {});
    this.#voice.set(throatOf(traits));
  }

  /** What is being performed, or null. */
  get now(): Performance | null { return this.#now; }
  /** Seconds since it began. */
  get clock(): number { return this.#clock; }

  /** Where the mouth is. */
  move(at: Spot): void { this.#voice.move('mouth', at); }

  say(line: string, { mood = 'plain', habit: slip, din = 0 }: Saying = {}): Performance {
    const loud = clamp(din, 0, 1);
    const { deaf } = this.#traits;
    // Everybody speaks up beside an engine, except somebody who doesn't know there is one.
    const air = deaf && loud > 0.7 && mood === 'plain' ? 'whispering' : AIR[mood];
    const effort = deaf ? 1.8 - 1.3 * loud : 1 + 0.8 * loud;
    const { score, beats } = mumble(line, this.#traits, ++scores, { mood: air, effort, ...(slip ? { habit: slip } : {}) });
    return this.#begin(score, beats);
  }

  /** Does the noise. `pedal`: with a foot on an accelerator that isn't there. */
  noise(impression: Impression, showing: Showing = {}): Performance {
    const { score, beats } = perform(impression, this.#traits, ++scores, showing);
    return this.#begin(score, beats);
  }

  /** Their own noise, or any other. */
  habit(id: HabitId = this.#traits.habit): Performance {
    const pen = new Pen();
    pen.time = habit(pen, id, 0.03, this.#traits) + 0.1;
    return this.#begin(pen.score(++scores), []);
  }

  /** The revs of an engine they are imitating right now, against the revs they began with. */
  revs(share: number): void {
    this.#pace = clamp(share, 0.4, 3);
    this.#voice.set({ pace: this.#pace, lift: 8 * Math.log2(this.#pace) });
  }

  hush(): void {
    this.#now = null;
    this.#voice.set({ score: null, pace: 1, lift: 0 });
  }

  /** Once a frame, with the seconds that have passed. */
  update(dt: number): Moment {
    if (this.#now === null) return SHUT;
    this.#clock += dt * this.#pace;
    // The loudspeaker is late by this much, and lips must not be early.
    const moment = this.#now.at(this.#clock - this.#graph.latency);
    if (this.#clock > this.#now.seconds + 0.25) this.#now = null;
    return moment;
  }

  /** For good. */
  stop(): void { this.#voice.stop(); }

  #begin(score: Score, beats: Performance['beats']): Performance {
    this.#now = performance(score, beats, this.#traits.size);
    this.#clock = 0;
    this.#pace = 1;
    // A score given while there is no sound would be blurted out with the first click.
    if (this.#graph.state === 'running') this.#voice.set({ score, pace: 1, lift: 0 });
    return this.#now;
  }
}

/** The player's own mouth, played by hand. See `dsp/mouth-play.ts` for what is where. */
export class OwnMouth {
  readonly #graph: AudioGraph;
  readonly #voice: VoiceHandle<'mouth'>;
  #player: Player;
  readonly #listener = new Listener();
  #heard: Impression | null = null;

  constructor(graph: AudioGraph, traits: Throat) {
    this.#graph = graph;
    this.#voice = graph.voice('mouth');
    this.#voice.set(throatOf(traits));
    this.#player = new Player(traits);
  }

  /** Tries another throat on. */
  borrow(traits: Throat): void {
    this.#voice.set(throatOf(traits));
    this.#player = new Player(traits);
  }

  /** 1 lungs full, 0 empty. */
  get air(): number { return this.#player.air; }
  /** 0 calm, 1 the tongue does nothing but flutter. */
  get rough(): number { return this.#player.rough; }

  /**
   * What whoever listens takes it for: set in the one frame in which it is clear that the noise is
   * over, null otherwise. Give it to a `Speaker` and they do it back.
   */
  get heard(): Impression | null { return this.#heard; }

  /** Once a frame. `x` 0 nearly shut to 1 wide open, `y` 0 low to 1 falsetto. */
  update(touch: Touch, dt: number): Look {
    const told = this.#player.step(touch, dt);
    this.#heard = this.#listener.step(touch, this.#player.rough, dt);
    if (this.#graph.state === 'running') this.#voice.set(told);
    return this.#player.look;
  }

  stop(): void { this.#voice.stop(); }
}

/** A passer-by, made from one number: never the same voice twice, and none of the twenty. */
export function stranger(seed: number, woman: boolean): Traits {
  const rand = new Rand(0x51a7 + 7919 * seed);
  for (let i = 0; i < 4; i++) rand.white();
  const from = (low: number, high: number): number => low + (high - low) * rand.unit();
  const one = <T>(of: readonly T[]): T => of[Math.floor(rand.unit() * of.length * 0.9999)]!;
  const old = rand.unit() ** 2;
  return {
    seed: 1000 + seed, level: woman ? -1.5 : 1,
    size: woman ? from(13.9, 15.7) : from(16.1, 18.8), pitch: woman ? from(170, 245) - 25 * old : from(88, 165) + 12 * old,
    breath: from(0.05, 0.45), rough: from(0, 0.35) + 0.2 * old, shake: 0.6 * old, nasal: 0.7 * rand.unit() ** 3, press: from(-0.3, 0.4),
    vibrato: 0, teeth: from(0.7, 1.3) - 0.3 * old, speed: from(0.88, 1.28) - 0.1 * old, range: from(3.5, 9), reach: from(0.8, 1.1),
    crisp: from(0.75, 1.15), creak: from(0, 0.8), halts: from(0, 0.3), show: from(0.1, 1), care: from(0.2, 1), wind: from(3.5, 6),
    tune: one(['plain', 'plain', 'plain', 'rocks', 'drawls', 'mutters', 'explains', 'sells']),
    habit: one(['tut', 'hum', 'chuckle', 'sigh', 'cough', 'sniff', 'smack', 'grunt', 'puff']),
  };
}
