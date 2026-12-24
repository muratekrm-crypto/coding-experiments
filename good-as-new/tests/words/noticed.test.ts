/** What you notice yourself: short, felt, and never what it means. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { NOTICED, noticed } from '../../src/content/words/index.ts';
import type { Noticed, Told } from '../../src/content/words/index.ts';

const ALL = Object.entries(NOTICED) as [Noticed, readonly string[]][];

test('three ways for everything, and no sentence in two places', () => {
  for (const [what, some] of ALL) assert.ok(some.length >= 3, what);
  const all = ALL.flatMap(([, some]) => some);
  assert.deepEqual(all.filter((one, i) => all.indexOf(one) !== i), []);
});

test('fourteen words at most, and half of them no more than eight', () => {
  const long = ALL.flatMap(([, some]) => some.map((one) => one.split(/\s+/).length));
  assert.ok(Math.max(...long) <= 14);
  assert.ok(long.filter((words) => words <= 8).length >= long.length / 2);
});

test('nobody says what is wrong, what it is called, or what you ought to do', () => {
  const kinds = Object.values(demirkuyu.kinds).map(({ name }) => name).filter((name) => name !== 'lamp');
  const MEANS = new RegExp(`\\b(${[
    ...kinds, 'cylinders?', 'pistons?', 'overheat\\w*', 'boil\\w*', 'broken?', 'breaks?', 'leak\\w*', 'faults?', 'wrong', 'problems?', 'warn\\w*', 'danger\\w*', 'fail\\w*', 'damag\\w*',
    'pressure', 'temperature', 'charg\\w*', 'missing', 'should', 'must', 'better', 'careful', 'stop now', 'switch',
  ].join('|')})\\b|!`, 'i');
  assert.deepEqual(ALL.flatMap(([, some]) => some.filter((one) => MEANS.test(one))), []);
});

test('the next time it is felt another way, also after a save, and two games begin differently', () => {
  for (const [what, some] of ALL) {
    let told: Told = {};
    const felt = some.map(() => {
      told = JSON.parse(JSON.stringify(told)) as Told;
      return noticed(what, { seed: 3 }, told, 'the air filter');
    });
    assert.equal(new Set(felt).size, some.length, what);
    assert.equal(noticed(what, { seed: 3 }, told, 'the air filter'), felt[0]);
    assert.ok(felt.every((one) => !one.includes('{')));
  }
  assert.ok(new Set(Array.from({ length: 12 }, (_, seed) => noticed('stopped.died', { seed }, {}))).size === 3);
});

test('what is in the way is called by its name', () => {
  assert.match(noticed('hidden', { seed: 1 }, {}, 'the air filter'), /the air filter/);
});
