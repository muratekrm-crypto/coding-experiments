// The sounds themselves, as numbers, without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blank, Tape, type Wave } from '../../src/audio/engine/dsp.ts';
import { loudest, peak, settle } from '../../src/audio/engine/loudness.ts';
import { Random } from '../../src/audio/engine/random.ts';
import { STEAL, Voices, type Voice } from '../../src/audio/engine/voices.ts';
import { iceNote } from '../../src/audio/effects/grains.ts';
import { EVENTS, EVENT_NAMES, type EventName, type Params } from '../../src/audio/effects/events.ts';
import { MAKERS, ready } from '../../src/audio/effects/sounds.ts';
import { bands, dB, RATE, ridge } from './measure.ts';

const VARIANTS: { [K in EventName]?: Params[K][] } = {
  boot: [{ ground: 'grass' }, { ground: 'mud' }, { ground: 'snow' }, { ground: 'ice' }, { ground: 'wood' }, { ground: 'stone' }, { run: true }],
  letterboxFlap: [{}, { move: 'opens' }, { move: 'shuts' }],
  sheep: [{ who: 0 }, { who: 1 }, { who: 2 }],
  songbird: [{ who: 'blackbird' }, { who: 'chaffinch' }, { who: 'tit' }, { who: 'robin' }, { who: 'pigeon' }],
  geese: [{ on: 'water' }, { on: 'ice' }, { on: 'grass' }],
  bull: [{ does: 'breathes' }, { does: 'snorts' }, { does: 'lows' }],
  woodGrows: [{}, { trees: [{ at: 0, x: 0.2, depth: 0.3 }, { at: 0.6, x: 0.9, depth: 0.8, size: 0.4 }] }],
};

function made<K extends EventName>(name: K, how: Params[K], seed: number): Wave[] {
  const given = { x: 0.5, depth: 0.35, scale: [62, 64, 66, 69, 71, 74, 76, 78], step: 0, ...how };
  return ready(name, (MAKERS[name].make as (r: Random, p: typeof given) => Wave | Tape)(new Random(seed), given));
}

/** The middle of the picture, for looking at pitch. */
const mono = (tracks: Wave[]) => (tracks.length > 1 ? tracks[0].map((v, i) => (v + tracks[1][i]) / 2) : tracks[0]);
/** From its louder channel's peak at 0 dB, so that floors mean the same for every sound. */
function lifted(x: Wave): Wave {
  const top = peak(x);
  return x.map((v) => v / top);
}

for (const name of EVENT_NAMES) {
  test(`${name}: sounds at once, ends clean, and is as loud as the list says`, () => {
    for (const how of VARIANTS[name] ?? [{}]) {
      for (const seed of [1, 2, 3]) {
        const what = `${name} ${JSON.stringify(how)} seed ${seed}`;
        const tracks = made(name, how as Params[typeof name], seed);
        const [first] = tracks;
        assert.ok(tracks.every((x) => x.every(Number.isFinite)), `${what}: not a number`);
        assert.ok(Math.abs(loudest(...tracks)) < 1.5, `${what}: ${loudest(...tracks).toFixed(1)} LUFS off`);
        const top = peak(...tracks);
        assert.ok(dB(top) + EVENTS[name].level < -2, `${what}: peak ${(dB(top) + EVENTS[name].level).toFixed(1)} dB`);
        const begins = first.findIndex((_, i) => tracks.some((x) => Math.abs(x[i]) > top * 0.002));
        assert.ok(begins < 0.005 * RATE, `${what}: begins after ${((begins / RATE) * 1000).toFixed(1)} ms`);
        for (const x of tracks) assert.ok(Math.abs(x[0]) < top * 1e-3 && Math.abs(x[x.length - 1]) < top * 1e-3, `${what}: a step at an end`);
        const seconds = first.length / RATE;
        if (how === (VARIANTS[name] ?? [how])[0]) assert.ok(seconds > EVENTS[name].seconds * 0.4 && seconds < EVENTS[name].seconds * 2.6 + 0.3, `${what}: ${seconds.toFixed(2)} s`);
      }
    }
  });
}

test('the same seed gives the same sound, another seed another', () => {
  for (const name of ['boot', 'lakeBursts', 'sheep', 'postmark'] as const) {
    const [a, b, c] = [4, 4, 5].map((seed) => made(name, {}, seed)[0]);
    assert.deepEqual(a.slice(0, 5000), b.slice(0, 5000));
    assert.notDeepEqual(a.slice(0, 5000), c.slice(0, 5000));
  }
});

test('the postmark: a sharp blow, a body between 80 and 160 Hz, and dry', () => {
  for (const seed of [1, 2, 3]) {
    const [x] = made('postmark', {}, seed);
    const top = peak(x);
    const attack = (x.findIndex((v) => Math.abs(v) > top * 0.9) - x.findIndex((v) => Math.abs(v) > top * 0.002)) / RATE;
    assert.ok(attack < 0.003, `attack ${(attack * 1000).toFixed(1)} ms`);
    const [below, body, above] = bands([x], [20, 80, 160, 400], 0, 0.15, 2048);
    assert.ok(body > below + 3 && body > above + 3, `${[below, body, above].map((v) => v.toFixed(0))}`);
    const [early, late] = [[0, 0.1], [0.2, 0.3]].map(([a, b]) => bands([x], [40, 12_000], a, b, 2048)[0]);
    assert.ok(late < early - 25, `after a fifth of a second still ${(late - early).toFixed(0)} dB`);
  }
});

