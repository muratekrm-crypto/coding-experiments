/**
 * Prints how fair the car is: `node tools/sim/fairness.ts`. All numbers are steps nobody could miss
 * (see `fair.ts`), and they hold for every car that was tried, whatever its age, owner and luck.
 */
import { apart, CAUSES, clue, differences, gatherAll, HEALTHY, SPLITS, TRIALS } from './fair.ts';
import type { Difference } from './fair.ts';
import { table } from './print.ts';

const evidence = gatherAll();
const of = (cause: string) => evidence.get(cause)!;
const clear = (steps: number): string => (steps >= 1 ? steps.toFixed(1) : '·');
const told = ({ trial, fact, steps }: Difference): string => `${steps.toFixed(1)} ${trial} (${fact.replace(/^\w+[.:] ?/, '')})`;

console.log('What each test shows of each cause, in steps away from a healthy car. A dot: not for sure.\n');
console.log(table(
  ['', ...CAUSES],
  TRIALS.map(({ name }) => [name, ...CAUSES.map((cause) => clear(apart(of(HEALTHY), of(cause), name).steps))]),
));

console.log('\nWhat tells every two causes apart: how many tests do, and the three clearest.\n');
CAUSES.forEach((a, i) => {
  for (const b of CAUSES.slice(i + 1)) {
    const all = differences(of(a), of(b)).filter(({ steps }) => steps >= 1);
    console.log(`${`${a} / ${b}`.padEnd(28)} ${String(all.length).padStart(2)}  ${all.slice(0, 3).map(told).join(' · ')}`);
  }
});

console.log('\nThe look-alikes, the tests the design names for them, and what gives it away in words.\n');
for (const [a, b, trials] of SPLITS) {
  for (const trial of trials) {
    const said = clue(of(a), of(b), trial);
    console.log(`${`${a} / ${b}`.padEnd(28)} ${told(apart(of(a), of(b), trial))}${said === undefined ? '' : `: "${said}"`}`);
  }
}
