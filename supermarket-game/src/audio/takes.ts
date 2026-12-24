/**
 * Which take of a sound is played: never the same one twice in a row, and for a note one that was recorded close to it.
 * In a row means as it is heard: what is asked for now with a delay may come after something that is asked for later.
 */
import { pick, type Rng } from '../shared/rng';
import { toNote } from './notes';
import { sounds, type SoundId } from './table';

export interface Take {
  index: number;
  /** Speed at which it has the wanted pitch. */
  rate: number;
}

export interface Takes {
  /** `note` as a MIDI number, for sounds that have a pitch. `when`: seconds at which it begins. */
  choose(id: SoundId, note?: number, when?: number): Take;
  /** It was heard. What was left out does not count. */
  played(id: SoundId, index: number, when?: number): void;
}

/** So many of each sound are remembered: more are never asked for ahead. */
const REMEMBERED = 32;

export function createTakes(rng: Rng): Takes {
  /** In the order in which they are heard. */
  const heard = new Map<SoundId, { index: number; when: number }[]>();

  return {
    played(id, index, when = 0) {
      const list = heard.get(id) ?? [];
      heard.set(id, list);
      const place = list.findLastIndex((other) => other.when <= when) + 1;
      list.splice(place, 0, { index, when });
      if (list.length > REMEMBERED) list.shift();
    },
    choose(id, note, when = Infinity) {
      const { at, pitch } = sounds[id];
      let candidates = at.map((_, index) => index);
      const distance = (index: number) => Math.abs(toNote(pitch?.[index] ?? 440) - (note ?? 0));
      if (pitch && note !== undefined) {
        const least = Math.min(...candidates.map(distance));
        candidates = candidates.filter((index) => distance(index) < least + 0.1);
      }
      const list = heard.get(id) ?? [];
      const place = list.findLastIndex((other) => other.when <= when);
      const [before, after] = [list[place]?.index, list[place + 1]?.index];
      const others = candidates.filter((index) => index !== before);
      const best = others.filter((index) => index !== after);
      const index = pick(rng, best.length > 0 ? best : others.length > 0 ? others : candidates);
      return { index, rate: pitch && note !== undefined ? 2 ** ((note - toNote(pitch[index] ?? 440)) / 12) : 1 };
    },
  };
}

/** The notes a sound can play without being stretched by more than `reach` semitones. */
export function rangeOf(id: SoundId, reach = 2.5): readonly [number, number] {
  const notes = (sounds[id].pitch ?? [440]).map(toNote);
  return [Math.min(...notes) - reach, Math.max(...notes) + reach];
}
