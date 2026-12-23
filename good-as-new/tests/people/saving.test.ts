/** Check 6: a hand in the air can be saved, and the same seed is the same life. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { Command, Game } from '../../src/sim/index.ts';
import { live } from './life.ts';
import type { Lived } from './life.ts';
import { MECHANICS, month } from './mechanics.ts';
import { LEAD, Scene } from './scene.ts';

/** Ten days of somebody who has something to hide, and everything they did. */
function tenDays(seed: number): { lived: Lived; did: Command[] } {
  const did: Command[] = [];
  const lived = live(MECHANICS['pads the bill']!, month(seed, {
    days: 10,
    start({ game }) {
      const { dispatch } = game;
      // The cars that have arrived by now are part of it as well.
      for (const { id, model, owner, odo } of Object.values(game.state.cars)) did.push({ type: 'car.arrive', car: { id, model, owner, odo } });
      game.dispatch = (command) => { did.push(structuredClone(command)); dispatch(command); };
    },
  }));
  return { lived, did };
}

const { lived, did } = tenDays(5);

test('the same seed is the same life, and another one is another', () => {
  assert.equal(tenDays(5).lived.own.game.save(), lived.own.game.save());
  assert.notEqual(tenDays(6).lived.money, lived.money);
});

test('whoever closes the game at every handshake lives the same life', () => {
  let game: Game = createGame(demirkuyu, 5);
  let hands = 0;
  for (const command of did) {
    game.dispatch(command);
    game.drain();
    if (command.type !== 'job.shake' && command.type !== 'job.claim') continue;
    hands++;
    game = loadGame(demirkuyu, game.save());
  }
  assert.ok(hands > 40, `only ${hands}`);
  assert.equal(game.save(), lived.own.game.save());
});

test('what is saved in the middle of a handshake is all of it', () => {
  const one = new Scene('bayram', LEAD);
  const slot = one.slot(LEAD);
  one.look(slot);
  one.claim(slot, 'replace', 90);
  one.do({ type: 'job.shake', job: 1, move: 'hold' });
  one.do({ type: 'job.shake', job: 1, move: 'give' });
  assert.equal(one.job.stage, 'haggle');
  const again = loadGame(demirkuyu, one.own.game.save());
  assert.deepEqual(again.state.jobs, one.state.jobs);
  for (const game of [one.own.game, again]) {
    while (game.state.jobs[0]!.stage === 'haggle') game.dispatch({ type: 'job.shake', job: 1, move: 'hold' });
  }
  assert.deepEqual(again.drain(), one.own.game.drain());
  assert.equal(again.save(), one.own.game.save());
});
