/** How the files in map/ say what is heard. Each feature has one of them; maps.ts lists them all. */
import type { Ctx } from '../app';
import type { EventOf, EventType, SimEvent } from '../sim/types';
import type { UiCue, UiCueName } from '../ui/cues';
import type { Range } from './notes';
import type { Spot } from './space';
import type { Bus, SoundId } from './table';

/** The least important ones are left out first when there are too many: 0 is atmosphere, 2 must be known. */
export type Weight = 0 | 1 | 2;

export interface SoundOptions {
  /** Where it happens. Without it the sound is in our own hands. null: nowhere, so it is not played. */
  at?: Spot | null;
  /** Where it has got to at its end, for what passes by: a bicycle. */
  to?: Spot;
  /** For things on a page: −1 is its left edge, 1 its right one. */
  pan?: number;
  /** Louder or softer than the sound was made, in decibels. */
  db?: number;
  /** Higher or lower, in semitones. */
  pitch?: number;
  /** For sounds with a pitch, as a MIDI number. */
  note?: number;
  /** This bell is tuned to that note (MIDI). It is moved to the nearest one that fits the song. */
  bell?: number;
  /** Seconds from now. */
  delay?: number;
  /** How far pitch (semitones) and level (decibels) may differ by chance. */
  loose?: readonly [number, number];
  /** Nothing if the same sound began less than so many seconds ago. */
  gap?: number;
  /** Waits until the last one of the same sound is so many seconds old, instead of being left out. For what is counted. */
  apart?: number;
  /** Sounds of different lines are not in each other's way: `gap`, `apart` and `most` count within one. Such as two tills. */
  line?: string;
  /** How many of it may overlap. */
  most?: number;
  bus?: Bus;
  /** In words, for those who cannot hear it. */
  caption?: string;
  weight?: Weight;
}

/** What a rule makes of an event. */
export interface Hit extends SoundOptions {
  sound: SoundId;
}

export type Ears = {
  /** The next note of a melody that lasts as long as this kind of thing goes on. */
  next(line: string, range: Range, last?: boolean): number;
  /** Notes for so many ticks in a row. */
  run(range: Range, count: number): number[];
  /** A fixed note for one of `count` sizes, 0 the lowest. */
  rank(range: Range, place: number, count: number): number;
};

export type Rule<E> = (event: E, ctx: Ctx, ears: Ears) => Hit | readonly Hit[] | null;

export interface Loop {
  /** One name for each thing that hums. */
  key: string;
  sound: SoundId;
  at?: Spot | null;
  db?: number;
  /** Seconds it takes to come and to go. */
  fade?: number;
}

/** Something that happens now and then by itself. */
export interface Chance {
  /** For the diary. */
  name: string;
  /** Seconds between two of them: at least, at most. null: not now. Asked ten times a second. */
  every(ctx: Ctx): readonly [number, number] | null;
  /** What is heard when it is time. `random` gives numbers from 0 to 1. */
  play(ctx: Ctx, random: () => number): Hit | readonly Hit[] | null;
}

export interface SoundMap {
  events?: { [K in EventType]?: Rule<EventOf<K>> };
  /** Events nobody hears, and why. */
  silent?: { [K in EventType]?: string };
  cues?: { [K in UiCueName]?: Rule<UiCue> };
  /** Everything that sounds without end at this moment. Asked a few times each second. */
  loops?(ctx: Ctx): readonly Loop[];
  chances?: readonly Chance[];
  /** After each tick, for what is seen in the state and not told by an event. */
  tick?(ctx: Ctx, ears: Ears): readonly Hit[];
  /** Another world. */
  reset?(ctx: Ctx): void;
}

export type AnyRule = Rule<SimEvent>;
