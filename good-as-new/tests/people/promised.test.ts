/**
 * What somebody says who has found you out is about what you had promised, and about what is in there
 * instead: nobody asks for the old part who only paid to have it set, and a copy hasn't been in anybody's car.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { choices, VOICES } from '../../src/content/words/index.ts';
import type { Action, Grade, LineId } from '../../src/sim/index.ts';
import { ABOUTS, factsOf, said } from '../words/cases.ts';
import { LEAD, Scene } from './scene.ts';
import { CUSTOMERS } from './telling.ts';

const PROMISES: readonly Action[] = ['replace', 'adjust', 'clean', 'mend'];

/** Somebody pays for that, and gets it, or nothing, or another grade of it. */
function paid(who: string, action: Action, { cause = LEAD, grade, seed = 1 }: { cause?: string; grade?: Grade; seed?: number } = {}): Scene {
  const one = new Scene(who, cause, { seed });
  const slot = one.slot(cause);
  one.look(slot);
  one.agree(slot, action, 20);
  one.alone();
  if (grade !== undefined) one.fit(slot, grade);
  one.say('new', undefined);
  return one;
}

/** Doktor Cengiz has a look, and they stand there again. */
function comesOut(one: Scene): Scene {
  one.do({ type: 'job.look', car: one.car, by: 'cengiz', via: 'mechanic' });
  for (let nights = 0; !one.state.desk.due.some(({ day }) => day <= one.state.clock.day); nights++) {
    assert.ok(nights < 9, `${one.who} never comes`);
    one.do({ type: 'clock.sleep' });
  }
  one.back();
  return one;
}

test('whoever finds out that nothing was done has the promise in mind, and only a new part can be the old one', () => {
  let takers = 0;
  for (const action of PROMISES) {
    for (const who of CUSTOMERS.filter((id) => demirkuyu.people[id]!.winks !== true && demirkuyu.people[id]!.poker !== true)) {
      const has = paid(who, action);
      // Some hear it standing beside it, and don't take it like that.
      if (has.job.stage !== 'done') continue;
      takers++;
      const one = comesOut(has);
      const [says, never] = action === 'replace' ? ['comeback.part_not_changed', 'comeback.not_done'] as const : ['comeback.not_done', 'comeback.part_not_changed'] as const;
      assert.deepEqual([one.find(says)?.action, one.find(never)], [action, undefined], `${who}, ${action}`);
    }
  }
  assert.ok(takers > 20, `only ${takers} have taken it`);
});

test('whoever finds a copy where you had said new knows that it is one', () => {
  for (const grade of ['used', 'copy'] as const) {
    const one = comesOut(paid('hayri', 'replace', { grade }));
    assert.equal(one.find('comeback.used_sold_as_new')!.grade, grade);
    const told = paid('bayram', 'replace', { grade });
    told.state.echo.here = { job: told.job.id, who: 'bayram', until: null };
    told.do({ type: 'echo.answer', how: 'own' });
    assert.deepEqual([told.find('own.hears')!.what, told.find('own.hears')!.grade], ['used', grade]);
  }
});

/** Whatever anybody could say with these facts, in every voice. */
const lines = (line: LineId, fits: (facts: Record<string, unknown>) => boolean): string[] =>
  ['nurten', ...Object.keys(VOICES)].flatMap((who) => factsOf(line).filter(fits).flatMap((facts) => ABOUTS.flatMap((about) =>
    choices(said(who, line, facts), about).all.map(({ bubbles }) => `${who}: ${bubbles.join(' ')}`))));

test('no words for an old part and a new one where nobody had promised one', () => {
  for (const line of ['comeback.not_done', 'comeback.part_not_needed', 'arrive.heard', 'street.seref'] as const) {
    const all = lines(line, ({ action, what }) => action !== 'replace' && action !== null && (line.startsWith('comeback.') || what === 'unchanged' || what === 'needless'));
    assert.ok(all.length > 0);
    assert.deepEqual(all.filter((say) => /\b(old|new) (one|belt|pads|alternator|water pump|plug lead)|for a new|never got/.test(say)
      // What comes out of their own car today they do want to see, and a cobweb may be as old as it likes.
      && !/want to see the old one|cobweb/.test(say)), []);
  }
});

test('a copy is new, and has been in nobody\'s car', () => {
  for (const line of ['comeback.used_sold_as_new', 'arrive.heard', 'street.seref', 'own.hears'] as const) {
    const all = lines(line, ({ grade }) => grade === 'copy');
    assert.deepEqual(all.filter((say) => /another car|somebody else|isn't new|older than|whose it was|on it\. Do you know|a new one come with/.test(say)), []);
  }
});

test('"that was me", about something you had done well and that has given up since, is no riddle to them', () => {
  for (const who of ['hayri', 'fikret', 'bayram']) {
    const one = new Scene(who, LEAD);
    const slot = one.slot(LEAD);
    one.look(slot);
    one.agree(slot, 'replace', 30);
    one.fit(slot);
    one.say('new');
    one.nights(1);
    // The road has had that one as well.
    one.do({ type: 'car.break', car: one.car, cause: LEAD });
    one.state.cars[one.car]!.parts[slot]!.damage = 0.8;
    const again = Object.keys(one.state.cars[one.car]!.parts).find((id) => id.startsWith('lead') && id !== slot && one.state.cars[one.car]!.parts[id]!.damage > 0.5);
    one.back();
    const own = (about: string) => {
      one.do({ type: 'job.own', job: one.job.id, slot: about });
      return one.find('own.hears')!;
    };
    if (again !== undefined) assert.equal(own(again).what, 'nothing', 'that one was never yours');
    assert.deepEqual([own(slot).what, own(slot).mended, own(slot).here], ['failed', false, true]);
    one.fit(slot);
    assert.deepEqual([own(slot).what, own(slot).mended], ['failed', true]);
  }
});
