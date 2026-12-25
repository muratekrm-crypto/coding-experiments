/**
 * The driver's window as the shop has it: whoever stands beside the car and clicks into it leans in there, and whatever
 * they click on then leads to the key. Real car, real rules, real hands, a made-up mouse.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Box3, Object3D, PerspectiveCamera, Ray, Vector3 } from 'three';
import { Foley } from '../../src/audio/foley.ts';
import { AudioGraph } from '../../src/audio/graph.ts';
import { cars as content } from '../../src/content/cars/index.ts';
import { Model } from '../../src/hands/model.ts';
import type { Senses } from '../../src/hands/verbs/senses.ts';
import { createGame, loadGame, runFor, signals } from '../../src/sim/index.ts';
import type { Game } from '../../src/sim/index.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { Hands } from '../../src/world/scenes/shop/hands.ts';
import { openings } from '../../src/world/scenes/shop/openings.ts';
import { Views } from '../../src/world/scenes/shop/views.ts';
import { WINDOW, driversWindow } from '../../src/world/scenes/shop/window.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Ground, carAt } from '../../src/world/shop/ground.ts';
import { Things } from '../../src/world/shop/things.ts';
import { spec, table } from '../car-view/lab.ts';
import { makePlayer } from '../input/host.ts';

const FRAME = 1 / 60;
const CAR = 'cream';
const EYES = 1.61;
const read = async (name: string) => parsePack(new Uint8Array(readFileSync(new URL(`../../public/assets/packs/${name}.wasm`, import.meta.url))));
const own = table();
const [plates, engine, body, cabin, small, tools, bare, first] = await Promise.all(['plates', 'keklik_bay', 'keklik_body', 'keklik_cabin', 'shop_small', 'tools', 'hands', 'hand_first'].map(read));
const models = { body: own.of(body!), bay: own.of(engine!), cabin: own.of(cabin!) };
const things = own.of(small!).make();
own.scene.add(things.find('trolley'));

function begun(): Game {
  const game = createGame(content, 5);
  game.dispatch({ type: 'car.arrive', car: { id: CAR, model: 'keklik', owner: 'somebody', odo: 41_000, colour: 'cream' } });
  game.dispatch({ type: 'car.wake', car: CAR, awake: true });
  game.drain();
  return game;
}

const camera = new PerspectiveCamera(48, 16 / 9, 0.03, 60);
const { browser, player } = makePlayer({ world: { floor: { solids: [], ground: [] }, docks: [], start: { x: -1.6, z: 0.3, yaw: 0 } }, settings: { cuts: false }, aim: () => null, onAct: (ray) => shop.things.under(ray)?.use(ray) });
const stage = Object.assign({ ...own.stage, camera } as unknown as Stage, { touch() {} });
const view = new Views(stage, spec, models, own.of(plates!)).take([]);
view.root.position.y = 0;
const driver = new Object3D();
const heard: string[] = [];
const toots: unknown[] = [];
const sound = new AudioGraph();
const ground = new Ground([]);
ground.gate('car', carAt(0, 0, 0));
const car = { id: CAR, view, spot: 'bay', rolls: { going: null as string | null, goes: false }, seats: { driver }, signals: null as unknown as ReturnType<typeof signals> };
const shop = {
  stage, player, things: new Things(), game: begun(), note() {}, done() {}, sound, ground,
  foley: new Foley(sound, { heard: (event) => { heard.push(event); } }),
  cars: { models, bay: car as typeof car | null, all: [car], run: () => runFor(shop.game.state.cars[CAR]!, content) },
  room: { small: things, moves() {} }, street: { toot: (at: unknown) => toots.push(at) }, weather: { look: 'clear' },
  hands: null as unknown as Hands,
};
type Made = ConstructorParameters<typeof Senses>[0]['shelf'];
const packs = { hands: new Model(bare!), things: new Model(first!), tools: new Model(tools!) };
shop.hands = new (Hands as unknown as new (one: Shop, of: typeof packs, shelf: Made) => Hands)(shop as unknown as Shop, packs, own.of(tools!));
const { hands } = shop;
const doors = openings(shop as unknown as Shop);
const part = driversWindow(shop as unknown as Shop);
const arm = () => hands.verbs.elsewhere.arms.left;
const run = () => shop.cars.run().car;
const node = (name: string): Object3D => view.root.getObjectByName(name)!;

function frame(): void {
  ground.step(player);
  player.frame(FRAME);
  hands.frame(FRAME);
  hands.step(FRAME);
  shop.game.tick(FRAME);
  shop.game.drain();
  car.signals = signals(shop.cars.run());
  view.update(run(), car.signals, FRAME);
  hands.show();
  doors.step!(FRAME);
  part.step!(FRAME);
  own.scene.updateMatrixWorld();
}
const step = (seconds: number): void => { for (let t = 0; t < seconds; t += FRAME) frame(); };
function until(what: string, is: () => boolean, most = 6): void {
  for (let t = 0; t < most && !is(); t += FRAME) frame();
  assert.ok(is(), what);
}
/** The pointer goes to something that has a place in the shop. */
function goes(name: string): void {
  for (let i = 0; i < 20; i++) {
    const { x, y } = player.pointer.screen(shop.things.middle(name)!)!;
    browser.moveTo(browser.x + (x - browser.x) * 0.5, browser.y + (y - browser.y) * 0.5);
    frame();
  }
}
function click(name: string): void {
  goes(name);
  browser.down();
  step(0.08);
  browser.up();
}
const at = () => player.rig.dock?.id ?? null;
/** Beside the car, and looking into it. */
function stands(x = -1.6, z = 0.3): void {
  if (player.rig.dock !== null) player.leave();
  until('they stand up', () => player.rig.dock === null && player.rig.way === null);
  ground.put(player, x, z, false);
  const { look } = player.rig;
  player.rig.turn(Math.atan2(x + 0.3, z) - look.yaw, Math.atan2(1.1 - EYES, Math.abs(x)) - look.pitch);
  step(0.1);
}
function opens(name: 'bonnet' | 'fl', up: boolean): void {
  if (name === 'bonnet') hands.lid.go(up);
  else view.open(name, up ? 1 : 0);
  until(`${name} goes`, () => view.isOpen(name) === (up ? 1 : 0), 4);
}
function leans(): void {
  if (at() === WINDOW.id) return;
  player.goTo(WINDOW.id);
  until('they lean in', () => at() === WINDOW.id && player.rig.way === null, 8);
}
function off(): void {
  shop.game.dispatch({ type: 'car.controls', car: CAR, by: 'you', set: { key: 'off', lights: false } });
  until('it stands', () => run().live.rpm < 1, 6);
}
const says = (from: Vector3, to: Vector3): string | null => shop.things.under(new Ray(from.clone(), to.clone().sub(from).normalize()))?.name ?? null;

