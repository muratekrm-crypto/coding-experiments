/** Whoever leads a puppet adds to one picture. Steps and feelings go on as if he had never been there. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { FIRSTS } from '../../src/world/people/puppet-firsts.ts';
import type { Puppet } from '../../src/world/people/puppet.ts';
import { SIDES } from '../../src/world/people/puppet-rig.ts';
import { boneAt, person } from '../puppet/people.ts';

/** What a puppet takes with it into the next picture. */
const goesOn = ({ moves, face }: Puppet): string => JSON.stringify([moves.root, moves.yaw, SIDES.map((side) => [moves.feet[side].at, moves.feet[side].pitch]), face.now]);

test('what a lead adds is gone with the picture, and he is where he would have been without', async () => {
  const [led, alone] = [await person(FIRSTS.fikret), await person(FIRSTS.fikret)];
  const hand = { goal: { from: 'chest', at: [4, 0, 30], fingers: [0, 1, 0], palm: [0, 0, 1], elbow: [1, -1, 0] }, fingers: [[0, 0], [0, 0], [0, 0], [0, 0]] } as const;
  led.lead = {
    carries: (moves) => { moves.hips.y -= 0.1; moves.feet.r.pitch += 25; },
    leans: (rig) => { rig.joint('chest').turn.setFromAxisAngle(new Vector3(0, 0, 1), 0.3); },
    looks: (now) => { now.brows[0] = 1; now.mouth = 'open'; },
    arm: (side) => ({ ...hand, share: side === 'r' ? 1 : 0 }),
  };
  for (const puppet of [led, alone]) {
    puppet.feel('furious');
    puppet.walk([new Vector3(0, 0, -2)]);
  }
  let lower = 0;
  for (let i = 0; i < 70; i++) {
    for (const puppet of [led, alone]) puppet.pass(1 / 12);
    assert.equal(goesOn(led), goesOn(alone), `pose ${i}`);
    lower = Math.max(lower, boneAt(alone, 'hips').y - boneAt(led, 'hips').y);
  }
  assert.ok(lower > 0.09, 'nobody has seen anything of it');
  assert.ok(boneAt(led, 'chest').z - boneAt(led, 'hand_r').z > 0.25, 'the hand is before him');
});
