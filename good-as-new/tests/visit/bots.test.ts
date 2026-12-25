/**
 * Three habits live the slice (`tests/day/play.ts`), once with commands and once with papers: somebody takes the pad
 * and points, slaps the roof and says a sentence. Both have to end with the same money in the tin, and everybody
 * has to think the same of them.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slice } from '../../src/content/days.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import type { Command, Visit } from '../../src/sim/index.ts';
import { HABITS } from '../day/habits.ts';
import type { HabitName } from '../day/habits.ts';
import { play } from '../day/play.ts';
import type { Shop } from '../people/shop.ts';
import { stand } from './stand.ts';

const content = { ...demirkuyu, plan: slice };

/** The same life, with everything that is said said through papers. */
function byPaper(habit: HabitName, seed: number) {
  let own: Shop | null = null;
  const here = stand(() => own!.game);
  const { visit, desk } = here;
  const boxed = (cost: number): boolean => visit.keep().boxes.some(({ slot, grade }) => content.prices.kinds[content.cars['keklik']!.slots[slot]!.kind]!.part[grade] === cost);
  const start = (shop: Shop): void => {
    own = shop;
    const straight = shop.do;
    const said = (work: () => void): void => {
      work();
      shop.game.drain();
    };
    shop.do = (command: Command) => {
      const job = 'job' in command ? shop.game.state.jobs.find(({ id }) => id === (command as { job: number }).job) : undefined;
      if (job !== undefined) here.stands(job.car);
      switch (command.type) {
        case 'job.claim': return said(() => here.claims({ slot: command.slot, action: command.action, price: command.price, ...(command.grade !== undefined && { grade: command.grade }) }));
        case 'job.shake': {
          const { type: _, job: __, ...move } = command;
          return said(() => visit.talk.shake(job as Visit, move));
        }
        case 'job.hand': return said(() => {
          visit.slaps();
          here.waits(8);
          // They still stand there with an open hand. What was said before that stands.
          if (desk.top?.name === 'old') {
            desk.top.answers(desk.top.options['cloth'] === true ? 'cloth' : 'gone');
            here.waits(3);
            return;
          }
          assert.equal(desk.top?.name, 'say', `after two slaps there is something to say: ${desk.seen.slice(-4).join(', ')}`);
          desk.top.answers(command.say);
          here.waits(3);
        });
        case 'job.amends': {
          const back = shop.game.state.jobs.find((one) => one.back === command.job && one.stage !== 'done');
          if (back === undefined || visit.talk.wants(back) !== 'amends' || !['fix', 'money', 'sorry', 'deny'].includes(command.how)) return straight(command);
          here.stands(back.car);
          return said(() => {
            assert.ok(visit.meets(back.who), `${back.who} stands there`);
            desk.top!.answers(command.how);
          });
        }
        // Whoever has a box on the wing pays for it when they open it.
        case 'money.move': return command.what === 'part' && boxed(-command.amount) ? undefined : straight(command);
        default: return straight(command);
      }
    };
  };
  const { own: end, tin } = play(HABITS[habit], seed, { content, start, tell: (event) => visit.hear(event) });
  return { state: end.game.state, tin, seen: desk.seen };
}

for (const habit of ['honest', 'crooked', 'careless'] as const) {
  test(`${habit}: by paper it is the same life`, () => {
    for (let seed = 1; seed <= 6; seed++) {
      const straight = play(HABITS[habit], seed, { content });
      const paper = byPaper(habit, seed);
      assert.deepEqual(paper.tin, straight.tin, `seed ${seed}: what is in the tin`);
      const told = ({ jobs, people }: typeof paper.state): unknown => ({ jobs: jobs.map(({ who, claim, price, said, outcome, truth }) => ({ who, claim, price, said: said?.say, outcome, truth })), people });
      assert.deepEqual(told(paper.state), told(straight.own.game.state), `seed ${seed}: what has become of it`);
      assert.ok(paper.seen.includes('verdict') && paper.seen.includes('say'), 'it was done with papers');
    }
  });
}
