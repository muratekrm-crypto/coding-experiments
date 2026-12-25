/** Briefcase, handbag and stick: they hang from the hand, keep off the floor and out of the way of a basket. */
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { cast, pack, placeOf, rehearse } from './troupe.mjs';

const { joints, at } = cast.rig;
const OWN = joints.length + 2;
const HAND = joints.indexOf('hand_l');
const PALM = new Vector3(...at[HAND]).add(new Vector3(...cast.rig.sockets.grip_l.at));

/** Every fourth point of what somebody holds, in the rest pose. */
function pointsOf(look) {
  const { parts, held } = pack.meta.people[look];
  const { v: [first, count] } = pack.meta.meshes[parts.find(({ part }) => part === held.part).shape].lods[0];
  return Array.from({ length: Math.ceil(count / 4) }, (_, k) => new Vector3(...pack.blocks.position.subarray((first + k * 4) * 3, (first + k * 4) * 3 + 3)));
}

function watch(look, scene, options, seconds) {
  const points = pointsOf(look);
  const all = [];
  rehearse(scene, { look, ...options }).advance(seconds, (actor, matrices) => {
    const now = points.map((point) => placeOf(actor, matrices, OWN, point));
    const lowest = now.reduce((a, b) => (b.y < a.y ? b : a));
    all.push({ lowest, highest: Math.max(...now.map(({ y }) => y)), hand: placeOf(actor, matrices, HAND, PALM), points: now });
  });
  return all;
}

describe.each([['commuter_case', 1.6], ['pensioner_bag', 0.8], ['pensioner_stick', 0.8]])('%s', (look, speed) => {
  it('has it in the hand on every step, and never in the floor', () => {
    for (const { lowest, hand, points } of watch(look, 'legs', { speed }, 12)) {
      expect(lowest.y).toBeGreaterThan(-0.012);
      expect(Math.min(...points.map((point) => point.distanceTo(hand)))).toBeLessThan(0.13);
    }
  });

  it.runIf(look !== 'pensioner_stick')('has it under the arm while the hand has a basket', () => {
    const all = watch(look, 'legs', { speed, carries: 'basket' }, 8);
    for (const { lowest } of all) expect(lowest.y).toBeGreaterThan(0.6);
  });
});

it.each([['pensioner_stick', 'basket'], ['pensioner_stick', 'bag'], ['commuter_clocks', 'basket'], ['commuter_clocks', 'bag']])('the stick of %s points down while the hand has a %s, and sticks out nowhere', (look, carries) => {
  for (const { lowest, points } of watch(look, 'legs', { speed: 0.8, carries }, 8)) {
    const highest = points.reduce((a, b) => (b.y > a.y ? b : a));
    expect(lowest.y).toBeGreaterThan(0.1);
    // At most half as far to the side as it goes down.
    expect(Math.hypot(lowest.x - highest.x, lowest.z - highest.z)).toBeLessThan(0.55 * (highest.y - lowest.y));
  }
});

it('a stick stands where it was set, and is set anew only for a step or a turn', () => {
  const all = watch('pensioner_stick', 'legs', { speed: 0.8 }, 12);
  let [most, first, stood] = [0, null, 0];
  for (const { lowest } of all) {
    if (lowest.y > 0.008) first = null;
    else {
      first ??= lowest.clone();
      stood++;
      most = Math.max(most, Math.hypot(lowest.x - first.x, lowest.z - first.z));
    }
  }
  expect(stood / all.length).toBeGreaterThan(0.5);
  expect(most).toBeLessThan(0.05);
  // Never higher than somebody lifts it who needs it.
  expect(Math.max(...all.map(({ lowest }) => lowest.y))).toBeLessThan(0.12);
});
