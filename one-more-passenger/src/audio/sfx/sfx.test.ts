import assert from 'node:assert/strict';
import { test } from 'node:test';
import { envelope, flutter, onsets, strongest } from '../../../tools/audio/analysis.ts';
import { AudioEngine } from '../engine.ts';
import { DoughSounds } from './act2.ts';
import { ParcelSounds } from './act3.ts';
import { CitySounds } from './act4.ts';
import { Bank, LEVEL, RECIPES, TAKE_NAMES, type Take, type TakeName } from './bank.ts';
import { defaults, SOUND_IDS, SOUNDS } from './catalogue.ts';
import { peak } from './dsp.ts';
import { EndSounds } from './finale.ts';
import { PaperSounds } from './paper.ts';
import { climb, Sfx } from './index.ts';
import { loudness } from './loudness.ts';
import { MoodSounds } from './moods.ts';
import { airflow, HICAZ, lungs, newBreath, note, TimeLock, until } from './timing.ts';
import { SPEAKER_IDS } from './voice.ts';

const bank = new Bank(1);
const mono = (t: Take): Float32Array => t.channels[0]!;
const each = (fn: (name: TakeName, i: number, t: Take, loop: boolean) => void): void => {
  for (const name of TAKE_NAMES) for (let i = 0; i < RECIPES[name].n; i++) fn(name, i, bank.take(name, i), 'loop' in RECIPES[name]);
};
const cents = (a: number, b: number): number => 1200 * Math.log2(a / b);

test('every take is clean: numbers only, no clipping, no DC, level as agreed', () => {
  each((name, i, t, loop) => {
    const id = `${name} ${i}`;
    for (const c of t.channels) {
      assert.ok(c.every(Number.isFinite), `${id}: not a number`);
      assert.ok(Math.abs(c.reduce((a, b) => a + b, 0) / c.length) < 0.004, `${id}: DC`);
    }
    const top = Math.max(...t.channels.map(peak));
    assert.ok(top <= 0.971, `${id}: peak ${top}`);
    const l = loudness(t.channels, t.sr).max;
    // Very short ones stop at full scale instead.
    assert.ok(l < LEVEL + (loop ? 1.5 : 0.1) && (l > LEVEL - 1 || top > 0.96), `${id}: ${l.toFixed(1)} LUFS`);
  });
});

test('one-shots start at once and start and end in silence', () => {
  each((name, i, t, loop) => {
    if (loop) return;
    const x = mono(t), p = peak(x), id = `${name} ${i}`;
    assert.ok(Math.abs(x[0]!) < p * 0.01 && Math.abs(x[x.length - 1]!) < p * 0.01, `${id}: click`);
    const first = x.findIndex((v) => Math.abs(v) > p * 0.03) / t.sr;
    // A phrase may begin with lips still shut; snores and seams come up slowly, and a million people need a moment.
    const calm: TakeName[] = ['snore', 'stretch', 'calm', 'panic', 'shout', 'family', 'team', 'wedding', 'bag', 'mill'];
    assert.ok(first < (name === 'lungful' || name === 'groan' ? 0.25 : calm.includes(name) ? 0.06 : 0.03), `${id}: silent for ${(first * 1000).toFixed(0)} ms`);
  });
  for (const name of ['grab', 'popPerfect', 'popGood', 'thud', 'press', 'dab', 'tongue'] as const) {
    const x = mono(bank.take(name));
    assert.ok(x.findIndex((v) => Math.abs(v) > peak(x) * 0.1) / 48 < 2, `${name}: slow`);
  }
});

test('loops have no seam', () => {
  each((name, i, t, loop) => {
    if (!loop) return;
    for (const x of t.channels) {
      let step = 0;
      for (let k = 1; k < x.length; k++) step = Math.max(step, Math.abs(x[k]! - x[k - 1]!));
      assert.ok(Math.abs(x[0]! - x[x.length - 1]!) <= step, `${name} ${i}: jump`);
    }
  });
});

test('no two takes of a sound are alike', () => {
  for (const name of TAKE_NAMES) {
    for (let i = 1; i < RECIPES[name].n; i++) assert.notDeepEqual(mono(bank.take(name, i)).slice(0, 2000), mono(bank.take(name, i - 1)).slice(0, 2000), name);
  }
});

