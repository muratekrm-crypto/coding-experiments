/** "Is this yours?" It costs no question, it ends the matter if it was that, and it makes some other story harder to tell. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from '../people/scene.ts';

const lies = (one: Scene) => one.state.cars[one.car]!.strangers[0]!;
const whose = (one: Scene, thing = lies(one).what): void => one.do({ type: 'job.ask', job: one.job.id, ask: 'whose', thing });
const take = (one: Scene): string => {
  const { what, where } = lies(one);
  one.do({ type: 'tool.take', car: one.car, by: 'you', what, where });
  return what;
};
/** Something rolls about in the boot, and they have heard it. */
const rolling = (who: string, seed = 1): Scene => {
  for (let more = 0; more < 20; more++) {
    const one = new Scene(who, 'boot_roller', { seed: seed + 100 * more });
    if (one.job.signs[0]?.what === 'noise') return one;
  }
  throw new Error(`${who} never hears it`);
};

test('whoever is shown what it was says so, as often as you like, and it is none of the three questions', () => {
  for (const who of ['hayri', 'fikret', 'bayram', 'gulizar']) for (const out of [false, true]) {
    const one = rolling(who);
    for (const ask of ['when', 'since', 'did'] as const) one.ask(ask);
    whose(one, out ? take(one) : undefined);
    assert.deepEqual([who, one.find('answer.mine')!.was, one.job.explained], [who, true, true]);
    whose(one, one.find('answer.mine')!.thing);
    assert.throws(() => one.ask('smell'), /answered enough/);
  }
});

test('after that nobody doubts that nothing is wrong with it, and nobody believes in a silencer', () => {
  for (const who of ['hayri', 'fikret', 'bayram', 'gulizar']) for (const shown of [false, true]) {
    const [free, dear] = [rolling(who), rolling(who)];
    for (const one of [free, dear]) {
      Object.assign(one.person, { word: 0.3 });
      if (shown) whose(one);
    }
    free.claim(null, 'nothing', 0);
    dear.claim('silencer', 'replace', 120);
    assert.equal(free.find('claim.relieved') !== undefined, shown, `${who}, nothing`);
    if (shown) assert.ok(free.job.doubt < 0.1 && dear.job.doubt >= 0.9, `${who}: ${free.job.doubt}, ${dear.job.doubt}`);
    else assert.ok(dear.job.doubt < 0.9, `${who}: ${dear.job.doubt}`);
  }
});

test('they know what is theirs, and what isn\'t explains nothing', () => {
  const one = new Scene('fikret', 'plug_fouled');
  one.do({ type: 'tool.lay', car: one.car, by: 'cengiz', what: 'spanner', where: 'boot' });
  whose(one);
  assert.equal(one.find('answer.not_mine')!.thing, 'spanner');
  assert.deepEqual([one.find('answer.mine'), one.job.explained], [undefined, undefined]);
  assert.throws(() => whose(one, 'melon'), /no 'melon'/);
});

test('what is theirs and has nothing to do with it is only theirs', () => {
  const one = new Scene('fikret', 'plug_fouled');
  one.do({ type: 'tool.lay', car: one.car, by: 'fikret', what: 'rag', where: 'boot' });
  whose(one);
  assert.deepEqual([one.find('answer.mine')!.was, one.job.explained], [false, undefined]);
});

test('a silencer nobody needed comes out when somebody asks for their tins, and not if they had been shown them', () => {
  for (const shown of [false, true]) {
    const one = new Scene('bride', 'tins_tied', { days: 0 });
    assert.deepEqual([one.job.signs[0]!.what, one.job.signs[0]!.when], ['noise', ['rolling']]);
    if (shown) whose(one);
    else one.agree('silencer', 'replace', 60);
    if (shown) one.claim(null, 'nothing', 0);
    const thing = take(one);
    one.say('new');
    assert.equal(one.job.stage, 'done');
    one.do({ type: 'job.learn', car: one.car, thing });
    assert.equal(one.known().length > 0, !shown, one.known().join());
    assert.equal(one.state.desk.due.some(({ who }) => who === 'bride'), !shown);
  }
});
