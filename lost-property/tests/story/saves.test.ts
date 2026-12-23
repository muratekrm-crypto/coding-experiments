import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Storage, openFile, settingsCheck } from '../../src/core/state.ts';
import { Story } from '../../src/story/engine.ts';
import { VERSION, migrate, newSave, readSave } from '../../src/story/save.ts';
import { sample } from '../../src/story/sample/index.ts';
import { jump } from '../../src/story/tidy.ts';
import { Player, beater, coat, untilNunn } from './help.ts';
import { rng } from './random.ts';

const memory = (): Storage & { data: Map<string, string> } => { const data = new Map<string, string>(); return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: k => void data.delete(k) }; };

test('a save is plain data and comes back the same', () => {
  const p = untilNunn(); beater(p);
  const back = readSave(p.story.ix, JSON.stringify(p.save));
  assert.deepEqual(back, p.save);
  assert.deepEqual(JSON.parse(JSON.stringify(p.save)), p.save);
});

test('whoever quits in the middle of a scene finds its lines again', () => {
  const s = new Story(sample);
  assert.equal(s.save.unplayed.filter(e => e.ev === 'line').length, 2, 'a letter');
  s.do({ do: 'next' });
  const again = new Story(sample, readSave(s.ix, JSON.stringify(s.save)));
  assert.deepEqual(again.save.unplayed, s.save.unplayed);
  assert.ok(again.save.unplayed[0]!.ev === 'line');
});

test('old saves are brought up to date, one version after the other', () => {
  const list = [(o: Record<string, unknown>) => ({ ...o, lamp: 'low' }), (o: Record<string, unknown>) => ({ ...o, lamp: o.lamp === 'low' ? 1 : 0 })];
  assert.deepEqual(migrate({ v: 1, day: 4 }, list, 3), { v: 3, day: 4, lamp: 1 });
  assert.deepEqual(migrate({ v: 2, lamp: 'up' }, list, 3), { v: 3, lamp: 0 });
  for (const v of [0, 4, 'x', null, undefined, -1, 1.5, Infinity]) assert.equal(migrate({ v }, list, 3), null);
});

test('strange saves give null and never throw', () => {
  const { ix, save } = coat().story;
  const bad: unknown[] = [null, undefined, 0, '', 'x', '{', '[]', '{}', [], {}, { v: VERSION }, { ...save, v: VERSION + 1 }, { ...save, book: 'other' }, { ...save, day: 77 }, { ...save, said: null }, { ...save, notes: [{}] }, { ...save, slips: [] }, { ...save, people: { tripp: 'x' } }, () => 1, Symbol('x'), 10n];
  for (const x of bad) assert.equal(readSave(ix, x), null);
});

test('what is no longer in the book is left out', () => {
  const { ix, save } = coat().story;
  const s = readSave(ix, { ...save, people: { ...save.people, ghost: { at: 'hatch', mood: '', knows: [] } }, things: { ...save.things, 'x.y': { at: 'desk', open: [], seen: [], flags: [] } }, due: ['late:x.y'], came: [...save.came, 'x.y'] });
  assert.ok(s && !s.people['ghost'] && !s.things['x.y'] && !s.due.length);
  new Story(ix, s).do({ do: 'next' });
  assert.equal(readSave(ix, { ...save, now: 'case:gone' })?.now, null);
});

test('a damaged save is refused or can be played on, but never throws', () => {
  const p = new Player(sample, jump(sample, 't02')); p.do({ do: 'open', thing: 'room.drawer', part: 't', to: true });
  const text = JSON.stringify(p.save), r = rng(7), junk = [null, 0, -1, 1e9, '', 'x', [], {}, true, [null], { ev: 'line' }];
  let good = 0;
  for (let i = 0; i < 1500; i++) {
    const data = JSON.parse(text) as Record<string, unknown>;
    let at: Record<string, unknown> = data;
    for (let d = Math.floor(r() * 5); d > 0; d--) { const next = Object.values(at).filter(v => typeof v === 'object' && v !== null && Object.keys(v).length); if (!next.length) break; at = next[Math.floor(r() * next.length)] as Record<string, unknown>; }
    const keys = Object.keys(at), k = keys[Math.floor(r() * keys.length)]!;
    if (r() < 0.3) delete at[k]; else at[k] = junk[Math.floor(r() * junk.length)];
    const s = readSave(p.story.ix, data);
    if (!s) continue;
    good++;
    const story = new Story(p.story.ix, s);
    story.do({ do: 'next' }); story.do({ do: 'next' });
    for (const who of ['tansley', 'hask']) { story.do({ do: 'ask', who, heading: 'marks' }); story.do({ do: 'show', who, note: 1 }); }
    for (const slip of Object.keys(s.slips)) story.do({ do: 'stamp', slip, verdict: 'refused' });
    story.do({ do: 'ring', number: '214' }); story.do({ do: 'lampoff' });
    story.topics(); story.nextItem(); story.q.outcome('t02');
  }
  assert.ok(good > 100 && good < 1400, `${good} of 1500 were readable`);
});

test('storage: kept after every action; a broken file is put aside, not thrown away', () => {
  const box = memory(), ix = coat().story.ix, file = openFile('lp.save', raw => readSave(ix, raw), box);
  assert.equal(file.read(), null);
  assert.ok(file.write(newSave(ix)) && file.works);
  assert.deepEqual(file.read(), newSave(ix));
  box.data.set('lp.save', '{"v":1,');
  assert.equal(file.read(), null);
  assert.equal(box.data.get('lp.save.broken'), '{"v":1,');
  file.clear(); assert.equal(box.data.has('lp.save'), false);
});

test('storage missing, full or forbidden: the game goes on and the save can be taken along as text', () => {
  const ix = coat().story.ix, no = (): never => { throw new Error('QuotaExceeded'); };
  for (const s of [null, { getItem: no, setItem: no, removeItem: no }]) {
    const file = openFile('lp.save', raw => readSave(ix, raw), s);
    assert.equal(file.read(), null); assert.equal(file.write(newSave(ix)), false); assert.equal(file.works, false); file.clear();
    assert.deepEqual(file.fromText(file.asText(newSave(ix))), newSave(ix));
    assert.equal(file.fromText('hello'), null);
  }
  let full = true;
  const box = memory(), file = openFile('a', x => x, { ...box, setItem: (k, v) => { if (full) no(); box.setItem(k, v); } });
  assert.equal(file.write(1), false); full = false; assert.equal(file.write(1), true); assert.ok(file.works);
});

test('settings: strange values fall back to the default', () => {
  const check = settingsCheck({ volume: 0.7, hand: 'right', calm: false });
  assert.deepEqual(check({ volume: 'loud', hand: 'left', extra: 1 }), { volume: 0.7, hand: 'left', calm: false });
  for (const x of [null, 1, 'x', [], undefined]) assert.deepEqual(check(x), { volume: 0.7, hand: 'right', calm: false });
});