own.scene.updateMatrixWorld();
step(0.3);

test('from wherever one stands beside the car, what one sees through its glass means the window, and the sheet doesn\'t', () => {
  const [key, wheel, seat] = [new Vector3(-0.606, 0.837, -0.321), new Vector3(-0.34, 0.86, -0.13), new Vector3(-0.35, 0.98, 0.45)];
  let tried = 0;
  for (const side of [-1, 1]) {
    for (let x = 1.15; x <= 1.8; x += 0.13) {
      for (let z = -0.5; z <= 0.9; z += 0.1) {
        const eye = new Vector3(side * x, EYES, z);
        for (const to of [key, wheel, seat]) {
          // Only what is seen over the sill, and not what the sheet hides.
          const t = (0.74 - Math.abs(eye.x)) / (Math.abs(to.x) * Math.sign(to.x * side) - Math.abs(eye.x));
          const over = eye.y + (to.y - eye.y) * t;
          if (over < 0.96) continue;
          tried++;
          assert.match(says(eye, to) ?? 'nothing', /^(window|seats)$/, `from ${eye.toArray().map((one) => one.toFixed(2)).join(' ')} to ${to.toArray().join(' ')}`);
        }
      }
    }
  }
  assert.ok(tried > 60, `${tried} looks`);
  assert.notEqual(says(new Vector3(-1.5, EYES, 0.3), new Vector3(-0.8, 0.6, 0.1)), 'window');
  assert.equal(says(new Vector3(-1.5, EYES, 0.3), shop.things.middle('door_fl')!), 'door_fl', 'the handle is the door');
});