test('the ink drop rises, as a closing bubble does', () => {
  for (const seed of [1, 2, 3]) {
    const line = ridge(lifted(mono(made('inkDrop', {}, seed))), { low: 350, high: 4000, n: 1024, hop: 128, floor: -45 }).filter((p) => p.hertz > 0);
    const loud = line.reduce((a, b) => (b.level > a.level ? b : a));
    const after = line.filter((p) => p.t > loud.t && p.t < loud.t + 0.09);
    assert.ok(after[after.length - 1].hertz > loud.hertz * 1.1, `${loud.hertz.toFixed(0)} to ${after[after.length - 1].hertz.toFixed(0)} Hz`);
  }
});

test('ice sends its high notes first', () => {
  for (const seed of [1, 2, 3]) {
    const x = lifted(iceNote(new Random(seed)).slice());
    const line = ridge(x, { low: 200, high: 12_000, n: 512, hop: 256, floor: -32 }).filter((p) => p.hertz > 0);
    const [first, last] = [line[0], line[line.length - 1]];
    assert.ok(first.hertz > 2500 && last.hertz < 700, `${first.hertz.toFixed(0)} to ${last.hertz.toFixed(0)} Hz`);
    const along = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => line[Math.floor(k * line.length)].hertz);
    assert.ok(along.every((h, i) => i === 0 || h < along[i - 1] * 0.9), `${along.map((h) => h.toFixed(0))} Hz`);
  }
  // And in the finished sound: the treble goes before the bass does.
  const x = mono(made('frost', {}, 1));
  const middle = (low: number, high: number) => {
    let sum = 0, all = 0;
    for (let i = 0; i + 2048 < x.length; i += 1024) {
      const p = 10 ** (bands([x.subarray(i, i + 2048)], [low, high], 0, 2048 / RATE, 2048)[0] / 10);
      sum += p * i;
      all += p;
    }
    return sum / all / RATE;
  };
  assert.ok(middle(4000, 9000) < middle(300, 900) - 0.05, `${middle(4000, 9000).toFixed(2)} s and ${middle(300, 900).toFixed(2)} s`);
});

test('a lasting sound comes round without a seam, and does not wander off its middle', () => {
  const x = blank(3);
  const r = new Random(1);
  for (let i = 0; i < x.length; i++) x[i] = 0.1 * r.swing() + 0.5 * Math.sin((2 * Math.PI * i) / x.length) + Math.sin((2 * Math.PI * 300 * i) / x.length);
  const smooth = x.map((_, i) => 0.5 * Math.sin((2 * Math.PI * i) / x.length) + Math.sin((2 * Math.PI * 300 * i) / x.length));
  settle(smooth, -20);
  settle(x, -20);
  let step = 0;
  for (let i = 1; i < smooth.length; i++) step = Math.max(step, Math.abs(smooth[i] - smooth[i - 1]));
  assert.ok(Math.abs(smooth[0] - smooth[smooth.length - 1]) <= step * 1.05, 'a step where it comes round');
  const slow = x.reduce((sum, v, i) => sum + v * Math.sin((2 * Math.PI * i) / x.length), 0) / x.length;
  assert.ok(Math.abs(slow) < peak(x) * 0.02, `${slow}`);
});

test('quick undos walk the scale', () => {
  const notes = [0, 1, 2, 3].map((step) => {
    const x = made('undo', { step } as object, 1)[0];
    return ridge(x, { low: 200, high: 1500, n: 8192, hop: 512, floor: -200 })[0].hertz;
  });
  const steps = notes.slice(1).map((n, i) => 12 * Math.log2(n / notes[i]));
  assert.ok(steps.every((s) => s < -0.9 && s > -5.5), `${steps.map((s) => s.toFixed(2))} semitones`);
});

test('the voices: never more than the limit, and the dear ones stay', () => {
  const r = new Random(1);
  const voices = new Voices(12);
  const all: { from: number; to: number }[] = [];
  let refused = 0;
  let robbed = 0;
  for (let i = 0; i < 600; i++) {
    const from = r.between(0, 6);
    const to = from + r.between(0.1, 2);
    const rank = r.whole(1, 9);
    if (!voices.room('x', 40, rank, from, to)) {
      refused++;
      continue;
    }
    // What is in its last thirty milliseconds, fading or ending by itself, is making room already.
    const full = { from, to: to - STEAL };
    voices.add({ kind: 'x', rank, from, to, stop: (at) => void (robbed++, full.to = Math.min(full.to, at)) });
    all.push(full);
  }
  for (let t = 0; t < 8; t += 0.004) {
    const n = all.filter((v) => v.from <= t && t < v.to).length;
    assert.ok(n <= 12, `${n} at ${t.toFixed(3)} s`);
  }
  assert.ok(refused > 0 && robbed > 0, `${refused} refused, ${robbed} robbed`);

  const few = new Voices(3);
  const dear: Voice = { kind: 'dear', rank: 9, from: 3, to: 4, stop: () => assert.fail('the dear one was stopped') };
  few.add(dear);
  for (let i = 0; i < 50; i++) if (few.room('cheap', 99, 1, 3.1, 3.5)) few.add({ kind: 'cheap', rank: 1, from: 3.1, to: 3.5, stop() {} });
  assert.equal(few.count(3.4, 'dear'), 1);
});
