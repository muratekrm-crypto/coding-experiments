/** From wherever somebody stands, and whatever they take, both arms are their own. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { armPose, elbowTo, reachBare, reachWith, rollAt } from '../../src/hands/arm.ts';
import type { ArmPose } from '../../src/hands/arm.ts';
import { alongAt, leanBy } from '../../src/hands/bay.ts';
import type { Grip } from '../../src/hands/bay.ts';
import type { Bolt } from '../../src/hands/bolts.ts';
import { MIRROR } from '../../src/hands/limb.ts';
import type { Side } from '../../src/hands/limb.ts';
import { seen } from '../../src/hands/reach.ts';
import { FINGERS, gripOf, levers } from '../../src/hands/spanner.ts';
import { DEEP, RIGHT, STAND } from '../../src/hands/stand.ts';
import { finish } from '../../src/hands/verbs/grip.ts';
import { inTheMirror } from '../../src/hands/verbs/hold.ts';
import type { Taking } from '../../src/hands/verbs/hold.ts';
import { STANDS } from '../../src/hands/verbs/places.ts';
import { ringShown, strange, watchArms } from './arms.ts';
import { lab } from './lab.ts';
import type { Lab } from './lab.ts';

const SIDES: readonly Side[] = ['right', 'left'];
const shows = (at: Vector3): boolean => {
  const { x, y, deep } = seen(at);
  return deep > 0.05 && Math.abs(x) < 1 && Math.abs(y) < 1;
};
/** The shoulder of somebody who leans in like that, and whose head has gone `by`. */
const shoulderOf = (lean: Vector3, by: Vector3): Vector3 => new Vector3(...STAND.at).add(by).add(lean).addScaledVector(RIGHT, 0.2).addScaledVector(DEEP, -0.03).add(new Vector3(0, -0.26, 0));

/** The arm of a hand that has a part, as a right one. */
function holding(hold: Taking, part: Matrix4): ArmPose {
  const home = hold.side === 'left' ? inTheMirror(part) : part;
  const pose = armPose();
  reachBare(hold.at.clone().applyMatrix4(home), new Quaternion().setFromRotationMatrix(home).multiply(hold.turned), shoulderOf(hold.lean, new Vector3()), elbowTo(hold.elbow), pose);
  return pose;
}

/** The arm with a tool on a bolt, as a right one: in the middle of a stroke, and at both its ends. */
function* turning(l: Lab, bolt: Bolt, grip: Grip, side: Side): Generator<{ pose: ArmPose; by: Vector3 }> {
  const mirrored = (at: Vector3, way: boolean) => (side === 'right' ? at : way ? at.transformDirection(MIRROR) : at.applyMatrix4(MIRROR));
  const out = new Vector3(0, 1, 0).applyQuaternion(bolt.part.hole.getWorldQuaternion(new Quaternion()));
  const head = l.bench.leans(bolt.ring(0)) ?? new Vector3();
  const by = mirrored(head.clone(), true).setLength(head.length());
  const [shoulder, down] = [shoulderOf(leanBy(grip.lean, new Vector3()), by), elbowTo(grip.elbow)];
  const [at, turned] = [new Vector3(), new Quaternion()];
  let roll: number | null = null;
  for (const share of [0.5, 0, 1]) {
    const along = mirrored(alongAt(out, grip.arc[0] + (grip.arc[1] - grip.arc[0]) * share), true);
    gripOf({ ring: mirrored(bolt.ring(0), false), out: mirrored(out.clone(), true), along, size: grip.tool ?? bolt.spot.size, bend: 0 }, at, turned);
    roll ??= rollAt(at, turned, shoulder, down);
    const pose = armPose();
    reachWith(at, turned, roll, shoulder, down, pose);
    yield { pose, by };
  }
}

