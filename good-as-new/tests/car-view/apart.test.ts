/** Taking the car apart: what somebody lived through and what a loaded state shows are the same picture. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, Vector3 } from 'three';
import type { Object3D } from 'three';
import { loadGame, signals } from '../../src/sim/index.ts';
import { cars } from '../../src/content/cars/index.ts';
import type { Act, GameEvent } from '../../src/sim/index.ts';
import { running } from '../../src/sim/car/observe/trials.ts';
import { arrive, bring, machine } from '../../tools/sim/lab.ts';
import { manage } from '../../tools/sim/hands.ts';
import { act, apart, frame, hands, look, paint, picture, spec } from './lab.ts';
import type { Seen } from './lab.ts';

/** Metres and the entries of a rotation. */
const SAME = 2e-4;

/** A second view that has only ever seen the state as it is now. */
function loaded(json: string): Seen {
  const seen = look();
  const run = machine(loadGame(cars, json));
  seen.view.sync(run.car);
  seen.view.update(run.car, signals(run), 0);
  return seen;
}

/** Everything that has to be done to get so deep, one act after the other. */
function steps(slot: string): Act[] {
  const game = arrive(1);
  const all: Act[] = [];
  const dispatch = game.dispatch.bind(game);
  game.dispatch = (command) => {
    const { car: _, by: __, ...one } = command as Act & { car: string; by: string };
    dispatch(command);
    if (!game.state.cars.car) return;
    all.push(one as Act);
  };
  const drain = game.drain.bind(game);
  game.drain = () => {
    const events = drain();
    if (events.some(({ type }) => type === 'act.blocked')) all.pop();
    return events;
  };
  const undo = manage(game, { type: 'part.off', slot });
  return [...all, { type: 'part.on', slot }, ...undo];
}

test('the whole engine front comes off and goes back on, and after every step a loaded car looks the same', () => {
  const game = arrive(1);
  const seen = look();
  seen.view.sync(machine(game).car);
  const first = picture(seen);
  const after = hands(game, seen);
  const all = steps('head_gasket');
  assert.ok(all.length > 80, `only ${all.length} steps`);
  const failed: string[] = [];
  all.forEach((one, i) => {
    // Three seconds until the bonnet has stopped trembling, and as long again until the last splash
    // is painted: a picture paints two pieces at most, and the body alone has more than two hundred.
    const looks = i % 9 === 0 || i === all.length - 1;
    act(game, seen, one, after, looks ? 7 : 0.2);
    if (!looks) return;
    const other = loaded(game.save());
    const { most, who } = apart(picture(seen), picture(other));
    const painted = apart(paint(seen), paint(other));
    if (most > SAME || painted.most > 3) failed.push(`${i} ${JSON.stringify(one)}: ${who} is off by ${most}, paint ${painted.who} by ${painted.most}`);
  });
  assert.deepEqual(failed, []);
  const { most, who } = apart(first, picture(seen));
  assert.ok(most < 0.004, `${who} isn't where it was: ${most}`);
});

test('saved in mid-run and loaded, the engine shakes on where it was', () => {
  const run = running(bring('plug_fouled', 2));
  const seen = look();
  seen.view.sync(run.car);
  for (let i = 0; i < 150; i++) frame(seen, run);
  const other = look();
  const again = { ...run, car: JSON.parse(JSON.stringify(run.car)) as typeof run.car };
  other.view.sync(again.car);
  other.view.update(again.car, signals(again), 0);
  const [mine, loaded] = [picture(seen), picture(other)];
  // Things that turn stand exactly where the state has them. What swings is only as far as a finger is wide from it.
  for (const slot of ['slot:fan', 'slot:battery', 'slot:radiator']) assert.ok(apart(new Map([[slot, mine.get(slot) as number[]]]), new Map([[slot, loaded.get(slot) as number[]]])).most < 0.02, slot);
  const { most, who } = apart(mine, loaded);
  assert.ok(most < 0.06, `${who} jumps by ${most}`);
});

