/** Check 3: closed and opened again at every kind of moment, it is the same life to the byte. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Visit } from '../../src/sim/index.ts';
import { HABITS } from './habits.ts';
import { play } from './play.ts';
import type { Moment } from './play.ts';
import { full } from './yard.ts';

const MOMENTS: readonly Moment[] = ['morning', 'doorway', 'one job', 'work', 'evening', 'gap'];

/** A week, the weeks after it, and the Monday after those. */
const life = (reload?: (moment: Moment, day: number) => boolean): string => play(HABITS.crooked, 5, { until: 6, ...(reload === undefined ? {} : { reload }) }).own.game.save();

test('whoever closes the game at every kind of moment lives the same life', () => {
  const seen = new Map<Moment, number>();
  const again = life((moment) => {
    const times = (seen.get(moment) ?? 0) + 1;
    seen.set(moment, times);
    // A game is a megabyte, and the first few times say it all.
    return times <= 4 || times % 10 === 0;
  });
  for (const moment of MOMENTS) assert.ok(seen.has(moment), `there was no '${moment}'`);
  assert.equal(again, life());
});

test('two jobs open, somebody in the doorway and then on a stool, and a hand in the air', () => {
  const rest = (reopens: boolean): string => {
    const yard = full('gulizar', 'red');
    const maybe = (): void => { if (reopens) yard.reopen(); };
    maybe();
    yard.do({ type: 'day.wait', visit: yard.at('door')!.id });
    maybe();
    const jobs = (): Visit[] => yard.state.jobs.filter(({ stage }) => stage !== 'done');
    yard.serve(jobs()[0]!);
    maybe();
    yard.look();
    const { id } = yard.greet();
    yard.do({ type: 'job.claim', job: id, slot: 'plug_1', action: 'clean', price: 90 });
    yard.do({ type: 'job.shake', job: id, move: 'hold' });
    maybe();
    yard.do({ type: 'job.off', job: id });
    // The shutter is half down, and one car isn't finished.
    maybe();
    yard.do({ type: 'day.end' });
    maybe();
    yard.day();
    return yard.own.game.save();
  };
  assert.equal(rest(true), rest(false));
});
