/**
 * The same two hands on one car after the other, as the shop has them: they lift the bonnet, undo a bolt, shut it
 * again, and are empty and willing when the next one stands there. Real cars, real rules, a made-up mouse.
 */
import '../../src/world/render/still.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { Foley } from '../../src/audio/foley.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { cars as content } from '../../src/content/cars/index.ts';
import { Model } from '../../src/hands/model.ts';
import { createGame, loadGame, runFor, signals } from '../../src/sim/index.ts';
import type { CarRun, Game } from '../../src/sim/index.ts';
import type { Senses } from '../../src/hands/verbs/senses.ts';
import type { CarView } from '../../src/world/car/view.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { Hands } from '../../src/world/scenes/shop/hands.ts';
import { Views } from '../../src/world/scenes/shop/views.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Things } from '../../src/world/shop/things.ts';
import { spec, table } from '../car-view/lab.ts';
import { makePlayer } from '../input/host.ts';
import { all, differs, settle } from './alike.ts';

const FRAME = 1 / 60;
const EYE = new Vector3(0.05, 1.5, -2.95);
const read = async (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
const own = table();
const [plates, engine] = [await read('plates'), await read('keklik_bay')];
const body = await read('keklik_body');
const wares = (of: typeof own.of) => ({ press: of(plates), models: { body: of(body), bay: of(engine) } });
const { press, models } = wares(own.of);
const small = own.of(await read('shop_small')).make();
own.scene.add(small.find('trolley'));

function begun(): Game {
  const game = createGame(content, 5);
  for (const id of ['cream', 'green']) game.dispatch({ type: 'car.arrive', car: { id, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  game.dispatch({ type: 'car.break', car: 'cream', cause: 'belt_slack' });
  game.drain();
  return game;
}

type Id = 'cream' | 'green';
const camera = new PerspectiveCamera(48, 16 / 9, 0.03, 60);
const { browser, player } = makePlayer({ world: { floor: { solids: [], ground: [] }, docks: [], start: { x: 0.2, z: -3.1, yaw: Math.PI } }, settings: { cuts: false } });
const stage = Object.assign({ ...own.stage, camera } as unknown as Stage, { touch() {} });
const shelf = new Views(stage, spec, models, press);
const views: Record<Id, CarView> = { cream: shelf.take([]), green: shelf.take([]) };
for (const { root } of Object.values(views)) root.position.y = 0;
const heard: string[] = [];
const bay = (id: Id, of: Game) => ({ id, view: views[id], rolls: { going: null, goes: false }, signals: signals(runFor(of.state.cars[id]!, content)) });
const sound = new AudioGraph();
const shop = {
  stage, player, things: new Things(), game: begun(), note() {}, done() {}, sound,
  foley: new Foley(sound, { heard: (event) => { heard.push(event); } }),
  cars: { models, bay: null as ReturnType<typeof bay> | null },
  room: { small, moves() {} }, ground: { gate() {} },
};
/** Whatever else in the shop one takes hold of, such as the chain of the shutter. */
let pulled = 0;
player.gestures.on('pull', { grab: () => ({}), end: () => { pulled++; } });
const tools = await read('tools');
const packs = { hands: new Model(await read('hands')), things: new Model(await read('hand_first')), tools: new Model(tools) };
type Made = ConstructorParameters<typeof Senses>[0]['shelf'];
const hands = new (Hands as unknown as new (one: Shop, of: typeof packs, shelf: Made) => Hands)(shop as unknown as Shop, packs, own.of(tools));
let run: CarRun | null = null;

function stands(id: Id | null, up = false): void {
  shop.cars.bay = id === null ? null : bay(id, shop.game);
  run = id === null ? null : runFor(shop.game.state.cars[id]!, content);
  if (id === null) return;
  views[id].sync(shop.game.state.cars[id]!);
  views[id].open('bonnet', up ? 1 : 0, true);
}
function frame(): void {
  player.frame(FRAME);
  hands.frame(FRAME);
  hands.step(FRAME);
  if (run !== null) {
    shop.cars.bay!.view.update(run.car, signals(run), FRAME);
    hands.show();
  }
  own.scene.updateMatrixWorld(false);
}
const step = (seconds: number): void => { for (let t = 0; t < seconds; t += FRAME) frame(); };
function until(what: string, is: () => boolean, most = 6): void {
  for (let t = 0; t < most && !is(); t += FRAME) frame();
  assert.ok(is(), what);
}
/** The pointer goes to something the hands have a name for. */
function goes(name: string): void {
  for (let i = 0; i < 20; i++) {
    const { x, y } = player.pointer.screen(hands.point(name)!)!;
    browser.moveTo(browser.x + (x - browser.x) * 0.5, browser.y + (y - browser.y) * 0.5);
    frame();
  }
}
const turn = (id: Id): number => shop.game.state.cars[id]!.bolts.alt_arm!.turn;
const lifted = (id: Id): number => views[id].isOpen('bonnet');
const arm = () => hands.verbs.elsewhere.arms.right;

function undoes(id: Id): void {
  const before = turn(id);
  goes('alt_arm');
  browser.down();
  step(0.5);
  goes('alt_arm+0.2');
  step(0.3);
  browser.up();
  step(0.4);
  assert.ok(turn(id) < before - 0.05, `${id}: ${turn(id)} is less than ${before}`);
}

/** Somebody pulls where no car is. */
function pulls(): void {
  const before = pulled;
  browser.down();
  for (let i = 0; i < 40; i++) {
    browser.moveTo(browser.x, browser.y + 5);
    frame();
  }
  browser.up();
  step(0.2);
  assert.equal(pulled, before + 1);
}

test('before anybody has come, a pull is for whatever else there is', () => {
  step(0.2);
  pulls();
});

test('a hand lifts the bonnet, and then one leans in', () => {
  stands('cream');
  step(0.2);
  assert.equal(hands.on?.id, 'cream');
  assert.equal(hands.verbs.bench.cloth.visible, false, 'nothing lies on a car that is shut');
  hands.lid.go(true);
  until('somebody steps before the car', () => player.rig.dock?.id === 'nose');
  assert.equal(lifted('cream'), 0, 'nobody lifts it from where they are not');
  until('it goes up', () => lifted('cream') > 0.2);
  assert.ok(arm().out, 'with a hand at it');
  until('one leans in', () => player.rig.dock?.id === 'bay_front' && player.rig.way === null);
  assert.ok(hands.verbs.bench.cloth.visible && hands.lid.open);
  step(0.8);
  assert.ok(hands.verbs.work.here);
});

test('it undoes a bolt, and shuts the bonnet again', () => {
  undoes('cream');
  player.leave();
  step(1);
  hands.lid.go(false);
  until('the hand takes the dish away', () => arm().out);
  assert.equal(lifted('cream'), 1, 'and the sheet waits for that');
  until('it falls shut', () => lifted('cream') === 0);
  until('and one straightens up', () => player.rig.dock === null);
  assert.equal(hands.verbs.bench.cloth.visible, false);
  const top = hands.verbs.surface('trolley').elements[13]!;
  assert.ok(Math.abs(hands.verbs.bench.dish.position.y - top) < 0.01, 'the dish stands on the trolley');
});

test('the next car gets the same hands, and nobody touches the last one', () => {
  stands(null);
  step(0.5);
  assert.equal(hands.on, null);
  assert.deepEqual(player.docks, []);
  pulls();
  const left = turn('cream');
  stands('green');
  step(0.2);
  hands.lid.go(true);
  until('one leans in there', () => player.rig.dock?.id === 'bay_front' && player.rig.way === null);
  step(0.8);
  undoes('green');
  assert.equal(turn('cream'), left);
});

test('a save in the middle of a pull is opened with empty hands', () => {
  goes('alt_arm');
  browser.down();
  step(0.5);
  goes('alt_arm+0.1');
  const kept = hands.kept;
  shop.game = loadGame(content, shop.game.save());
  hands.forget();
  browser.up();
  stands('green', true);
  hands.kept = kept;
  hands.recall();
  player.goTo('bay_front');
  step(1.5);
  assert.equal(hands.verbs.work.task, null);
  assert.equal(hands.verbs.bench.cloth.scale.x, 1, 'the cloth is spread out, and not as somebody has gathered it up once');
  undoes('green');
});

test('a car that goes away under somebody lets them stand up', () => {
  assert.notEqual(player.rig.dock, null);
  stands(null);
  step(1.5);
  assert.equal(player.rig.dock, null);
  assert.ok(new Vector3().setFromMatrixPosition(small.find('trolley').matrixWorld).distanceTo(new Vector3().setFromMatrixPosition(new Matrix4().multiplyMatrices(hands.verbs.surface('floor'), new Matrix4().makeTranslation(0, 0, 0.5)))) < 0.01);
});

test('nothing they have done is to be seen on whoever gets that body next', () => {
  for (const view of Object.values(views)) shelf.back(view);
  const other = table();
  const fresh = wares(other.of);
  const there = { ...other.stage, camera: new PerspectiveCamera(48, 16 / 9, 0.03, 60) } as unknown as Stage;
  const looks = ([[shelf, stage, own.scene], [new Views(there, spec, fresh.models, fresh.press), there, other.scene]] as const).map(([from, on, scene]) => {
    const view = from.take([]);
    const next = runFor(begun().state.cars.green!, content);
    view.root.position.y = 0;
    view.sync(next.car);
    from.plate(view, '82 AR 355');
    on.camera.position.copy(EYE);
    on.camera.lookAt(0, 0.7, 0);
    settle({ view, scene, stage: on }, next);
    const look = all(view);
    from.back(view);
    return look;
  });
  assert.equal(differs(looks[0]!, looks[1]!), null);
});
