/** Check 5: what an evening and a day between the weeks cost, in time on the processor and not on the wall. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { loadGame } from '../../src/sim/index.ts';
import type { Command } from '../../src/sim/index.ts';
import { calendar, week, Yard } from './yard.ts';

const { town, plan } = demirkuyu;
const [first, second] = week([], []);

/** Everybody's car, and something is wrong with every second one. The next working day is the night `on`. */
function street(on: number): Yard {
  const yard = new Yard([first!, { ...second!, on }]);
  for (const [i, [id, { owner, odo, worn }]] of Object.entries(town.cars).entries()) {
    yard.do({ type: 'car.arrive', car: { id, model: 'keklik', owner, odo } });
    if (worn !== undefined) yard.do({ type: 'car.break', car: id, cause: worn });
    if (i % 2 === 0) yard.do({ type: 'car.break', car: id, cause: plan.passing[i % plan.passing.length]! });
  }
  yard.do({ type: 'day.begin' });
  return yard;
}

/** Milliseconds of the best of five goes from the same moment. Somebody else is always busy on this machine. */
function costs(yard: Yard, command: Command): number {
  const saved = yard.own.game.save();
  let best = Infinity;
  for (let go = 0; go < 5; go++) {
    const game = loadGame(calendar(yard.own.game.content.plan!.days), saved);
    const from = process.cpuUsage();
    game.dispatch(command);
    const { user, system } = process.cpuUsage(from);
    best = Math.min(best, (user + system) / 1000);
  }
  return best;
}

test('an evening with fourteen cars takes less than a tenth of a second, and a day between the weeks less than that', () => {
  assert.equal(Object.keys(town.cars).length, 14);
  const evening = costs(street(2), { type: 'day.end' });
  const yard = street(22);
  yard.do({ type: 'day.end' });
  const days: number[] = [];
  for (let i = 0; i < 4; i++) {
    days.push(costs(yard, { type: 'day.pass' }));
    yard.do({ type: 'day.pass' });
  }
  const gap = days.sort((a, b) => a - b)[2]!;
  console.log(`an evening ${evening.toFixed(0)} ms, a day between the weeks ${gap.toFixed(0)} ms`);
  assert.ok(evening < 100, `an evening: ${evening.toFixed(0)} ms`);
  assert.ok(gap < 80, `a day: ${days.map((one) => one.toFixed(0)).join(', ')} ms`);
});