test('it is a step from there, with the bonnet up or down, and with the door shut or open', () => {
  for (const up of [false, true]) {
    for (const open of [false, true]) {
      opens('bonnet', up);
      opens('fl', open);
      stands(-1.55, open ? 0.7 : 0.4);
      click('window');
      until(`bonnet ${up}, door ${open}`, () => at() === WINDOW.id && player.rig.way === null, 6);
      assert.ok(player.rig.eye.distanceTo(new Vector3(...WINDOW.at)) < 0.02, player.rig.eye.toArray().join(' '));
    }
  }
  stands();
  opens('fl', false);
});

test('from the engine it is one step further than the left wing, and back', () => {
  opens('bonnet', true);
  player.goTo('bay_left');
  until('at the wing', () => at() === 'bay_left' && player.rig.way === null, 6);
  for (const [code, id] of [['KeyD', WINDOW.id], ['KeyA', 'bay_left']] as const) {
    browser.key('keydown', code);
    step(0.1);
    browser.key('keyup', code);
    until(id, () => at() === id && player.rig.way === null, 6);
  }
});

test('the mouse alone goes from the closed front to the key and back', () => {
  stands();
  opens('bonnet', false);
  // Whoever has shut it straightens up a moment later.
  until('they stand up again', () => at() === null && player.rig.way === null, 4);
  player.goTo('nose');
  until('before the car', () => at() === 'nose' && player.rig.way === null, 8);
  const edge = (side: 1 | -1, id: string): void => {
    browser.moveTo(640, 360);
    step(0.2);
    browser.moveTo(side < 0 ? 4 : 1276, 360);
    until(id, () => at() === id && player.rig.way === null, 8);
    browser.moveTo(640, 360);
    step(0.2);
  };
  edge(1, WINDOW.id);
  click('key');
  until('it runs', () => run().live.rpm > 400, 6);
  edge(-1, 'nose');
  assert.ok(run().live.rpm > 400, 'and goes on running');
  off();
});

test('on the wings the cloth and the dish are what one means there, and no bottle under the sheet', () => {
  opens('bonnet', true);
  const { bench } = hands.verbs;
  const { kit } = hands.senses;
  for (const id of ['bay_left', 'bay_right']) {
    player.goTo(id);
    until(id, () => at() === id && player.rig.way === null, 8);
    for (const lies of [bench.cloth, bench.dish]) {
      const { min, max } = new Box3().setFromObject(lies);
      for (const [u, v] of [[0.5, 0.5], [0.25, 0.3], [0.25, 0.7], [0.75, 0.3], [0.75, 0.7]] as const) {
        const { eye } = player.rig;
        const to = new Vector3(min.x + (max.x - min.x) * u, max.y - 0.01, min.z + (max.z - min.z) * v);
        assert.equal(kit.under(new Ray(eye.clone(), to.sub(eye).normalize()))?.spec.name, undefined, `${id}, ${lies === bench.dish ? 'dish' : 'cloth'}`);
      }
    }
  }
  // In front, where nothing is over them, each can be had.
  player.goTo('bay_front');
  until('in front', () => at() === 'bay_front' && player.rig.way === null, 8);
  for (const [name, piece] of kit.pieces) {
    const { eye } = player.rig;
    const middle = new Box3().setFromObject(piece.object).getCenter(new Vector3());
    assert.equal(kit.under(new Ray(eye.clone(), middle.sub(eye).normalize()))?.spec.name, name);
  }
});

test('the glass is down while it stands here, and up when it goes into the rain', () => {
  const glass = node('glass_fl');
  const down = glass.position.y;
  car.spot = 'road';
  step(3);
  assert.equal(glass.position.y, down, 'nobody winds it up in the sun');
  shop.weather.look = 'rain';
  step(3);
  assert.ok(glass.position.y > down + 0.2, `${glass.position.y} over ${down}`);
  [car.spot, shop.weather.look] = ['bay', 'clear'];
  step(3);
  assert.ok(Math.abs(glass.position.y - down) < 1e-3);
});

