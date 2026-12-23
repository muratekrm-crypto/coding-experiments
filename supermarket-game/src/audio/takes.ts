/** Which take of a sound is played: never the last one again, and for a note one that was recorded close to it. */
import { pick, type Rng } from '../shared/rng';
import { toNote } from './notes';
import { sounds, type SoundId } from './table';

export interface Take {
  index: number;
  /** Speed at which it has the wanted pitch. */
  rate: number;
}

export interface Takes {
  /** `note` as a MIDI number, for sounds that have a pitch. */
  choose(id: SoundId, note?: number): Take;
  /** It was heard. What was left out does not count as the last one. */
  played(id: SoundId, index: number): void;
}

export function createTakes(rng: Rng): Takes {
  const last = new Map<SoundId, number>();

  return {
    played: (id, index) => void last.set(id, index),
    choose(id, note) {
      const { at, pitch } = sounds[id];
      let candidates = at.map((_, index) => index);
      const distance = (index: number) => Math.abs(toNote(pitch?.[index] ?? 440) - (note ?? 0));
      if (pitch && note !== undefined) {
        const least = Math.min(...candidates.map(distance));
        candidates = candidates.filter((index) => distance(index) < least + 0.1);
      }
      const others = candidates.filter((index) => index !== last.get(id));
      const index = pick(rng, others.length > 0 ? others : candidates);
      return { index, rate: pitch && note !== undefined ? 2 ** ((note - toNote(pitch[index] ?? 440)) / 12) : 1 };
    },
  };
}

/** The notes a sound can play without being stretched by more than `reach` semitones. */
export function rangeOf(id: SoundId, reach = 2.5): readonly [number, number] {
  const notes = (sounds[id].pitch ?? [440]).map(toNote);
  return [Math.min(...notes) - reach, Math.max(...notes) + reach];
}
