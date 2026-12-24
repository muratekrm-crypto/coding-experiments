import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DISTRICTS } from '../../core/data/act4.ts';
import type { Place } from '../../core/index.ts';
import { choices, HIT, SHEET, spotAt, SPOTS, towards } from './spots.ts';

const place = (id: string, state: Place['state']): Place => ({ id, name: id, kind: id, people: 1000, aboard: 0, state, after: 0, part: null });

test('map: every district of the rules has a spot on the sheet, and nothing else has', () => {
  assert.deepEqual(Object.keys(SPOTS).sort(), DISTRICTS.map((d) => d.id).sort());
  for (const s of Object.values(SPOTS)) assert.ok(Math.abs(s.x) + 140 < SHEET.w / 2 && s.y + HIT.down < SHEET.h / 2);
});

test('map: a click on a giant or its name finds that one; beside the sheet there is nobody', () => {
  for (const [id, s] of Object.entries(SPOTS)) {
    assert.equal(spotAt(s.x, s.y - 50), id);
    assert.equal(spotAt(s.x, s.y + 40), id);
  }
  assert.equal(spotAt(2000, 0), null);
});

test('map: whatever is open can be reached with the arrows from anywhere', () => {
  for (const set of [['bazaar', 'wedding-street', 'campus'], ['bathhouse', 'stadium', 'factory'], ['ministry', 'airport'], ['campus', 'airport', 'factory']]) {
    const open = choices(set.map((id) => place(id, 'open')));
    const seen = new Set([open[0]!.id]);
    for (let i = 0; i < 5; i++) for (const from of [...seen]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) seen.add(towards(from, dx, dy, open));
    assert.equal(seen.size, set.length, set.join());
  }
});

test('map: keys count from left to right, and only what is open', () => {
  assert.deepEqual(choices([place('airport', 'open'), place('pier', 'empty'), place('campus', 'open'), place('factory', 'locked')]).map((p) => p.id), ['campus', 'airport']);
});
