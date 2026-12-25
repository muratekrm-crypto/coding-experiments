import { expect, test } from 'vitest';
import { groups, products } from '../../src/data/index';
import { feelings, remarks, spokenGroups, spokenProducts, type TextKey } from '../../src/data/text/remarks';
import { reasons } from '../../src/data/text/reasons';
import { remarkKeys } from '../../src/data/text/remarks.keys';
import { misses, type Miss } from '../../src/sim/state/looks';
import { createWords, fill, LONGEST, nameOf, spellPrice, type Occasion } from '../../src/ui/remarks/words';

const lines = Object.entries(remarks).flatMap(([key, all]) => all.map((line) => ({ key: key as TextKey, ...line })));
const KINDS = ['commuter', 'pensioner', 'parent', 'schoolchild'];

test('there are more than 150 remarks, all different, none too long', () => {
  const said = lines.filter(({ key }) => key in remarkKeys).map(({ says }) => says);
  expect(said.length).toBeGreaterThanOrEqual(150);
  expect(new Set(lines.map(({ says }) => says)).size).toBe(lines.length);
  for (const { says } of lines) expect(says.replaceAll(/\{[a-z ]+\}/g, '').length, says).toBeLessThanOrEqual(LONGEST - (says.includes('{') ? 4 : 0));
});

test('the words keep to the style: plain marks, no shouting, a full stop at the end', () => {
  for (const { says } of lines) {
    expect(says, says).toMatch(/[.?!]$/);
    expect(says, says).not.toMatch(/!!|\?\?|!\?|–|—|…|\.\.|’|“|\d| {2}|Welcome|Congrat/);
  }
});

test('every line can be said about something in the shop', () => {
  for (const { says } of lines) {
    const all = products.all.map(({ id }) => fill(says, { product: id, price: 140 }));
    expect(all.every((text) => text !== null && !/[{}]/.test(text) && /^[A-Z]/.test(text)), says).toBe(true);
    expect(all.some((text) => text !== null && text.length <= LONGEST), says).toBe(true);
    // {it} is "them" for many and never does anything itself.
    expect(all.some((text) => /\bthem (was|were|is|are|has|have)\b/i.test(text ?? '')), says).toBe(false);
  }
});

test('one speaks of all groups and goods, of one or of many', () => {
  for (const { id } of groups.all) expect(spokenGroups[id], id).toBeDefined();
  for (const id of Object.keys(spokenProducts)) expect(products.has(id), id).toBe(true);
  expect(nameOf('fennimore_breakfast_tea', null)).toEqual({ name: 'breakfast tea', isMany: false });
  expect(nameOf('dunkerby_butter_biscuits', null)).toEqual({ name: 'butter biscuits', isMany: true });
  expect(nameOf(null, 'tea')).toEqual({ name: 'tea', isMany: false });
  expect(fill('Where {has} the {thing} gone?', { group: 'tea' })).toBe('Where has the tea gone?');
  expect(fill('Where {has} the {thing} gone?', { group: 'biscuits' })).toBe('Where have the biscuits gone?');
  expect(fill('{is that} {thing}? I need a match.', { group: 'eggs' })).toBe('Are those eggs? I need a match.');
  expect(fill('{price} for {thing}?', { product: 'bramble_end_plum_jam', price: 40 })).toBe('Forty for plum jam?');
  expect(fill('{price} for {thing}?', { price: 40 })).toBeNull();
});

test('prices as one says them', () => {
  expect([5, 15, 40, 85, 100, 105, 140, 200, 235, 1250].map(spellPrice)).toEqual(['five cents', 'fifteen cents', 'forty', 'eighty-five', 'one florin', 'one oh five', 'one forty', 'two florins', 'two thirty-five', 'twelve fifty']);
});

