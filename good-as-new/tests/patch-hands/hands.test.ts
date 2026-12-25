/** Everything here is done with a mouse on a real car: what one takes, how one leads it, when one lets go. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Raycaster, Vector3 } from 'three';
import type { Mesh } from 'three';
import { cars as content } from '../../src/content/cars/index.ts';
import { materials } from '../../src/content/materials.ts';
import { goal } from '../../src/hands/job.ts';
import { STUFFS } from '../../src/hands/patch/stuffs.ts';
import { turnsOf } from '../../src/world/car/patches/handwork.ts';
import { runFor, signals } from '../../src/sim/index.ts';
import type { Command, Game, SlotId } from '../../src/sim/index.ts';
import { manage } from '../../tools/sim/hands.ts';
import { arrive, DRY, live, machine } from '../../tools/sim/lab.ts';
import { spec } from '../car-view/lab.ts';
import { arrived } from '../verbs/lab.ts';
import { lab } from './lab.ts';

/** As if it had snapped on the way here. */
function gone(game: Game, slot: SlotId): void {
  const act = (one: object) => game.dispatch({ car: 'car', by: 'you', ...one } as Command);
  for (const bolt of spec.slots['alternator']!.frees ?? []) act({ type: 'bolt.turn', bolt, to: 0.3 });
  act({ type: 'part.adjust', slot: 'alternator', to: 0 });
  act({ type: 'part.off', slot });
  assert.equal(game.state.cars['car']!.parts[slot]!.fitted, false);
  game.drain();
}

/** Somebody turns the key, and leaves it at that. */
function runs(game: Game): void {
  game.dispatch({ type: 'car.wake', car: 'car', awake: true });
  game.dispatch({ type: 'car.wish', car: 'car', by: 'you', wish: 'idle' });
}

/** Kilometres somebody comes with tape on a hose that was put on so well. */
function lasts(care: number): number {
  const game = arrive(3);
  game.dispatch({ type: 'car.break', car: 'car', cause: 'hose_split' });
  const slot = ['hose_top', 'hose_bottom', 'hose_heater'].find((one) => machine(game).car.parts[one]!.damage > 0.3)!;
  manage(game, { type: 'patch.put', slot, material: 'tape', place: 'tube', care });
  const gone = live(game, 'fikret', 4, DRY).find(({ what }) => what.type === 'patch.failed');
  return gone?.driven ?? Infinity;
}

test('hands know what to do with every material there is, and with no other', () => {
  assert.deepEqual(Object.keys(STUFFS).sort(), Object.keys(materials).sort());
});

test('tape goes on turn by turn, where it is led, and whoever takes care does it better', async () => {
  const l = await lab(['tape'], { game: arrived('hose_split') });
  l.take('tape');
  assert.equal(l.verbs.tool, 'patch:tape');

  l.rounds('hurt:hose_top', 5, { along: 70, wide: 80, seconds: 6 });
  const { work } = l.patching.now!;
  assert.equal(work.way, 'wrap');
  assert.ok(turnsOf(work) > 4.5 && turnsOf(work) < 5.5, `${turnsOf(work)} turns`);
  assert.ok(Math.abs(work.marks.at(-2)! - work.marks[0]!) > 100, 'it went along the hose');
  assert.equal(l.rules.part('hose_top').patch, null, 'nobody has let go of it yet');
  l.lets(3);
  const neat = l.care('hose_top')!;
  assert.equal(l.rules.part('hose_top').patch!.material, 'tape');
  assert.equal(l.verbs.tool, 'patch:tape', 'there is more on the roll');

  l.rules.act({ type: 'patch.off', slot: 'hose_top' });
  l.step(0.3);
  l.rounds('hurt:hose_top', 2.4, { along: 200, wide: 32, seconds: 0.9, shakes: 0.35 });
  l.lets(3);
  const hurried = l.care('hose_top')!;
  assert.ok(neat > 0.6 && hurried < 0.35, `${neat} and ${hurried}`);
  const [long, short] = [lasts(neat), lasts(hurried)];
  assert.ok(long > 1.4 * short, `one comes ${long.toFixed(1)} km with it, or ${short.toFixed(1)}`);
  assert.ok(l.sounds.some(({ event }) => event === 'tape.pull') && l.sounds.some(({ event }) => event === 'paper.tear'));
});

