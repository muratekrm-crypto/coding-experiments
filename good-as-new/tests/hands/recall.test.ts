/** Coming back to a car somebody has left in the middle of the work. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { CarMachine } from '../../src/hands/machine.ts';
import { createGame } from '../../src/sim/index.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;

test('what the rules say is what one finds: half loose, out, and off', { skip }, async () => {
  const game = createGame(cars, 3);
  game.dispatch({ type: 'car.arrive', car: { id: 'aylin', model: 'keklik', owner: 'aylin', odo: 62_000 } });
  const r = await rig('pull', 0, new CarMachine(game, 'aylin'));
  const { hands } = r;
  const sound = (id: string) => ({ where: r.bolt(id).where, turn: r.bolt(id).thread.turn });

  game.dispatch({ type: 'bolt.turn', car: 'aylin', by: 'you', bolt: 'alt_arm', to: 0.4 });
  game.dispatch({ type: 'bolt.turn', car: 'aylin', by: 'you', bolt: 'radiator_bolt_1', to: 0 });
  hands.recall();
  r.step(0.2);
  assert.deepEqual(sound('alt_arm'), { where: 'hole', turn: 0.4 });
  assert.equal(sound('radiator_bolt_1').where, 'loose');
  assert.ok(r.bolt('radiator_bolt_1').at.distanceTo(hands.bay.dish.position) < 0.09, 'it lies in the dish');
  assert.equal(hands.work.busy, false);

  // And the work goes on from there.
  person(r).doUp('alt_arm', 0.05);
  assert.ok(r.bolt('alt_arm').thread.turn > 0.75);

  for (const bolt of ['alt_arm', 'alt_pivot']) game.dispatch({ type: 'bolt.turn', car: 'aylin', by: 'you', bolt, to: 0.3 });
  game.dispatch({ type: 'part.adjust', car: 'aylin', by: 'you', slot: 'alternator', to: 0 });
  game.dispatch({ type: 'part.off', car: 'aylin', by: 'you', slot: 'belt' });
  for (const bolt of ['alt_arm', 'alt_pivot']) game.dispatch({ type: 'bolt.turn', car: 'aylin', by: 'you', bolt, to: 0 });
  game.dispatch({ type: 'part.off', car: 'aylin', by: 'you', slot: 'alternator' });
  assert.equal(game.state.cars.aylin!.parts.alternator!.fitted, false);
  hands.recall();
  r.step(0.2);
  assert.equal(hands.belting.on, false);
  assert.equal(hands.belting.alternator.place, 'cloth');
});

test('whoever walks about has empty hands', { skip }, async () => {
  const r = await rig();
  const arms = () => Object.values(r.hands.work.limbs).filter(({ drawn }) => drawn !== null).length;
  assert.ok(arms() > 0);
  r.player.leave();
  r.step(1.5);
  assert.equal(arms(), 0);
  r.player.goTo('bay_front');
  r.step(0.6);
  assert.ok(arms() > 0);
});