test('everybody has something to say on every occasion, whatever it is about', () => {
  const words = createWords();
  let day = 0;
  for (const key of Object.keys(remarks) as TextKey[]) {
    for (const kind of KINDS) {
      for (const { id, group } of products.all) {
        const said = words.choose({ key, kind, person: null, product: id, group, price: 140, at: 'inside', hour: 10 }, day++, day);
        expect(said, `${key} ${kind} ${id}`).not.toBeNull();
        expect(said?.text.length).toBeLessThanOrEqual(LONGEST);
      }
      for (const { id } of groups.all) expect(words.choose({ key, kind, person: null, group: id, at: 'inside', hour: 20 }, day++, 1), `${key} ${kind} ${id}`).not.toBeNull();
    }
  }
});

test('nothing is said twice on a day, and the same seed says the same', () => {
  const about: Occasion = { key: 'not_found', kind: 'commuter', person: null, group: 'tea', at: 'inside', hour: 9 };
  const [one, other] = [createWords(), createWords()];
  const first = Array.from({ length: 10 }, (_, i) => one.choose(about, 3, i)?.text);
  expect(new Set(first).size).toBe(10);
  expect(Array.from({ length: 10 }, (_, i) => other.choose(about, 3, i)?.text)).toEqual(first);
  // Another morning: everything may be said again.
  const next = Array.from({ length: 10 }, (_, i) => one.choose(about, 4, i)?.text);
  expect(next).toEqual(first);
});

test('when everything was said nobody repeats a remark, but a question is asked again', () => {
  const words = createWords();
  const all = (key: TextKey, group?: 'tea') => Array.from({ length: 90 }, (_, i) => words.choose({ key, kind: 'parent', person: null, group, price: 140, at: 'inside', hour: 9 }, 1, i)?.text);
  const cheap = all('cheap', 'tea').filter((text) => text !== undefined);
  expect(new Set(cheap).size).toBe(cheap.length);
  expect(cheap.length).toBeLessThan(remarks.cheap.length + 1);
  const asked = all('asks', 'tea') as string[];
  expect(asked.every((text) => text)).toBe(true);
  // Never the same twice in a row, nor soon after.
  asked.forEach((text, i) => expect(asked.slice(Math.max(0, i - 4), i)).not.toContain(text));
});

test('what was to blame is said, and only then', () => {
  const words = createWords();
  const low = new Set(remarks.not_found.filter(({ after }) => after?.includes('too_low')).map(({ says }) => says));
  let blamed = 0;
  for (let i = 0; i < 200; i++) {
    const known = words.choose({ key: 'not_found', kind: 'parent', person: null, group: 'tea', reason: 'too_low' }, i, i);
    const unknown = words.choose({ key: 'not_found', kind: 'parent', person: null, group: 'tea', reason: 'dark' }, i, i);
    if (known && low.has(known.line.says)) blamed++;
    expect(unknown && low.has(unknown.line.says)).toBe(false);
  }
  expect(blamed).toBeGreaterThan(110);
});

test('people blame the same thing in the same words as the day sheet', () => {
  // What is said on other occasions than that of a thing not found.
  const elsewhere: Partial<Record<Miss, TextKey>> = { sold_out: 'empty', dear: 'dear', purse: 'dear', waited: 'waiting' };
  const small = new Set(['too', 'other', 'among', 'their', 'off', 'left', 'not', 'time', 'aisle']);
  for (const why of misses) {
    const key = elsewhere[why];
    const said = (key ? remarks[key] : remarks.not_found.filter(({ after }) => after?.includes(why))).map(({ says }) => says.toLowerCase());
    const words = reasons[why].split(' ').filter((word) => !small.has(word));
    expect(words.length, why).toBeGreaterThan(0);
    expect(said.some((text) => words.every((word) => text.includes(word))), `${why}: ${words.join(' ')}`).toBe(true);
  }
});

test('every feeling is one the voice knows', () => {
  expect(Object.keys(feelings).toSorted()).toEqual(Object.keys(remarks).toSorted());
});
