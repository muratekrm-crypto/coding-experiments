/** Whoever drives off sits in the car, and not a little before it, and nothing that stood on it stays behind in the air. */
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

test('a glass on the wing isn\'t there any more when the car goes, whoever has put it there', async () => {
  const bare = await Bare.on(new Stage(1));
  bare.parks();
  bare.stage.pass(1);
  const { things } = bare.troupe.all.get('sabri')!.person;
  const wing = new Vector3(0.6, 0.9, -1.2);
  things.leave('tea', wing);
  bare.stage.pass(1);
  assert.equal([...things.lying()].filter(([, at]) => at[1] === wing.y).length, 1, 'as long as it stands there');
  bare.drives();
  // In the shop nobody is beside a car any more that has set off, unless it is their own.
  Object.assign(bare, { car: () => null });
  bare.stage.pass(1);
  assert.equal([...things.lying()].filter(([, at]) => at[1] === wing.y).length, 0, 'and then it is gone');
});

for (const later of [0, 100]) test(`and the old man takes his tea off the wing before he raps on it, ${later === 0 ? 'if he stands there' : 'and comes over for it'}`, async () => {
  const stage = new Stage(1);
  const bare = await Bare.on(stage);
  const { game } = stage;
  const stands = (): boolean => [...bare.troupe.all.get('sabri')!.person.things.lying()].some(([thing, at]) => thing === 'tea' && at[1] > 0.7);
  stage.begin();
  for (let i = 0; i < 4; i++) stage.do('pull the chain');
  while (game.state.jobs.length === 0) stage.pass(0.5);
  for (let i = 0; i < 400 && !stands(); i++) stage.pass(0.5);
  assert.ok(stands(), 'he has put it there');
  stage.pass(later);
  let gone = false;
  bare.onPose = () => { if (bare.rolling().length === 0) gone = !stands(); };
  bare.told.length = 0;
  game.dispatch({ type: 'job.hand', job: game.state.jobs[0]!.id, say: 'free' });
  for (let i = 0; i < 300 && bare.rolling().length === 0; i++) stage.pass(0.25);
  assert.ok(gone, 'it is in his hand when the car sets off');
  assert.ok(bare.told.some(({ who, what }) => who === 'sabri' && what === 'rap'), 'and he has rapped on it all the same');
});
