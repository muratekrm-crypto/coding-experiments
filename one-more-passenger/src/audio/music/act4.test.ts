import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AudioEngine } from '../engine.ts';
import { ACT_3 } from './act3.ts';
import { ACT_4 } from './act4.ts';
import { arrange, cadence, seats, type Mood, type Place } from './arrange.ts';
import { MAX_NOTES } from './band.ts';
import { CREDITS } from './credits.ts';
import { installFakes } from './fake.ts';
import { Music } from './index.ts';
import { Kit, KIT, KIT_NAMES } from './kit.ts';
import { cents, LONG } from './score.ts';
import { CHAIRS, CITY_CHAIRS, compile, type Chair, type Song, type SongText } from './song.ts';

const song = compile(ACT_4), credits = compile(CREDITS), form = ACT_4.scenes.board.form, places = Object.keys(ACT_4.colours!);
const calm: Mood = { scene: 'board', fill: 0.8, strain: 0, streak: 0, scream: false, district: 'pier', gone: 0.05 };
const near = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} is not ${b} ± ${by}`);
const pages = function* (s: Song = song, names: readonly string[] = form): Generator<Place> {
  let count = 0;
  for (const name of names) for (let bar = 0; bar < s.sections[name]!.bars; bar++) yield { section: s.sections[name]!, bar, pass: 0, count: count++ };
};
const whole = (p: Place, m: Mood, band = seats(song, m, new Set()), s = song): ReturnType<typeof arrange> => [...arrange(s, p, 0, m, band, 0.33), ...arrange(s, p, 1, m, band, 0.33)];

test('Act IV: every bar calls on the first beat and answers on the long one', () => {
  for (const name of [...form, 'ride', 'lone']) {
    const s = song.sections[name]!;
    for (let b = 0; b < s.bars; b++) for (const l of name === 'lone' ? [s.lute] : [s[s.lead], s.bass]) assert.ok(l[b]!.some((n) => n.at === 0) && l[b]!.some((n) => n.at === LONG), `${name} bar ${b + 1}`);
  }
  for (const name of ['alone', 'light', 'full', 'packed', 'feast', 'tiptoe', 'nervous', 'frantic', 'ride', 'hush', ...Object.values(ACT_4.colours!).map((c) => c.layer)]) {
    const g = song.grooves[name]!, layer = Object.values(ACT_4.colours!).some((c) => c.layer === name);
    for (const bar of g.drum) assert.ok((layer || bar.some((h) => h.at === LONG && h.what === 'D')) && !bar.some((h) => h.at < LONG && h.what === 'D'), `${name}: the deep one belongs to the exhale alone`);
    for (const bar of g.jingle) assert.ok(!bar.length || (bar.some((h) => h.at === 0 && h.what === 'I') && !bar.some((h) => h.what === 'I' && !h.soft && h.at > 0)), `${name}: "ting" is for the first beat alone`);
  }
});

test('Act IV and credits: different pages, no note out of reach, held notes belong to the harmony, no chord jumps', () => {
  assert.equal(new Set(form).size, form.length);
  const lines = form.flatMap((id) => song.sections[id]![song.sections[id]!.lead].map((bar) => JSON.stringify(bar.map((n) => [n.at, n.step, n.acc]))));
  assert.ok(new Set(lines).size >= lines.length * 0.85, `${new Set(lines).size} different bars of ${lines.length}`);
  const reach = { lute: [-500, 1700], reed: [-500, 2150], bass: [-500, 1000], box: [-500, 2000], mandolin: [-110, 2150], tuba: [-1700, 300] } as const, wrong: string[] = [];
  for (const [text, all] of [[ACT_4, song], [CREDITS, credits]] as [SongText, Song][]) for (const s of Object.values(all.sections)) {
    for (const [who, [lo, hi]] of Object.entries(reach) as [keyof typeof reach, readonly [number, number]][]) s[who].forEach((bar, b) => {
      const tones = s.voicing[b]!.out.map((c) => ((c % 1200) + 1200) % 1200);
      for (const n of bar) {
        if (n.strum) continue;
        const c = cents(s.mode, n.step, n.acc);
        if (c < lo || c > hi) wrong.push(`${text.id} ${s.name} ${b + 1}: ${who} at ${c}`);
        // Act I sighs here, and is quoted with it.
        if (text === CREDITS && s.name === 'one') continue;
        if (n.at === LONG && n.len >= 2 && !tones.some((t) => Math.abs(t - (((c % 1200) + 1200) % 1200)) < 1)) wrong.push(`${text.id} ${s.name} ${b + 1}: ${who} holds ${Math.round(c)} over ${tones.map(Math.round).join(' ')}`);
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

test('Act IV: in every district, at every size and strain, somebody has the tune and all breathe out together', () => {
  for (const district of [...places, null]) for (const fill of [0, 0.3, 1]) for (const strain of [0, 0.6, 0.9]) for (const gone of [0, 0.5, 0.9, 0.97, 1]) {
    const m = { ...calm, district, fill, strain, gone }, band = seats(song, m, new Set());
    for (const p of pages()) {
      const all = whole(p, m, band), id = `${p.section.name} ${p.bar + 1} in ${district}, ${fill}/${strain}/${gone}`;
      const tune = all.filter((x) => x.at === LONG && x.pitch.length > 0 && x.chair !== 'bell' && x.chair !== 'pad');
      assert.ok(tune.length > 0 && all.some((x) => x.at < 1 && x.chair !== 'bell'), `${id}: silence`);
      if (gone < 0.98) assert.ok(all.some((x) => x.at === LONG && x.what === 'D' && x.chair === 'drum' && x.vel === 1), `${id}: no answer`);
      for (const x of all) if (x.at === 0 || x.at === LONG) assert.ok(x.late <= 0.0021, `${id}: ${x.chair} is late`);
      for (const x of all) assert.ok(x.pitch.every(Number.isFinite) && x.vel > 0 && x.vel <= 1, `${id}: ${x.chair} ${x.vel}`);
    }
  }
});

test('Act IV: ten districts, ten colours: on the avenue no two of them sound the same', () => {
  const p = [...pages()][0]!, look = new Set<string>(), band = new Set<Chair>(CHAIRS.filter((c) => c in ACT_4.scenes.board.joins));
  for (const district of places) {
    const all = whole(p, { ...calm, district }, band), { lead, oct = 0 } = ACT_4.colours![district]!;
    // The tune's own notes, played by the one who should.
    const sung = all.filter((x) => x.chair === lead && x.pitch.length === (lead === 'box' ? 2 : 1)).map((x) => x.pitch[0]!), want = song.sections['A']!.box[0]!.map((n) => cents(song.sections['A']!.mode, n.step) + 1200 * oct);
    for (const c of want) assert.ok(sung.some((x) => Math.abs(x - c) < 1), `${district}: ${lead} leaves out ${c}`);
    look.add(`${lead}${oct} ${[...new Set(all.filter((x) => x.chair === 'extra' || x.chair === 'bell').map((x) => x.what))].join(' ')}`);
  }
  assert.equal(look.size, places.length, [...look].join('\n'));
  assert.equal(places.length, 10);
});

test('Act IV: the band gets in with the city, one after the other, and leaves one lute', () => {
  const count = (gone: number, district = 'high-rise'): number => seats(song, { ...calm, fill: 1, gone, district }, new Set()).size;
  let last = count(0);
  assert.ok(last >= 14, `${last} is no big band`);
  for (let g = 0; g <= 1; g += 0.01) {
    const n = count(g);
    assert.ok(n <= last, `somebody has got out at ${g}`);
    last = n;
  }
  assert.deepEqual([...seats(song, { ...calm, fill: 1, gone: 1 }, new Set())], ['lute']);
  // Whoever has the tune stays, however many are gone.
  for (const d of places) assert.ok(seats(song, { ...calm, fill: 1, gone: 0.93, district: d }, new Set()).has(ACT_4.colours![d]!.lead));
  // At the very end the tune is a single string.
  const lone = new Set([...pages(song, ['lone'])].flatMap((p) => whole(p, { ...calm, gone: 1 }).map((x) => x.chair)));
  assert.deepEqual([...lone], ['lute']);
});

test('Act IV: in the ending every tune comes home', () => {
  for (const m of Object.values(ACT_4.modes).slice(0, 3)) {
    const end = cadence(song, m, new Set<Chair>(CHAIRS)), at = Math.max(...end.filter((x) => x.chair === 'lute').map((x) => x.at));
    for (const x of end) if (x.at === at && x.pitch.length === 1) near(((x.pitch[0]! % 1200) + 1200) % 1200, 0, 1e-9);
  }
});

installFakes();
const kit = new Kit(1);
while (!kit.prepare(1000));
const takeOf = (b: unknown): string => KIT_NAMES.find((n) => Array.from({ length: KIT[n].n }, (_, i) => kit.ready(n, i) as unknown).includes(b)) ?? '?';

function stage(first: SongText, period = 3) {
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

test('from Act III to Act IV: its tune once more, sit down, all doors; the new players sit down only then, and in time', () => {
  const { audio, music, run, beats, parts, played } = stage(ACT_3);
  music.set({ scene: 'board', fill: 0.9, inside: [] });
  run(9);
  const nodes = audio.stats().nodes;
  music.play(ACT_4);
  parts.length = 0;
  run(33, () => music.set({ scene: 'board', fill: 0.9, district: 'stadium', gone: 0 }));
  assert.deepEqual([...new Set(parts)].slice(1, 10), ['road1', 'road2', 'road3', 'road4', 'step1', 'step2', 'open1', 'open2', 'A1'], parts.join(' '));
  near(audio.tuning.tonic, 329.63, 0);
  const drums = played(['dum']);
  for (const b of beats.slice(1)) assert.ok(drums.some((d) => Math.abs(d - b) < 0.01), `no drum at ${b}`);
  assert.ok(played(['horns']).length > 5 && played(['stomp']).length >= 2 && nodes > 0);
});

test('Act IV: another district is another band from the next half bar on, and the page goes on', () => {
  const { music, run, parts, played, now } = stage(ACT_4);
  run(13, () => music.set({ scene: 'board', fill: 0.9, district: 'factory', gone: 0.1 }));
  assert.ok(played(['typing', 'anvil']).length > 10);
  const at = now(), page = parts.at(-1)!;
  run(8, () => music.set({ scene: 'board', fill: 0.9, district: 'bathhouse', gone: 0.1 }));
  assert.equal(played(['typing', 'anvil'], at + 3.3).length, 0);
  assert.ok(played(['drip', 'bowl'], at).length >= 3);
  assert.equal(page[0], parts.at(-1)![0], 'began again');
});

test('Act IV: bounded in the thickest bar', () => {
  for (const [district, period] of [['stadium', 1.4], ['bazaar', 2.4], ['wedding-street', 1.3]] as const) {
    const { audio, music, run } = stage(ACT_4, period);
    // Sixteen may be dying away: whoever makes room needs a twelfth of a second for it.
    let most = 0, notes = 0;
    run(24, () => {
      music.set({ scene: 'board', fill: 1, strain: 0.5, district, gone: 0 });
      most = Math.max(most, audio.stats().nodes);
      notes = Math.max(notes, music.stats().notes);
    });
    assert.ok(notes <= MAX_NOTES + 16 && most < 330, `${district}: ${notes} notes, ${most} nodes`);
  }
});

test('credits: every act in its turn, whatever the bus breathes; then they are over, and stay so', () => {
  const { audio, music, run, parts, played, now } = stage(ACT_4, 1.1);
  run(4, () => music.set({ scene: 'board', fill: 0.9, district: 'high-rise', gone: 1 }));
  music.end();
  run(3);
  assert.equal(music.stats().notes, 0);
  parts.length = 0;
  music.credits();
  const from = now(), bars = CREDITS.scenes.ride.form.reduce((n, s) => n + credits.sections[s]!.bars, 0), long = bars * CREDITS.bar;
  assert.ok(!music.over);
  run(long);
  assert.deepEqual([...new Set(parts.map((x) => x.replace(/\d+$/, '')))], CREDITS.scenes.ride.form);
  assert.equal(parts.length, bars, 'something was played twice');
  // Its own clock: from the second act on there is a drum on every long beat.
  const drums = played(['dum'], from);
  for (let b = 4; b < bars - 4; b++) near(drums.reduce((a, d) => (Math.abs(d - (from + 0.1 + (b + 6 / 9) * CREDITS.bar)) < Math.abs(a - (from + 0.1 + (b + 6 / 9) * CREDITS.bar)) ? d : a), -1), from + 0.1 + (b + 6 / 9) * CREDITS.bar, 0.03, `bar ${b + 1}`);
  const last = Math.max(...played([...KIT_NAMES].filter((n) => n !== 'mandolin'), from));
  near(last, from + 0.1 + long - CREDITS.bar / 3, 0.05, 'the last note is not the long one');
  run(5);
  assert.ok(music.over, `${music.stats().notes} notes, ${music.stats().cues} cues`);
  run(20);
  assert.equal(played([...KIT_NAMES], last + 1.2).length, 0, 'an encore');
  assert.ok(audio.stats().nodes < 100);
  music.play(ACT_4);
  music.set({ scene: 'title' });
  run(6);
  assert.ok(!music.over && played(['sazHard', 'sazSoft'], last + 25).length > 2, 'no way back');
});

test('the chairs of the city are not there before', () => {
  for (const text of [ACT_3]) for (const s of Object.values(text.scenes)) for (const c of CITY_CHAIRS) assert.ok(!(c in s.joins));
});
