import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strongest } from '../../../tools/audio/analysis.ts';
import { AudioEngine } from '../engine.ts';
import { peak } from '../sfx/dsp.ts';
import { loudness } from '../sfx/loudness.ts';
import { newBreath, TimeLock } from '../sfx/timing.ts';
import { ACT_1 } from './act1.ts';
import { arrange, cadence, seats, type Mood, type Place } from './arrange.ts';
import { AHEAD, Conductor, eighthAt, phaseAt, Timeline } from './conductor.ts';
import { FakeNode, installFakes, type FakeContext } from './fake.ts';
import { Music } from './index.ts';
import { Kit, KIT, KIT_LEVEL, KIT_NAMES } from './kit.ts';
import { beat, cents, chord, EIGHTHS, harmony, line, LONG } from './score.ts';
import { CHAIRS, compile, type Chair } from './song.ts';
import { mandolinHz, tubaHz } from './seaside.ts';
import { bassHz, sazHz } from './strings.ts';

const song = compile(ACT_1);
const near = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b} ± ${by}`);
const calm: Mood = { scene: 'board', fill: 0.8, strain: 0, streak: 0, scream: false };
const all = new Set<Chair>(CHAIRS);

// The page

test('notation: slots, holds, rests, shared eighths, marks', () => {
  const [bar] = line("1. (12)3 4_ ~5'>_.");
  assert.deepEqual(bar!.map((n) => [n.at, n.len, n.step]), [[0, 1, 0], [2, 0.5, 0], [2.5, 0.5, 1], [3, 1, 2], [4, 2, 3], [6, 2, 11]]);
  assert.ok(bar![5]!.slide && bar![5]!.fall && !bar![0]!.slide);
  assert.deepEqual(line('6b_ 7#. X_ x..')[0]!.map((n) => [n.acc, n.strum]), [[-1, 0], [1, 0], [0, 2], [0, 1]]);
  assert.deepEqual(beat('d(.k) T. .. D..').map((h) => [h.at, h.what, h.soft]), [[0, 'D', true], [1.5, 'K', true], [2, 'T', false], [6, 'D', false]]);
  assert.deepEqual(harmony('iv>I vii>I'), [{ in: 'iv', out: 'I' }, { in: 'vii', out: 'I' }]);
  assert.deepEqual(chord("7, 2 4'"), [{ step: -1, acc: 0 }, { step: 1, acc: 0 }, { step: 10, acc: 0 }]);
});

test('notation: mistakes are found', () => {
  for (const bad of ['1. 2. 3. 4_', '1. 2. 3. 4____', '8. 2. 3. 4__', '1. 2. 3. (45__', '_. 2. 3. 4__', '1. () 3. 4___']) assert.throws(() => line(bad), Error, bad);
  assert.throws(() => beat('D. Q. .. ...'));
  assert.throws(() => harmony('I'));
  assert.throws(() => compile({ ...ACT_1, scenes: { ...ACT_1.scenes, ride: { ...ACT_1.scenes.ride, form: ['nowhere'] } } }), /nowhere/);
});

test('modes: quarter tones where they belong', () => {
  const { hicaz, ussak } = ACT_1.modes;
  near(cents(hicaz!, 0), 0, 0);
  near(cents(hicaz!, 7 + 2), 1585, 0.01);
  near(cents(hicaz!, -1), -204, 0.01);
  near(cents(hicaz!, 5, -1), 792, 0.01);
  near(cents(ussak!, 1), 150, 0.01, 'the second of uşşak lies between two keys');
});

// The tune

test('Act I: whoever leads arrives on the long beat, with the bass and the big drum; every bar', () => {
  for (const s of Object.values(song.sections)) {
    if (s.name === 'again') continue;
    for (let b = 0; b < s.bars; b++) {
      for (const [who, l] of [['lead', s[s.lead]], ['bass', s.bass]] as const) assert.ok(l[b]!.some((n) => n.at === LONG), `${s.name} bar ${b + 1}: no ${who} on the long beat`);
    }
  }
  for (const [name, g] of Object.entries(song.grooves)) for (const bar of g.drum) assert.ok(bar.some((h) => h.at === LONG && h.what === 'D'), name);
});

test('Act I: more than 90 seconds before anything but the refrain comes back', () => {
  const form = ACT_1.scenes.board.form;
  assert.equal(new Set(form).size, form.length);
  assert.ok(form.reduce((n, id) => n + song.sections[id]!.bars, 0) * ACT_1.bar > 140);
  const lines = form.flatMap((id) => song.sections[id]![song.sections[id]!.lead].map((bar) => JSON.stringify(bar.map((n) => [n.at, n.step, n.acc]))));
  // The opening bar and a few turns are meant to be recognised.
  assert.ok(new Set(lines).size >= lines.length * 0.75, `${new Set(lines).size} different bars of ${lines.length}`);
});

test('Act I: notes stay in reach of the hands, and the accordion hardly moves', () => {
  for (const s of Object.values(song.sections)) {
    for (const [who, lo, hi] of [['lute', -500, 1700], ['reed', -500, 2100], ['bass', -210, 800]] as const) {
      for (const bar of s[who]) for (const n of bar) if (!n.strum) assert.ok(cents(s.mode, n.step, n.acc) >= lo && cents(s.mode, n.step, n.acc) <= hi, `${s.name}: ${who} at ${cents(s.mode, n.step, n.acc)}`);
    }
    let last: readonly number[] | null = null;
    for (const v of s.voicing) for (const c of [v.in, v.out]) {
      if (last) assert.ok(c.reduce((m, x, i) => m + Math.abs(x - last![i]!), 0) / 3 <= 400, `${s.name}: the accordion jumps`);
      last = c;
    }
  }
});

test('arranger: the emptier the bus, the fewer play; the long beat is the loudest of every bar at every mood', () => {
  const who = (fill: number): number => seats(song, { ...calm, fill }, new Set()).size;
  assert.deepEqual([0, 0.2, 0.3, 0.45, 0.65, 0.8, 1].map(who), [2, 3, 4, 5, 6, 7, 8]);
  assert.ok(seats(song, { ...calm, fill: 0.38 }, new Set(['reed'])).has('reed') && !seats(song, { ...calm, fill: 0.38 }, new Set()).has('reed'), 'does not come and go');
  for (const fill of [0, 0.35, 0.7, 1]) {
    for (const strain of [0, 0.6, 0.9]) {
      const m = { ...calm, fill, strain }, band = seats(song, m, new Set());
      for (const s of ACT_1.scenes.board.form.map((id) => song.sections[id]!)) {
        for (let b = 0; b < s.bars; b++) {
          const p: Place = { section: s, bar: b, pass: 0, count: b };
          const weight = (list: ReturnType<typeof arrange>, at: number): number => list.filter((x) => Math.abs(x.at - at) < 0.02).reduce((e, x) => e + x.vel ** 2 * (x.what === 'D' ? 2 : 1), 0);
          const inhale = arrange(song, p, 0, m, band, 0.29), out = arrange(song, p, 1, m, band, 0.29);
          const most = Math.max(...Array.from({ length: 12 }, (_, i) => weight(inhale, i / 2)));
          assert.ok(weight(out, LONG) > most, `${s.name} ${b + 1}, fill ${fill}, strain ${strain}`);
          assert.ok(inhale.length + out.length < 110, `${inhale.length + out.length} sounds in a bar`);
          for (const x of [...inhale, ...out]) assert.ok(Math.abs(x.at - LONG) > 1e-6 || Math.abs(x.late) <= 0.008, 'late on the long beat');
        }
      }
    }
  }
});

test('arranger: same question, same answer; the scream leaves next to nothing; the ending comes home', () => {
  const p: Place = { section: song.sections['C']!, bar: 2, pass: 1, count: 40 };
  assert.deepEqual(arrange(song, p, 0, calm, all, 0.29), arrange(song, p, 0, calm, all, 0.29));
  const cry = arrange(song, p, 1, { ...calm, scream: true }, all, 0.29);
  assert.deepEqual([...new Set(cry.map((x) => x.chair))].sort(), ['drum', 'lute']);
  assert.ok(cry.every((x) => x.vel < 0.6));
  for (const m of Object.values(ACT_1.modes)) {
    const end = cadence(song, m, all), at = Math.max(...end.filter((x) => x.chair === 'lute').map((x) => x.at));
    for (const x of end) if (x.at === at && x.pitch.length === 1) assert.equal(x.pitch[0]! % 1200, 0);
  }
});

// The instruments

const kit = new Kit(1);

/** Seconds that some may take to speak: lips and lungs are not strings. */
const SLOW: Partial<Record<(typeof KIT_NAMES)[number], number>> = { haa: 0.08, squeak: 0.02, tuba: 0.009, belch: 0.012, gull: 0.03, ferry: 0.06, horns: 0.012 };

test('the kit: clean, one level, in tune', () => {
  for (const name of KIT_NAMES) {
    for (let i = 0; i < KIT[name].n; i++) {
      const { data, sr } = kit.piece(name, i), id = `${name} ${i}`, loop = 'loop' in KIT[name];
      assert.ok(data.every(Number.isFinite), `${id}: not a number`);
      assert.ok(Math.abs(data.reduce((a, b) => a + b, 0) / data.length) < 0.004 || name === 'sway', `${id}: DC`);
      const top = peak(data);
      if (!loop) {
        assert.ok(top <= 0.971 && (loudness([data], sr).max > KIT_LEVEL - 0.5 || top > 0.96), `${id}: level`);
        assert.ok(Math.abs(data[0]!) < top * 0.01 && Math.abs(data[data.length - 1]!) < top * 0.01, `${id}: click`);
        assert.ok(data.findIndex((v) => Math.abs(v) > top * 0.1) / sr < (SLOW[name] ?? 0.004), `${id}: slow, ${data.findIndex((v) => Math.abs(v) > top * 0.1) / sr}`);
      } else {
        let step = 0;
        for (let k = 1; k < data.length; k++) step = Math.max(step, Math.abs(data[k]! - data[k - 1]!));
        assert.ok(Math.abs(data[0]! - data[data.length - 1]!) <= step * 1.01, `${id}: seam`);
      }
    }
  }
  const off = (x: Float32Array, sr: number, hz: number, at: number, win: number): number => 1200 * Math.log2(strongest(x, sr, at, win, hz * 0.95, hz * 1.05, 65536) / hz);
  for (let i = 0; i < KIT.sazHard.n; i++) for (const name of ['sazHard', 'sazSoft'] as const) near(off(kit.piece(name, i).data, 48000, sazHz(i), 0.25, 0.4), 0, 4, `${name} ${i}, cents`);
  for (let i = 0; i < KIT.bass.n; i++) near(off(kit.piece('bass', i).data, 24000, bassHz(i), 0.35, 0.5), 0, 4, `bass ${i}, cents`);
  for (let i = 0; i < KIT.mandolin.n; i++) near(off(kit.piece('mandolin', i).data, 48000, mandolinHz(i), 0.12, 0.25), 0, 5, `mandolin ${i}, cents`);
  for (let i = 0; i < KIT.tuba.n; i++) near(off(kit.piece('tuba', i).data, 24000, tubaHz(i), 0.3, 0.8), 0, 12, `tuba ${i}, cents`);
});

// Time

test('the long beat is where the exhale starts, wherever that is', () => {
  for (const exhale of [0.5, 6 / 9, 0.75]) {
    near(phaseAt(LONG, exhale), exhale, 1e-12);
    for (let e = 0; e < EIGHTHS; e += 0.25) near(eighthAt(phaseAt(e, exhale), exhale), e, 1e-9);
  }
});

/** A game that breathes: the period may change at any step, the phase never jumps. Frames come unevenly. */
function breathe(seconds: number, period: (t: number) => number, frame: (time: number, phase: number, period: number, audio: number) => void): number[] {
  const exhales: number[] = [];
  let phase = 0, t = 0, shown = 0, k = 0;
  while (t < seconds) {
    const next = shown + (k % 97 === 50 ? 0.07 : 1 / 60 + 0.004 * Math.sin(k * 1.7));
    k++;
    for (; t < next; t += 1 / 120) {
      const p = phase + 1 / 120 / period(t);
      if (phase < 6 / 9 && p >= 6 / 9) exhales.push(t + (6 / 9 - phase) * period(t));
      phase = p % 1;
    }
    shown = next;
    // The sound card's clock runs a little differently and is read in blocks.
    frame(t, phase, period(t), 3 + Math.floor((t * 1.0001) / 0.0053) * 0.0053);
  }
  return exhales;
}
const PACES: Record<string, (t: number) => number> = {
  'steady 1.6 s': () => 1.6, 'steady 2.6 s': () => 2.6, 'steady 4 s': () => 4,
  'steps, also inside a bar': (t) => (t < 9 ? 2.6 : t < 17.3 ? 1.6 : t < 29.1 ? 4 : 2.2),
  'gliding from 4 s to 1.6 s and back': (t) => 2.8 + 1.2 * Math.cos(t * 0.3),
};

test('phase lock: a cue on the long beat is sent within 10 ms of the exhale, at any pace', () => {
  for (const [name, period] of Object.entries(PACES)) {
    const c = new Conductor(), lock = new TimeLock(), b = newBreath();
    const heard = new Map<number, number>();
    const line = new Timeline(() => {});
    let next = 0;
    const real = breathe(40, period, (time, phase, per, audio) => {
      lock.tell(time, audio);
      Object.assign(b, { phase, period: per });
      c.follow(b, time, audio, lock, 0);
      for (; c.when(next + 6 / 9, lock) < audio + AHEAD + 0.1; next++) {
        const bar = next;
        line.add({ pos: bar + 6 / 9, late: 0, run: (t) => void heard.set(bar, t), undo: () => void heard.delete(bar) });
      }
      line.pump(audio, (pos) => c.when(pos, lock));
    });
    assert.ok(heard.size >= real.length, name);
    real.forEach((t, i) => near((heard.get(i)! - 3) / 1.0001, t, 0.01, `${name}, bar ${i}, seconds`));
    assert.equal(line.dropped, 0, name);
  }
});

test('latency: sounds leave early enough to be heard on the beat', () => {
  const c = new Conductor(), lock = new TimeLock(), b = { ...newBreath(), period: 2 };
  for (let k = 0; k < 10; k++) {
    lock.tell(k / 60, 5 + k / 60);
    b.phase = k / 120;
    c.follow(b, k / 60, 5 + k / 60, lock, 0.08);
  }
  near(c.when(6 / 9, lock), 5 + 4 / 3 - 0.08, 1e-6);
});

// The band on a sound card that only takes notes

interface Rig {
  ctx: FakeContext;
  audio: AudioEngine;
  music: Music;
  /** `still`: the breath stands still. */
  run(seconds: number, o?: { period?: number; still?: boolean; each?: (t: number) => void }): void;
  t: number;
  phase: number;
  dums(): number[];
}
function rig(): Rig {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext });
  while (!kit.prepare(1000));
  const music = new Music(audio, ACT_1, 1, kit);
  const r: Rig = {
    ctx, audio, music, t: 0, phase: 0,
    run(seconds, { period = 2.6, still = false, each } = {}) {
      for (const end = r.t + seconds; r.t < end; ) {
        r.t += 1 / 60;
        ctx.currentTime = r.t;
        if (!still) r.phase = (r.phase + 1 / 60 / period) % 1;
        each?.(r.t);
        audio.update({ time: r.t, breath: { phase: r.phase, period } });
      }
    },
    dums: () => ctx.started.filter((n) => !n.revoked && [0, 1, 2].some((i) => n.buffer === kit.ready('dum', i))).map((n) => n.start0).sort((a, b) => a - b),
  };
  return r;
}
/** When a sound is over: told to stop, or at the end of its take. */
const ends = (n: FakeNode): number => Math.min(n.stop0, n.start0 + ((n.buffer as AudioBuffer | null)?.duration ?? Infinity) / ((n['playbackRate'] as { value: number }).value || 1));
const takeOf = (b: unknown): string => KIT_NAMES.find((n) => Array.from({ length: KIT[n].n }, (_, i) => kit.ready(n, i) as unknown).includes(b)) ?? '?';
const live = (r: Rig): number => r.ctx.started.filter((n) => n instanceof FakeNode && !n.revoked && n.start0 <= r.t && ends(n) > r.t && !n.loop && n.connected > 0).length;

test('band: a minute of play is on the beat, bounded, and cleans up after itself', () => {
  const r = rig();
  r.music.set({ scene: 'board', fill: 1, strain: 0.9 });
  let most = 0, nodes = 0;
  r.run(60, { each: () => ((most = Math.max(most, r.music.stats().cues, live(r))), (nodes = Math.max(nodes, r.audio.stats().nodes))) });
  const beats = r.dums();
  for (let bar = 1; bar < 22; bar++) assert.ok(beats.some((t) => Math.abs(t - (bar + 6 / 9) * 2.6) < 0.01), `bar ${bar}`);
  assert.ok(nodes < 260, `${nodes} nodes`);
  assert.ok(most < 400, `${most} at once`);
  r.music.end();
  r.run(3);
  assert.equal(r.music.stats().notes, 0);
  assert.equal(r.music.stats().cues, 0);
});

test('band: a menu holds the breath, the thin music goes on; afterwards it is back on the beat', () => {
  const r = rig();
  r.music.set({ scene: 'board', fill: 0.7 });
  r.run(10);
  r.music.set({ scene: 'shop' });
  const n = r.ctx.started.length;
  r.run(8, { still: true });
  assert.ok(r.music.stats().free && r.ctx.started.length > n + 15, `${r.ctx.started.length - n} notes in the menu`);
  r.music.set({ scene: 'board' });
  r.run(12);
  assert.ok(!r.music.stats().free);
  const beat = r.dums().filter((t) => t > 24).map((t) => (((t - 8) / 2.6) % 1 + 1) % 1);
  assert.ok(beat.some((p) => Math.abs(p - 6 / 9) < 0.005), `${beat.map((x) => x.toFixed(3))}`);
});

test('band: a jump of the breath, a long sleep and a hundredfold speed do no harm', () => {
  const r = rig();
  r.music.set({ scene: 'board', fill: 0.8 });
  r.run(5);
  r.phase = 0.1;
  r.run(3);
  // The machine was asleep: both clocks are an hour on.
  r.t += 3600;
  const n = r.ctx.started.length;
  r.run(0.1);
  assert.ok(r.ctx.started.length - n < 60, 'does not play what it slept through');
  r.run(4);
  r.run(3, { period: 0.026 });
  assert.ok(r.music.stats().notes < 60);
  r.run(6);
  assert.ok(r.music.stats().section !== '');
});

test('band: the last chance, the burst, and one after another back on their feet', () => {
  const r = rig();
  const parts: string[] = [];
  const chairs = new Map<number, Set<string>>();
  r.music.onWrite = (bar, place, plays) => {
    parts.push(place.section.name);
    if (place.section.name === 'again') for (const p of plays) chairs.set(place.bar, (chairs.get(place.bar) ?? new Set()).add(p.chair));
    void bar;
  };
  r.music.set({ scene: 'board', fill: 1, strain: 0.95 });
  r.run(20);
  const cry = r.t;
  r.music.set({ scream: true });
  r.run(0.5);
  const bells = r.ctx.started.filter((x) => x.buffer && !x.loop && !x.revoked && x.start0 < cry && ends(x) > cry + 0.4);
  assert.equal(bells.length, 0, `${bells.length} notes ring on while they scream`);
  const after = r.ctx.started.filter((x) => x.buffer && !x.loop && !x.revoked && x.start0 > cry + 0.03).map((x) => takeOf(x.buffer));
  assert.deepEqual([...new Set(after)].map((x) => (x === 'sazHard' ? 'sazSoft' : x)).filter((x, i, l) => l.indexOf(x) === i).sort(), ['ka', 'sazSoft'], 'only a tremble and a tap');
  r.run(0.1);
  r.music.burst();
  r.music.set({ scream: false, fill: 0, strain: 0 });
  parts.length = 0;
  const n = r.ctx.started.length;
  r.run(2.2);
  assert.equal(r.ctx.started.length, n, 'silence while they lie there');
  r.run(12);
  assert.equal(parts[0], 'again');
  assert.deepEqual([...chairs.get(0)!], ['drum']);
  assert.ok(chairs.get(1)!.has('lute') && !chairs.get(1)!.has('bass'));
  assert.ok(chairs.get(2)!.has('bass') && !chairs.get(2)!.has('reed'));
  assert.ok(chairs.get(3)!.has('reed'));
});

test('band: pulling away ends the tune at once and goes for a ride', () => {
  const r = rig();
  r.music.set({ scene: 'board', fill: 0.6 });
  r.run(9.3);
  const at = r.t, n = r.ctx.started.length;
  r.music.payout();
  r.run(1.3);
  const ROLL = /^(dum|tek|ka|tap|shake|shiver|slap)$/;
  const sent = r.ctx.started.slice(n).filter((x) => !x.revoked);
  const starts = sent.filter((x) => x.buffer && !ROLL.test(takeOf(x.buffer))).map((x) => x.start0 - at);
  assert.ok(Math.min(...starts) < 0.33 && Math.max(...starts) < 1.05, `${Math.min(...starts)} to ${Math.max(...starts)}`);
  r.run(5);
  const all = r.ctx.started.slice(n).filter((x) => !x.revoked).map((x) => x.start0 - at).sort((a, b) => a - b);
  const gap = Math.max(...all.slice(1).map((t, i) => t - all[i]!));
  assert.ok(gap < 0.65, `the drum rolls on into the next tune, longest gap ${gap.toFixed(2)} s`);
  assert.equal(r.music.stats().section, 'ride');
  near(r.audio.tuning.steps[2]!, 3.85, 1e-9);
  near(r.audio.tuning.steps[6]!, 10.86, 1e-9, 'coins ring in the mode of the ride');
});

test('band: another song starts with a bar', () => {
  const r = rig();
  r.music.set({ scene: 'board', fill: 0.4 });
  r.run(4);
  r.music.play({ ...ACT_1, id: 'other', tonic: 261.63, tone: { reed: { shift: -12, dull: 1800 } } });
  assert.equal(r.audio.tuning.tonic, 293.66);
  r.run(3);
  assert.equal(r.audio.tuning.tonic, 261.63);
});
