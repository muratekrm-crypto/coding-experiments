/** Check 1: ten witnesses, one car. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAUSES } from '../../tools/sim/fair.ts';
import { CUSTOMERS, gist, right, tellings, TEN, witness } from './telling.ts';

test('one car, one fault, ten tellings: all different, none useless, and only Hayri has it all', () => {
  const all = TEN.map((who) => witness(who, 'belt_slack'));
  console.log(tellings(all));
  assert.equal(new Set(all.map(({ said }) => JSON.stringify(said))).size, TEN.length, 'two of them say the same');
  for (const one of all) {
    assert.ok(right(one).length > 0, `${one.who} is of no use at all`);
    const complete = ['kind', 'rhythm', 'rate', 'loud', 'when', 'place', 'since'].every((what) => right(one).includes(what));
    assert.equal(complete, one.who === 'hayri', one.who);
  }
});

test('whatever is wrong, everybody can say something that helps', () => {
  for (const cause of CAUSES) {
    for (const who of CUSTOMERS) {
      const one = witness(who, cause);
      // Two faults show themselves only on the road: then the diary speaks, see rules.test.ts.
      if (one.signs.length > 0) assert.ok(right(one).length > 0, `${who} with ${cause}: ${JSON.stringify(one.said)}`);
    }
  }
});

test('"in every bend" comes from bends, and "when I stop" from stopping', () => {
  const brought = (cause: string) => {
    const { signs: [first] } = witness('hayri', cause);
    return { kind: first!.noise?.kind, when: first!.when };
  };
  const [boot, pipe, tin] = [brought('boot_roller'), brought('hanger_broken'), brought('loose_tin')];
  assert.deepEqual([boot.kind, boot.when[0]], ['clunk', 'bends']);
  assert.equal(pipe.kind, 'clunk');
  assert.ok(pipe.when.includes('bumps') && pipe.when.includes('stopping') && !pipe.when.includes('bends'), pipe.when.join(' '));
  assert.deepEqual([tin.kind, tin.when[0]], ['rattle', 'speed']);
  // Late sparks make no noise a customer would notice first. It is slow to start, and it is tired.
  assert.ok(witness('hayri', 'points_worn').signs.some(({ what }) => what === 'flat'));
  assert.ok(witness('hayri', null).signs.every(({ what }) => what !== 'flat'));
});

test('they are wrong the way they are', () => {
  const said = (who: string) => gist(witness(who, 'belt_slack')).impression!;
  const noise = witness('hayri', 'belt_slack').signs[0]!.noise!;
  assert.equal(said('hayri').kind, noise.kind);
  assert.ok(said('gulizar').kind !== noise.kind, 'Gülizar knows cars');
  assert.equal(said('gulizar').rhythm, noise.rhythm, 'Gülizar has lost count');
  assert.equal(said('anahit').rhythm, noise.rhythm, 'Madam Anahit has lost count');
  assert.ok(said('zeki').rhythm !== noise.rhythm, 'Zeki leaves out his ornaments');

  // Loud enough to be drowned out, so that there is room to exaggerate.
  const quiet = (who: string) => gist(witness(who, 'pump_bearing')).impression!.loud;
  assert.ok(quiet('bayram') > 1.4 * quiet('hayri'), 'Bayram whispers');

  const lines = (who: string) => witness(who, 'belt_slack').said.map(({ line }) => line);
  assert.ok(lines('adem').includes('telling.hides'), 'Adem has told everything');
  assert.ok(lines('onur').includes('telling.cousin'));
  assert.ok(lines('perihan').includes('telling.expert'));
});

test('with nothing wrong, most have come for a service, and Hayri has come for a noise', () => {
  assert.deepEqual(witness('hayri', null).said.map(({ line }) => line), ['telling.noise']);
  assert.deepEqual(witness('fikret', null).said.map(({ line }) => line), ['telling.service']);
});
