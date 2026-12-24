/** People out of a number: the same one every time, two of them never alike, and nobody who can't be. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOUD, TRADES, stranger } from '../../src/world/people/puppet-stranger.ts';
import type { Stranger } from '../../src/world/people/puppet-stranger.ts';
import { mouldOf, packOf } from './people.ts';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const many = Array.from({ length: 400 }, (_, i) => stranger(i, { season: SEASONS[i % 4] as (typeof SEASONS)[number] }));
const has = ({ parts }: Stranger, what: RegExp) => [...parts].some((name) => what.test(name));

test('a number is a person', () => {
  const [a, b] = [stranger(42), stranger(42)];
  assert.deepEqual([...a.parts], [...b.parts]);
  assert.deepEqual([a.slots, a.build, a.gait, a.age], [b.slots, b.build, b.gait, b.age]);
});

test('everything they wear is in the pack, and everybody has a face, hands, shoes and something on', async () => {
  const names = new Set((await packOf('people_crowd')).nodes.map(({ name }) => name));
  for (const one of many) {
    for (const part of one.parts) assert.ok(names.has(part), `there is no "${part}" for ${one.trade} ${one.seed}`);
    for (const need of [/\.head$/, /\.mouth\.closed$/, /^hands\./, /^shoes\./, /^(overalls|jeans|trousers\.|skirt\.)/]) {
      assert.equal([...one.parts].filter((name) => need.test(name)).length, 1, `${one.trade} ${one.seed}: ${need}`);
    }
  }
});

test('whatever four hundred people put on, it stays within the budget', async () => {
  const mould = await mouldOf('people_crowd');
  const cost = new Map(mould.pack.nodes.map((node) => [node.name, mould.levels(node).map(({ geometry }) => (geometry.index?.count ?? 0) / 3)]));
  for (const one of many) {
    // One mouth at a time, and the widest is the dearest.
    const worn = [...one.parts].filter((name) => !name.includes('.mouth.') || name.endsWith('.wide')).map((name) => cost.get(name) ?? []);
    const [near, far] = [0, -1].map((level) => worn.reduce((sum, levels) => sum + (levels.at(level) ?? 0), 0)) as [number, number];
    assert.ok(near <= 22_000, `${one.trade} ${one.seed} has ${near} triangles`);
    assert.ok(far <= 1_500, `${one.trade} ${one.seed} has ${far} triangles down the street`);
  }
});

test('age, trade and season belong together', () => {
  for (const one of many) {
    const { age, trade, season, slots } = one;
    if (slots.hair === 'hair_white') assert.ok(age > 58);
    if (age > 74) assert.ok(slots.hair === 'hair_white' || slots.hair === 'hair_grey');
    if (has(one, /moustache|beard/)) assert.ok(age > 21 && has(one, /^m\d/));
    if (has(one, /^skirt|^blouse|cardigan\.aunt/)) assert.ok(has(one, /^w\d/), `${trade} ${one.seed}`);
    if (trade === 'pensioner') assert.ok(age >= 63 && (one.gait.step ?? 1) < 0.7);
    if (season === 'summer') assert.ok(!has(one, /^coat|beanie|rubber/), `${trade} ${one.seed} is too warm`);
    if (season === 'winter') assert.ok(!has(one, /^shirt$|^blouse$|apron/), `${trade} ${one.seed} is cold`);
    const worn = [slots.cloth_a, slots.cloth_b];
    assert.ok(!worn.includes(slots.extra), 'no two layers of the same colour');
  }
  const age = (of: Stranger[]) => of.reduce((sum, one) => sum + (one.gait.step ?? 0), 0) / of.length;
  assert.ok(age(many.filter((one) => one.age < 30)) > age(many.filter((one) => one.age > 70)) * 1.25, 'the young take longer steps');
});

test('all trades come by, and among six neighbours no two are alike', () => {
  for (const trade of TRADES) assert.ok(many.some((one) => one.trade === trade), trade);
  let twins = 0;
  for (let i = 0; i + 6 <= many.length; i += 6) {
    // What one sees of somebody from the other side of the street.
    const six = many.slice(i, i + 6).map(({ parts, slots }) => `${[...parts].filter((name) => !/mouth|eye|lid|under/.test(name)).join()} ${slots.cloth_a} ${slots.cloth_b} ${slots.extra}`);
    twins += 6 - new Set(six).size;
  }
  assert.equal(twins, 0);
});

test('whoever is told gets what he asked for', () => {
  const one = stranger(9, { trade: 'aunt', age: 71, season: 'winter' });
  assert.deepEqual([one.trade, one.age, one.season], ['aunt', 71, 'winter']);
  assert.ok(has(one, /^hat\.scarf$/));
});

test('the colours of the shop stay in the shop, and nobody wears more than one loud thing', () => {
  for (const { slots, trade, seed } of many) {
    const worn = Object.values(slots) as string[];
    assert.ok(!worn.some((colour) => /turquoise|orange|rust/.test(colour)), `${trade} ${seed}`);
    assert.ok(worn.filter((colour) => (LOUD as readonly string[]).includes(colour)).length <= 1, `${trade} ${seed} is a parrot`);
  }
});

test('idle hands only do what the clothes allow, and what they hold is not on the head as well', () => {
  const ways = new Map<string, number>();
  for (const one of many) {
    const idle = one.idle ?? 'hanging';
    ways.set(idle, (ways.get(idle) ?? 0) + 1);
    if (idle === 'straps') assert.ok(has(one, /^overalls$/));
    assert.equal(has(one, /^held\.(cap|hat)$/), idle === 'cap' || idle === 'hat');
    assert.ok([...one.parts].filter((name) => /^hat\.|^held\.(cap|hat)/.test(name)).length <= 1);
    if (has(one, /^held\.beads$/)) assert.equal(idle, 'behind');
  }
  assert.ok(ways.size >= 10, 'ten ways to stand about');
  assert.ok(Math.max(...ways.values()) < many.length / 4, 'and none of them is what everybody does');
});
