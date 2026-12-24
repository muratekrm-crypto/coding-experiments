import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioEngine } from '../engine.ts';
import { ACT_2 } from './act2.ts';
import { ACT_3 } from './act3.ts';
import { arrange, cadence, seats, type Mood, type Place } from './arrange.ts';
import { MAX_NOTES, MAX_TOYS } from './band.ts';
import { installFakes } from './fake.ts';
import { Music } from './index.ts';
import { Kit, KIT, KIT_NAMES } from './kit.ts';
import { cents, LONG } from './score.ts';
import { CHAIRS, compile, levelOf, type Chair } from './song.ts';

const song = compile(ACT_3), form = ACT_3.scenes.board.form;
const deep = [{ fill: 0.8, strain: 0 }, { fill: 0.8, strain: 0 }];
const calm: Mood = { scene: 'board', fill: 0.8, strain: 0, streak: 0, scream: false, inside: deep };
const near = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b} ± ${by}`);
const pages = function* (): Generator<Place> {
  for (const [i, name] of form.entries()) for (let bar = 0; bar < 8; bar++) yield { section: song.sections[name]!, bar, pass: 0, count: i * 8 + bar };
};

test('Act III: every bar calls on the first beat and answers on the long one, in the street and in the belly', () => {
  for (const name of [...form, 'ride']) {
    const s = song.sections[name]!;
    for (let b = 0; b < s.bars; b++) {
      const at = (l: readonly { at: number }[], t: number): boolean => l.some((n) => n.at === t);
      for (const l of [s[s.lead], s.bass, s.comb]) assert.ok(at(l[b]!, 0) && at(l[b]!, LONG), `${name} bar ${b + 1}`);
    }
  }
  for (const name of ['alone', 'light', 'full', 'packed', 'tiptoe', 'nervous', 'frantic', 'ride', ...ACT_3.toys!.grooves.map((g) => g[1]), 'toynervous']) {
    const g = song.grooves[name]!;
    for (const bar of g.drum) assert.ok(bar.some((h) => h.at === LONG && h.what === 'D') && !bar.some((h) => h.at < LONG && h.what === 'D'), `${name}: the big drum belongs to the exhale alone`);
    for (const bar of g.jingle) assert.ok(bar.some((h) => h.at === 0 && h.what === 'I') && !bar.some((h) => h.what === 'I' && !h.soft && h.at > 0), `${name}: "ting" is for the first beat alone`);
  }
});

test('Act III: seven different pages, no note out of reach, held notes belong to the harmony', () => {
  assert.equal(new Set(form).size, form.length);
  const lines = form.flatMap((id) => song.sections[id]![song.sections[id]!.lead].map((bar) => JSON.stringify(bar.map((n) => [n.at, n.step, n.acc]))));
  assert.ok(new Set(lines).size >= lines.length * 0.85, `${new Set(lines).size} different bars of ${lines.length}`);
  const reach = { lute: [-500, 1700], reed: [-500, 2150], bass: [-500, 810], box: [-500, 2000], mandolin: [-110, 2150], tuba: [-1700, 200], comb: [-500, 2410] } as const, wrong: string[] = [];
  for (const s of Object.values(song.sections)) {
    for (const [who, [lo, hi]] of Object.entries(reach) as [keyof typeof reach, readonly [number, number]][]) s[who].forEach((bar, b) => {
      const tones = s.voicing[b]!.out.map((c) => ((c % 1200) + 1200) % 1200);
      for (const n of bar) {
        if (n.strum) continue;
        const c = n.cents ?? cents(s.mode, n.step, n.acc);
        if (c < lo || c > hi) wrong.push(`${s.name} ${b + 1}: ${who} at ${c}`);
        if (n.at === LONG && n.len >= 2 && !tones.some((t) => Math.abs(t - (((c % 1200) + 1200) % 1200)) < 1)) wrong.push(`${s.name} ${b + 1}: ${who} holds ${Math.round(c)} over ${tones.map(Math.round).join(' ')}`);
      }
    });
    let last: readonly number[] | null = null;
    for (const v of s.voicing) for (const c of [v.in, v.out]) {
      if (last && c.reduce((m, x, i) => m + Math.abs(x - last![i]!), 0) / 3 > 400) wrong.push(`${s.name}: the chords jump`);
      last = c;
    }
  }
  assert.deepEqual(wrong, []);
});

test('Act III: each band follows its own bus, and all of them breathe out together', () => {
  for (const fill of [0, 0.3, 0.6, 1]) for (const strain of [0, 0.9]) for (const inner of [0, 0.3, 0.6, 1]) for (const fear of [0, 0.9]) {
    const m = { ...calm, fill, strain, inside: [{ fill: inner, strain: fear }, { fill: 1 - inner, strain }] }, band = seats(song, m, new Set());
    for (const p of pages()) {
      const id = `${p.section.name} ${p.bar + 1}, ${fill}/${strain}, inside ${inner}/${fear}`, a = arrange(song, p, 0, m, band, 0.3), b = arrange(song, p, 1, m, band, 0.3);
      for (const level of [0, 1, 2]) assert.ok(b.some((x) => levelOf(x.chair) === level && x.at === LONG), `${id}: level ${level} does not breathe out`);
      assert.ok(a.some((x) => x.chair === 'comb' && x.at === 0), `${id}: the box does not call`);
      assert.ok(b.some((x) => x.at === LONG && x.what === 'D' && x.chair === 'drum' && x.vel === 1), `${id}: answer`);
      for (const x of [...a, ...b]) if (x.at === 0 || x.at === LONG) assert.ok(x.late <= 0.0021, `${id}: ${x.chair} is late`);
    }
  }
  const who = (m: Partial<Mood>): string => [...seats(song, { ...calm, ...m }, new Set())].filter((c) => levelOf(c) > 0).join(' ');
  assert.equal(who({ inside: [] }), '');
  assert.equal(who({ inside: [{ fill: 0, strain: 0 }] }), 'comb felt');
  assert.equal(who({ fill: 0, inside: [{ fill: 0.5, strain: 0 }] }), 'comb felt uke');
  assert.equal(who({ fill: 0, inside: deep }), 'comb felt uke speck');
  assert.equal(who({ scene: 'title', inside: [] }), 'comb', 'the title has its music box');
  // What happens in there changes nothing out here.
  const street = (m: Mood): string => JSON.stringify([...pages()].map((p) => arrange(song, p, 0, m, seats(song, m, new Set()), 0.3).filter((x) => levelOf(x.chair) === 0)));
  assert.equal(street(calm), street({ ...calm, inside: [{ fill: 0.1, strain: 1, scream: true }] }));
});

test('Act III: the smallest band fits its whole bar into the long beat', () => {
  const p = [...pages()][0]!, tiny = arrange(song, p, 1, calm, seats(song, calm, new Set()), 0.3).filter((x) => x.chair === 'speck' && x.pitch.length && x.vel > 0.45).map((x) => (x.at - LONG) * 3);
  tiny.forEach((x, i) => near(x, [0, 2, 4, 6][i]!, 1e-9));
  assert.equal(tiny.length, 4);
});

test('Act III: in the ending every tune comes home', () => {
  for (const m of Object.values(ACT_3.modes)) {
    const end = cadence(song, m, new Set<Chair>(CHAIRS)), at = Math.max(...end.filter((x) => x.chair === 'lute').map((x) => x.at));
    for (const x of end) if (x.at === at && x.pitch.length === 1) near(x.pitch[0]! % 1200, 0, 1e-9);
  }
});

installFakes();
const kit = new Kit(1);
while (!kit.prepare(1000));
const takeOf = (b: unknown): string => KIT_NAMES.find((n) => Array.from({ length: KIT[n].n }, (_, i) => kit.ready(n, i) as unknown).includes(b)) ?? '?';
const TOYS = ['comb', 'pom', 'pat', 'finger', 'uke', 'collar', 'pin', 'pea'];

function stage(first: typeof ACT_2, period = 2.8) {
  const ctx = installFakes(), audio = new AudioEngine({ context: ctx as unknown as BaseAudioContext }), music = new Music(audio, first, 1, kit);
  let t = 0, phase = 0;
  const beats: number[] = [], parts: string[] = [];
  music.onWrite = (_, place) => {
    const id = `${place.section.name}${place.bar + 1}`;
    if (parts.at(-1) !== id) parts.push(id);
  };
  const run = (s: number, each?: () => void): void => {
    for (const end = t + s; t < end; ) {
      t += 1 / 60;
      ctx.currentTime = t;
      const was = phase;
      phase = (phase + 1 / 60 / period) % 1;
      if (was < 6 / 9 && phase >= 6 / 9) beats.push(t - (phase - 6 / 9) * period);
      each?.();
      audio.update({ time: t, breath: { phase, period } });
    }
  };
  const played = (names: readonly string[], from = 0, to = Infinity): number[] => ctx.started.filter((n) => !n.revoked && n.start0 >= from && n.start0 < to && names.includes(takeOf(n.buffer))).map((n) => n.start0);
  return { ctx, audio, music, run, beats, parts, played, now: () => t };
}

test('from Act II to Act III: the dough once more, the box knows it, the lid, and in', () => {
  const { audio, music, run, beats, parts, played } = stage(ACT_2);
  music.set({ scene: 'board', fill: 0.9 });
  run(9);
  const nodes = audio.stats().nodes;
  assert.equal(played(TOYS).length, 0);
  music.play(ACT_3);
  parts.length = 0;
  run(26, () => music.set({ scene: 'board', fill: 0.05, inside: [{ fill: 0, strain: 0 }] }));
  assert.deepEqual([...new Set(parts)].slice(1, 9), ['road1', 'road2', 'road3', 'road4', 'open1', 'open2', 'A1', 'A2'], parts.join(' '));
  near(audio.tuning.tonic, 349.23, 0);
  const drums = played(['dum', 'doum']);
  for (const b of beats.slice(1)) assert.ok(drums.some((d) => Math.abs(d - b) < 0.01), `no drum at ${b}`);
  assert.ok(played(['comb']).length > 40 && nodes > 0);
});

test('Act III: a burst in the belly stops the toys alone; they are wound up and come in again on the breath', () => {
  const { audio, music, run, beats, played, now } = stage(ACT_3);
  const say = (): void => music.set({ scene: 'board', fill: 0.9, strain: 0.2, inside: deep });
  run(12, say);
  const at = now();
  music.stumble(1);
  run(6, say);
  const plays = (from: number, to: number): number => played(TOYS.filter((x) => x !== 'comb' && x !== 'pin'), at + from, at + to).length;
  assert.equal(plays(0.05, 2), 0, 'the toys go on');
  assert.ok(plays(2.2, 6) > 10, 'the toys do not come back');
  assert.ok(played(['dum'], at, at + 6).length >= 2, 'the big band stops');
  assert.ok(played(['cog'], at + 1, at + 2.3).length >= 15, 'nobody winds it up');
  for (const b of beats.filter((x) => x > at + 2.4)) assert.ok(played(['pom']).some((d) => Math.abs(d - b) < 0.01), `no felt drum at ${b}`);
  // The smallest one alone.
  const then = now();
  music.stumble(2);
  run(2, say);
  assert.equal(played(['pea'], then + 0.05, then + 2).length, 0);
  assert.ok(played(['pom', 'uke'], then + 0.05, then + 2).length > 3);
  // A cry in there is answered at once, not with the next bar.
  const cry = now();
  run(0.5, () => music.set({ scene: 'board', fill: 0.9, strain: 0.2, inside: [{ fill: 1, strain: 1, scream: true }] }));
  assert.ok(played(['comb'], cry + 0.03, cry + 0.5).length >= 3, 'no tremble');
  music.end();
  run(3);
  assert.equal(music.stats().notes, 0);
  assert.equal(music.stats().cues, 0);
  assert.ok(audio.stats().nodes < 160);
});

test('Act III: bounded in the thickest bar', () => {
  const { audio, music, run } = stage(ACT_3, 2);
  let most = 0, notes = 0;
  run(30, () => {
    music.set({ scene: 'board', fill: 1, strain: 0.5, inside: [{ fill: 1, strain: 0.9 }, { fill: 1, strain: 0.9 }] });
    most = Math.max(most, audio.stats().nodes);
    notes = Math.max(notes, music.stats().notes);
  });
  assert.ok(notes <= MAX_NOTES + MAX_TOYS + 6, `${notes} notes`);
  assert.ok(most < 320, `${most} nodes`);
});
