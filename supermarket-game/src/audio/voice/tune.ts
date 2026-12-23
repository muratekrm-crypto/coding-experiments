/** What of the song that is playing somebody could whistle along: the notes from its next one on, for about a bar. */
import type { SongPlace } from '../song';
import tunes from './tunes.json';
import type { Note } from './wordless';

/** Seconds: how long somebody waits for the next note, and how long a bar is at most. */
const [WAITS, LASTS] = [1.4, 2.4];
/** A rest this long ends the phrase. */
const REST = 0.7;
/** Fewer notes are no tune. */
const LEAST = 3;

export function barOf(song: Pick<SongPlace, 'id' | 'time'> | null): Note[] {
  const row = song && (tunes as Record<string, number[]>)[song.id];
  if (!row) return [];
  const notes: Note[] = [];
  for (let i = 0; i < row.length; i += 3) {
    const [from, to, note] = [row[i], row[i + 1], row[i + 2]] as [number, number, number];
    const [start, before] = [from - song.time, notes.at(-1)];
    if (start < 0.05) continue;
    if (before ? start - before.to > REST || to - song.time - (notes[0] as Note).from > LASTS : start > WAITS) break;
    // One mouth, one note at a time.
    if (before && start < before.to) before.to = start;
    notes.push({ note, from: start, to: to - song.time });
  }
  return notes.length >= LEAST ? notes : [];
}
