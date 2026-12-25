/**
 * Every test a hand can do from the bonnet once more, on a car that comes right after another one:
 *
 *   node tools/hands/after.ts [words]
 *
 * The one before had the trouble, this one has what it is taken for, and somebody was in the middle of the very same
 * test when it went. What is seen, felt and heard on this one has to be the same as for hands that were on no other.
 * No knock sounds twice the same, so the ear gets the same test on the same car once more to compare.
 */
import { ACTS } from '../../tests/verbs/feel/acts.ts';
import type { Act } from '../../tests/verbs/feel/acts.ts';
import { lab } from '../../tests/verbs/feel/lab.ts';
import type { Lab } from '../../tests/verbs/feel/lab.ts';
import { comes, feels, nears } from '../../tests/verbs/feel/splits.ts';
import type { Felt } from '../../tests/verbs/feel/splits.ts';
import { apart } from './apart.ts';

const RATE = 48_000;
const words = process.argv.slice(2);
const mono = ({ sound: [left, right] }: Felt): Float32Array => left.map((value, i) => (value + right[i]!) / 2);

/** Another car comes to those hands and has the act done to it. `busy`: they are in the middle of it when the one before goes. */
function next(l: Lab, act: Act, busy: boolean): Felt {
  l.rules.game = comes(act, act.cause);
  l.verbs.on(null);
  if (busy) {
    l.change(l.view, 'car');
    nears(l, act);
    l.browser.down();
    l.step(act.hold);
    if (act.pull !== undefined) l.moveTo(l.browser.x + act.pull[0], l.browser.y + act.pull[1], act.pull[2]);
  }
  // It has waited outside, and nothing has happened to it in the meantime.
  l.game.state.cars['next'] = { ...structuredClone(comes(act, act.double).state.cars['car']!), id: 'next' };
  l.verbs.on(null);
  l.game.dispatch({ type: 'car.leave', car: 'car' });
  l.browser.up();
  l.change(l.view, 'next');
  return feels(l, act);
}

const labs = new Map<string, readonly [Lab, Lab]>();
for (const act of ACTS) {
  if (words.length > 0 && !words.some((word) => `${act.cause} ${act.act}`.includes(word))) continue;
  const dock = act.dock ?? 'bay_front';
  if (!labs.has(dock)) labs.set(dock, [await lab({ at: dock, loud: true }), await lab({ at: dock, loud: true })]);
  const [idle, busy] = labs.get(dock)!;
  const [first, second, again] = [next(idle, act, false), next(busy, act, true), next(idle, act, false)];
  console.log(`\n${act.act}: ${act.cause}, and then ${act.double}`);
  for (const [name, { eye, notes }] of [['on its own', first], ['after another', second], ['and once more', again]] as const) {
    const seen = [...eye.all.keys()].filter((key) => eye.most(key) > 0).map((key) => `${key} ${eye.mean(key).toFixed(2)}/${eye.most(key).toFixed(1)}`).join('  ');
    console.log(`  ${name.padEnd(14)} ${seen}  | ${notes}`);
  }
  const [other, same] = [second, again].map((felt) => apart(mono(first), mono(felt), RATE).toFixed(1));
  console.log(`  to the ear, in dB: ${other} after another, ${same} once more`);
}
