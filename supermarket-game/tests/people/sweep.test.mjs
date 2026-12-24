/** Somebody who sweeps: the broom stays in both hands and on the floor, the feet stay where they are, the weight goes over, and the eyes are where the dirt is. */
import { Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { cast, kit, placeOf, rehearse } from './troupe.mjs';

/** Metres between the hands, and from the upper one down the stick to the brush (docs/architecture.md, 7.3). */
const APART = 0.25;
const BROOM = 1.15;
const { joints, at } = cast.rig;
const [HIPS, HEAD, LEFT, RIGHT] = ['pelvis', 'head', 'ball_l', 'ball_r'].map((name) => joints.indexOf(name));

describe('all adults with a broom, from the worst mood to the best', () => {
  const all = new Map();

  beforeAll(() => {
    const play = rehearse('line');
    play.advance(1);
    for (const [id, body] of play.scene.bodies) {
      if (cast.people[body.look].kind === 'schoolchild') continue;
      body.gesture = { kind: 'sweep', start: play.tick, duration: null, target: null };
      all.set(id, []);
    }
    // Hands and feet find their places first.
    play.advance(2);
    const [ahead, aside] = [new Vector3(), new Vector3()];
    play.advance(3.2, (actor, matrices, id) => {
      if (!all.has(id)) return;
      const [upper, lower] = ['l', 'r'].map((side) => new Vector3().setFromMatrixPosition(kit.puppet.socket(`grip_${side}`, new Matrix4())).applyMatrix4(actor.place));
      const under = (joint) => placeOf(actor, matrices, joint, new Vector3(...at[joint]).setY(0));
      kit.puppet.facing(HEAD, ahead, aside);
      all.get(id).push({
        apart: upper.distanceTo(lower), brush: upper.addScaledVector(lower.sub(upper).normalize(), BROOM).y,
        left: under(LEFT), right: under(RIGHT), hips: placeOf(actor, matrices, HIPS, new Vector3(...at[HIPS])).x, look: ahead.y,
      });
    });
  });

  it('hold it in both hands, and the brush is on the floor for the whole stroke', () => {
    for (const seen of all.values()) {
      for (const { apart, brush } of seen) {
        expect(Math.abs(apart - APART)).toBeLessThan(0.006);
        expect(brush).toBeGreaterThan(-0.008);
        expect(brush).toBeLessThan(0.12);
      }
      // 0.64 of 1.6 seconds, and a little of the way down and up.
      expect(seen.filter(({ brush }) => brush < 0.015).length / seen.length).toBeGreaterThan(0.38);
    }
  });

  it('stand still on both feet while the weight goes from one to the other', () => {
    for (const seen of all.values()) {
      for (const foot of ['left', 'right']) expect(Math.max(...seen.map((one) => one[foot].distanceTo(seen[0][foot])))).toBeLessThan(0.01);
      const hips = seen.map((one) => one.hips);
      expect(Math.max(...hips) - Math.min(...hips)).toBeGreaterThan(0.09);
    }
  });

  it('look at the floor', () => {
    for (const seen of all.values()) expect(Math.max(...seen.map(({ look }) => look))).toBeLessThan(-0.45);
  });
});
