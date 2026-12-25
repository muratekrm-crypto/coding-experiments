/**
 * Somebody fetches something in the shop: they look at it, click, bend down to it, and it is on the cloth when they lean
 * in again. The real hands and the real car, but only as much of the shop as that needs.
 */
import '../../src/world/render/still.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { Foley } from '../../src/audio/foley.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { cars as content } from '../../src/content/cars/index.ts';
import { Model } from '../../src/hands/model.ts';
import type { Senses } from '../../src/hands/verbs/senses.ts';
import { createGame, runFor, signals } from '../../src/sim/index.ts';
import { Floor } from '../../src/world/camera/floor.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { Hands } from '../../src/world/scenes/shop/hands.ts';
import { LIES, patches } from '../../src/world/scenes/shop/patches.ts';
import { Views } from '../../src/world/scenes/shop/views.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Ground, carAt } from '../../src/world/shop/ground.ts';
import { Things } from '../../src/world/shop/things.ts';
import { spec, table } from '../car-view/lab.ts';
import { makePlayer } from '../input/host.ts';

const FRAME = 1 / 60;
const read = async (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
const own = table();
const models = { body: own.of(await read('keklik_body')), bay: own.of(await read('keklik_bay')) };
const moulds = await Promise.all(['shop_building', 'shop_things', 'shop_small'].map(async (name) => own.of(await read(name))));
const small = moulds[2]!.make();
const [tools, materials] = [await read('tools'), await read('materials')];
const packs = { hands: new Model(await read('hands')), things: new Model(await read('hand_first')), tools: new Model(tools) };

const game = createGame(content, 5);
game.dispatch({ type: 'car.arrive', car: { id: 'car', model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
const run = runFor(game.state.cars['car']!, content);
const camera = new PerspectiveCamera(60, 16 / 9, 0.03, 60);
const things = new Things();
const ground = new Ground(moulds);
ground.gate('the car', carAt(0, 0, 0));
const floor = new Floor(ground.plans[0]);
const { browser, player } = makePlayer({
  world: { floor: ground.plans[0], docks: [], start: { x: 1.7, z: 1.5, yaw: 0 } }, settings: { cuts: false },
  onAct: (ray) => things.under(ray)?.use(ray),
});
const stage = Object.assign({ ...own.stage, camera } as unknown as Stage, { touch() {} });
const view = new Views(stage, spec, models, own.of(await read('plates'))).take([]);
view.root.position.y = 0;
view.sync(game.state.cars['car']!);
view.open('bonnet', 1, true);
const car = { id: 'car', view, rolls: { going: null, goes: false }, signals: signals(run) };
const sound = new AudioGraph();
const shop = {
  stage, player, things, game, note() {}, done() {}, sound, foley: new Foley(sound, { heard() {} }),
  cars: { models: { ...models }, bay: car, all: [car] }, models: { load: async () => ({ pack: materials }) },
  room: { small, moves() {} }, ground: { gate() {} }, hands: null as Hands | null,
};
type Made = ConstructorParameters<typeof Senses>[0]['shelf'];
const hands = new (Hands as unknown as new (one: Shop, of: typeof packs, shelf: Made) => Hands)(shop as unknown as Shop, packs, own.of(tools));
shop.hands = hands;
const part = await patches(shop as unknown as Shop);

function step(seconds: number): void {
  for (let t = 0; t < seconds; t += FRAME) {
    player.frame(FRAME);
    hands.frame(FRAME);
    hands.step(FRAME);
    part.step!(FRAME);
    view.update(run.car, signals(run), FRAME);
    hands.show();
    own.scene.updateMatrixWorld(false);
  }
}
function until(what: string, is: () => boolean, most = 6): void {
  for (let t = 0; t < most && !is(); t += FRAME) step(FRAME / 2);
  assert.ok(is(), what);
}
const kept = () => (part.keep!() as { cloth: readonly string[] }).cloth;
const mesh = (stuff: string) => own.scene.getObjectByName(`lies about: ${stuff}`)!;

/** Where there is room for somebody's feet, as near to it as they get. */
function nearTo({ x, z }: Vector3): { x: number; z: number } {
  for (let far = 0.5; far < 1.5; far += 0.1) {
    for (let way = 0; way < 6.28; way += 0.4) {
      const body = { x: x + far * Math.cos(way), z: z + far * Math.sin(way), vx: 0, vz: 0 };
      const { x: wantedX, z: wantedZ } = body;
      floor.move(body, 0, 0, 1, { radius: 0.25, feet: 0, tall: 1.72 });
      const inside = Math.abs(wantedX) < 2.9 && wantedZ > -7.6 && Math.hypot(body.x - wantedX, body.z - wantedZ) < 1e-3;
      if (inside) return { x: wantedX, z: wantedZ };
    }
  }
  throw new Error('nobody gets near it');
}

/** Stands there and has it in the middle of the picture. */
function looksAt(stuff: string): void {
  const { rig } = player;
  const to = things.middle(`take_${stuff}`)!;
  Object.assign(rig.walker.body, nearTo(to), { vx: 0, vz: 0 });
  step(0.4);
  const way = to.sub(rig.eye);
  rig.turn(Math.atan2(-way.x, -way.z) - rig.look.yaw, Math.atan2(way.y, Math.hypot(way.x, way.z)) - rig.look.pitch);
  step(0.2);
  browser.moveTo(640, 360);
  step(0.05);
}
function click(): void {
  browser.down();
  step(0.05);
  browser.up();
  step(0.05);
}

test('whoever clicks on it bends down, has it in the hand, and stands there again without it', () => {
  step(0.3);
  looksAt('tube');
  const { rig } = player;
  const [stood, lay] = [rig.eye.clone(), mesh('tube').position.clone()];
  click();
  assert.ok(rig.dock !== null, 'somebody goes to it');
  until('a hand is there', () => hands.verbs.elsewhere.arms.right.out && mesh('tube').position.distanceTo(lay) > 0.05, 2);
  assert.ok(rig.eye.distanceTo(stood) > 0.2, 'and the head as well');
  until('it is taken', () => kept().includes('tube'), 2);
  until('one stands there as before', () => rig.dock === null && rig.way === null, 2);
  assert.ok(rig.eye.distanceTo(stood) < 0.01);
  assert.equal(mesh('tube').visible, false, 'it is not there twice');
});

test('whoever walks off before they have it has left it there', () => {
  looksAt('gum');
  const lay = mesh('gum').position.clone();
  click();
  player.leave();
  step(1.2);
  assert.ok(!kept().includes('gum') && mesh('gum').visible && mesh('gum').position.distanceTo(lay) < 1e-6);
});

test('each of them can be taken, from the first to the last', () => {
  for (const stuff of Object.keys(LIES)) {
    if (kept().includes(stuff)) continue;
    looksAt(stuff);
    click();
    until(`somebody has the ${stuff}`, () => kept().includes(stuff), 3);
    until(`and stands there again without the ${stuff}`, () => player.rig.dock === null && player.rig.way === null, 2);
  }
  assert.equal(kept().length, Object.keys(LIES).length);
});

test('and then all of it lies on the cloth', () => {
  Object.assign(player.rig.walker.body, { x: 0.05, z: -2.95 });
  step(0.1);
  assert.ok(player.goTo('bay_front'));
  step(1.5);
  assert.ok(hands.verbs.work.here);
  for (const stuff of ['tube', 'wire']) {
    const at = hands.verbs.point(`on:${stuff}`)!;
    assert.ok(at.distanceTo(new Vector3(0, 1, -2)) < 1, `${stuff} is where one works: ${at.toArray()}`);
  }
});
