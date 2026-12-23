/**
 * Measures all sounds as they are in the pack and compares them with docs/style.md 4.2.
 *
 *     node tools/loudness.mjs              a table; fails if a sound is outside its limits
 *     node tools/loudness.mjs --sheets     also draws spectrograms: .shots/sounds/<kind>.png
 *     node tools/loudness.mjs --coverage   only: which events and cues have no sound and no reason to be silent
 *
 * LUFS of short sounds are those of their loudest eighth of a second, of loops those of the whole loop.
 */
import { join } from 'node:path';
import { ROOT } from './lib/paths.mjs';
import { coverage, findSoundPython, judge, LARGEST, measureSounds } from './lib/sounds.mjs';

const complaints = [];

if (process.argv.includes('--coverage')) {
  const { events, cues, missing, unknown, contradictions, waiting } = await coverage();
  console.log(`${events.length} events and ${cues.length} cues of the interface.`);
  complaints.push(...missing.map((name) => `${name} has no sound and no reason to be silent`));
  complaints.push(...unknown.map((name) => `src/audio/map knows ${name}, but nothing sends it`));
  complaints.push(...contradictions.map((name) => `${name} has a sound and is silent`));
  if (waiting.length > 0) console.log(`In the pack, but played by no rule yet: ${waiting.join(', ')}.`);
} else {
  const python = findSoundPython();
  if (!python) {
    console.error('Needs FFmpeg and Python with NumPy, SciPy and Pillow: see art/README.md.');
    process.exit(2);
  }
  const sheets = process.argv.includes('--sheets') ? join(ROOT, '.shots/sounds') : null;
  const { kinds, sounds, bytes } = measureSounds(python, sheets);
  const row = (cells) => console.log(cells.map((cell, i) => (i === 0 ? String(cell).padEnd(17) : String(cell).padStart(i === 1 ? 5 : 13))).join(' '));
  const span = (values, digits = 1) => {
    const known = values.filter((value) => value !== null);
    if (known.length === 0) return '–';
    const [least, most] = [Math.min(...known), Math.max(...known)].map((value) => value.toFixed(digits));
    return least === most ? least : `${least} … ${most}`;
  };
  for (const [kind, [least, usual, most]] of Object.entries(kinds)) {
    console.log(`\n${kind}: ${least} to ${most} LUFS, usually ${usual}`);
    row(['', 'takes', 'seconds', 'LUFS', 'peak dB', 'onset ms', 'centre Hz', 'difference']);
    for (const sound of sounds.filter((each) => each.kind === kind)) {
      const all = (key) => sound.takes.map((take) => take[key]);
      row([sound.id, sound.takes.length, span(all('seconds'), 2), span(all('lufs')), span(all('peak')), span(all('onset')), span(all('centroid'), 0), span(all('differs'))]);
      complaints.push(...judge(sound, kinds).map((text) => `${sound.id}, ${text}`));
    }
  }
  console.log(`\n${sounds.length} sounds, ${sounds.reduce((sum, { takes }) => sum + takes.length, 0)} takes, ${(bytes / 1e6).toFixed(2)} MB`);
  if (bytes > LARGEST) complaints.push(`The pack is larger than ${LARGEST / 1e6} MB`);
  if (sheets) console.log(`Spectrograms: ${sheets}`);
}

for (const text of complaints) console.error(`✗ ${text}`);
if (complaints.length > 0) process.exit(1);
console.log('All in order.');
