/** The voices measured as a phonetician would, in Python: pitch, formants, loudness, peaks. */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { ROOT } from '../../tools/lib/paths.mjs';
import { findSoundPython } from '../../tools/lib/sounds.mjs';
import { describeOnce } from '../lib/once.mjs';

const python = findSoundPython();

describeOnce('the voices, measured', ['src/audio/voice', 'art/sound/voices', 'art/sound/lib', 'tests/remarks/measure.test.mjs'], () => {
  it.skipIf(!python)('have the vowels of real throats, and eight different ones', () => {
    const { voices, said, wordless } = JSON.parse(execFileSync(python, ['-I', join(ROOT, 'art/sound/voices/measure.py')], { encoding: 'utf8', maxBuffer: 1 << 26 }));
    const all = Object.entries(voices);
    expect(all).toHaveLength(8);
    for (const [voice, { vowels, tempo }] of all) {
      for (const [vowel, { heard, meant }] of Object.entries(vowels)) {
        // Between the overtones of a high voice nobody can measure better than half their distance.
        meant.forEach((hz, i) => expect(Math.abs(heard[i] - hz), `${voice} ${vowel} F${i + 1}: ${heard[i]} for ${Math.round(hz)}`).toBeLessThan(Math.max(0.08 * hz, 0.45 * voices[voice].pitch)));
      }
      expect(tempo, voice).toBeGreaterThan(3.5);
      expect(tempo, voice).toBeLessThan(6.5);
    }
    // Two voices differ by two semitones, or by a tenth in the size of the throat.
    all.forEach(([a, one], i) => all.slice(i + 1).forEach(([b, other]) => {
      const pitch = Math.abs(12 * Math.log2(one.pitch / other.pitch));
      const size = Math.abs(Math.log(one.vowels.a.heard[1] / other.vowels.a.heard[1]) + Math.log(one.vowels.ee.heard[1] / other.vowels.ee.heard[1])) / 2;
      expect(pitch + size * 30, `${a} and ${b}`).toBeGreaterThan(2);
    }));
    for (const { lufs, peak, seconds, text, sound, tone } of [...said, ...wordless]) {
      expect(lufs, text ?? sound).toBeGreaterThan(-34);
      expect(lufs, text ?? sound).toBeLessThan(-21);
      expect(peak, text ?? sound).toBeLessThan(-2);
      expect(seconds, text ?? sound).toBeLessThan(1.65);
      // No robot (30 dB and more) and no whisper; real voices have 10 to 20.
      if (text) expect(tone, text).toBeGreaterThan(5);
      if (text) expect(tone, text).toBeLessThan(23);
    }
  }, 180_000);
});
