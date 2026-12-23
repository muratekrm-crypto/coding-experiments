import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Story } from '../../src/story/engine.ts';
import { readSave } from '../../src/story/save.ts';
import { sample } from '../../src/story/sample/index.ts';
import { playTidy } from '../../src/story/tidy.ts';
import type { Save } from '../../src/story/types.ts';
import { randomActions, rng } from './random.ts';

/** What must be true at any moment. */
function sane(story: Story): void {
  const s: Save = story.save;
  assert.ok(Object.values(s.people).filter(p => p.at === 'hatch').length <= 1, 'one person at the hatch');
  assert.equal(new Set(s.notes.map(n => n.id)).size, s.notes.length);
  assert.equal(new Set(s.said.map(x => x.key)).size, s.said.length, 'nothing is written down twice');
  assert.equal(new Set(s.done).size, s.done.length);
  for (const x of s.said) assert.ok(story.ix.strings.has(x.key), `no string ${x.key}`);
  for (const [id, t] of Object.entries(s.things)) assert.equal(t.at === 'out' || !t.with, true, `${id} is here and with ${t.with}`);
  const won = Object.values(s.slips).filter(x => x.verdict === 'released' && x.id.startsWith('t01.'));
  assert.ok(won.length <= 1, 'one coat, one owner');
}

test('random play: saving and loading after every step changes nothing, neither state nor events', () => {
  const ends = new Set<string>(); let steps = 0;
  for (let seed = 1; seed <= 25; seed++) {
    const r = rng(seed), a = new Story(sample, null, { strict: true });
    let b = new Story(a.ix, null, { strict: true });
    for (let i = 0; i < 600 && !a.save.over; i++) for (const act of randomActions(a, r)) {
      const one = a.do(act), two = b.do(act);
      steps++;
      assert.deepEqual(two, one, `seed ${seed}, step ${i}: ${JSON.stringify(act)}`);
      const back = readSave(a.ix, JSON.stringify(b.save));
      assert.ok(back, `seed ${seed}, step ${i}: the save cannot be read`);
      b = new Story(a.ix, back, { strict: true });
      assert.deepEqual(b.save, a.save, `seed ${seed}, step ${i}`);
      sane(a);
    }
    ends.add(`${a.save.day} ${a.q.outcome('t01')} ${a.q.outcome('t02')}`);
  }
  assert.ok(steps > 5000 && ends.size > 5, `${steps} steps, ${ends.size} different ends`);
});

test('whatever has happened, the game can always be brought to its end', () => {
  for (let seed = 100; seed < 180; seed++) {
    const r = rng(seed), s = new Story(sample, null, { strict: true }), n = Math.floor(r() * 260);
    for (let i = 0; i < n && !s.save.over; i++) randomActions(s, r).forEach(act => s.do(act));
    let steps = 0;
    try { playTidy(s, { log: () => { if (++steps > 3000) throw new Error('goes round in circles'); } }); } catch (e) { throw new Error(`seed ${seed} after ${n} steps: ${(e as Error).message}`); }
    assert.ok(s.save.over);
    assert.notEqual(s.q.outcome('t01'), 'open');
  }
});
