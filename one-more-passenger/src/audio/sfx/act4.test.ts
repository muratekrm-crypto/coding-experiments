import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strongest } from '../../../tools/audio/analysis.ts';
import { AudioEngine, type Shot } from '../engine.ts';
import { installFakes } from '../music/fake.ts';
import { GESTURES, GIANTS, type RuleSound } from './act4.ts';
import { Bank } from './bank.ts';
import { ENDING_SOUND } from './finale.ts';
import { Sfx } from './index.ts';
import { HICAZ } from './timing.ts';

const bank = new Bank(1);

/** A desk without a sound card, with a bar of `period` seconds, which notes what is asked of it and for when. */
function desk(period = 3) {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), sfx = new Sfx(audio), shots: (Shot & { at: number })[] = [], play = audio.play.bind(audio);
  Object.assign(audio, { bank });
  audio.play = (s) => (shots.push({ ...s, at: ctx.currentTime + (s.delay ?? 0) }), play(s));
  let t = 0;
  const run = (secs: number, each?: (t: number) => void): void => {
    for (const end = t + secs; t < end - 1e-9; ) {
      ctx.currentTime = t += 1 / 60;
      audio.update({ time: t, breath: { phase: (t / period) % 1, period } });
      each?.(t);
    }
  };
  return { ctx, audio, sfx, shots, run, period };
}
type Desk = ReturnType<typeof desk>;
const only = (d: Desk, take: string): number[] => d.shots.filter((s) => s.take === take).map((s) => s.at);
/** Seconds between a time and the nearest one at which the bar is at `phase`. */
const off = (at: number, phase: number, period: number): number => {
  const x = (((at / period - phase) % 1) + 1.5) % 1;
  return Math.abs(x - 0.5) * period;
};

test('what falls on a beat is there within 10 ms, once a bar, at any tempo', () => {
  for (const period of [1.6, 3, 4.4]) {
    const hear = (kind: RuleSound['kind'], p: Partial<RuleSound>): Desk => {
      const d = desk(period);
      d.run(6 * period, () => d.sfx.rule({ kind, ...p }));
      return d;
    };
    const near = (list: number[], phases: number[], per: number, what: string): void => {
      assert.ok(Math.abs(list.length - 6 * per) <= per, `${what}: ${list.length} in 6 bars`);
      for (const at of list) assert.ok(Math.min(...phases.map((q) => off(at, q, period))) < 0.01, `${what} at ${at.toFixed(3)} with bars of ${period} s`);
    };
    near(only(hear('campus', { noise: 0.2 }), 'snore'), [6 / 9], 1, 'snore');
    near(only(hear('factory', { whistle: 2 }), 'clock'), [0, 2 / 9, 4 / 9, 6 / 9], 4, 'clock');
    near(only(hear('factory', { whistle: 0.5 }), 'clock'), [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => k / 9), 9, 'last bar');
    near(only(hear('ministry', {}), 'clock'), [0, 2 / 9, 4 / 9], 3, 'pencil');
  }
});

test('airport: two pulses, an hour is a semitone and a 24th of a bar, and at last they are one', () => {
  for (const lag of [12, 6, 1, 0]) {
    const d = desk(3);
    d.run(9, () => d.sfx.rule({ kind: 'airliner', lag }));
    const all = d.shots.filter((s) => s.take === 'pulse'), ours = all.filter((s) => s.x! < 1100), theirs = all.filter((s) => s.x! > 1100);
    assert.ok(ours.length >= 2 && theirs.length >= 2);
    for (const s of ours) assert.ok(off(s.at, 6 / 9, 3) < 0.01);
    for (const s of theirs) assert.ok(off(s.at, 6 / 9 - lag / 24, 3) < 0.01);
    assert.ok(Math.abs(12 * Math.log2(ours[0]!.rate! / theirs[0]!.rate!) - lag) < 1e-6);
  }
});

test('soap: silent without a hand, says once that it holds', () => {
  const d = desk();
  d.run(1, () => d.sfx.rule({ kind: 'hamam', dry: 0.5, held: false }));
  d.run(1, () => d.sfx.rule({ kind: 'hamam', dry: 0.9, sticks: false }));
  assert.equal(d.shots.filter((s) => s.take === 'plop' && s.i === 2).length, 0);
  d.run(1, () => d.sfx.rule({ kind: 'hamam', dry: 1, sticks: true }));
  assert.equal(d.shots.filter((s) => s.take === 'plop' && s.i === 2).length, 1);
});

test('pier: the glasses arrive on the side they lean to, once a side', () => {
  const d = desk();
  d.run(12, (t) => d.sfx.rule({ kind: 'ferry', x: 1200, lean: Math.sin((Math.PI * t) / 3) }));
  const sides = d.shots.filter((s) => s.take === 'clinks').map((s) => s.x === 1200);
  assert.deepEqual(sides, [true, false, true, false]);
});

