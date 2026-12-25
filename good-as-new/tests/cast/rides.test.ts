/** Whoever drives off sits in the car, and not a little before it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Stage } from '../../tools/story/stage.ts';
import { Bare } from './bare.ts';

const PARTS = ['hips', 'head', 'hand_r', 'hand_l'] as const;
/** Metres towards the windscreen. He may lean, and look over his shoulder. */
const MAY = 0.12;

test('his hands go along with the wheel, and nothing of him stays behind', async () => {
  const stage = new Stage(1);
  const bare = await Bare.on(stage);
  const { director, game } = stage;
  stage.begin();
  for (let i = 0; i < 4; i++) stage.do('pull the chain');
  while (game.state.jobs.length === 0) stage.pass(0.5);
  stage.pass(50);
  /** Where each part of him is, seen from the car, which backs out: in the bay, and how far before that on the way. */
  const [first, most] = [new Map<string, Vector3>(), new Map<string, number>()];
  let rolled = 0;
  bare.onPose = () => {
    const one = bare.troupe.all.get('hayri');
    const car = bare.car('hayri');
    if (one === undefined || car === null || !one.plays.now.rides) return;
    const { rig, moves, position } = one.person.puppet;
    if (car.rolls) rolled++;
    for (const part of PARTS) {
      const at = rig.joint(part).at.clone().applyAxisAngle(new Vector3(0, 1, 0), (moves.yaw * Math.PI) / 180).add(position).sub(new Vector3().setFromMatrixPosition(car.at));
      if (!car.rolls) first.set(part, at);
      else most.set(part, Math.max(most.get(part) ?? 0, first.get(part)!.z - at.z));
    }
  };
  game.dispatch({ type: 'job.hand', job: game.state.jobs[0]!.id, say: 'free' });
  const from = director.story.now;
  while (rolled < 40 && director.story.now - from < 60) stage.pass(0.25);
  assert.ok(rolled >= 40, 'it rolls, and he is in it');
  for (const [part, far] of most) assert.ok(far < MAY, `${part} is ${(far * 100).toFixed(0)} cm nearer to the windscreen than it was`);
});
