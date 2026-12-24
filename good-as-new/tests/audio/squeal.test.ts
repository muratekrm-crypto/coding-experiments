import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Squeal } from '../../src/audio/dsp/squeal.ts';
import type { SquealParams } from '../../src/audio/dsp/squeal.ts';
import { band, dB, numbers, seams, spectrum } from '../../tools/audio/analyse.ts';

const RATE = 48000;

function play(params: Partial<SquealParams>, seconds = 3): Float32Array {
  const belt = new Squeal(RATE);
  belt.set({ rpm: 850, load: 0.4, rough: 0.3, ...params });
  const out = new Float32Array(Math.round((seconds + 0.5) * RATE));
  belt.render([out], out.length);
  return out.subarray(RATE / 2);
}

const rms = (x: Float32Array): number => numbers(x, RATE).rms;

/** Share of the time in which it is heard, and how often it starts, per second. */
function bursts(x: Float32Array): { share: number; perSecond: number } {
  const frame = RATE / 200;
  const levels = Array.from({ length: Math.floor(x.length / frame) }, (_, k) => rms(x.subarray(k * frame, (k + 1) * frame)));
  const floor = Math.max(...levels) - 22;
  const on = levels.map((level) => level > floor);
  return { share: on.filter(Boolean).length / on.length, perSecond: (on.filter((v, i) => v && !on[i - 1]).length * RATE) / x.length };
}

/** How often a second it breaks off: falls by 12 dB below what it usually is, for a hundredth of a second at least. */
function quiets(x: Float32Array): number {
  const frame = RATE / 200;
  const levels = Array.from({ length: Math.floor(x.length / frame) }, (_, k) => rms(x.subarray(k * frame, (k + 1) * frame)));
  const usual = levels.toSorted((a, b) => a - b)[Math.floor(levels.length * 0.75)]!;
  const off = levels.map((level) => level < usual - 12);
  return (off.filter((v, i) => v && off[i + 1] === true && off[i - 1] !== true).length * RATE) / x.length;
}

/** Loudest frequency. */
function tone(x: Float32Array): number {
  const s = spectrum(x, RATE, 8192);
  return s.power.indexOf(Math.max(...s.power)) * s.step;
}

test('a belt that grips is silent, and so is one that stands still', () => {
  assert.ok(numbers(play({ slip: 0 }), RATE).peak < -90);
  assert.ok(numbers(play({ slip: 1, rpm: 0 }), RATE).peak < -90);
});

test('from a chirp per round to a scream', () => {
  const chirp = bursts(play({ slip: 0.2 }, 6));
  // The belt goes round 0.43 times per turn of the crank. A few rounds may stay silent.
  const rounds = (850 / 60) * 0.43;
  assert.ok(chirp.perSecond > rounds * 0.4 && chirp.perSecond < rounds * 1.3, `${chirp.perSecond.toFixed(1)} of ${rounds.toFixed(1)}`);
  assert.ok(chirp.share < 0.35);
  assert.ok(bursts(play({ slip: 1, load: 0.8 })).share > 0.97);
  const levels = [0.2, 0.4, 0.6, 0.8, 1].map((slip) => rms(play({ slip })));
  levels.forEach((level, i) => assert.ok(i === 0 || level > levels[i - 1]!, `grows: ${levels.map((l) => l.toFixed(0)).join(' ')}`));
});

test('sings where belts do, higher under load', () => {
  const [light, heavy] = [0.2, 0.9].map((load) => tone(play({ slip: 0.9, load }))) as [number, number];
  assert.ok(light > 1000 && heavy < 3500, `${light} Hz, ${heavy} Hz`);
  assert.ok(heavy > light * 1.1);
  // More than a sine: the overtones of something that sticks and lets go.
  const s = spectrum(play({ slip: 0.9, load: 0.6 }), RATE);
  assert.ok(dB(band(s, 3600, 9000)) > dB(band(s, 1000, 3000)) - 32);
});

test('water makes it stutter, louder and rougher, then drowns it', () => {
  const [dry, damp, swimming] = [0, 0.4, 1].map((wet) => play({ slip: 0.6, wet })) as [Float32Array, Float32Array, Float32Array];
  assert.ok(rms(damp) > rms(dry) + 2);
  // It lets go wherever water lies on it and grabs again behind that: twice in every round of the belt, unevenly.
  const rounds = (850 / 60) * 0.43;
  const [screams, stutters, dries] = [dry, damp, play({ slip: 0.6, wet: 0.04 })].map((x) => quiets(x));
  assert.ok(stutters! > rounds * 0.9 && stutters! < rounds * 2.2, `${stutters!.toFixed(1)} in ${rounds.toFixed(1)} rounds`);
  assert.ok(screams! < 0.5 && dries! < 0.5, `${screams} and ${dries}`);
  assert.ok(rms(swimming) < rms(dry) - 12);
  const noise = (x: Float32Array) => {
    const s = spectrum(x, RATE);
    return dB(band(s, 300, 1100)) - dB(band(s, 1100, 9000));
  };
  assert.ok(noise(damp) > noise(dry) + 6);
});

test('no clicks, no steady pressure, no broken numbers', () => {
  const pairs: [Partial<SquealParams>, Partial<SquealParams>][] = [
    [{ rpm: 300 }, { rpm: 4000 }], [{ slip: 0 }, { slip: 1 }], [{ load: 0 }, { load: 1 }], [{ wet: 0 }, { wet: 1 }],
    [{ rough: 0 }, { rough: 1 }], [{ crank: 0.1 }, { crank: 1.2 }], [{ rpm: NaN }, { slip: -Infinity, crank: 1e9 }],
  ];
  for (const [a, b] of pairs) {
    const belt = new Squeal(RATE);
    belt.set({ rpm: 1200, slip: 0.7 });
    const out = new Float32Array(RATE * 7);
    const times: number[] = [];
    for (let at = 0; at + 128 <= out.length; at += 128) {
      if (at > RATE && at < RATE * 6.5 && at % 6016 === 0) {
        belt.set(times.length % 2 === 0 ? b : a);
        times.push(at / RATE);
      }
      belt.render([out.subarray(at, at + 128)], 128);
    }
    assert.ok(seams(out, RATE, times) < 3, Object.keys(a)[0]);
    assert.ok(out.every((v) => Math.abs(v) <= 1));
    assert.ok(Math.abs(numbers(out, RATE).dc) < 0.001);
  }
});