test('a quick hand is badly wrapped, but it is wrapped', async () => {
  const l = await lab(['tape'], { game: arrived('hose_split') });
  l.take('tape');
  // Out from the hose in one go: the first bit of such a circle looks like one the other way round.
  l.rounds('hurt:hose_top', 2.5, { seconds: 1.3, wide: 42, along: 100, shakes: 0.2 });
  l.lets(3);
  const care = l.care('hose_top') ?? 0;
  assert.ok(care > 0.1 && care < 0.45, `${care}`);
});

test('less than once round is nothing, and falls off', async () => {
  const l = await lab(['tape'], { game: arrived('hose_split') });
  l.take('tape');
  l.rounds('hurt:hose_top', 0.6);
  l.lets(0.3);
  l.step(2.5);
  assert.equal(l.rules.part('hose_top').patch, null);
  assert.equal(l.work.notes.at(-1)!.what, 'falls off');
  assert.equal(l.patches.begun.size, 0);
});

test('whoever has just finished can put some more on, and it lies on top of the rest', async () => {
  const l = await lab(['tape'], { game: arrived('hose_split') });
  l.take('tape');
  l.rounds('hurt:hose_top', 2, { wide: 80, along: 30 });
  l.lets(3);
  const [before, care] = [turnsOf(l.patches.workOn('hose_top')!), l.care('hose_top')!];
  l.rounds('hurt:hose_top', 3, { wide: 80, along: 40 });
  l.lets(3);
  assert.ok(turnsOf(l.patches.workOn('hose_top')!) > before + 2, 'the first turns are still there');
  assert.ok(l.care('hose_top')! > care, `${l.care('hose_top')!.toFixed(2)} after ${care.toFixed(2)}`);
});

test('whoever saves in the middle of it finds it half done, and goes on', async () => {
  const l = await lab(['tube'], { game: arrived('hose_split') });
  l.take('tube');
  l.rounds('hurt:hose_top', 2, { seconds: 2 });
  const before = turnsOf(l.patching.now!.work);
  const kept = JSON.parse(JSON.stringify(l.patches.keep()));
  l.browser.up();
  l.reload();
  l.patches.stand(kept);
  l.step(0.3);
  assert.equal(l.verbs.tool, null);
  assert.equal(l.rules.part('hose_top').patch, null);
  assert.ok(Math.abs(turnsOf(l.patches.begun.get('hose_top')!) - before) < 0.1);
  l.take('tube');
  l.rounds('hurt:hose_top', 2, { seconds: 2, along: 30 });
  assert.ok(turnsOf(l.patching.now!.work) > before + 1.5, `${turnsOf(l.patching.now!.work)} after ${before}`);
  l.lets(3);
  assert.equal(l.rules.part('hose_top').patch!.material, 'tube');
});

test('whoever points at a wire beside an inner tube gets the wire, although nobody hits it exactly', async () => {
  const l = await lab(['tube'], { game: arrived('hose_split'), at: 'bay_front' });
  l.patching.lay('wire');
  l.step(0.3);
  const lies = (stuff: string) => l.stage.scene.getObjectByName(`patching take:${stuff}`) as Mesh;
  const [wire, tube, { eye }] = [lies('wire'), lies('tube'), l.player.rig];
  const corners = wire.geometry.getAttribute('position');
  let [seen, got] = [0, 0];
  for (let i = 0; i < corners.count; i += 7) {
    // Four millimetres beside it.
    const to = new Vector3().fromBufferAttribute(corners, i).add(new Vector3(0, 0, 0.004)).applyMatrix4(wire.matrixWorld);
    const ray = new Raycaster(eye, to.sub(eye).normalize());
    if (ray.intersectObject(tube).length > 0) continue;
    seen++;
    if (l.patching.lying(ray.ray)?.stuff === 'wire') got++;
  }
  assert.ok(seen > 20, `one sees only ${seen} of its corners`);
  assert.ok(got > 0.95 * seen, `${got} of ${seen}`);
  l.take('wire');
  assert.equal(l.verbs.tool, 'patch:wire');
});