describe('both arms are one\'s own', () => {
  test('every way there is to take a part or to turn a bolt, with either hand, from everywhere', async () => {
    const l = await lab();
    const wrong: string[] = [];
    let ways = 0;
    for (const { id } of STANDS) {
      l.begin(l.game, id, 0);
      for (const slot of Object.keys(l.rules.spec.slots)) {
        const thing = l.parts.thing(slot);
        if (thing === null || !shows(thing.middle)) continue;
        for (const side of SIDES) for (const hold of finish(l.parts.holds(thing, thing.matrix(), null, side))) {
          ways++;
          const what = strange(holding(hold, thing.matrix()), seen);
          if (what !== null) wrong.push(`${id}, ${slot}, ${hold.side}: ${what}`);
        }
      }
      for (const bolt of l.work.bolts) {
        if (!shows(bolt.ring(0)) || l.verbs.hides(bolt) || !l.verbs.reaches(bolt)) continue;
        for (const side of SIDES) {
          const grip = bolt.spot.grips[side];
          if (grip === undefined) continue;
          ways++;
          for (const { pose, by } of turning(l, bolt, grip, side)) {
            const what = strange(pose, (at) => seen(at.clone().sub(by)));
            if (what !== null) wrong.push(`${id}, ${bolt.spot.id}, ${side}: ${what}`);
          }
        }
      }
    }
    assert.ok(ways > 400, `only ${ways}`);
    assert.deepEqual(wrong, []);
  });

  test('a hand that waits is above the metal or out of the picture, wherever one stands', async () => {
    const l = await lab({ done: 5, shows: 4, cuts: false });
    const [down, wrong] = [new Vector3(0, -1, 0), [] as string[]];
    for (const { id } of STANDS) {
      l.begin(l.game, id, 5);
      l.moveTo(660, 700, 0.2);
      l.step(1.5);
      for (const side of SIDES) {
        const { pose, to } = l.work.limbs[side];
        assert.equal(to, 'rest', `${id}, ${side}`);
        for (const far of [0, 0.05, 0.1]) {
          const at = new Vector3(0, 0, -far).applyQuaternion(pose.hand).add(pose.wrist);
          const spot = l.player.pointer.screen(at);
          if (spot === null || spot.x < 0 || spot.x > 1280 || spot.y < 0 || spot.y > 720) continue;
          if (l.bench.tris.cast(at.clone().setY(at.y + 0.2), down, 0.2) !== null) wrong.push(`${id}, ${side}, ${far}`);
        }
      }
    }
    assert.deepEqual(wrong, []);
  });

  test('whoever begins to pull sees the ring on its bolt, because the fist is at the far end', async () => {
    const l = await lab({ done: 5, shows: 4, cuts: false });
    const hidden: string[] = [];
    let rings = 0;
    for (const { id: stand } of STANDS) {
      l.begin(l.game, stand, 5);
      for (const bolt of l.work.bolts) {
        const { id } = bolt.spot;
        if (!shows(bolt.ring(0)) || l.verbs.hides(bolt) || !l.verbs.reaches(bolt) || !levers(l.work.gripOn(bolt).tool ?? bolt.spot.size)) continue;
        l.go(id, 0.15);
        if (l.verbs.ways.under(l.player.pointer.ray())?.spot.id !== id) continue;
        l.browser.down();
        assert.ok(l.until(() => l.work.limb.to === `on ${id}`, 1.5), `nobody gets to ${id}`);
        l.step(0.1);
        rings++;
        if (ringShown(l, bolt) < 0.5) hidden.push(`${stand}, ${id}`);
        l.browser.up();
        l.until(() => !l.work.busy, 2);
      }
    }
    assert.ok(rings > 60, `only ${rings}`);
    assert.ok(hidden.length <= rings * 0.05, `${hidden.length} of ${rings}: ${hidden.join('; ')}`);
  });

  for (const [id, names] of [
    ['bay_front', ['hose_bottom_clip_1', 'hose_top', 'alternator', 'belt', 'cover_nut_1', 'cloth', 'air_lid', 'radiator_bolt_2', 'fan', 'shield_screw_2', 'dish']],
    ['bay_left', ['carb_nut_2', 'fuel_clip_1', 'oil_cap_thread', 'lead_3', 'radiator_bolt_3', 'fuel_clip_2', 'cloth', 'dist_cap', 'horn_bolt', 'hose_top']],
    ['bay_right', ['battery', 'shield_screw_1', 'rad_cap_thread', 'cover_nut_4', 'cloth', 'clamp_pos_nut', 'heat_shield', 'hose_top', 'fuse_box_screw_2']],
  ] as const) {
    test(`in every picture on the way from one thing to the next: ${id}`, async () => {
      const l = await lab({ at: id, done: 5, cuts: false });
      const wrong = watchArms(l);
      for (const name of names) {
        l.go(name, 0.2);
        l.step(0.25);
        const { x, y } = l.browser;
        l.browser.down();
        l.step(0.3);
        for (let i = 0; i < 3; i++) l.moveTo(x + (i % 2 === 0 ? 80 : -80), y - 50, 0.2);
        l.browser.up();
        l.until(() => !l.work.busy, 3);
      }
      assert.deepEqual(wrong, []);
    });
  }

  test('a hand with nothing to do has its spanner, and isn\'t a fist round nothing', async () => {
    const l = await lab({ at: 'bay_right', done: 5 });
    l.go('rad_cap_thread');
    l.step(0.5);
    assert.ok(l.work.limb.size! >= FINGERS, 'fingers for a cap');
    l.go('dish');
    l.step(2);
    for (const { side, size, to } of Object.values(l.work.limbs)) assert.ok(to !== 'rest' || (size !== null && size < FINGERS), `${side}: ${size}`);
  });
});
