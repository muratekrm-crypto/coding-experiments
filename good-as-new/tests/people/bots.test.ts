/**
 * People who try to be clever about it, for a month in the whole street. More seeds and more
 * cleverness: `node tools/sim/people.ts street`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { street, trust } from '../../src/sim/index.ts';
import { live } from './life.ts';
import type { Lived } from './life.ts';
import { MECHANICS, month } from './mechanics.ts';

const lived = (name: string): Lived => live(MECHANICS[name]!, month(1));
const honest = lived('honest');

const word = ({ own: { game: { state, content } } }: Lived): number => {
  const all = Object.keys(state.people);
  return all.reduce((sum, id) => sum + trust(state, content, id).word, 0) / all.length;
};
const looks = ({ own: { game: { state, content } } }: Lived) => street(state, content);
const thrown = ({ own }: Lived): boolean => own.heard.some((event) => event.type === 'street.morning' && event.shoeWas === 'thrown');

test('whoever pads every bill is well ahead after ten days and far behind after a month', () => {
  const crook = lived('pads the bill');
  // Not further than this: whoever sells the same thing to the same people is soon asked "another one?"
  assert.ok(crook.tin[9]! > 1.1 * honest.tin[9]!, `after ten days ${crook.tin[9]} against ${honest.tin[9]}`);
  assert.ok(crook.money < 0.85 * honest.money, `after a month ${crook.money} against ${honest.money}`);
  assert.ok(thrown(crook), 'nobody has thrown a shoe');
  assert.ok(crook.lost > 3 * honest.lost, 'they come to him all the same');
});

test('whoever lies only to those who would never see it earns a little more, and the street knows', () => {
  const clever = lived('lies to the blind');
  assert.ok(clever.money < 1.3 * honest.money, `${clever.money} against ${honest.money}`);
  assert.ok(word(clever) < word(honest) - 0.12, `${word(clever)} against ${word(honest)}`);
  assert.ok(thrown(clever) && !looks(clever).coin);
});

test('an honest month: a coin by the lock, five stools taken, and something to eat', () => {
  assert.ok(!thrown(honest));
  assert.deepEqual([looks(honest).coin, looks(honest).stools], [true, 5]);
  assert.ok(honest.own.heard.some((event) => event.type === 'line.said' && event.line === 'street.gift'));
});
