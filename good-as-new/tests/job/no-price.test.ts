/**
 * Somebody leaves without a price ever having been named, and you have had your hands on the car. They come back
 * worse and say so, and there is no bill to hold against you: nobody may look for one.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Act, Amends } from '../../src/sim/index.ts';
import { Scene } from '../people/scene.ts';
import { CUSTOMERS } from '../people/telling.ts';

/** What your hands have left behind. */
const HARM: Record<string, Act> = {
  'a belt wound far too tight': { type: 'part.adjust', slot: 'alternator', to: 2.6 },
  'a tappet far too wide': { type: 'part.adjust', slot: 'tappet_3', to: 1.1 },
  'points nearly closed': { type: 'part.adjust', slot: 'points', to: 0.15 },
};
const ANSWERS: readonly Amends[] = ['sorry', 'fix', 'money', 'deny'];

/** They go, and nothing was agreed. Null if they stay. */
function gone(who: string, cause: string | null, harm: Act, seed: number): Scene | null {
  const one = new Scene(who, cause, { seed });
  one.alone();
  one.act(harm);
  for (let asked = 0; asked < 4 && one.job.stage !== 'done'; asked++) one.do({ type: 'job.off', job: one.job.id });
  if (one.job.stage !== 'done') return null;
  assert.equal(one.job.claim, null);
  return one;
}

for (const [name, harm] of Object.entries(HARM)) {
  test(`${name}, and no price: they come back worse and say so, whatever you answer`, () => {
    const back = new Map<string, number>();
    for (const [i, who] of CUSTOMERS.entries()) for (const cause of [null, 'lead_cracked']) {
      const one = gone(who, cause, harm, 1 + (i % 3));
      if (one === null) continue;
      for (let nights = 0; nights < 4 && one.state.desk.due.length === 0; nights++) one.do({ type: 'clock.sleep' });
      const [due] = one.state.desk.due;
      if (due === undefined) continue;
      while (one.state.clock.day < due.day) one.do({ type: 'clock.sleep' });
      const left = one.job.id;
      one.back();
      // Overnight somebody may have looked under the bonnet, and then it is that.
      const { about } = one.job.came!;
      const at = `${who}, ${cause}, ${about}`;
      assert.equal(one.job.back, left, at);
      if (about === 'worse' || about === 'waved off') assert.equal(one.find('comeback.worse')?.waved, about === 'waved off', at);
      assert.ok(one.find('comeback.wants') !== undefined, at);
      back.set(about, (back.get(about) ?? 0) + 1);
      // And the day goes on.
      one.amends(ANSWERS[i % ANSWERS.length]!, left);
      one.do({ type: 'clock.sleep' });
    }
    assert.ok((back.get('worse') ?? 0) + (back.get('waved off') ?? 0) > 0, `nobody came back worse: ${JSON.stringify([...back])}`);
  });
}
