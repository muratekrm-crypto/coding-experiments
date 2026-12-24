/** The whole job of the one-bolt build, in a game that belongs to somebody else: a slack belt is set right. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cars } from '../../src/content/cars/index.ts';
import { CarMachine } from '../../src/hands/machine.ts';
import { createGame } from '../../src/sim/index.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

test('a slack belt in a game that is already going on is set right by hand', { skip: missing.length > 0 && `needs ${missing.join(', ')}` }, async () => {
  const game = createGame(cars, 3);
  game.dispatch({ type: 'car.arrive', car: { id: 'aylin', model: 'keklik', owner: 'aylin', odo: 62_000 } });
  game.dispatch({ type: 'car.break', car: 'aylin', cause: 'belt_slack' });
  const machine = new CarMachine(game, 'aylin');
  const r = await rig('pull', 0, machine);
  const me = person(r);
  const slack = machine.give();
  assert.ok(slack > 13, `${slack} mm`);
  for (const id of ['alt_arm', 'alt_pivot']) {
    me.undo(id);
    r.step(0.4);
  }
  // Levered out bit by bit until it feels right, the way one does it with the other hand on the belt.
  let give = machine.give();
  const felt = [give];
  for (let i = 0; i < 12 && give > 11.5; i++) {
    me.drag('alternator', 12, 0);
    felt.push((give = machine.give()));
  }
  assert.ok(give > 8.5 && give < 11.6, `${felt.map((mm) => mm.toFixed(1))}`);
  me.doUp('alt_arm', 0.02);
  me.doUp('alt_pivot', 0.02);
  give = machine.give();
  assert.ok(give > 8 && give < 13, `${give} mm`);
  assert.equal(game.state.cars.aylin!.parts.belt!.fitted, true);
});
