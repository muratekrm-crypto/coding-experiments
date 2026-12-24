/**
 * What people can whistle along to: the leading part of every song on the radio, from art/music/sheets, as numbers for the game.
 *
 *   node art/sound/voices/tunes.mjs     writes src/audio/voice/tunes.json
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../../tools/lib/paths.mjs';

/** Who leads, where several play the tune. */
const LEADS = ['tune', 'clarinet', 'flute'];
const read = (...path) => JSON.parse(readFileSync(join(ROOT, ...path), 'utf8'));

/** For each song: start, end and MIDI number of each note, in a row. Seconds count from the beginning of the file. */
export function readTunes() {
  // What Dot plays upstairs (a track with phrases) is over before anybody is in the shop.
  const isHers = (name) => Boolean(read('public/audio/music', name.replace('.tune.json', '.json')).phrases);
  const songs = readdirSync(join(ROOT, 'art/music/sheets')).filter((name) => name.endsWith('.tune.json') && !isHers(name)).toSorted();
  return Object.fromEntries(songs.map((name) => {
    const id = name.replace('.tune.json', '');
    const { notes } = read('art/music/sheets', name);
    const parts = [...new Set(notes.map(({ part }) => part))];
    const lead = LEADS.find((part) => parts.includes(part)) ?? parts[0];
    const row = notes.filter(({ part }) => part === lead).toSorted((a, b) => a.t - b.t);
    return [id, row.flatMap(({ t, end, p }) => [round(t), round(end), p])];
  }));
}
const round = (seconds) => Math.round(seconds * 100) / 100;

if (process.argv[1] === import.meta.filename) writeFileSync(join(ROOT, 'src/audio/voice/tunes.json'), `${JSON.stringify(readTunes()).replaceAll('],', '],\n')}\n`);
