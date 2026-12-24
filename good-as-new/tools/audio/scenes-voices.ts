/** People: vowels, moods, all twenty, their impressions beside the real thing, and the mouth played by hand. */
import { habit } from '../../src/audio/dsp/mouth-habits.ts';
import { KINDS, perform } from '../../src/audio/dsp/mouth-noises.ts';
import type { Kind, Mimic, Noise, Showing } from '../../src/audio/dsp/mouth-noises.ts';
import { Player } from '../../src/audio/dsp/mouth-play.ts';
import type { Touch } from '../../src/audio/dsp/mouth-play.ts';
import { Pen } from '../../src/audio/dsp/mouth-score.ts';
import type { Score } from '../../src/audio/dsp/mouth-score.ts';
import { vowel } from '../../src/audio/dsp/mouth-sounds.ts';
import { VOWELS } from '../../src/audio/dsp/mouth-shapes.ts';
import { MOODS, mumble } from '../../src/audio/dsp/mumble.ts';
import type { Mood, Told } from '../../src/audio/dsp/mumble.ts';
import { voices, yours } from '../../src/content/voices.ts';
import type { VoiceId } from '../../src/content/voices.ts';
import { Original } from './cars.ts';
import type { Scene } from './scenes.ts';

export type Turn = readonly [who: Mimic, act: (id: number) => Score];

/** Somebody after somebody else, with `gap` seconds between them. */
export function turns(name: string, about: string, list: readonly Turn[], gap = 0.35, from = 0.1, over?: Scene['start']): Scene {
  let at = from;
  const cues = list.map(([who, act], i) => {
    const score = act(i + 1);
    const cue = { at, who, score };
    at += score.seconds + gap;
    return cue;
  });
  return {
    name, about, seconds: at, lead: over ? 1.5 : 0,
    start: () => {
      const behind = over?.();
      return (t, dt) => {
        const now = cues.findLast((cue) => cue.at <= t + 1e-6);
        return { ...behind?.(t, dt), ...(now && { mouth: { ...now.who, score: now.score } }) };
      };
    },
  };
}

export const says = (who: VoiceId, line: string, told: Told = { habit: 'none' }): Turn => [voices[who], (id) => mumble(line, voices[who], id, told).score];
export const does = (who: VoiceId, noise: Noise, showing?: Showing): Turn => [voices[who], (id) => perform(noise, voices[who], id, showing).score];

/** How each of the twelve goes in a car that has just been started: what `Original` in `cars.ts` tells. */
export const USUAL: Readonly<Record<Kind, Noise>> = {
  tick: { kind: 'tick', rhythm: 'even', rate: 8.2, loud: 0.6, sure: 0.9 },
  knock: { kind: 'knock', rhythm: 'even', rate: 16.4, loud: 0.55, sure: 0.9 },
  squeal: { kind: 'squeal', rhythm: 'drifts', rate: 4.8, loud: 0.6, sure: 0.9 },
  growl: { kind: 'growl', rhythm: 'drifts', rate: 95, loud: 0.3, sure: 0.9 },
  hiss: { kind: 'hiss', rhythm: 'steady', rate: 0, loud: 0.5, sure: 0.9 },
  hum: { kind: 'hum', rhythm: 'even', rate: 23, loud: 0.3, sure: 0.9 },
  whine: { kind: 'whine', rhythm: 'drifts', rate: 131, loud: 0.5, sure: 0.9 },
  clunk: { kind: 'clunk', rhythm: 'once', rate: 0, loud: 0.7, sure: 0.9 },
  rattle: { kind: 'rattle', rhythm: 'even', rate: 31.7, loud: 0.6, sure: 0.9 },
  scrape: { kind: 'scrape', rhythm: 'drifts', rate: 18.7, loud: 0.5, sure: 0.9 },
  pop: { kind: 'pop', rhythm: 'once', rate: 0, loud: 0.8, sure: 0.9 },
  miss: { kind: 'miss', rhythm: 'gap', rate: 6.7, loud: 0.8, sure: 0.9 },
};

const all = Object.keys(voices) as VoiceId[];
const LINE = "The brakes are fine. The boss says they're fine.";

function vowels(who: VoiceId): Turn {
  return [voices[who], (id) => {
    const pen = new Pen();
    VOWELS.forEach((letter, i) => {
      const t = 0.1 + i * 0.75;
      vowel(pen, letter, t, {});
      pen.moves(t, { voice: 1, apart: 0.02, air: 1, pitch: 1 }, 0.05);
      pen.move(t + 0.1, 'pitch', -1.5, 0.4);
      pen.move(t + 0.5, 'air', 0, 0.1);
    });
    pen.time = 0.1 + VOWELS.length * 0.75;
    return pen.score(id);
  }];
}