test('wire over an inner tube ties it down, and a last pull too many snaps it', async () => {
  const l = await lab(['tube', 'wire'], { game: arrived('hose_split') });
  l.take('tube');
  l.rounds('hurt:hose_top', 4, { seconds: 4, along: 30 });
  l.lets(3);
  l.take('wire');
  l.rounds('hurt:hose_top', 2, { seconds: 2, wide: 60 });
  l.lets(0.3);
  assert.equal(l.patching.now!.work.over!.stuff, 'wire');
  l.rounds('hurt:hose_top', 3, { seconds: 2, wide: 40 });
  l.lets(2.5);
  const { patch } = l.rules.part('hose_top');
  assert.equal(patch!.material, 'tube');
  assert.equal(patch!.tie?.material, 'wire');
  const tight = l.patches.workOn('hose_top')!.over!.end!;
  assert.ok(tight > 80, `${tight}`);

  l.take('wire');
  l.rules.act({ type: 'patch.off', slot: 'hose_top' });
  l.rounds('hurt:hose_top', 2, { seconds: 2, wide: 60 });
  l.lets(0.3);
  l.rounds('hurt:hose_top', 5.5, { seconds: 3.5, wide: 40 });
  l.lets(2.5);
  assert.ok(l.patches.workOn('hose_top')!.end! < 40, 'it has snapped');
});

test('gum is chewed first, then it goes where the thumb goes', async () => {
  const l = await lab(['gum'], { game: arrived('hose_split') });
  l.take('gum');
  l.go('hurt:hose_top');
  l.browser.down();
  l.step(0.2);
  l.browser.up();
  assert.equal(l.patching.now, null, 'nobody has finished chewing');
  l.step(3);
  l.rubs('hurt:hose_top', 2.5, { wide: 24, high: 8 });
  l.lets(3);
  const { patch } = l.rules.part('hose_top');
  assert.equal(patch!.material, 'gum');
  assert.equal(l.patches.workOn('hose_top')!.way, 'smear');
  assert.equal(l.verbs.tool, null, 'there is nothing left in the hand');
});

test('what is stuffed goes in with pushing, and what sticks out can be tucked in', async () => {
  const l = await lab(['card'], { game: arrived('hose_split') });
  l.take('card');
  l.rubs('patch:thermostat_housing', 4, { wide: 26, high: 20 });
  l.lets(4);
  const { patch } = l.rules.part('thermostat_housing');
  assert.equal(patch?.material, 'card');
  const { marks } = l.patches.workOn('thermostat_housing')!;
  assert.ok(marks.some((mark, i) => i % 3 === 2 && mark > 50), 'somebody tucked it in');
  assert.deepEqual(l.patching.fetched, [], 'there was only one');
});

test('whoever points at it sees it, for the hand waits beside it', async () => {
  const l = await lab([], { game: arrived('hose_split') });
  l.rules.act({ type: 'patch.put', slot: 'hose_top', material: 'tape', place: 'tube', care: 0.8 });
  l.step(0.3);
  l.go('patch:hose_top');
  l.step(0.3);
  const into = goal();
  l.work.hint!(into);
  assert.equal(into.where, 'at patch hose_top');
});

test('it comes off again, and leaves something behind', async () => {
  const l = await lab(['tape'], { game: arrived('hose_split') });
  l.take('tape');
  l.rounds('hurt:hose_top', 3, { seconds: 3 });
  l.lets(3);
  l.verbs.take(null);
  l.step(1);
  l.go('hurt:hose_top');
  l.browser.down();
  l.step(0.1);
  l.moveTo(l.browser.x + 420, l.browser.y - 160, 1.2);
  l.lets(0.5);
  assert.equal(l.rules.part('hose_top').patch, null);
  assert.ok(l.patches.rests.has('hose_top'));
  assert.ok(l.fitted('hose_top'), 'and the hose is still there');
});

