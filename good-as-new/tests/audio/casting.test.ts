import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHUNK } from '../../src/audio/dsp/core.ts';
import { Casting } from '../../src/audio/dsp/engine-casting.ts';
import type { Resonance } from '../../src/audio/dsp/engine-casting.ts';
import { BLOCK, COVER } from '../../src/audio/dsp/engine-metal.ts';
import { spectrum, thirds } from '../../tools/audio/analyse.ts';

const RATE = 48000;

/** Six seconds of even blows at one cylinder. */
function struck(list: readonly Resonance[], cylinder: number, heat = 1): Float32Array {
  const metal = new Casting(RATE, 7, list);
  metal.build(1, 4000);
  const sound = new Float32Array(RATE * 6);
  const part = new Float64Array(CHUNK);
  for (let at = 0, i = 0; at + CHUNK <= sound.length; at += CHUNK, i++) {
    if (i % 90 === 0) metal.hit(cylinder, 5.5, 1);
    part.fill(0);
    metal.run(part, CHUNK, heat, 0.003);
    sound.set(part, at);
  }
  return sound;
}

const power = (sound: Float32Array, from: number, to: number) =>
  10 * Math.log10(thirds(sound, RATE).filter(({ hz }) => hz >= from && hz <= to).reduce((sum, { db }) => sum + 10 ** (db / 10), 0));

test('each cylinder has its own place on the metal, and none is simply louder', () => {
  for (const [name, list] of [['cover', COVER], ['block', BLOCK]] as const) {
    const all = [0, 1, 2, 3].map((k) => struck(list, k));
    const spectra = all.map((x) => thirds(x, RATE).filter(({ hz }) => hz >= 300 && hz <= 7000).map(({ db }) => db));
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < i; k++) {
        const apart = Math.max(...spectra[i]!.map((db, n) => Math.abs(db - spectra[k]![n]!)));
        assert.ok(apart > 2, `${name}: cylinders ${k + 1} and ${i + 1} are ${apart.toFixed(1)} dB apart at most`);
      }
    }
    const loud = all.map((x) => power(x, 200, 8000));
    assert.ok(Math.max(...loud) - Math.min(...loud) < 2.5, `${name}: ${loud.map((x) => x.toFixed(1)).join(' ')}`);
  }
});

test('cylinder 4, against the bulkhead, ticks duller than the others', () => {
  const treble = [0, 1, 2, 3].map((k) => power(struck(COVER, k), 2500, 8000));
  for (const k of [0, 1, 2]) assert.ok(treble[3]! < treble[k]! - 1, treble.map((x) => x.toFixed(1)).join(' '));
});

test('iron gets flatter as it warms', () => {
  const centre = (heat: number) => {
    const { power: p, step } = spectrum(struck([[1000, 0.01, 1, 0]], 0, heat), RATE, 32768);
    let sum = 0;
    let weight = 0;
    for (let i = Math.round(900 / step); i < 1100 / step; i++) {
      sum += p[i]! * i * step;
      weight += p[i]!;
    }
    return sum / weight;
  };
  const cents = 1200 * Math.log2(centre(0) / centre(1));
  assert.ok(cents > 20 && cents < 60, `${cents.toFixed(0)} cents`);
});
