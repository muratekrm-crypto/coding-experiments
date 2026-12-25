/** Whoever comes over to you is seen to the belt: nobody is behind the roof, the bonnet or a door of their own car. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D, Vector3 } from 'three';
import { SPOTS } from '../../src/content/story/places.ts';
import type { SpotId } from '../../src/content/story/places.ts';
import { Pointing } from '../../src/world/scenes/shop/visit/pointing.ts';
import { standAt } from '../../src/world/scenes/cast/spots.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Things } from '../../src/world/shop/things.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare } from '../cast/bare.ts';
import { arrived, lab } from '../verbs/lab.ts';

/** Where the head of the smallest and of the tallest who come turns, metres. */
const HEADS = [1.36, 1.55];
/** Wherever a scene may send somebody whose car stands in the bay. */
const OWNERS: readonly SpotId[] = ['your side', 'roof', 'passenger', 'tail', 'post', 'gate', 'bench', 'chair', 'tyres', 'step', 'tarp'];

const l = await lab({ own: true });
l.begin(arrived(), 'bay_front', 0);
l.player.leave();
l.step(1);
const pointing = new Pointing({
  things: new Things(), room: { small: { find: () => new Object3D() } }, hands: { verbs: l.verbs, get on() { return { view: l.view }; } },
} as unknown as Shop, () => {});
const bare = await Bare.on(new Stage(1));
bare.parks();

/** Where you may stand when you slap the roof or put out your hand, and where you look. */
const YOU: Readonly<Record<string, readonly [Vector3, Vector3]>> = {
  'beside the door': [new Vector3(1.21, 1.61, 0.35), new Vector3(-1, 0, 0)],
  'on the other side': [new Vector3(-1.21, 1.61, 0.35), new Vector3(1, 0, 0)],
  'at the nose': [new Vector3(0.1, 1.61, -2.6), new Vector3(0, 0, 1)],
  'where you straighten up': [l.player.rig.eye.clone(), new Vector3(0, 0, 1)],
};

for (const bonnet of [0, 1]) {
  for (const [place, [eye, ahead]] of Object.entries(YOU)) {
    test(`${place}, with the bonnet ${bonnet === 1 ? 'up' : 'down'}, nobody is talked to across the car`, () => {
      l.view.open('bonnet', bonnet, true);
      l.view.root.updateMatrixWorld(true);
      bare.you.copy(eye);
      bare.ahead.copy(ahead);
      for (const spot of OWNERS) {
        const [x, , z] = SPOTS[spot].at;
        for (const head of HEADS) {
          const comes = (from: Vector3) => standAt('you', { who: 'fikret', me: {}, from, to: eye, stays: null, sits: false }, bare).at;
          const at = comes(new Vector3(x, 0, z));
          for (const down of [0, 0.5]) assert.ok(!pointing.hides(eye, at.clone().setY(head - down)), `from ${spot} he comes to ${at.x.toFixed(2)}, ${at.z.toFixed(2)}, and is still behind it, ${down} m below the chin`);
          assert.ok(comes(at).distanceTo(at) < 0.01, `from ${spot} he comes to ${at.x.toFixed(2)}, ${at.z.toFixed(2)}, and doesn't stay there`);
        }
      }
    });
  }
}

test('somebody behind the roof is behind it, and somebody beside you is not', () => {
  l.view.open('bonnet', 0, true);
  l.view.root.updateMatrixWorld(true);
  const [eye] = YOU['beside the door']!;
  const [x, , z] = SPOTS.roof.at;
  assert.ok(pointing.hides(eye, new Vector3(x, 1.39, z)), 'one sees the hat of Fikret');
  assert.ok(!pointing.hides(eye, new Vector3(1.6, 1.39, -0.5)));
});
