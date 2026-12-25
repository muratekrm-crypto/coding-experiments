/** Whoever comes brings all the rust and dirt of their car along, and nobody may notice what work that is. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PerspectiveCamera } from 'three';
import { AudioGraph } from '../../src/audio/graph.ts';
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame } from '../../src/sim/index.ts';
import type { CarId } from '../../src/sim/index.ts';
import { Coat } from '../../src/world/car/coat.ts';
import type { Models } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { Cars } from '../../src/world/scenes/shop/cars.ts';
import type { CarsKit } from '../../src/world/scenes/shop/cars.ts';
import { table } from '../car-view/lab.ts';

const own = table();
const load = async (name: string) => own.of(await parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url)))));
const game = createGame(demirkuyu, 5);
for (const id of ['cream', 'taxi']) {
  const { model, owner, colour, plate, odo } = demirkuyu.town.cars[id]!;
  game.dispatch({ type: 'car.arrive', car: { id, model, owner, colour, plate, odo } });
}
const cars = new Cars({
  stage: Object.assign({ ...own.stage, camera: new PerspectiveCamera(), shades: { add: () => () => {} } } as unknown as Stage, { touch() {} }),
  models: { load, of: own.of } as unknown as Models, sound: new AudioGraph(),
  ground: { gate() {} }, regions: { put: () => () => {} }, game: () => game, gap: () => 2, feet: () => ({ x: 9, z: 9, y: 0 }),
} as unknown as CarsKit);
await cars.load();
cars.expect(['cream', 'taxi']);

/** How many parts are painted meanwhile. */
let painted = 0;
const { paint } = Coat.prototype;
Coat.prototype.paint = function (this: Coat, ...how: Parameters<Coat['paint']>) {
  painted++;
  paint.apply(this, how);
};
const paints = (what: () => void): number => {
  painted = 0;
  what();
  return painted;
};

/** From the news that somebody comes until they are here, and gone again. */
function comes(id: CarId): { most: number; frames: number; then: number; all: number } {
  let [most, frames, all, ready] = [0, 0, 0, false];
  while (!ready) {
    const now = paints(() => { ready = cars.ready(id); });
    [most, all] = [Math.max(most, now), all + now];
    frames++;
    assert.ok(frames < 1000, `${id} is never ready`);
  }
  const then = paints(() => cars.arrive(id, 'wheels'));
  for (let i = 0; i < 5; i++) {
    game.tick(1 / 60);
    cars.step(1 / 60);
    cars.show(1 / 60, [0, 1.6, 2], game.drain());
  }
  cars.take(id);
  return { most, frames, then, all };
}

test('a body gets the rust of its next owner in small portions, and all of it before they turn in', () => {
  for (const id of ['cream', 'taxi'] as const) {
    const { most, frames, then, all } = comes(id);
    assert.ok(all > 300, `${id}: there is a lot to paint, ${all}`);
    assert.ok(most <= 4, `${id}: ${most} parts in one frame`);
    assert.equal(then, 0, `${id}: ${then} parts are left when they turn in`);
    assert.ok(frames <= 240, `${id}: nobody waits for ${frames} frames`);
  }
});

test('whoever has rusted since is painted anew, and in portions, too', () => {
  const car = game.state.cars.cream!;
  for (const grime of Object.values(car.grime)) Object.assign(grime, { dust: 0.8, oil: 0.6 });
  for (const part of Object.values(car.parts)) part.wear = 0.8;
  const { most, then, all } = comes('cream');
  assert.ok(all > 300 && most <= 4, `${all} parts, ${most} of them in one frame`);
  assert.equal(then, 0);
});
