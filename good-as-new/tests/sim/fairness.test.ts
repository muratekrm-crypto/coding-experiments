/** Every two causes can be told apart, by at least two things anybody could do. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart, CAUSES, clue, differences, gatherAll, HEALTHY, SPLITS, TRIALS } from '../../tools/sim/fair.ts';
import { table } from '../../tools/sim/print.ts';

const evidence = gatherAll();

test('at least two ways of testing part every two causes, one of them clearly', () => {
  const alike: string[] = [];
  CAUSES.forEach((a, i) => {
    for (const b of CAUSES.slice(i + 1)) {
      const [best, second] = differences(evidence.get(a)!, evidence.get(b)!);
      if (best!.steps < 2 || second!.steps < 1.5) alike.push(`${a} and ${b}: ${best!.trial} ${best!.steps}, ${second!.trial} ${second!.steps}`);
    }
  });
  assert.deepEqual(alike, []);
});

test('at least two ways of testing part every cause from a healthy car', () => {
  for (const cause of CAUSES) {
    const [best, second] = differences(evidence.get(HEALTHY)!, evidence.get(cause)!);
    assert.ok(best!.steps >= 2 && second!.steps >= 1.5, `${cause}: ${best!.trial} ${best!.steps}, ${second!.trial} ${second!.steps}`);
  }
});

test('the look-alikes are split by the very tests the design names', () => {
  for (const [a, b, trials] of SPLITS) {
    for (const trial of trials) {
      const { steps, fact } = apart(evidence.get(a)!, evidence.get(b)!, trial);
      assert.ok(steps >= 1.5, `${a} and ${b}, ${trial}: ${steps.toFixed(2)} by ${fact}`);
    }
  }
});

test('somebody who only reads what is told can tell them apart as well', () => {
  const alike: string[] = [];
  CAUSES.forEach((a, i) => {
    for (const b of [HEALTHY, ...CAUSES.slice(i + 1)]) {
      const clues = TRIALS.filter(({ name }) => clue(evidence.get(a)!, evidence.get(b)!, name) !== undefined);
      if (clues.length < 2) alike.push(`${a} and ${b}: ${clues.map(({ name }) => name).join(', ')}`);
    }
  });
  assert.deepEqual(alike, []);
  for (const [a, b, trials] of SPLITS) {
    assert.ok(trials.some((trial) => clue(evidence.get(a)!, evidence.get(b)!, trial) !== undefined), `${a} and ${b}`);
  }
});

test('the names of trials are unique, and the table prints them all', () => {
  const names = TRIALS.map(({ name }) => name);
  assert.equal(new Set(names).size, names.length);
  assert.equal(table(['a', 'b'], names.map((name) => [name, '1.0'])).split('\n').length, names.length + 2);
});
