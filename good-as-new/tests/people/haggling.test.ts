/** Check 3: ten thousand handshakes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { people } from '../../src/content/people/index.ts';
import type { Move } from '../../src/sim/index.ts';
import { pump, takeHand } from '../../src/sim/job/shake.ts';
import type { Stance } from '../../src/sim/job/shake.ts';
import { TUNE } from '../../src/sim/people/tune.ts';
import { atBest, best, byHeart, byNumbers, cases, EVERYBODY, OPENINGS, patterns, play, reader } from './haggle.ts';
import type { Score } from './haggle.ts';

const TEN_THOUSAND = cases(500, 1);
const FEW = cases(20, 2);
const SOME = cases(100, 3);

const read = atBest(TEN_THOUSAND, reader);

/** Every pattern at every opening on a few, and the most promising on more. */
const byRote = patterns().flatMap((moves) => OPENINGS.map((opening) => ({ moves, ...play(FEW, opening, byHeart(moves)) })))
  .sort((a, b) => b.mean - a.mean).slice(0, 120)
  .map(({ moves, opening }) => ({ moves, ...play(SOME, opening, byHeart(moves)) }));

test('most handshakes take four to eight shakes', () => {
  const long = read.ended.filter(({ shakes }) => shakes >= 4 && shakes <= TUNE.shake.middle).length / read.ended.length;
  assert.ok(long > 0.7, `only ${(100 * long).toFixed(0)} %`);
  assert.ok(read.ended.every(({ shakes }) => shakes <= TUNE.shake.middle));
});

test('whoever reads them earns an eighth more than whoever has learned a pattern by heart', () => {
  const rote = best(byRote);
  const same = play(SOME, read.opening, reader);
  assert.ok(same.mean > 1.12 * rote.mean, `${same.mean.toFixed(3)} by reading, ${rote.mean.toFixed(3)} by heart`);
  // Even somebody who watches the numbers and not the person is worse off.
  const numbers = best([0.6, 0.7, 0.8].flatMap((near) => [0, 2].map((holds) => atBest(SOME, byNumbers(near, holds)))));
  assert.ok(same.mean > 1.05 * numbers.mean, `${numbers.mean.toFixed(3)} by numbers`);
});

test('no pattern and no opening price is best against everybody', () => {
  const winner = best(byRote) as Score & { moves: string };
  const own = EVERYBODY.map((id) => byRote.reduce((a, b) => (b.per[id]! > a.per[id]! ? b : a)));
  // Against how many does somebody else's pattern bring clearly more than the best one?
  const worse = EVERYBODY.filter((id, i) => own[i]!.per[id]! > 1.05 * winner.per[id]!);
  assert.ok(worse.length >= 8, `${winner.moves} from ${winner.opening} loses only to ${worse.join(', ')}`);
  assert.ok(new Set(own.map(({ moves }) => moves)).size >= 6, 'a handful of patterns is enough for all of them');
  assert.ok(new Set(own.map(({ opening }) => opening)).size >= 3, 'one opening price is right for all of them');
});

test('three hands on top of each other: whoever lets theirs sink with them gets his number, and whoever holds on to it nothing', () => {
  for (const [move, ends] of [['give', 'deal'], ['clap', 'deal'], ['hold', 'off'], ['let go', 'off']] as const) {
    const shake = on('fikret', 130, { patience: 60 });
    while (shake.middle === null && shake.end === 'none') pump(people['fikret']!, shake, { move: 'hold' });
    const { middle } = shake;
    assert.ok(middle !== null, 'he never came');
    pump(people['fikret']!, shake, move === 'clap' ? { move, on: 'yours' } : { move });
    assert.deepEqual([shake.end, shake.price], [ends, ends === 'deal' ? middle : 0], move);
  }
});

test('from an insulting price nobody gets rich', () => {
  const rude = play(SOME, 2.6, reader);
  assert.ok(rude.ended.filter(({ insulted }) => insulted).length > 0.6 * SOME.length);
  assert.ok(rude.mean < 0.4 * read.mean, `${rude.mean.toFixed(2)} against ${read.mean.toFixed(2)}`);
});

const stance = (more: Partial<Stance> = {}): Stance => ({ fair: 100, worth: 100, limit: 120, purse: 500, patience: 8, bluff: 0, doubts: false, ...more });
const on = (id: string, price: number, more: Partial<Stance>, ...moves: Move[]) => {
  const shake = takeHand(people[id]!, price, stance(more));
  for (const move of moves) pump(people[id]!, shake, move);
  return shake;
};

test('a clap on their number always closes, one on yours only if they can live with it', () => {
  for (const id of EVERYBODY) {
    const { end, price, theirs } = on(id, 180, {}, { move: 'clap', on: 'theirs' });
    assert.deepEqual([end, price], ['deal', theirs], id);
  }
  const refused = on('vahit', 180, {}, { move: 'clap', on: 'yours' });
  assert.equal(refused.end, 'none');
  assert.ok(refused.hidden.patience < 7, 'it has cost nothing');
  assert.equal(on('vahit', 85, {}, { move: 'clap', on: 'yours' }).price, 85);
});

test('after eight shakes there is a third hand on top', () => {
  const pumping = Array.from({ length: 7 }, (): Move => ({ move: 'hold' }));
  const shake = on('riza', 160, { patience: 20 }, ...pumping);
  assert.ok(shake.middle !== null && shake.middle > shake.theirs && shake.middle < shake.yours);
  // He knows what a thing is worth: shouting louder doesn't move him.
  const louder = on('riza', 250, { patience: 20 }, ...pumping);
  assert.ok(louder.middle! <= 1.13 * 100);
  pump(people['riza']!, shake, { move: 'clap', on: 'yours' });
  assert.deepEqual([shake.end, shake.price], ['deal', shake.middle]);
});

test('everybody can be read somewhere, but not everybody in the same place', () => {
  const places = EVERYBODY.map((id) => (['grip', 'shoulders', 'feet'] as const).filter((limb) => people[id]!.body[limb] === 'true'));
  places.forEach((honest, i) => assert.ok(honest.length > 0, `${EVERYBODY[i]} can't be read at all`));
  for (const limb of ['grip', 'shoulders', 'feet'] as const) {
    const says = places.filter((honest) => honest.includes(limb)).length;
    assert.ok(says < 0.75 * EVERYBODY.length, `the ${limb} is enough for everybody`);
  }
  // Fikret dies a little with every shake. His feet have been pointing at the car for a while.
  const ready = on('fikret', 120, { limit: 150 }, { move: 'hold' }, { move: 'hold' }, { move: 'give' }, { move: 'give' });
  assert.equal(ready.end, 'none');
  assert.deepEqual([ready.tells.grip, ready.tells.shoulders, ready.tells.feet], ['slipping', 'high', 'car']);
  pump(people['fikret']!, ready, { move: 'clap', on: 'yours' });
  assert.equal(ready.end, 'deal');
});