test('a part keeps its object, and two parts of a kind can change places', () => {
  const { view, scene } = look();
  const run = machine(arrive(1));
  view.sync(run.car);
  const plug = view.part('plug_1');
  const mine = view.take('plug_1');
  assert.equal(mine, plug);
  assert.equal(mine.parent, scene);
  const other = view.take('plug_2');
  mine.position.set(1, 0, 0);
  // Number one goes where number two was, and what lies on the cloth is now what belongs into the first hole.
  view.put('plug_2', mine);
  assert.equal(view.part('plug_2'), other);
  assert.notEqual(other.parent, scene);
  assert.equal(plug?.parent, scene);
  view.put('plug_1', plug as NonNullable<typeof plug>);
  assert.notEqual(plug?.parent, scene);
});

test('every part that can come off has a twin for the cloth, where it is and as big as it is', () => {
  const { view, scene } = look();
  view.sync(machine(arrive(1)).car);
  scene.updateMatrixWorld(false);
  for (const [slot, { fixed }] of Object.entries(spec.slots)) {
    if (fixed === true || view.part(slot) === null) continue;
    const twin = view.twin(slot);
    const size = new Box3().setFromObject(twin).getSize(new Vector3()).length();
    assert.ok(size > 0.005 && size < 2.5, `${slot} is ${size} long`);
    assert.ok(twin.position.distanceTo((view.part(slot) as Object3D).getWorldPosition(new Vector3())) < 1e-6, slot);
    twin.geometry.dispose();
  }
});

test('a twin has everything that hangs on its part, in the state the part is in', () => {
  const { view, scene } = look();
  const { car } = machine(arrive(1));
  /** Corners of what a model hangs on a part, without what is called `not`. */
  const under = (one: Object3D, not: RegExp): number => {
    if (not.test(one.name)) return 0;
    // What hangs on a mesh is its shadow.
    if (one instanceof Mesh) return (one as Mesh).geometry.index?.count ?? 0;
    return one.children.reduce((sum, child) => sum + under(child, not), 0);
  };
  const same = (slot: string, not: RegExp): void => {
    view.sync(car);
    scene.updateMatrixWorld(false);
    const { geometry } = view.twin(slot);
    assert.equal(geometry.index?.count, under(view.part(slot) as Object3D, not), slot);
    geometry.dispose();
  };
  same('alternator', /^(bolt|is:broken):| smear$/);
  same('trim_fl', /^is:(worn|broken):/);
  Object.assign(car.parts['trim_fl']!, { wear: 0.9 });
  same('trim_fl', /^is:(new|broken):/);
  // Tin and glass.
  same('lamp_fl', /^(bolt|glow|is:broken):/);
  assert.equal(view.twin('lamp_fl').geometry.groups.length, 2);
});

test('after a shove everything comes to rest, exactly where a car that was just loaded stands', () => {
  const shoved = look();
  const loaded = look();
  const run = machine(arrive(1));
  for (const { view } of [shoved, loaded]) view.sync(run.car);
  frame(shoved, run, 0);
  frame(loaded, run, 0);
  shoved.view.load('elbow', { kg: 60, x: -0.7, z: -1.2 });
  for (let i = 0; i < 40; i++) frame(shoved, run, 1 / 60);
  assert.ok(apart(picture(shoved), picture(loaded)).most > 0.005, 'leaning on it does nothing');
  shoved.view.load('elbow', null);
  shoved.view.react({ type: 'bolt.cracked', car: 'car', by: 'me', bolt: 'pump_bolt_1', turn: 0.5 } as GameEvent);
  for (let i = 0; i < 60 * 5; i++) frame(shoved, run, 1 / 60);
  assert.deepEqual(apart(picture(shoved), picture(loaded)), { most: 0, who: '' });
});

test('what comes off a running engine lies there like what came off a cold one, from the first moment', () => {
  const sizes = [true, false].map((ran) => {
    const seen = look();
    const run = ran ? running(machine(arrive(1))) : machine(arrive(1));
    seen.view.sync(run.car);
    for (let i = 0; i < 10; i++) frame(seen, run);
    return ['fan', 'belt'].map((slot) => {
      const part = seen.view.take(slot);
      part.position.set(0, 0, 0);
      part.quaternion.identity();
      part.updateMatrixWorld();
      part.traverse((one) => { if (one.name.endsWith(' smear')) assert.equal(one.visible, false, `${slot} is still a smear`); });
      return new Box3().setFromObject(seen.view.twin(slot)).getSize(new Vector3()).length();
    });
  }) as [number[], number[]];
  sizes[0].forEach((size, i) => assert.ok(Math.abs(size - (sizes[1][i] as number)) < 0.004, `${size} m and ${sizes[1][i]} m`));
});
