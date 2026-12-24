/** The head goes after the finger: a bolt that hides behind the belt is seen as soon as a hand has found it. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Vector3 } from 'three';
import { CRANES } from '../../src/hands/feel.ts';
import { CarMachine } from '../../src/hands/machine.ts';
import { Tris } from '../../src/hands/tris.ts';
import { CAR, newGame } from '../../src/world/scenes/onebolt/car.ts';
import { person } from './person.ts';
import { missing, rig } from './rig.ts';

const skip = missing.length > 0 && `needs ${missing.join(', ')}`;
const FRAME = 1 / 60;

/** The car of the one-bolt build with its upper bolt undone, and somebody who has pulled at the alternator all the same. */
async function pulled(cuts: boolean) {
  const r = await rig('pull', 0, new CarMachine(newGame(0), CAR));
  r.player.rig.settings = { ...r.player.rig.settings, cuts };
  r.hands.recall();
  const me = person(r);
  const { hands: { bay, belting, work }, player: { rig: head } } = r;
  const bolt = r.bolt('alt_pivot');

  /** The share of its head that is to be seen, past everything that is metal or rubber. */
  const shows = (): number => {
    r.scene.updateMatrixWorld(true);
    const { mesh } = belting.belt;
    const solids = [bay.tris, new Tris([{ geometry: mesh.geometry, matrix: mesh.matrixWorld }, { geometry: bay.alternatorShape, matrix: bay.alternatorMesh.matrixWorld }] as never)];
    const out = bolt.out();
    const middle = bolt.ring(0).addScaledVector(out, bolt.part.head + 0.001);
    const aside = new Vector3(0, 1, 0).cross(out).normalize();
    const up = out.clone().cross(aside);
    const places = Array.from({ length: 150 }, (_, i) => {
      const [far, a] = [Math.sqrt((i + 0.5) / 150) * bolt.part.wide * 0.5, i * 2.399963];
      return middle.clone().addScaledVector(aside, Math.cos(a) * far).addScaledVector(up, Math.sin(a) * far);
    });
    return places.filter((at) => !solids.some((solid) => solid.crosses(head.eye, at))).length / places.length;
  };

  me.undo('alt_arm');
  r.step(0.5);
  me.go('alternator', 0.4);
  r.browser.down();
  me.by(70, 0, 0.6);
  r.step(0.9);
  const before = { shows: shows(), eye: head.eye.clone(), shoulder: work.limb.drawn!.shoulder.clone(), seen: r.seen(bolt.at) };
  r.browser.up();
  return { r, me, bolt, work, head, shows, before };
}

describe('the head goes after the finger', { skip }, () => {
  test('a bolt that hides is seen once a finger has found it, and stays where it is in the picture', async () => {
    const { r, bolt, work, head, shows, before } = await pulled(false);
    assert.ok(before.shows < 0.65, `from where one stands one sees ${before.shows} of it`);
    let moves = 0;
    for (let t = 0; t < 1.4; t += FRAME) {
      r.frame();
      moves = Math.max(moves, r.seen(bolt.at).distanceTo(before.seen));
    }
    assert.ok(work.notes.some(({ what, on }) => what === 'found' && on === 'alt_pivot'));
    assert.ok(shows() > 0.8, `with the head over there one sees ${shows()}`);
    assert.ok(moves < 3, `it goes ${moves.toFixed(1)} pixels`);
    const went = head.eye.clone().sub(before.eye);
    assert.ok(went.distanceTo(new Vector3(...CRANES.to['alt_pivot']!)) < 0.002, `${went.toArray()}`);
    // The arm has gone somewhere else as well. What it hangs from has gone along, or one would see where it ends.
    const { shoulder } = work.limb.drawn!;
    assert.ok(shoulder.clone().sub(before.shoulder).dot(went.normalize()) > 0.1, `${shoulder.toArray()}`);
  });

  test('it stays there for as long as somebody works at it, and then goes back', async () => {
    const { r, me, head, before } = await pulled(false);
    r.step(1.4);
    me.go('alt_pivot', 0.3);
    r.browser.down();
    r.step(CRANES.stays + 1);
    assert.ok(head.eye.distanceTo(before.eye) > 0.15, 'with a ring on it');
    r.browser.up();
    r.step(CRANES.stays + CRANES.seconds + 0.5);
    assert.ok(head.eye.distanceTo(before.eye) < 1e-6 && r.hands.work.limb.aside.length() < 1e-6, 'and back again');
  });

  test('whoever takes another bolt meanwhile has the head back at once', async () => {
    const { r, me, head, before } = await pulled(false);
    r.step(1.4);
    me.go('radiator_bolt_1', 0.3);
    r.browser.down();
    r.step(CRANES.seconds + 0.2);
    assert.ok(head.eye.distanceTo(before.eye) < 1e-6, `${head.eye.toArray()}`);
    r.browser.up();
  });

  test('a picture that is to stay calm stays where it is', async () => {
    const { r, head, before } = await pulled(true);
    for (let t = 0; t < 2; t += FRAME) {
      r.frame();
      assert.ok(head.eye.distanceTo(before.eye) < 1e-6);
    }
  });
});
