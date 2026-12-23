import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioEngine } from '../engine.ts';
import { ACT_1 } from './act1.ts';
import { ACT_2 } from './act2.ts';
import { arrange, cadence, seats, type Mood, type Place } from './arrange.ts';
import { installFakes } from './fake.ts';
import { Music } from './index.ts';
import { Kit, KIT, KIT_NAMES } from './kit.ts';
import { cents, LONG } from './score.ts';
import { CHAIRS, compile, type Chair } from './song.ts';

const song = compile(ACT_2), all = new Set<Chair>(CHAIRS), form = ACT_2.scenes.board.form;
const calm: Mood = { scene: 'board', fill: 0.8, strain: 0, streak: 0, scream: false };
const near = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b} ± ${by}`);

test('Act II: every bar calls on the first beat and answers on the long one', () => {
  for (const name of [...form, 'ride']) {
    const s = song.sections[name]!;
    for (let b = 0; b < s.bars; b++) {
      const at = (l: readonly { at: number }[], t: number): boolean => l.some((n) => n.at === t);
      assert.ok(at(s[s.lead][b]!, 0), `${name} bar ${b + 1}: nobody calls`);
      assert.ok(at(s[s.lead][b]!, LONG), `${name} bar ${b + 1}: no answer`);
      assert.ok(at(s.bass[b]!, 0) && at(s.bass[b]!, LONG), `${name} bar ${b + 1}: bass`);
    }
  }
  for (const name of ['alone', 'light', 'full', 'packed', 'tiptoe', 'nervous', 'frantic', 'ride']) {
    const g = song.grooves[name]!;
    for (const bar of g.drum) assert.ok(bar.some((h) => h.at === LONG && h.what === 'D') && !bar.some((h) => h.at < LONG && h.what === 'D'), `${name}: the big drum belongs to the exhale alone`);
    for (const bar of g.jingle) assert.ok(bar.some((h) => h.at === 0 && h.what === 'I') && !bar.some((h) => h.what === 'I' && !h.soft && h.at > 0), `${name}: "ting" is for the first beat alone`);
  }
});

test('Act II: at any fill and strain both cues are played, by somebody who has the tune', () => {
  for (const fill of [0, 0.15, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1]) {
    for (const strain of [0, 0.6, 0.9]) {
      const m = { ...calm, fill, strain }, band = seats(song, m, new Set());
      for (const [i, name] of form.entries()) {
        for (let bar = 0; bar < 8; bar++) {
          const p: Place = { section: song.sections[name]!, bar, pass: 0, count: i * 8 + bar };
          const id = `${name} ${bar + 1}, fill ${fill}, strain ${strain}`, tune: Chair[] = ['box', 'mandolin', 'tuba', 'lute', 'reed'];
          const a = arrange(song, p, 0, m, band, 0.33), b = arrange(song, p, 1, m, band, 0.33);
          assert.ok(a.some((x) => x.at === 0 && x.what === 'I') && a.some((x) => x.at === 0 && tune.includes(x.chair) && x.vel > 0.7), `${id}: call`);
          assert.ok(b.some((x) => x.at === LONG && x.what === 'D' && x.vel === 1) && b.some((x) => x.at === LONG && tune.includes(x.chair)), `${id}: answer`);
          for (const x of [...a, ...b]) if (x.at === 0 || x.at === LONG) assert.ok(x.late <= 0.0021, `${id}: ${x.chair} is late`);
        }
      }
    }
  }
  assert.deepEqual([0, 0.15, 0.25, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((fill) => seats(song, { ...calm, fill }, new Set()).size), [4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('Act II: more than two minutes before anything but the refrain comes back', () => {
  assert.equal(new Set(form).size, form.length);
  // Even at Act I's pace.
  assert.ok(form.reduce((n, id) => n + song.sections[id]!.bars, 0) * 2.6 > 140);
  const lines = form.flatMap((id) => song.sections[id]![song.sections[id]!.lead].map((bar) => JSON.stringify(bar.map((n) => [n.at, n.step, n.acc]))));
  assert.ok(new Set(lines).size >= lines.length * 0.85, `${new Set(lines).size} different bars of ${lines.length}`);
  // The ferry is an event, and so are the gulls.
  const sea = form.map((id) => song.sections[id]!.sea).join('');
  assert.ok((sea.match(/h/g) ?? []).length === 1 && (sea.match(/g/g) ?? []).length <= 4, sea);
});

test('Act II: notes stay in reach, and the held chords hardly move', () => {
  const reach = { lute: [-500, 1700], reed: [-500, 2150], bass: [-210, 810], box: [-500, 2000], mandolin: [-110, 2150], tuba: [-1210, 710] } as const;
  for (const s of Object.values(song.sections)) {
    for (const [who, [lo, hi]] of Object.entries(reach) as [keyof typeof reach, readonly [number, number]][]) {
      for (const bar of s[who]) for (const n of bar) if (!n.strum) assert.ok(cents(s.mode, n.step, n.acc) >= lo && cents(s.mode, n.step, n.acc) <= hi, `${s.name}: ${who} at ${cents(s.mode, n.step, n.acc)}`);
    }
    let last: readonly number[] | null = null;
    for (const v of s.voicing) for (const c of [v.in, v.out]) {
      if (last) assert.ok(c.reduce((m, x, i) => m + Math.abs(x - last![i]!), 0) / 3 <= 400, `${s.name}: the chords jump`);
      last = c;
    }
  }
});

test('Act II: what is held on the long beat belongs to the harmony', () => {
  const wrong: string[] = [];
  for (const name of [...form, 'ride', 'open', 'again', 'title', 'shop']) {
    const s = song.sections[name]!;
    s.voicing.forEach((v, b) => {
      const tones = v.out.map((c) => ((c % 1200) + 1200) % 1200);
      for (const who of ['box', 'mandolin', 'reed', 'lute', 'tuba', 'bass'] as const) {
        for (const n of s[who][b]!) {
          if (n.strum || n.at !== LONG || n.len < 2) continue;
          const c = ((cents(s.mode, n.step, n.acc) % 1200) + 1200) % 1200;
          if (!tones.some((t) => Math.abs(t - c) < 1)) wrong.push(`${name} bar ${b + 1}: ${who} holds ${Math.round(c)} over ${tones.map(Math.round).join(' ')}`);
        }
      }
    });
  }
  assert.deepEqual(wrong, []);
});

test('Act II: the ending comes home, and the tuba has the last word', () => {
  for (const m of Object.values(ACT_2.modes)) {
    const end = cadence(song, m, all), at = Math.max(...end.filter((x) => x.chair === 'lute').map((x) => x.at));
    for (const x of end) if (x.at === at && x.pitch.length === 1) near(x.pitch[0]! % 1200, 0, 1e-9);
    const last = end.reduce((a, b) => (b.at > a.at ? b : a));
    assert.ok(last.chair === 'tuba' && last.what === 'belch' && last.at > at);
  }
});

installFakes();
const kit = new Kit(1);
while (!kit.prepare(1000));
const takeOf = (b: unknown): string => KIT_NAMES.find((n) => Array.from({ length: KIT[n].n }, (_, i) => kit.ready(n, i) as unknown).includes(b)) ?? '?';

test('from Act I to Act II: out of the old tune, a flourish, and then the dough, on the breath all the way', () => {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), music = new Music(audio, ACT_1, 1, kit);
  let t = 0, phase = 0;
  const beats: number[] = [], parts: string[] = [], run = (s: number, each?: () => void): void => {
    for (const end = t + s; t < end; ) {
      t += 1 / 60;
      ctx.currentTime = t;
      const was = phase;
      phase = (phase + 1 / 60 / 2.8) % 1;
      if (was < 6 / 9 && phase >= 6 / 9) beats.push(t - (phase - 6 / 9) * 2.8);
      each?.();
      audio.update({ time: t, breath: { phase, period: 2.8 } });
    }
  };
  music.onWrite = (_, place) => {
    const id = `${place.section.name}${place.bar + 1}`;
    if (parts.at(-1) !== id) parts.push(id);
  };
  music.set({ scene: 'board', fill: 0.9 });
  run(9);
  music.play(ACT_2);
  parts.length = 0;
  // The scene may change meanwhile: nobody minds.
  run(6);
  music.set({ scene: 'ride' });
  run(5);
  music.set({ scene: 'board', fill: 0.05 });
  run(14);
  // The bar that was under way is finished first.
  assert.deepEqual([...new Set(parts)].slice(1, 9), ['road1', 'road2', 'road3', 'road4', 'open1', 'open2', 'A1', 'A2'], parts.join(' '));
  near(audio.tuning.tonic, 261.63, 0);
  const drums = ctx.started.filter((n) => !n.revoked && ['dum', 'doum'].includes(takeOf(n.buffer))).map((n) => n.start0);
  for (const b of beats.slice(1)) assert.ok(drums.some((d) => Math.abs(d - b) < 0.01), `no drum at ${b}`);
  // Straight in, for a game that is loaded in the middle of the act.
  const again = new Music(audio, ACT_2, 1, kit);
  again.set({ scene: 'board', fill: 0 });
  let first = '';
  again.onWrite = (_, p) => (first ||= p.section.name);
  run(1);
  assert.equal(first, 'A');
});

test('a burst on the way in: the band falls over and finds its places in the new song', () => {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), music = new Music(audio, ACT_1, 1, kit);
  let t = 0;
  const parts: string[] = [], run = (s: number): void => {
    for (const end = t + s; t < end; ) {
      t += 1 / 60;
      ctx.currentTime = t;
      audio.update({ time: t, breath: { phase: (t / 2.6) % 1, period: 2.6 } });
    }
  };
  music.set({ scene: 'board', fill: 0.5 });
  run(4);
  music.play(ACT_2);
  run(6);
  music.burst();
  music.onWrite = (_, p) => void parts.push(p.section.name);
  run(20);
  assert.deepEqual([...new Set(parts)], ['again', 'A']);
});
