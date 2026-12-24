/** Feet that stand still, knees that bend one way, and floors that are not level. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { FIRSTS } from '../../src/world/people/puppet-firsts.ts';
import { ahead, between } from '../../src/world/people/puppet-moves.ts';
import { POSES } from '../../src/world/people/puppet-poses.ts';
import type { PoseName } from '../../src/world/people/puppet-poses.ts';
import { SIDES } from '../../src/world/people/puppet-rig.ts';
import type { Side } from '../../src/world/people/puppet-rig.ts';
import { stranger } from '../../src/world/people/puppet-stranger.ts';
import type { Puppet } from '../../src/world/people/puppet.ts';
import { boneAt, person } from './people.ts';

const CAST = { ...FIRSTS, pensioner: stranger(3, { trade: 'pensioner', age: 84 }), aunt: stranger(5, { trade: 'aunt' }), lad: stranger(8, { trade: 'lad' }) };
const POSE = 1 / 12;

/** Lets time pass and measures the feet after every pose. */
function watched(puppet: Puppet, poses: number): { slid: number; back: number; apart: number } {
  let [slid, back, apart] = [0, Infinity, 0];
  let before: Record<Side, { ball: Vector3; ankle: Vector3; pitch: number } | null> = { r: null, l: null };
  for (let i = 0; i < poses; i++) {
    puppet.pass(POSE);
    const now = { r: null, l: null } as typeof before;
    for (const side of SIDES) {
      const foot = puppet.moves.feet[side];
      const [hip, knee, ankle, ball] = (['thigh', 'shin', 'foot', 'toe'] as const).map((name) => boneAt(puppet, `${name}_${side}`)) as [Vector3, Vector3, Vector3, Vector3];
      // In front of the line from hip to ankle, seen the way the foot points.
      back = Math.min(back, knee.clone().sub(hip.clone().add(ankle).multiplyScalar(0.5)).dot(ahead(foot.yaw)));
      const old = before[side];
      if (foot.planted) {
        now[side] = { ball, ankle, pitch: foot.pitch };
        if (old !== null && foot.pitch >= 0 && old.pitch >= 0) slid = Math.max(slid, ball.distanceTo(old.ball));
        if (old !== null && foot.pitch === 0 && old.pitch === 0) slid = Math.max(slid, ankle.distanceTo(old.ankle));
        // And it is where it was planned: the leg was long enough.
        if (foot.pitch === 0) apart = Math.max(apart, Math.hypot(ankle.x - foot.at.x, ankle.z - foot.at.z));
      }
    }
    before = now;
  }
  return { slid, back, apart };
}

for (const [name, options] of Object.entries(CAST)) {
  test(`${name} walks round a corner, sits down, gets up and goes, and no foot slides`, async () => {
    const puppet = await person(options);
    puppet.place(new Vector3(0, 0, 0), 0);
    puppet.walk([new Vector3(0, 0, -2), new Vector3(1.6, 0, -2.4)], 90);
    puppet.sit({ at: new Vector3(1.6, 0.46, -2.0), yaw: 30 });
    const there = watched(puppet, 260);
    assert.ok(puppet.still, 'he has arrived and sits');
    assert.ok(puppet.moves.seated > 0.95);
    puppet.walk([new Vector3(0, 0, -3.4)], -60);
    const away = watched(puppet, 260);
    assert.ok(puppet.still && puppet.moves.seated === 0, 'he is up again');
    assert.ok(Math.hypot(puppet.position.x, puppet.position.z + 3.4) < 0.03, `he is where he was sent, not at ${puppet.position.toArray().map((x) => x.toFixed(2)).join(' ')}`);
    assert.ok(Math.abs(between(puppet.moves.yaw, -60)) < 4);
    for (const { slid, back, apart } of [there, away]) {
      assert.ok(slid < 0.003, `a foot on the ground moved ${(slid * 1000).toFixed(1)} mm in one pose`);
      assert.ok(back > -0.002, `a knee bent backwards by ${(-back * 1000).toFixed(1)} mm`);
      assert.ok(apart < 0.012, `a foot is ${(apart * 1000).toFixed(1)} mm from where it was put down`);
    }
  });
}

test('steps and kerbs: every foot stands on the ground below it', async () => {
  const kerb = (_: number, z: number) => (z < -1.2 ? 0.14 : 0);
  const puppet = await person({ ...FIRSTS.hayri, ground: kerb });
  puppet.place(new Vector3(0, 0, 0), 0);
  puppet.walk([new Vector3(0, 0, -3)]);
  let seen = 0;
  for (let i = 0; i < 160; i++) {
    puppet.pass(POSE);
    for (const side of SIDES) {
      const foot = puppet.moves.feet[side];
      if (!foot.planted || foot.pitch !== 0) continue;
      const high = boneAt(puppet, `foot_${side}`).y - puppet.rig.joint(`foot_${side}`).rest.at.y * puppet.rig.joint(`foot_${side}`).size;
      assert.ok(Math.abs(high - kerb(foot.at.x, foot.at.z)) < 0.004, `${side} foot hovers ${(high * 1000).toFixed(0)} mm`);
      seen++;
    }
  }
  assert.ok(seen > 40);
  assert.ok(Math.abs(puppet.position.y - 0.14) < 1e-6);
});

test('every pose fits every body: palms come to rest where the pose wants them, outside the clothes', async () => {
  for (const [name, options] of Object.entries(CAST)) {
    const puppet = await person(options);
    for (const pose of Object.keys(POSES) as PoseName[]) {
      const goal = POSES[pose] as { r?: { to?: unknown }; both?: { to?: unknown } };
      if (pose === 'on_knees' || (goal.r ?? goal.both) === undefined) continue;
      puppet.blend({ [pose]: 1 }, 0);
      puppet.pass(POSE);
      const [shoulder, elbow, wrist] = ['arm_r', 'fore_r', 'hand_r'].map((bone) => boneAt(puppet, bone)) as [Vector3, Vector3, Vector3];
      const [upper, fore] = [elbow.clone().sub(shoulder), wrist.clone().sub(elbow)];
      const bent = (upper.angleTo(fore) * 180) / Math.PI;
      assert.ok(bent < 152, `${name}, ${pose}: the elbow is folded by ${bent.toFixed(0)}°`);
      // A hand in the belly is the mistake this looks for: the wrist is never nearer to the spine than the belly is.
      const spine = boneAt(puppet, 'waist');
      if (Math.abs(wrist.y - spine.y) < 0.12) assert.ok(Math.hypot(wrist.x - spine.x, wrist.z - spine.z) > 0.09, `${name}, ${pose}: the hand is in the body`);
    }
  }
});

test('between two pictures the puppet does not move, and a setting makes it smooth', async () => {
  const puppet = await person(FIRSTS.zeyno);
  puppet.walk([new Vector3(0, 0, -3)]);
  let changes = 0;
  let last = '';
  const look = (steps: number) => {
    changes = 0;
    for (let i = 0; i < steps; i++) {
      puppet.pass(1 / 60);
      const now = boneAt(puppet, 'hand_r').toArray().join();
      if (now !== last) changes++;
      last = now;
    }
    return changes;
  };
  const twos = look(60);
  assert.ok(twos >= 11 && twos <= 13, `${twos} poses in a second`);
  puppet.smooth = true;
  assert.ok(look(60) >= 59);
});