test('the same seed makes the same takes, in whatever order they are asked for', () => {
  const a = new Bank(5), b = new Bank(5);
  while (!a.prepare(1000));
  for (const name of ['grunt', 'few', 'popPerfect'] as const) assert.deepEqual(mono(b.take(name)), mono(a.take(name)));
  assert.equal(a.progress, 1);
});

test('pop: the pitch shoots up within 60 ms and rings in tune', () => {
  for (const name of ['popPerfect', 'popGood'] as const) {
    for (let i = 0; i < RECIPES[name].n; i++) {
      const x = mono(bank.take(name, i));
      const a = strongest(x, 48000, 0.003, 0.006, 150, 3000), b = strongest(x, 48000, 0.032, 0.02, 350, 3000);
      assert.ok(b > a * 1.25, `${name} ${i}: ${a.toFixed(0)} to ${b.toFixed(0)} Hz`);
    }
  }
  assert.ok(Math.abs(cents(strongest(mono(bank.take('popPerfect')), 48000, 0.17, 0.12, 500, 1200), 806)) < 25);
});

test('raspberry: lips flap 20 to 60 times a second, and slow down', () => {
  for (let i = 0; i < 4; i++) {
    const x = mono(bank.take('raspberry', i)), f = flutter(x, 48000, 12, 90);
    assert.ok(f.rate >= 20 && f.rate <= 60 && f.depth > 0.4, `${i}: ${f.rate} Hz, ${f.depth.toFixed(2)}`);
    const half = x.length >> 1;
    assert.ok(flutter(x.slice(half), 48000, 12, 90).rate < flutter(x.slice(0, half), 48000, 12, 90).rate + 2, `${i}: does not slow down`);
  }
});

test('vowels: "ay" goes from an open mouth to a narrow one, whoever says it', () => {
  SPEAKER_IDS.forEach((who, i) => {
    const t = bank.take('ay', i), x = mono(t);
    // The first formant holds nearly all of the strength below 1.5 kHz.
    const centre = (at: number): number => {
      const n = Math.round(0.03 * t.sr), a = Math.round(at * t.sr);
      let hi = 0, all = 0, prev = 0;
      for (let k = a; k < a + n; k++) (hi += (x[k]! - prev) ** 2), (all += x[k]! ** 2), (prev = x[k]!);
      return Math.sqrt(hi / all);
    };
    assert.ok(centre(0.07) > centre(t.duration - 0.09) * 1.35, `${who}: ${centre(0.07).toFixed(3)} to ${centre(t.duration - 0.09).toFixed(3)}`);
  });
});

test('voices: a child speaks higher than a big man', () => {
  const pitch = (who: number): number => strongest(mono(bank.take('hmm', who)), 24000, 0.2, 0.08, 60, 520);
  assert.ok(pitch(SPEAKER_IDS.indexOf('cocuk')) > 2 * pitch(SPEAKER_IDS.indexOf('usta')));
});

test('slide whistle goes up, then down; the hubcap taps faster and faster', () => {
  const x = mono(bank.take('slide')), f = (t: number): number => strongest(x, 48000, t, 0.03, 200, 3000);
  assert.ok(f(0.3) > 1.8 * f(0.03) && f(0.3) > 2.5 * f(0.98));
  for (let i = 0; i < 2; i++) {
    const at = onsets(mono(bank.take('hubcap', i)), 48000), gaps = at.slice(1).map((t, k) => t - at[k]!), n = gaps.length >> 2;
    const mean = (g: number[]): number => g.reduce((a, b) => a + b, 0) / g.length;
    assert.ok(at.length > 12 && mean(gaps.slice(0, n)) > 2 * mean(gaps.slice(-n - 1, -1)), `${i}: ${gaps.map((g) => Math.round(g * 1000)).join(' ')} ms`);
  }
});

test('what plays notes is in tune within 12 cents', () => {
  const list: [TakeName, number, number][] = [['coin', 587.33, 0.12], ['chime', 587.33, 0.25], ['brassLong', 293.66, 0.12]];
  for (const [name, f, at] of list) {
    const c = cents(strongest(mono(bank.take(name)), 48000, at, 0.14, f * 0.8, f * 1.25, 32768), f);
    assert.ok(Math.abs(c) < 12, `${name}: ${c.toFixed(1)} cents`);
  }
});

