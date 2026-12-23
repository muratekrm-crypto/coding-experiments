/**
 * Lets the voices of the game speak in Node. Reads a list of wishes as JSON from standard input and writes each as raw
 * 32-bit floats at 24 kHz into the folder given as argument: <number>.raw, and list.json with what else is known.
 *
 *   { "say": "Forty for jam?", "voice": "dry", "feeling": "asks", "seed": 1, "change": { "pitch": 130 } }
 *   { "vowel": "a", "voice": "dry" }          half a second of one vowel
 *   { "sound": "sigh", "voice": "dry" }       something without words
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { importGame } from '../../../tools/lib/sim.mjs';

const folder = process.argv[2];
const wishes = JSON.parse(readFileSync(0, 'utf8'));
const game = await importGame(...['utter', 'bases', 'held', 'mouth', 'synth'].map((name) => `src/audio/voice/${name}.ts`));

const list = wishes.map((wish, i) => {
  const voice = { ...game.bases[wish.voice ?? 'dry'], ...wish.change };
  const start = performance.now();
  const made = wish.vowel ? game.hold(wish.vowel, voice, wish.seed ?? 1) : wish.sound ? game.utterSound(wish.sound, voice, wish.seed ?? 1, wish.notes) : game.utterText(wish.say, voice, wish.feeling ?? 'says', wish.seed ?? 1);
  const { samples, level, beats = [] } = made;
  writeFileSync(join(folder, `${i}.raw`), Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
  return { ...wish, ...(wish.vowel && { hollows: game.hollowsOf(wish.vowel, voice.size) }), milliseconds: performance.now() - start, seconds: samples.length / game.VOICE_RATE, beats, level: Array.from(level) };
});
writeFileSync(join(folder, 'list.json'), JSON.stringify(list));
