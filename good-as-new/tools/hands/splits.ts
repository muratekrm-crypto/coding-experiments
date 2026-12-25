/**
 * Every test a hand can do from the bonnet, on the cause and on what it is taken for, as sound and numbers:
 *
 *   node tools/hands/splits.ts                 all of them, into shots/splits
 *   node tools/hands/splits.ts belt rod        only those that have the word in them
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ACTS } from '../../tests/verbs/feel/acts.ts';
import { lab } from '../../tests/verbs/feel/lab.ts';
import type { Lab } from '../../tests/verbs/feel/lab.ts';
import { feel } from '../../tests/verbs/feel/splits.ts';
import { writeWav } from '../audio/wav.ts';
import { apart } from './apart.ts';

const RATE = 48_000;
const OUT = join('shots', 'splits');
const far = (x: Float32Array, y: Float32Array): string => apart(x, y, RATE).toFixed(1);
const words = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });

const labs = new Map<string, Lab>();
for (const split of ACTS) {
  const name = `${split.cause} ${split.act}`;
  if (words.length > 0 && !words.some((word) => name.includes(word))) continue;
  const dock = split.dock ?? 'bay_front';
  if (!labs.has(dock)) labs.set(dock, await lab({ at: dock, loud: true }));
  const l = labs.get(dock)!;
  console.log(`\n${split.act}: ${split.cause} against ${split.double}`);
  const heard: Float32Array[] = [];
  // The second one with the same trouble is somebody else's car: what differs between those two says nothing.
  for (const [cause, seed] of [[split.cause, 5], [split.cause, 7], [split.double, 5], [null, 5]] as const) {
    const who = `${cause ?? 'a sound car'}${seed === 5 ? '' : ' again'}`;
    const { eye, notes, sound: [left, right] } = feel(l, split, cause, seed);
    writeWav(join(OUT, `${split.act.replace(/[^a-z]+/g, '-')}.${who.replace(/ /g, '-')}.wav`), { rate: RATE, channels: [left, right] });
    heard.push(left.map((value, i) => (value + right[i]!) / 2));
    const seen = [...eye.all.keys()].filter((key) => eye.most(key) > 0).map((key) => `${key} ${eye.mean(key).toFixed(2)}/${eye.most(key).toFixed(1)}`).join('  ');
    console.log(`  ${who.padEnd(20)} ${seen}  | ${notes}`);
  }
  const [one, again, double, sound] = heard as [Float32Array, Float32Array, Float32Array, Float32Array];
  console.log(`  to the ear, in dB: from its like ${far(one, again)}, from its double ${far(one, double)}, from a sound car ${far(one, sound)}`);
}