/** The mouth by hand, from a path over the pad. */
function hand(name: string, about: string, seconds: number, path: (t: number) => Touch): Scene {
  return {
    name, about, seconds,
    start: () => {
      const player = new Player(yours);
      return (t, dt) => ({ mouth: { ...yours, ...player.step(path(t), dt) } });
    },
  };
}

const CAR_SECONDS = 2.4;

/** The car first, and then three people who heard it. */
function beside(kind: Kind): Scene {
  const people = ['zeyno', 'fikret', 'hayri'] as const;
  return turns(`beside-${kind}`, `The car, then ${people.map((who) => `${who[0]!.toUpperCase()}${who.slice(1)}`).join(', ')}: ${kind}`,
    people.map((who) => does(who, USUAL[kind], { seconds: 1.8 })), 0.35, CAR_SECONDS + 0.4, () => {
      const car = new Original(kind);
      // Before the scene begins it runs, so that it is heard in full swing. What happens once has to wait.
      const waits = kind === 'clunk' || kind === 'pop';
      return (t, dt) => (t < CAR_SECONDS ? { ...car.next(waits && t === 0 ? 0 : dt) } : { noise: { notes: [] }, ...(kind === 'miss' && { engine: { rpm: 0 } }) });
    });
}

export const VOICE_SCENES: Scene[] = [
  turns('voice-vowels', 'a e ı i o ö u ü, a man and a woman', [vowels('cengiz'), vowels('perihan')]),
  turns('voice-question', 'The same words told and asked, by Cengiz and by Melek', [
    says('cengiz', 'The brakes are fine.'), says('cengiz', 'The brakes are fine?'), says('melek', 'The brakes are fine.'), says('melek', 'The brakes are fine?'),
  ]),
  turns('voice-moods', `One line of Hayri Bey's in ten moods: ${Object.keys(MOODS).join(', ')}`,
    (Object.keys(MOODS) as Mood[]).map((mood) => says('hayri', 'Tuesday, ten past two, light wind from the south.', { mood, habit: 'none' })), 0.5),
  turns('voice-twenty', `The same words from ${all.join(', ')}`, all.map((who) => says(who, LINE)), 0.4),
  turns('voice-habits', 'What each of the twenty does when they say nothing', all.map((who): Turn => [voices[who], (id) => {
    const pen = new Pen();
    pen.time = habit(pen, voices[who].habit, 0.05, voices[who]) + 0.1;
    return pen.score(id);
  }]), 0.4),
  turns('voice-noises', `Zeyno does ${KINDS.join(', ')}`, KINDS.map((kind) => does('zeyno', USUAL[kind])), 0.45),
  turns('voice-squeals', 'One belt, done by Zeyno, Hayri, Fikret, Bayram, Perihan, Rüştü, Gülizar, Anahit, Onur, Adem, Salih, Zeki',
    (['zeyno', 'hayri', 'fikret', 'bayram', 'perihan', 'rustu', 'gulizar', 'anahit', 'onur', 'adem', 'salih', 'zeki'] as const).map((who) => does(who, USUAL.squeal)), 0.45),
  turns('voice-pedal', 'Fikret on a pedal that isn\'t there: growl, whine, belt, three cylinders', [
    does('fikret', { ...USUAL.growl, rhythm: 'steady' }, { pedal: true }), does('fikret', USUAL.whine, { pedal: true }),
    does('fikret', { ...USUAL.squeal, rhythm: 'steady' }, { pedal: true }), does('fikret', USUAL.miss, { pedal: true }),
  ], 0.45),
  ...KINDS.map(beside),
  hand('voice-hand', 'By hand: three taps, a belt, a wheel, a growl, steam, and out of breath', 17, (t) => {
    const within = (from: number, to: number): boolean => t >= from && t < to;
    if (t < 1.2) return { x: 0.5, y: 0.2 + 0.3 * Math.floor(t / 0.4), down: t % 0.4 < 0.07 };
    if (within(1.6, 4)) return { x: 0.35, y: 0.55 + 0.4 * Math.min(1, ((t - 1.6) % 0.6) / 0.2), down: (t - 1.6) % 0.6 < 0.4 };
    if (within(4.4, 6.4)) return { x: 0.2 + 0.08 * Math.sin((t - 4.4) * 19), y: 0.2 + 0.05 * (t - 4.4), down: true };
    if (within(6.8, 8.8)) return { x: 0.5 + 0.2 * Math.sin((t - 6.8) * 26), y: 0.25 + 0.12 * (t - 6.8), down: true };
    if (within(9.2, 10.4)) return { x: 0.02, y: 0.8, down: true };
    return { x: 0.8, y: 0.45, down: within(10.8, 16) };
  }),
];
