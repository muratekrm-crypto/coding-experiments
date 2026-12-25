/** Hands that do something else than the bolts: at the window, at the bonnet, on the cloth. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Matrix4, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { smudge } from '../../src/hands/dirt.ts';
import type { Act, Put } from '../../src/hands/elsewhere.ts';
import { FLAT, PALM, PINCH } from '../../src/hands/holds.ts';
import { PLACES } from '../../src/hands/skin.ts';
import type { Wear } from '../../src/hands/skin.ts';
import { aimAt } from '../../src/world/camera/docks.ts';
import type { Dock } from '../../src/world/camera/docks.ts';
import { Book } from '../../src/world/render/book.ts';
import type { Stage } from '../../src/world/render/stage.ts';
import { Cab } from '../../src/world/scenes/onebolt/cab.ts';
import { WHEEL } from '../../src/world/scenes/onebolt/cabin.ts';
import { Lowering } from '../../src/world/scenes/onebolt/bonnet.ts';
import { Clearing } from '../../src/world/scenes/onebolt/clearing.ts';
import type { Lid } from '../../src/world/scenes/onebolt/lid.ts';
import { WINDOW } from '../../src/world/scenes/onebolt/places.ts';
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

  for (const name of ['key', 'lights'] as const) {
    test(`at the ${name} the hand has room, and doesn't go through the rim of the wheel`, async () => {
      const { scene, hands: { elsewhere } } = await rig();
      const material = new MeshBasicMaterial();
      const stage = { scene: new Object3D(), book: new Book(), materials: { set: () => material }, join: () => {} } as unknown as Stage;
      const wheel = new Matrix4().makeRotationX((WHEEL.tilt * Math.PI) / 180).setPosition(...WHEEL.at).invert();
      const { limb, moved } = elsewhere.arms.left;
      const { mesh } = limb.hand;
      let holds = true;
      elsewhere.start(new Switching(new Cab(stage), name, () => {}, () => holds));
      let near = Infinity;
      for (let t = 0; t < 2.2; t += FRAME) {
        elsewhere.step(FRAME);
        if (t > 1.2) holds = false;
        if (!elsewhere.out || Math.round(t / FRAME) % 3 > 0) continue;
        limb.show(true, moved);
        scene.updateMatrixWorld(true);
        for (let i = 0; i < mesh.geometry.getAttribute('position').count; i += 2) {
          const { x, y, z } = mesh.localToWorld(mesh.getVertexPosition(i, new Vector3())).applyMatrix4(wheel);
          near = Math.min(near, Math.hypot(Math.hypot(x, z) - WHEEL.r, y) - WHEEL.thick);
        }
      }
      assert.ok(near > 0.015 && near < 1, `${(near * 1000).toFixed(0)} mm from the rim`);
    });
  }

  test('a hand that is needed before its owner has arrived comes out of their pocket, and still finds its place', async () => {
    const { hands: { elsewhere } } = await rig();
    const { yaw, pitch } = aimAt(WINDOW.at, WINDOW.to);
    const put: Put = { where: 'there', at: new Vector3(-0.68, 0.92, -0.2), part: PALM, back: new Vector3(0, 1, 0), hold: FLAT, closed: 0 };
    const act: Act = { side: 'left', stand: WINDOW, step: (_, arm) => { arm.puts(put); return true; } };
    const { limb, moved } = elsewhere.arms.left;
    const eye = new Vector3();
    const frame = (way: number | null) => {
      elsewhere.frame({ dock: WINDOW, way, eye, yaw, pitch });
      elsewhere.step(FRAME);
    };
    const palm = () => PALM.clone().applyQuaternion(limb.pose.hand).add(limb.pose.wrist).applyMatrix4(moved);
    const shoulder = () => limb.root(new Vector3()).applyMatrix4(moved);

    eye.set(...WINDOW.at);
    frame(null);
    elsewhere.start(act);
    for (let t = 0; t < 1; t += FRAME) frame(null);
    const [there, far] = [palm(), shoulder().distanceTo(eye)];
    elsewhere.stop();

    eye.add(new Vector3(-0.35, 0.2, 0.3));
    frame(0.7);
    elsewhere.start(act);
    for (let t = 0; t < 0.6; t += FRAME) {
      frame(0.7 + 0.3 * (t / 0.6));
      assert.ok(Math.abs(shoulder().distanceTo(eye) - far) < 0.01, 'the arm belongs to whoever is on their way');
      eye.lerp(new Vector3(...WINDOW.at), 0.12);
    }
    eye.set(...WINDOW.at);
    for (let t = 0; t < 0.4; t += FRAME) frame(null);
    assert.ok(palm().distanceTo(there) < 0.004, `${(palm().distanceTo(there) * 1000).toFixed(0)} mm beside where it is otherwise`);
  });

  test('whoever leaves the window takes the arm along, and it is gone before one could look behind it', async () => {
    const { hands: { elsewhere } } = await rig();
    const eye = new Vector3(...WINDOW.at);
    const put: Put = { where: 'there', at: new Vector3(-0.6, 0.9, -0.3), part: PALM, back: new Vector3(0, 1, 0), hold: FLAT, closed: 0 };
    elsewhere.start({ side: 'left', stand: WINDOW, step: (_, arm) => { arm.puts(put); return true; } });
    const { limb: { pose }, moved } = elsewhere.arms.left;
    /** Where the wrist is in front of the eye, in metres. */
    const frame = (dock: Dock | null, way: number | null) => {
      elsewhere.frame({ dock, way, eye, yaw: 0.7, pitch: -0.4 });
      elsewhere.step(FRAME);
      return pose.wrist.clone().applyMatrix4(moved).sub(eye);
    };
    for (let t = 0; t < 0.6; t += FRAME) frame(WINDOW, null);
    assert.ok(elsewhere.out);
    const there = frame(WINDOW, null);
    let [low, frames] = [0, 0];
    for (let way = 0; elsewhere.out && way < 1; way += 0.02, frames++) {
      // Quicker than anybody walks.
      eye.x -= 0.15;
      const seen = frame(null, way);
      if (!elsewhere.out) break;
      assert.ok(Math.hypot(seen.x, seen.z) < 0.75, `it goes with the eye, and is ${Math.hypot(seen.x, seen.z).toFixed(2)} m from it`);
      const down = there.y - seen.y;
      assert.ok(down >= low - 1e-3, 'and sinks');
      low = down;
    }
    assert.equal(elsewhere.out, false);
    assert.ok(frames <= 11, `${frames} frames of a way of 50`);
    assert.ok(low > 0.3, `${low.toFixed(2)} m down when it goes out`);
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
    const lies = () => [...bay.cloth.geometry.getAttribute('position').array];
    const [clean, home] = [black(), lies()];

    const at = r.seen(bay.cloth.position.clone().setY(0.83));
    r.moveTo(at.x, at.y, 0.4);
    r.step(0.3);
    assert.ok(r.hands.wipes(r.player.pointer.ray()));
    r.hands.touch(r.hands.under(r.player.pointer.ray()));
    let [took, goes, folds] = [0, 0, 0];
    while (!work.notes.some(({ what }) => what === 'wiped') && took < 5) {
      r.step(FRAME);
      took += FRAME;
      for (const [i, now] of lies().entries()) if (i % 3 === 1) folds = Math.max(folds, now - home[i]!);
      else goes = Math.max(goes, Math.abs(now - home[i]!));
    }
    assert.ok(goes > 0.015 && folds > 0.002, `under the hand the cloth goes along (${goes}) and throws folds (${folds})`);
    r.step(0.6);
    assert.ok(took > 0.8 && took + 0.6 < 3, `${took.toFixed(1)} s`);
    wears.forEach((wear, i) => assert.ok(dirt(wear) < before[i]! * 0.1, 'both are clean again'));
    assert.ok(black() > clean + 1, 'and the cloth is not');
    assert.deepEqual(lies(), home, 'which lies where it was');
    belting.alternator.place = 'cloth';
    assert.equal(r.hands.wipes(r.player.pointer.ray()), false, 'not while something lies on it');
  });
});