test('a click on the key starts it, a frame after it one sees the hand, and what hangs there swings', () => {
  leans();
  step(0.6);
  goes('key');
  assert.equal(arm().out, false);
  const [key, ring] = [node('key'), node('key_ring')];
  const rest = [key.quaternion.clone(), ring.quaternion.clone()] as const;
  browser.down();
  frame();
  assert.ok(arm().out && arm().limb.drawn !== null, 'one frame');
  step(0.05);
  browser.up();
  assert.equal(run().live.controls.key, 'off');
  let swung = 0;
  until('it runs', () => { swung = Math.max(swung, ring.quaternion.angleTo(rest[1])); return run().live.running && !arm().out; }, 9);
  assert.ok(key.quaternion.angleTo(rest[0]) > 0.8, 'the key has turned');
  assert.ok(swung > 0.05, `${swung}`);
});

test('beside the key a click turns nothing off, and on it, it does', () => {
  step(0.3);
  const { x, y } = player.pointer.screen(new Vector3(-0.1, 0.95, -0.36))!;
  browser.moveTo(x, y);
  step(0.3);
  browser.down();
  step(0.08);
  browser.up();
  step(1);
  assert.ok(run().live.running && !arm().out);
  click('key');
  until('it is off', () => run().live.controls.key === 'off', 2);
  until('the hand goes', () => !arm().out, 3);
  off();
});

test('knob and horn', () => {
  click('lights');
  until('light', () => run().live.controls.lights, 2);
  click('horn');
  until('a horn', () => toots.length === 1, 2);
  step(1.5);
  click('lights');
  until('dark', () => !run().live.controls.lights, 2);
  assert.equal(toots.length, 1);
  step(1.5);
});

test('whoever holds the button holds the starter, and whoever walks off lets go of it', () => {
  leans();
  goes('key');
  browser.down();
  until('it turns', () => run().live.controls.key === 'start', 3);
  step(2.5);
  assert.equal(run().live.controls.key, 'start', 'long after it has caught');
  browser.key('keydown', 'KeyS');
  until('they are gone', () => at() !== WINDOW.id, 3);
  step(0.1);
  browser.key('keyup', 'KeyS');
  assert.equal(run().live.controls.key, 'on');
  browser.up();
  off();
});

test('a save with the hand on its way, with the key half turned, and with the button down', () => {
  for (const seconds of [0.1, 0.7, 1.4]) {
    for (const held of [false, true]) {
      leans();
      step(0.5);
      goes('key');
      browser.down();
      if (!held) {
        step(0.05);
        browser.up();
      }
      step(seconds);
      shop.game = loadGame(content, shop.game.save());
      hands.forget();
      hands.recall();
      part.stand!(undefined);
      step(0.5);
      if (held) browser.up();
      step(0.5);
      const { controls, wheel } = run().live;
      assert.ok(controls.key !== 'start' && wheel.wish !== 'start', `${seconds} s, held ${held}: ${controls.key}, ${wheel.wish}`);
      assert.equal(arm().out, false);
      off();
    }
  }
});

test('if somebody sits at the wheel a click on the key is a sign, and no hand goes in', () => {
  leans();
  step(0.5);
  driver.add(new Object3D());
  const { asks } = part;
  const signs: string[] = [];
  part.asks = (what) => signs.push(what);
  click('key');
  step(0.5);
  assert.deepEqual([signs, arm().out], [['start'], false]);
  part.asks = asks;
  click('key');
  assert.ok(!run().live.running);
  until('and they turn it', () => run().live.running, 9);
  click('key');
  until('and off', () => run().live.controls.key === 'off', 4);
  assert.equal(arm().out, false);
  driver.clear();
});

test('it goes with the car', () => {
  stands();
  shop.cars.bay = null;
  shop.cars.all = [];
  hands.step(FRAME);
  part.step!(FRAME);
  for (const name of ['window', 'seats', 'key', 'lights', 'horn']) assert.equal(shop.things.get(name), undefined, name);
});
