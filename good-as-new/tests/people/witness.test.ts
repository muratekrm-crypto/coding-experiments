/**
 * Whatever somebody brings is there for whoever takes them at their word. They may be vague, take a noise
 * for its neighbour, or be wrong about when it began, but nobody sends you looking for something that
 * isn't there. (Hayri Bey, when nothing is wrong, brings a noise all the same: that is who he is, and
 * `telling.test.ts` has it.)
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { glide } from '../../src/sim/drive/glide.ts';
import { lap } from '../../src/sim/drive/lap.ts';
import type { Notice } from '../../src/sim/index.ts';
import { warmUp, running } from '../../src/sim/car/observe/trials.ts';
import { notice } from '../../src/sim/people/notice.ts';
import { tell } from '../../src/sim/people/tell.ts';
import { stream } from '../../src/sim/rng.ts';
import { CAUSES } from '../../tools/sim/fair.ts';
import { bring } from '../../tools/sim/lab.ts';
import { Looking } from './looking.ts';
import { CUSTOMERS } from './telling.ts';

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
/** A teacher who sets off slowly, somebody who drives all day, and somebody who carries loads uphill. */
const DRIVERS = ['hayri', 'fikret', 'bayram'];
/** What anybody ever mentions of all they have noticed: see `tell`. */
const SAID = 2;

const named = ({ what, noise, smell, key, when }: Notice): string => [what, noise?.kind, noise?.beat, smell, key, `when ${when[0]}`].filter((one) => one !== undefined).join(', ');

for (const cause of CAUSES) {
  test(`what they say about ${cause} is there for whoever looks for it`, () => {
    const missing = SEEDS.flatMap((seed) => {
      const driver = DRIVERS[seed % DRIVERS.length]!;
      const run = bring(cause, seed, driver, 3);
      const looking = new Looking(run);
      return notice({ ...run, kit: cars }, demirkuyu.drivers[driver]!, []).slice(0, SAID)
        .filter((sign) => !looking.finds(sign)).map((sign) => `seed ${seed}, ${driver}: ${named(sign)}`);
    });
    assert.deepEqual(missing, []);
  });
}

test('what the road shakes out of a car for its owner it shakes out for whoever takes it round the loop', () => {
  for (const seed of SEEDS) {
    const run = running(bring('loose_tin', seed, 'hayri', 3));
    warmUp(run, true);
    const heard = Object.values(lap(run).places).flat();
    for (const { heard: { kind, beat, loud } } of glide(run, 0.45)) {
      if (loud > 0.1) assert.ok(heard.some((one) => one.kind === kind && one.beat === beat), `seed ${seed}: ${kind}, ${beat}`);
    }
  }
});

test('a beat that is missing is nobody\'s noise: whoever has no ear for it says that it shakes', () => {
  const gap: Notice = {
    what: 'noise', strength: 0.75, when: ['revs'], minutes: null, share: 0.2,
    noise: { kind: 'miss', beat: 'every second mark', rhythm: 'gap', rate: 8, loud: 0.2, bright: 0.2, from: '' },
  };
  for (const who of CUSTOMERS) {
    const [first] = tell(demirkuyu.people[who]!, [gap], 2, false, stream({ gap: 1 }, 'gap'));
    if (first!.line === 'telling.noise') assert.ok(['miss', 'knock'].includes(first!.facts.impression.kind), `${who}: ${first!.facts.impression.kind}`);
    else assert.equal(first!.line, 'telling.limp', who);
  }
});
