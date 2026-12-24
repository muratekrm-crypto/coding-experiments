/**
 * Plays the sounds of the pack: chooses the take, finds out how it reaches the ear, notes down what was played and why.
 * It knows neither the game nor the page, so a test can run it on an offline context.
 */
import { createRng, random, range } from '../shared/rng';
import type { Bank } from './bank';
import { createCaptions, type Captions } from './captions';
import { createDiary, type Diary, type Played } from './diary';
import { decibels, type Mixer } from './mixer';
import { createMelody, HOME, rank, run, snap, type Harmony, type Melody } from './notes';
import type { Ears, Loop, SoundOptions } from './rules';
import { HERE, type Ear, type Heard, type House, type Spot } from './space';
import { BUS_OF, sounds, type Kind, type SoundId } from './table';
import { createTakes } from './takes';
import { createVoices, type Voice, type Voices } from './voices';

export interface Desk {
  mixer: Mixer;
  bank: Bank;
}

interface Habit {
  /** Seconds between two of the same sound. */
  gap: number;
  /** How many of the same may overlap. */
  most: number;
  /** Semitones and decibels of chance. */
  loose: readonly [number, number];
  weight: number;
}

const HABITS: Readonly<Record<Kind, Habit>> = {
  interface: { gap: 0.045, most: 3, loose: [0.35, 1], weight: 6 },
  till: { gap: 0.03, most: 5, loose: [0.05, 0.8], weight: 5 },
  hands: { gap: 0.03, most: 5, loose: [0.4, 1.2], weight: 5 },
  room: { gap: 0.15, most: 3, loose: [0.2, 1], weight: 4 },
  ambience: { gap: 1, most: 2, loose: [0.4, 2], weight: 2 },
  people: { gap: 0.05, most: 4, loose: [0.5, 1.5], weight: 1.5 },
  steps: { gap: 0.05, most: 5, loose: [0.6, 1.8], weight: 1 },
};
/** Softer than this it is not worth a voice. */
const SILENCE = decibels(-48);
const LOOP_FADE = 0.9;
/** Seconds that a sound may wait for the one before it (`apart`). After that it would no longer belong to what one sees. */
const LONGEST_WAIT = 0.6;
/** How many people are heard at once. */
const MOST_SPEAK = 5;
/** A page is narrow: its edges are not at the ears. */
const PAGE = 0.4;

/** A sound that is not in the pack. */
export interface Own {
  /** For the diary: `voice.name`. */
  name: string;
  /** Asked again in every picture: who speaks walks on. Without it, it is ourselves. */
  at?: () => Spot | null;
  caption?: string;
}

export interface Player extends Ears {
  /** null while there is nothing to play on: everything goes on, but silently. */
  use(desk: Desk | null, not?: Played['not']): void;
  play(id: SoundId, options: SoundOptions, why: string): Voice | null;
  /** Plays what somebody has just made, such as a voice: see `Own`. */
  speak(samples: Float32Array, rate: number, own: Own, why: string): Voice | null;
  /** All loops that sound now. Those that are not in the list any more fade out. */
  loops(list: readonly Loop[]): void;
  /** Once per frame: `now` in seconds, `tick` for the diary. */
  frame(now: number, tick: number, ear: Ear): void;
  house(house: House, open: ReadonlySet<string>): void;
  harmony: Harmony | null;
  /** Everything ends: another world. */
  silence(): void;
  readonly voices: Voices | null;
  readonly diary: Diary;
  readonly captions: Captions;
}