test('laps, floors and stamps climb, and every gesture has a sound', () => {
  const tones = (fn: (sfx: Sfx, n: number) => void, take: string, n: number): number[] => Array.from({ length: n }, (_, k) => {
    const d = desk();
    d.run(0.1);
    fn(d.sfx, k + 1);
    return d.shots.find((s) => s.take === take)!.rate!;
  });
  for (const list of [
    tones((s, n) => s.gesture({ what: 'lap', n }), 'tine', 4), tones((s, n) => s.gesture({ what: 'lap', n }), 'terrace', 4), tones((s, n) => s.gesture({ what: 'folds', n }), 'storey', 7), tones((s, n) => s.stamp({ n }), 'tine', 9),
    tones((s, n) => s.gesture({ what: 'nearer', n: 12 - n }), 'tine', 12),
  ]) for (let k = 1; k < list.length; k++) assert.ok(list[k]! > list[k - 1]!);
  for (const what of GESTURES) {
    const d = desk();
    d.run(0.1);
    d.sfx.gesture({ what, n: 0.5 });
    assert.ok(d.shots.length > 0, what);
  }
});

test('each giant has its own voice and its own stuff', () => {
  const used = new Set<string>();
  for (const kind of GIANTS) {
    const d = desk();
    d.run(0.1);
    d.sfx.bite({ kind, cry: true });
    used.add(d.shots.map((s) => (s.take === 'cry' ? `cry${s.i}` : s.take === 'bite' ? `bite${s.i! >> 1}` : '')).join(''));
  }
  assert.equal(used.size, GIANTS.length);
});

test('it all goes: no nodes are left when a district is over', () => {
  const d = desk();
  d.run(0.5);
  const idle = d.audio.stats().nodes;
  for (const kind of GIANTS) {
    const h = d.sfx.giant({ kind, force: 0.5 });
    d.run(0.4, () => (h?.set({ force: 0.8, door: 0.5 }), d.sfx.rule({ kind, lean: 0.5, dry: 0.5, laps: 2, whistle: 0.5 })));
    h?.release(true);
  }
  d.sfx.rule({ kind: 'ferry', off: true });
  d.sfx.breeze({ force: 1 });
  d.sfx.pouring({ flow: 1 });
  d.sfx.rolling({ speed: 1 });
  d.run(0.5);
  d.sfx.silence();
  d.run(6);
  assert.equal(d.audio.stats().nodes, idle);
});

test('the last shove is the first pop of Act I, in whatever key the city is; it ends everything but the wind', () => {
  const first = desk(), last = desk();
  first.run(0.1);
  first.sfx.pop({ grade: 'perfect', streak: 1 });
  last.audio.tuning = { tonic: 329.63, steps: HICAZ.steps };
  last.run(1, () => (last.sfx.breeze({ force: 0.5 }), last.sfx.crowd({ people: 999_999 })));
  const windy = last.audio.stats().nodes;
  last.sfx.lastShove();
  const [a, b] = [first.shots.at(-1)!, last.shots.at(-1)!];
  assert.equal(b.take, a.take);
  assert.ok(Math.abs(b.rate! - a.rate!) < 1e-9 && b.vary === 0 && b.inside);
  last.run(3);
  const calm = last.audio.stats().nodes;
  assert.ok(calm < windy);
  last.sfx.breeze({ force: 0 });
  last.run(3);
  assert.ok(last.audio.stats().nodes < calm, 'the wind had gone already');
});

test('"Inecek var": up on "cek", down on "var", with a stop in between; and the times of the ending are in order', () => {
  const t = bank.take('inecek'), x = t.channels[0]!;
  const f0 = (at: number, top = 460): number => strongest(x, t.sr, at, 0.08, 150, top);
  const [ne, cek, var_, end] = [f0(0.1), f0(0.5), f0(0.95), f0(1.25, 300)];
  assert.ok(cek > ne * 1.2 && var_ < cek && end < var_ * 0.9, `${[ne, cek, var_, end].map(Math.round).join(' ')} Hz`);
  const level = (a: number, b: number): number => Math.sqrt(x.slice(Math.round(a * t.sr), Math.round(b * t.sr)).reduce((s, v) => s + v * v, 0) / ((b - a) * t.sr));
  // "k" is closed.
  assert.ok(level(0.73, 0.78) < 0.25 * level(0.45, 0.65), `k: ${level(0.73, 0.78).toFixed(3)} of ${level(0.45, 0.65).toFixed(3)}`);
  const times = Object.values(ENDING_SOUND);
  assert.deepEqual([...times].sort((p, q) => p - q), times);
});
