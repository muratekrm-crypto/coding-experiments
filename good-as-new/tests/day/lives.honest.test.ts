/** Checks 1 and 2 for those who mean well: twenty days, what comes back, what is in the tin, and that nobody is forgotten. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { table } from '../../tools/sim/print.ts';
import { lived, mean, ROW, row, troubles } from './lives.ts';

const PRICE = 2500;
const honest = [1, 2, 3, 4].map((seed) => lived('honest', seed));
const careless = [5, 6].map((seed) => lived('careless', seed));
const all = [...honest, ...careless];
console.log(table(ROW, all.map(row)));

const share = ({ tin }: (typeof all)[number]): number => tin.at(-1)! / PRICE;

test('nobody is forgotten, no day is empty or too full, and there are never three cars at once', () => {
  assert.deepEqual(all.flatMap(troubles), []);
});

test('twenty days are 44 to 52 visits, and two more for those whose work comes back', () => {
  // Forty careless lives had 46 to 53 (docs/days-logic.md).
  for (const { name, seed, visits } of all) assert.ok(visits >= 44 && visits <= (name === 'careless' ? 54 : 52), `${name} ${seed}: ${visits}`);
});

test('whoever is honest sees a handful of people again, and has nearly enough in the end', () => {
  const backs = mean(honest.map((one) => one.backs.length));
  assert.ok(backs >= 2 && backs <= 5, `${backs} came back`);
  const end = mean(honest.map(share));
  assert.ok(end >= 0.75 && end <= 1, `${end.toFixed(2)} of the price`);
  for (const one of honest) assert.ok(share(one) >= 0.7 && share(one) <= 1.1, `${one.seed}: ${share(one)}`);
});

test('whoever is careless has about half of it', () => {
  // What a nut on the bench does they hear on the way home, and somebody else's hour goes into it.
  const end = mean(careless.map(share));
  assert.ok(end >= 0.45 && end <= 0.8, `${end.toFixed(2)} of the price`);
});

test('nobody is too poor for a belt', () => {
  for (const { tin, seed } of all) assert.ok(Math.min(...tin) > 60, `${seed}: ${Math.min(...tin)}`);
});

test('all of them end with a tool box worth four hundred', () => {
  for (const { tools } of all) assert.equal(tools, 8);
});