/** `remembers`: how much of what was played it can tell. */
export function createPlayer(seed: number, remembers?: number): Player {
  const chance = createRng(seed, 'audio');
  const takes = createTakes(createRng(seed, 'audio.takes'));
  const melodies = new Map<string, Melody>();
  const began = new Map<string, number>();
  const looping = new Map<string, { voice: Voice; loop: Loop }>();
  const placed = new Map<Voice, { at: Spot | (() => Spot | null); to?: Spot }>();
  const diary = createDiary(remembers);
  const captions = createCaptions();

  let desk: Desk | null = null;
  let voices: Voices | null = null;
  let not: Played['not'] = 'blocked';
  let house: House | null = null;
  let open: ReadonlySet<string> = new Set();
  let ear: Ear = { x: 0, y: 1.6, z: 0, heading: 0 };
  let [time, tick] = [0, 0];
  let harmony: Harmony | null = null;

  const hear = (at: Spot | undefined): Heard => (at && house ? house.hear(ear, at, open) : HERE);
  const isOutside = (at: Spot | undefined) => house !== null && house.echo(at?.x ?? ear.x, at?.z ?? ear.z) === 0;

  const player: Player = {
    use(next, reason = 'blocked') {
      voices?.stopAll();
      looping.clear();
      placed.clear();
      desk = next;
      not = reason;
      voices = next && createVoices(next.mixer);
    },

    play(id, options, why) {
      const { at, to, db = 0, note, bus, caption, weight = 1, apart, line = '' } = options;
      if (at === null) return null;
      const { kind } = sounds[id];
      const habit = HABITS[kind];
      const key = `${id} ${line}`;
      const last = began.get(key);
      const wanted = time + (options.delay ?? 0);
      const start = apart !== undefined && last !== undefined ? Math.max(wanted, last + apart) : wanted;
      const delay = start - time;
      const heard = at ? hear(at) : { ...HERE, pan: PAGE * (options.pan ?? 0) };
      const [bend, sway] = options.loose ?? habit.loose;
      const bell = options.bell === undefined ? 0 : snap(harmony ?? HOME, options.bell) - options.bell;
      const take = takes.choose(id, note, start);
      // A note that is to be sung stays clean.
      const semitones = (options.pitch ?? 0) + bell + range(chance, -bend, bend) * (note === undefined && !options.bell ? 1 : 0.12);
      const rate = take.rate * 2 ** (semitones / 12);
      const level = db + range(chance, -sway, sway);
      const entry: Played = {
        time: round(time), tick, id, take: take.index, why, db: round(level + 20 * Math.log10(heard.gain)), pan: round(heard.pan), rate: round(rate, 4), delay: round(delay, 3), ...placeOf(at), not: '',
      };

      const tell = () => {
        if (caption && heard.gain > SILENCE) captions.tell({ text: caption, weight, pan: heard.pan, distance: heard.distance, ...(at && { at }), seconds: (sounds[id].at[take.index]?.[1] ?? 0) / 44100 }, time);
      };
      let voice: Voice | null = null;
      if (start - wanted > LONGEST_WAIT) entry.not = 'too soon';
      else if (last !== undefined && Math.abs(start - last) < (options.gap ?? apart ?? habit.gap) - 1e-6) entry.not = 'too soon';
      else if (heard.gain * decibels(level) < SILENCE) entry.not = 'too far';
      else {
        began.set(key, start);
        takes.played(id, take.index, start);
        // Words are for those who hear nothing, so they come whether the loudspeaker does or not.
        tell();
        const clip = desk?.bank.get(id);
        if (!desk || !voices || !clip) entry.not = desk && !clip ? 'loading' : not;
        else {
          voice = voices.play({
            id,
            buffer: clip.buffer,
            ...clip.take(take.index),
            loop: false,
            when: desk.mixer.context.currentTime + delay,
            rate,
            gain: decibels(level),
            bus: bus ?? BUS_OF[kind],
            weight: habit.weight + weight,
            most: options.most ?? habit.most,
            line,
            heard,
            outside: isOutside(at),
          });
          if (!voice) entry.not = 'no room';
          else if (at) placed.set(voice, { at, ...(to && { to }) });
        }
      }
      diary.write(entry);
      return voice;
    },

    speak(samples, rate, { name, at, caption }, why) {
      const spot = at?.();
      const heard = hear(spot ?? undefined);
      const entry: Played = {
        time: round(time), tick, id: `voice.${name}`, take: 0, why, db: round(20 * Math.log10(heard.gain)), pan: round(heard.pan), rate: 1, delay: 0, ...placeOf(spot), not: '',
      };
      let voice: Voice | null = null;
      if (at && !spot) entry.not = 'too far';
      else if (heard.gain < SILENCE) entry.not = 'too far';
      else {
        const seconds = samples.length / rate;
        if (caption) captions.tell({ text: caption, weight: 0, pan: heard.pan, distance: heard.distance, ...(spot && { at: spot }), seconds }, time);
        if (!desk || !voices) entry.not = not;
        else {
          const buffer = desk.mixer.context.createBuffer(1, samples.length, rate);
          buffer.getChannelData(0).set(samples);
          voice = voices.play({
            id: entry.id, buffer, start: 0, length: seconds, loop: false, when: 0, rate: 1, gain: 1, bus: 'people', weight: 6, most: MOST_SPEAK, line: '', heard, outside: isOutside(spot ?? undefined),
          });
          if (!voice) entry.not = 'no room';
          else if (at) placed.set(voice, { at });
        }
      }
      diary.write(entry);
      return voice;
    },

    loops(list) {
      if (!desk || !voices) return;
      const wanted = new Set(list.map(({ key }) => key));
      for (const [key, { voice, loop }] of looping) {
        if (wanted.has(key)) continue;
        voice.stop(loop.fade ?? LOOP_FADE);
        looping.delete(key);
      }
      for (const loop of list) {
        const { key, sound, at, db = 0, fade = LOOP_FADE } = loop;
        const known = looping.get(key);
        if (known) {
          known.loop = loop;
          known.voice.hear(hear(at ?? undefined));
          known.voice.level(decibels(db), 0.3);
          continue;
        }
        const clip = desk.bank.get(sound);
        const heard = hear(at ?? undefined);
        if (!clip || at === null || heard.gain < SILENCE) continue;
        const { start, length } = clip.take(0);
        // Not all from the beginning: two fridges are never in step.
        const voice = voices.play({
          id: sound, buffer: clip.buffer, start, length, loop: true, when: 0, rate: 2 ** (range(chance, -0.3, 0.3) / 12), gain: decibels(db), bus: BUS_OF[sounds[sound].kind], weight: 9, most: 4, line: '', heard, outside: isOutside(at), fade,
        });
        if (!voice) continue;
        looping.set(key, { voice, loop });
        diary.write({ time: round(time), tick, id: sound, take: 0, why: `loop ${key}`, db: round(db + 20 * Math.log10(heard.gain)), pan: round(heard.pan), rate: 1, delay: 0, ...placeOf(at), not: '' });
      }
    },

    frame(now, nextTick, nextEar) {
      const moved = Math.hypot(nextEar.x - ear.x, nextEar.y - ear.y, nextEar.z - ear.z) > 0.02 || Math.abs(nextEar.heading - ear.heading) > 0.01;
      [time, tick] = [now, nextTick];
      if (moved) ear = nextEar;
      if (!desk) return;
      const clock = desk.mixer.context.currentTime;
      for (const [voice, { at, to }] of placed) {
        if (voice.until < clock) placed.delete(voice);
        else if (typeof at === 'function') {
          const spot = at();
          if (spot) voice.hear(hear(spot));
        } else if (to) voice.hear(hear(between(at, to, (clock - voice.from) / (voice.until - voice.from))));
        else if (moved) voice.hear(hear(at));
      }
      if (!moved) return;
      for (const { voice, loop } of looping.values()) voice.hear(hear(loop.at ?? undefined));
    },

    house(next, doors) {
      house = next;
      open = doors;
    },

    get harmony() {
      return harmony;
    },
    set harmony(next) {
      harmony = next;
    },

    next(line, notes, last) {
      const melody = melodies.get(line) ?? createMelody(createRng(Math.floor(random(chance) * 1e9), line));
      melodies.set(line, melody);
      return melody.next(harmony ?? HOME, notes, time, last);
    },
    run: (notes, count) => run(harmony ?? HOME, notes, count),
    rank: (notes, place, count) => rank(harmony ?? HOME, notes, place, count),

    silence() {
      voices?.stopAll(0.15);
      looping.clear();
      placed.clear();
      melodies.clear();
      began.clear();
    },
    get voices() {
      return voices;
    },
    diary,
    captions,
  };
  return player;
}

/** The way from one place to the other: 0 is the first one. */
function between(a: Spot, b: Spot, share: number): Spot {
  const way = Math.max(0, Math.min(1, share));
  return { x: a.x + (b.x - a.x) * way, y: a.y + (b.y - a.y) * way, z: a.z + (b.z - a.z) * way };
}

const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const placeOf = (at: Spot | null | undefined): Pick<Played, 'at'> => (at ? { at: { x: round(at.x), z: round(at.z) } } : {});
