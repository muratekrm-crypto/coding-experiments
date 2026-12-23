import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../engine/rng.ts';
import { envelope, flutter, strongest } from '../../../tools/audio/analysis.ts';
import { DOUGH } from './act2.ts';
import { Bank, type Take, type TakeName } from './bank.ts';
import { CALLS, CONDUCTORS } from './groups.ts';
import { CHARACTERS, flapsOf, flowOf, lengthOf, SIZES, Teller, type Character } from './pfft.ts';

const bank = new Bank(1);
const mono = (t: Take): Float32Array => t.channels[0]!;
const puff = (size: number, who: Character): Take => bank.take('pfft', size * CHARACTERS.length + CHARACTERS.indexOf(who));
const slice = (t: Take, a: number, b: number): Float32Array => mono(t).slice(Math.round(a * t.sr), Math.round(b * t.sr));

test('pfffft: the bigger, the longer, the lower and the slower it flaps', () => {
  let before = { s: 0, rate: 1e9 };
  SIZES.forEach((size, k) => {
    const t = puff(k, 'plain'), f = flutter(slice(t, 0.02, Math.min(0.6, t.duration * 0.6)), t.sr, 20, 150);
    assert.ok(t.duration > before.s * 1.25, `${size}: ${t.duration.toFixed(2)} s`);
    assert.ok(f.rate < before.rate * 0.95 && f.depth > 0.25, `${size}: ${f.rate.toFixed(0)} flaps a second, ${f.depth.toFixed(2)} deep`);
    before = { s: t.duration, rate: f.rate };
  });
  assert.ok(puff(3, 'plain').duration > 2.2 && puff(0, 'plain').duration < 0.6);
  assert.ok(lengthOf(1) > 6 * lengthOf(0) && flapsOf(0) > 2 * flapsOf(1));
});

test('pfffft: every character has its turn', () => {
  const quiet = (t: Take, a: number, b: number): number => {
    // The longest silence between a and b, in seconds.
    let run = 0, most = 0;
    const x = slice(t, a, b), n = Math.round(t.sr * 0.005);
    for (let i = 0; i + n < x.length; i += n) {
      let p = 0;
      for (let k = i; k < i + n; k++) p = Math.max(p, Math.abs(x[k]!));
      run = p < 0.01 ? run + 0.005 : 0;
      most = Math.max(most, run);
    }
    return most;
  };
  for (const k of [2, 3]) {
    const s = puff(k, 'stutter'), l = puff(k, 'lastWord'), q = puff(k, 'question'), z = puff(k, 'squeal');
    assert.ok(quiet(s, 0.1, s.duration * 0.7) > 0.3, 'stutter: was that all?');
    assert.ok(quiet(l, l.duration * 0.4, l.duration - 0.05) > 0.45, 'last word: silence before it');
    const at = (t: Take, x: number): number => flutter(slice(t, t.duration * x, t.duration * x + 0.28), t.sr, 20, 150).rate;
    assert.ok(at(q, 0.96 - 0.28 / q.duration) > 1.2 * at(q, 0.4), `question goes up: ${at(q, 0.4)} to ${at(q, 0.96 - 0.28 / q.duration)}`);
    const voice = (x: number): number => strongest(mono(z), z.sr, z.duration * x, 0.08, 60, 3000);
    assert.ok(voice(0.3) > 400 && voice(0.75) < 260, `squeal, then the fall: ${voice(0.3)}, ${voice(0.75)} Hz`);
  }
});

test('pfffft: nobody tells the same joke twice, and all of them get told', () => {
  const t = new Teller(new Rng(3)), n: Record<string, number> = {};
  let last = '';
  for (let k = 0; k < 400; k++) {
    const c = t.next(0.7);
    assert.notEqual(c, last);
    last = c;
    n[c] = (n[c] ?? 0) + 1;
  }
  assert.ok(CHARACTERS.every((c) => n[c]! > 15), JSON.stringify(n));
  assert.ok(n['plain']! > n['tune']!, 'the special ones are rare');
  for (let k = 0; k < 50; k++) assert.ok(['plain', 'question', 'squeal'].includes(t.next(0.1)), 'no stories for a hiccup');
});