test('tights do for a belt, and run', async () => {
  const game = arrived();
  gone(game, 'belt');
  const l = await lab(['tights'], { game });
  l.take('tights');
  l.rounds('patch:belt', 1.6, { seconds: 2, wide: 60 });
  l.lets(0.3);
  l.go('patch:belt');
  l.browser.down();
  l.moveTo(l.browser.x + 220, l.browser.y - 60, 0.6);
  l.lets(2.5);
  const { patch } = l.rules.part('belt');
  assert.equal(patch?.material, 'tights');
  assert.equal(patch?.place, 'link');
  const mesh = l.patches.meshOn('belt')!;
  assert.ok(mesh.geometry.boundingBox!.getSize(new Vector3()).length() > 0.2, 'round all the wheels');

  // And then it runs: knot and all, and whoever has pulled it tight smells nothing.
  const stands = [...mesh.geometry.getAttribute('position').array];
  runs(l.rules.game);
  for (let t = 0; t < 4; t += 0.1) l.rules.game.tick(0.1);
  l.step(0.1);
  assert.ok(stands.some((one, i) => Math.abs(one - l.patches.meshOn('belt')!.geometry.getAttribute('position').array[i]!) > 0.01), 'it goes round');
});

test('tights that somebody was in a hurry with slip and smell, and the others do not', () => {
  const [hangs, holds] = [0.2, 0.8].map((care) => {
    const game = arrived();
    gone(game, 'belt');
    game.dispatch({ type: 'patch.put', car: 'car', by: 'you', slot: 'belt', material: 'tights', place: 'link', care } as Command);
    runs(game);
    for (let i = 0; i < 600; i++) game.tick(0.1);
    const { belt, smells } = signals(runFor(game.state.cars['car']!, content));
    return { slip: belt.slip, rubber: smells.rubber };
  });
  assert.ok(hangs!.slip > 0.2 && hangs!.rubber > 0.3, JSON.stringify(hangs));
  assert.ok(holds!.slip < 0.03 && holds!.rubber < 0.05, JSON.stringify(holds));
});

test('what is strung there comes off again, although nothing of the car is behind it', async () => {
  const game = arrived();
  gone(game, 'belt');
  game.dispatch({ type: 'patch.put', car: 'car', by: 'you', slot: 'belt', material: 'tights', place: 'link', care: 0.7 } as Command);
  game.drain();
  const l = await lab([], { game });
  l.step(0.3);
  l.go('patch:belt');
  l.browser.down();
  l.step(0.1);
  l.moveTo(l.browser.x + 420, l.browser.y - 160, 1.2);
  l.lets(0.5);
  assert.equal(l.rules.part('belt').patch, null);
});

test('an egg goes into an open radiator, and then it is in there', async () => {
  const game = arrived('hose_split');
  game.dispatch({ type: 'bolt.turn', car: 'car', by: 'you', bolt: 'rad_cap_thread', to: 0 });
  game.dispatch({ type: 'part.off', car: 'car', by: 'you', slot: 'rad_cap' });
  game.drain();
  const l = await lab(['egg'], { game });
  l.take('egg');
  l.go('patch:rad_cap');
  l.browser.down();
  l.step(0.2);
  l.lets(1);
  assert.ok(l.rules.car.fluids.coolant.stirred['egg']! > 0.5);
  assert.deepEqual(l.patching.fetched, [], 'nobody gets it out again');
});

test('whatever a part needs room for on the cloth, the tape makes room', async () => {
  const l = await lab(['tape', 'tube'], { game: arrived('hose_split') });
  for (const at of ['bay_left', 'bay_right', 'bay_front']) {
    l.player.goTo(at);
    l.step(2.5);
    const lies = l.verbs.point('on:tape')!;
    assert.ok(lies.y > 0.75 && lies.y < 1.1, `at ${at} it lies ${lies.y.toFixed(3)} m over the ground`);
    l.take('tape');
    assert.equal(l.verbs.tool, 'patch:tape', at);
    l.verbs.take(null);
    l.step(0.8);
  }
});

test('what is wound on goes over a tear with its lips, on a hose that has fallen in as well', async () => {
  const l = await lab([], { game: arrived('hose_split') });
  const { car } = l.rules;
  for (const level of [1, 0.1]) {
    car.fluids.coolant!.level = level;
    car.live.water = 0;
    l.step(1.5);
    const [lips, out] = [new Vector3(), new Vector3()];
    assert.ok(l.view.leaksAt('hose_top', lips, out));
    const part = l.view.part('hose_top')!;
    const { h } = l.patches.bed('hose_top', 'tube', 'wrap')!.bed.find(part.worldToLocal(lips.addScaledVector(out, 0.0026)));
    assert.ok(h < 0.0005, `with that much water: ${level}, ${(h * 1000).toFixed(1)} mm of it look out`);
  }
});