test('coins climb, and after the top the hand-over is smooth', () => {
  for (let s = 1; s <= 10; s++) assert.ok(note(HICAZ, climb(s)[0]!.note) > note(HICAZ, climb(s - 1)[0]!.note));
  for (let s = 11; s < 60; s++) {
    const l = climb(s);
    assert.ok(Math.abs(l.reduce((e, x) => e + x.gain ** 2, 0) - 1) < 1e-9);
    assert.ok(l.every((x) => x.gain < 0.05 || note(HICAZ, x.note) < 294 * 6), 'shrill');
  }
  assert.ok(Math.abs(note(HICAZ, 7) - 587.32) < 0.01 && Math.abs(note(HICAZ, -7) - 146.83) < 0.01);
});

test('loudness: a sine of 0 dB reads -3 LUFS, and the level counts, not the length', () => {
  const sine = (s: number, a: number): Float32Array => Float32Array.from({ length: s * 48000 }, (_, i) => a * Math.sin((2 * Math.PI * 997 * i) / 48000));
  assert.ok(Math.abs(loudness([sine(1, 1)], 48000).max + 3) < 0.1);
  assert.ok(Math.abs(loudness([sine(6, 0.1)], 48000).whole + 23) < 0.1);
  assert.equal(loudness([new Float32Array(4800)], 48000).max, -120);
  assert.ok(envelope(sine(1, 1), 48000).every((e) => Math.abs(e - Math.SQRT1_2) < 0.05));
});

test('time lock: rides out uneven frames, starts afresh after a pause', () => {
  const t = new TimeLock();
  assert.equal(t.ready, false);
  let game = 0;
  for (let k = 0; k < 600; k++) {
    game += 1 / 60;
    t.tell(game, 5 + game + 0.008 * Math.sin(k * 2.3));
  }
  assert.equal(t.jumps, 1);
  assert.ok(Math.abs(t.toAudio(game + 1) - (6 + game)) < 0.002, 'jitter gets through');
  assert.ok(Math.abs(t.toGame(t.toAudio(3)) - 3) < 1e-9);
  t.tell(game + 1 / 60, 9 + game);
  assert.equal(t.jumps, 2);
  assert.ok(Math.abs(t.toAudio(game + 1 / 60) - (9 + game)) < 1e-9);
  t.tell(game + 1 / 30, 9 + game + 1 / 30, 0.5);
  assert.ok(Math.abs(t.toAudio(game + 1 / 30 + 1) - (11 + game + 1 / 30)) < 1e-9, 'half speed takes twice as long');
});

test('breath: in for two thirds of the bar, out on the long beat', () => {
  const b = newBreath();
  assert.equal(lungs({ ...b, phase: 0 }), 0);
  assert.equal(lungs({ ...b, phase: b.exhale }), 1);
  assert.ok(airflow({ ...b, phase: 0.3 }) > 0.9 && airflow({ ...b, phase: 5 / 6 }) < -0.9);
  assert.ok(Math.abs(until({ ...b, phase: 0.5 }, b.exhale) - b.period / 6) < 1e-9);
  assert.ok(Math.abs(until({ ...b, phase: 0.9 }, 0.1) - 0.2 * b.period) < 1e-9);
  assert.equal(until({ ...b, phase: 0.5 }, 0.5), b.period);
});

test('the catalogue lists every function, and all of them are harmless without sound', () => {
  const own = ['constructor', 'silence', 'whole', 'end', 'shot', 'near', 'say', 'ring', 'blow', 'deep', 'letGo', 'hold', 'echo', 'hush', 'stopPassage', 'alone', 'weather'];
  const names = [Sfx, PaperSounds, EndSounds, CitySounds, ParcelSounds, MoodSounds, DoughSounds].flatMap((c) => Object.getOwnPropertyNames(c.prototype)).filter((n) => !own.includes(n));
  assert.deepEqual([...SOUND_IDS].sort(), names.sort());
  const sfx = new Sfx(new AudioEngine());
  for (const s of SOUNDS) (sfx[s.id] as (p: unknown) => unknown).call(sfx, defaults(s));
  sfx.silence();
});