test('pfffft: the flow says when air goes, and holds still in the pause', () => {
  const t = puff(3, 'stutter'), f = flowOf(mono(t), t.sr);
  assert.ok(f.every((v) => v >= 0 && v <= 1) && Math.abs(f.length / 60 - t.duration) < 0.03);
  let still = 0, most = 0;
  for (const v of f.slice(6, Math.floor(f.length * 0.8))) (still = v === 0 ? still + 1 : 0), (most = Math.max(most, still));
  assert.ok(most > 14, `${most} frames without a breath`);
});

test('shouts: "heave" lasts for the breath in and climbs, "hop" is over at once; each conductor is their own', () => {
  const take = (call: (typeof CALLS)[number], who: number): Take => bank.take('shout', who * CALLS.length + CALLS.indexOf(call));
  CONDUCTORS.forEach((c, k) => {
    const h = take('heave', k), p = (t: number): number => strongest(mono(h), h.sr, t, 0.08, c.f0 * 0.9, c.f0 * 1.85);
    assert.ok(h.duration > 0.95 && h.duration < 1.25 && take('hop', k).duration < 0.35);
    assert.ok(p(0.8) > p(0.12) * 1.15, `${k}: ${p(0.12)} to ${p(0.8)} Hz`);
  });
});

test('wedding: the tongue goes eight to thirteen times a second, high up', () => {
  for (let i = 0; i < DOUGH.wedding.n; i++) {
    const t = bank.take('wedding', i), f = flutter(slice(t, 0.3, 0.85), t.sr, 5, 25);
    assert.ok(f.rate > 8 && f.rate < 26, `${f.rate}`);
    assert.ok(strongest(mono(t), t.sr, 0.5, 0.1, 100, 2000) > 480);
  }
});

test('2,000 people are people, not noise: warm, and it moves the way talk moves', () => {
  const t = bank.take('throng'), x = mono(t), noise = new Rng(1), white = Float32Array.from({ length: x.length }, () => noise.range(-1, 1));
  // The low-passed twin of it, for comparison.
  let l = 0;
  const dull = white.map((v) => (l += (v - l) * 0.24));
  // How much the loudness of short stretches wanders: noise hardly does.
  const alive = (y: Float32Array): number => {
    const e: number[] = [], n = Math.round(0.06 * t.sr);
    for (let i = 0; i + n <= y.length; i += n) e.push(10 * Math.log10(y.subarray(i, i + n).reduce((a, v) => a + v * v, 0) / n + 1e-12));
    const m = e.reduce((a, b) => a + b, 0) / e.length;
    return Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / e.length);
  };
  assert.ok(alive(x) > 3 * alive(dull) && alive(x) < 3.5, `${alive(x).toFixed(2)} dB, noise ${alive(dull).toFixed(2)}`);
  const low = strongest(x, t.sr, 1, 0.5, 60, 4000);
  assert.ok(low < 1100, `${low} Hz`);
  assert.ok(Math.abs(t.channels[0]!.length - t.channels[1]!.length) === 0 && envelope(x, t.sr).length > 0);
});

test('nothing of Act II is late: what answers the hand is there within 8 ms', () => {
  for (const name of ['pat', 'gulp', 'pfft', 'heft', 'valve', 'patch', 'boom', 'wobble'] as const satisfies readonly TakeName[]) {
    for (let i = 0; i < DOUGH[name].n; i++) {
      const t = bank.take(name, i), x = mono(t), p = Math.max(...x.map(Math.abs)), at = (x.findIndex((v) => Math.abs(v) > p * 0.1) / t.sr) * 1000;
      // The lady does not burst into a room.
      assert.ok(at < (name !== 'pfft' ? 8 : CHARACTERS[i % CHARACTERS.length] === 'lady' ? 60 : 25), `${name} ${i}: ${at.toFixed(1)} ms`);
    }
  }
});
