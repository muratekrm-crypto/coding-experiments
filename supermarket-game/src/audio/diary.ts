/** What was played and why, or why not: `__sc.sounds()`. */
import type { OwnId, SoundId } from './table';

export interface Played {
  /** Seconds since the page was opened. */
  time: number;
  /** Tick of the simulation. */
  tick: number;
  /** `voice.` is somebody who speaks: made while playing, not from the pack. */
  id: SoundId | OwnId;
  take: number;
  /** The event, the cue or the loop that asked for it. */
  why: string;
  /** Decibels against the sound as it was made, distance included. */
  db: number;
  pan: number;
  /** Speed; 1 is as it was made. */
  rate: number;
  /** Seconds until it begins. */
  delay: number;
  /** Where in the house; without it, it is in our own hands or in the head. */
  at?: { x: number; z: number };
  /** Why nothing was heard. Empty if it was. */
  not: '' | 'blocked' | 'loading' | 'too soon' | 'too far' | 'no room';
}

export interface Diary {
  write(entry: Played): void;
  read(): Played[];
}

/** `length`: how many entries it keeps. */
export function createDiary(length = 600): Diary {
  const entries: Played[] = [];
  return {
    write(entry) {
      entries.push(entry);
      if (entries.length > length) entries.splice(0, entries.length - length);
    },
    read: () => [...entries],
  };
}
