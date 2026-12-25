/** Somebody sits down in the shop and doesn't lift a finger: the day goes by without them, and so do the week and the slice. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slice as plan } from '../../src/content/days.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { slice } from '../../src/content/story/index.ts';
import { createGame } from '../../src/sim/index.ts';
import { Director } from '../../src/story/director.ts';
import { commandOf } from '../../src/story/orders.ts';
import { stand } from './stand.ts';

const DT = 0.25;
/** Longer than anybody would sit there, seconds of play. */
const MOST = 5400;

for (const seed of [1, 4]) {
  test(`seed ${seed}: whoever only looks still sees the evening, the week and the end`, () => {
    const game = createGame({ ...demirkuyu, plan }, seed);
    const here = stand(() => game);
    here.chain.goal = 0;
    const director = new Director(game, slice, {});
    const when: string[] = [];
    let stage: string = game.state.days.stage;
    for (let t = 0; t < MOST && !here.visit.evening.over; t += DT) {
      game.tick(DT);
      const events = game.drain();
      director.hear(events);
      here.stands(game.state.jobs.find((one) => one.stage !== 'done')?.car ?? null);
      here.waits(DT, events);
      director.tick(DT, null);
      for (const order of director.orders()) {
        if (order.what === 'over') here.visit.evening.curtain();
        const command = commandOf(order, game.state);
        if (command !== null) game.dispatch(command);
      }
      director.drain();
      if (game.state.days.stage === stage) continue;
      ({ stage } = game.state.days);
      when.push(`${stage} ${Math.round(t)}`);
    }
    assert.ok(here.visit.evening.over, `it comes to its end: ${when.join(', ')}`);
  });
}
