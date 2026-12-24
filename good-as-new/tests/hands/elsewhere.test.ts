/** Hands that do something else than the bolts: at the window, at the bonnet, on the cloth. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { smudge } from '../../src/hands/dirt.ts';
import { PALM, PINCH } from '../../src/hands/holds.ts';
import { PLACES } from '../../src/hands/skin.ts';
import type { Wear } from '../../src/hands/skin.ts';
import { Book } from '../../src/world/render/book.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { Cab } from '../../src/world/scenes/onebolt/cab.ts';
import { Lowering } from '../../src/world/scenes/onebolt/bonnet.ts';
import { Clearing } from '../../src/world/scenes/onebolt/clearing.ts';
import type { Lid } from '../../src/world/scenes/onebolt/lid.ts';
import { NOSE, WINDOW } from '../../src/world/scenes/onebolt/places.ts';
import { Switching } from '../../src/world/scenes/onebolt/switching.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 ? `no packs: ${missing.join(', ')}` : false;
const FRAME = 1 / 60;
const dirt = ({ oil, soot }: Wear) => PLACES.reduce((sum, place) => sum + Math.max(oil[place], soot[place]), 0) / PLACES.length;

describe('hands that are somewhere else', { skip }, () => {
  test('a click at the key: a hand comes, takes it, and only then it turns', async () => {
    const { hands: { elsewhere } } = await rig();
    const material = new MeshBasicMaterial();
    const stage = { scene: new Object3D(), book: new Book(), materials: { set: () => material }, join: () => {} } as unknown as Stage;
    const cab = new Cab(stage);
    let [time, turned, starts] = [0, 0, false];
    elsewhere.start(new Switching(cab, 'key', () => { [turned, starts] = [time, true]; }, () => starts));
    const run = (until: () => boolean, most: number) => {
      for (let t = 0; t < most && !until(); t += FRAME, time += FRAME) elsewhere.step(FRAME);
    };
    run(() => turned > 0, 1);
    assert.ok(turned > 0.12 && turned < 0.65, `turned after ${turned.toFixed(2)} s`);
    assert.ok(elsewhere.arms.left.left < 0.012, 'and the hand is there');
    run(() => false, 1.5);
    assert.ok(elsewhere.arms.left.act !== null, 'held for as long as the starter turns');
    starts = false;
    run(() => !elsewhere.out, 1.5);
    assert.equal(elsewhere.out, false, 'and then the hand goes back to its pocket');
  });

  test('whoever leaves the window takes the hand along', async () => {
    const { hands: { elsewhere } } = await rig();
    elsewhere.start({ side: 'left', stand: WINDOW, step: () => true });
    for (let t = 0; t < 0.3; t += FRAME) {
      elsewhere.follows(WINDOW.at);
      elsewhere.step(FRAME);
    }
    assert.ok(elsewhere.out);
    for (let t = 0; t < 0.3; t += FRAME) {
      elsewhere.follows(NOSE.at);
      elsewhere.step(FRAME);
    }
    assert.equal(elsewhere.out, false);
  });

  test('the bonnet comes down under a hand, which lies on it for a moment', async () => {
    const { hands: { elsewhere } } = await rig();
    const edge = new Object3D();
    const lid = { sheet: 1, moves: true, shut: false, edge };
    elsewhere.start(new Lowering(lid as unknown as Lid));
    const step = () => {
      // Its front is at 1.9 when it is up and at 0.9 when it is shut, on a hinge that is 1.2 behind.
      edge.position.set(0, 0.908 + 1.05 * lid.sheet, -1.891 + 0.42 * lid.sheet ** 2);
      edge.rotation.x = 0.95 * lid.sheet;
      elsewhere.step(FRAME);
    };
    for (let t = 0; t < 1; t += FRAME) {
      lid.sheet = Math.max(0, 1 - t);
      step();
    }
    Object.assign(lid, { sheet: 0, moves: false, shut: true });
    for (let t = 0; t < 0.35; t += FRAME) step();
    const { limb: { pose }, moved } = elsewhere.arms.right;
    const palm = PALM.clone().applyQuaternion(pose.hand).add(pose.wrist).applyMatrix4(moved);
    // The sheet is bent: that far behind its edge its skin is 38 mm below it.
    const high = palm.y - (0.908 - 0.038);
    assert.ok(high > 0 && high < 0.025, `${(high * 1000).toFixed(0)} mm above the sheet`);
    const back = new Vector3(0, 1, 0).applyQuaternion(pose.hand).transformDirection(moved);
    assert.ok(back.y > 0.9, 'flat');
    for (let t = 0; t < 1.5 && elsewhere.out; t += FRAME) step();
    assert.equal(elsewhere.out, false);
  });

  test('what lies on the front goes with two hands, and comes back to where it was', async () => {
    const { hands: { elsewhere, bay } } = await rig();
    const bottle = new Object3D();
    bottle.position.set(0.215, 0.87, -1.79);
    const things = [bay.dish, bottle, bay.cloth];
    const homes = things.map(({ position }) => position.toArray());
    const clearing = new Clearing({ dish: bay.dish, bottle, cloth: bay.cloth });
    clearing.go(true);
    for (const side of ['left', 'right'] as const) elsewhere.start(clearing.taking(side));
    let far = 0;
    const { limb: { pose }, moved } = elsewhere.arms.right;
    while (clearing.left > 0) {
      const before = bay.dish.position.toArray();
      clearing.step(FRAME);
      elsewhere.step(FRAME);
      if (bay.dish.position.toArray().every((one, i) => one === before[i]) || !bay.dish.visible) continue;
      const fingers = PINCH.clone().applyQuaternion(pose.hand).add(pose.wrist).applyMatrix4(moved);
      far = Math.max(far, Math.abs(fingers.distanceTo(bay.dish.position) - 0.0755));
    }
    assert.ok(far < 0.02, `${(far * 1000).toFixed(0)} mm between the fingers and the rim`);
    assert.ok(things.every(({ visible }) => !visible));
    clearing.go(false);
    for (let t = 0; t < 1; t += FRAME) clearing.step(FRAME);
    assert.ok(things.every(({ visible, scale }) => visible && scale.x === 1));
    assert.deepEqual(things.map(({ position }) => position.toArray()), homes);
  });

  test('work blackens hands, and the cloth has it afterwards', async () => {
    const r = await rig();
    const { work, bay, belting } = r.hands;
    const wears = [work.limbs.right.hand.wear, work.limbs.left.hand.wear];
    assert.equal(dirt(wears[0]!), 0);
    work.note('crack', 'alt_arm');
    r.step(0.1);
    assert.ok(dirt(wears[0]!) > 0, 'a bolt leaves something on them');
    for (let i = 0; i < 6; i++) for (const wear of wears) for (const what of ['contact', 'crack', 'picked', 'pop']) smudge(wear, what);
    const before = wears.map(dirt);
    assert.ok(Math.min(...before) > 0.35);
    const mask = bay.cloth.geometry.getAttribute('mask');
    const black = () => Array.from({ length: mask.count }, (_, i) => mask.getW(i)).reduce((sum, one) => sum + one, 0);
    const [clean, home] = [black(), bay.cloth.position.clone()];

    const at = r.seen(bay.cloth.position.clone().setY(0.83));
    r.moveTo(at.x, at.y, 0.4);
    r.step(0.3);
    assert.ok(r.hands.wipes(r.player.pointer.ray()));
    r.hands.touch(r.hands.under(r.player.pointer.ray()));
    let took = 0;
    while (!work.notes.some(({ what }) => what === 'wiped') && took < 5) {
      r.step(FRAME);
      took += FRAME;
    }
    r.step(0.6);
    assert.ok(took > 0.8 && took + 0.6 < 3, `${took.toFixed(1)} s`);
    wears.forEach((wear, i) => assert.ok(dirt(wear) < before[i]! * 0.1, 'both are clean again'));
    assert.ok(black() > clean + 1, 'and the cloth is not');
    assert.deepEqual(bay.cloth.position.toArray(), home.toArray(), 'which lies where it was');
    belting.alternator.place = 'cloth';
    assert.equal(r.hands.wipes(r.player.pointer.ray()), false, 'not while something lies on it');
  });
});
