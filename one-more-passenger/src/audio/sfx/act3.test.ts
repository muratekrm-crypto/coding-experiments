import assert from 'node:assert/strict';
import { test } from 'node:test';
import { envelope, strongest } from '../../../tools/audio/analysis.ts';
import { DEEPEST, OPEN, smallness, veil } from '../depth.ts';
import { AudioEngine, type Shot } from '../engine.ts';
import { installFakes } from '../music/fake.ts';
import { Bank, type TakeName } from './bank.ts';
import { Sfx } from './index.ts';

const bank = new Bank(1);

test('the way down: every level grows quieter, duller and narrower with every step away from it, without a jump', () => {
  const step = 0.01;
  for (const bus of ['effects', 'crowd', 'music'] as const) for (const level of [0, 1, 2]) {
    let last = veil(bus, level, 0);
    for (let d = step; d <= DEEPEST + 1e-9; d += step) {
      const v = veil(bus, level, d), nearer = d <= level + 1e-9, id = `${bus} ${level} at ${d.toFixed(2)}`;
      for (const k of ['hz', 'gain', 'width'] as const) assert.ok(nearer ? v[k] >= last[k] - 1e-9 : v[k] <= last[k] + 1e-9, `${id}: ${k}`);
      assert.ok(Math.abs(20 * Math.log10(v.gain / last.gain)) < 0.5 && Math.abs(Math.log2(v.hz / last.hz)) < 0.6 && Math.abs(v.width - last.width) < 0.02, `${id}: jumps`);
      last = v;
    }
    assert.deepEqual(veil(bus, level, level), { hz: OPEN, gain: 1, width: 1 });
  }
  assert.ok(smallness(0) === 1 && smallness(1) < smallness(2));
});

/** A desk without a sound card, which notes what is asked of it. */
function desk() {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), sfx = new Sfx(audio), shots: Shot[] = [], play = audio.play.bind(audio);
  audio.play = (s) => (shots.push(s), play(s));
  let t = 0;
  const run = (secs: number, each?: (t: number) => void): void => {
    for (const end = t + secs; t < end; ) {
      ctx.currentTime = t += 1 / 60;
      each?.(t);
      audio.update({ time: t });
    }
  };
  return { ctx, audio, sfx, shots, run };
}

test('the street has no more nodes than before until the first dive', () => {
  const { audio, sfx, run } = desk(), before = audio.stats().nodes;
  run(0.2, () => (sfx.dive({ depth: 0 }), sfx.hull({ strain: 0.5 })));
  assert.equal(audio.stats().nodes, before);
  run(0.2, () => sfx.dive({ depth: 0.5 }));
  assert.ok(audio.stats().nodes > before);
  // One plup for each window, whichever way, and none for standing in it.
  run(0.5, () => sfx.dive({ depth: 0.2 }));
  sfx.dive({ depth: 0 });
  // It ends by itself.
  run(3);
  assert.equal(audio.stats().nodes, before + 39);
});

test('dive: a plup where the window is, one for each, both ways', () => {
  const { sfx, shots, run } = desk();
  run(4, (t) => sfx.dive({ depth: 1 - Math.cos((t * Math.PI) / 2) }));
  assert.equal(shots.filter((s) => s.take === 'plup').length, 4);
});

test('fold: climbs while one follows the other, starts again after a while, and is never the same twice', () => {
  const { sfx, shots, run } = desk(), said: string[] = [], tops: number[] = [], steps: number[] = [];
  const fold = (): void => {
    shots.length = 0;
    steps.push(sfx.fold({ tight: 0.7, size: 0.4 }));
    const tines = shots.filter((s) => s.take === 'tine');
    said.push(`${shots.find((s) => s.take === 'flop')!.i} ${tines.map((s) => s.rate!.toFixed(2)).join(' ')}`);
    tops.push(Math.max(...tines.map((s) => s.rate!)));
  };
  for (let k = 0; k < 7; k++) (fold(), run(4));
  assert.deepEqual(steps, [0, 1, 2, 3, 4, 5, 6]);
  tops.slice(1).forEach((x, i) => assert.ok(x > tops[i]! * 0.999, `fold ${i + 2} is lower: ${tops.map((y) => y.toFixed(2)).join(' ')}`));
  run(19);
  fold();
  assert.equal(steps.at(-1), 0);
  // Several hundred of them.
  for (let k = 0; k < 300; k++) (fold(), run(k % 6 === 5 ? 19 : 2));
  for (let k = 1; k < said.length; k++) for (let b = 1; b <= 3 && b <= k; b++) assert.notEqual(said[k]!.split(' ')[0], said[k - b]!.split(' ')[0]);
  assert.ok(new Set(said).size > 60, `${new Set(said).size} different folds`);
});

test('levels: a sound two walls away is not played, and what is near is not pushed out by what is far', () => {
  const { sfx, audio, shots } = desk();
  audio.dive(0);
  sfx.pop({ grade: 'perfect', level: 2 });
  assert.equal(audio.stats().voices, 0);
  audio.dive(1);
  for (let k = 0; k < 60; k++) sfx.pop({ grade: 'perfect', level: 0 });
  sfx.fold({ tight: 1, level: 1 });
  assert.ok(audio.stats().voices <= 40 && shots.length > 60);
  assert.ok(audio.play({ take: 'flop', level: 1, rank: 6 }) !== null);
});

test('silence ends everything of Act III', () => {
  const { sfx, audio, run } = desk();
  run(1, (t) => (sfx.dive({ depth: t }), sfx.hull({ strain: 0.9 }), sfx.crowd({ people: 20, level: 1 })));
  sfx.folding({ tight: 1 });
  sfx.silence();
  run(3);
  assert.equal(audio.stats().voices, 0);
  assert.equal(audio.stats().nodes, 37 + 39);
});

test('the toys are in tune, and the tuned takes really are what the mix takes them for', () => {
  for (const [take, hz] of [['tine', 1174.66], ['twang', 293.66], ['dong', 587.33]] as [TakeName, number][]) {
    const t = bank.take(take, 0), at = strongest(t.channels[0]!, t.sr, take === 'twang' ? 0.1 : 0.06, 0.16, hz * 0.8, hz * 1.25, 32768);
    assert.ok(Math.abs(1200 * Math.log2(at / hz)) < 12, `${take}: ${at.toFixed(1)} Hz`);
  }
  // A flop speaks at once: it is what the hand waits for.
  for (let i = 0; i < 8; i++) {
    const t = bank.take('flop', i), e = envelope(t.channels[0]!, t.sr, 0.004, 0.001), top = Math.max(...e);
    assert.ok(e.findIndex((x) => x > 0.1 * top) < 14, `flop ${i} comes late`);
  }
});
