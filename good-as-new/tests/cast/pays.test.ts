/** From the moment you step up to somebody with their car until there is money for it, they have eyes for you and for nothing else. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Stage } from '../../tools/story/stage.ts';
import { Bare } from './bare.ts';

/** Metres between two who shake hands, or at most a step more. */
const TOGETHER = 1.6;

test('whoever pays does it before your eyes, and goes to the wheel after that', async () => {
  const stage = new Stage(1);
  const bare = await Bare.on(stage);
  const { game } = stage;
  stage.begin();
  for (let i = 0; i < 4; i++) stage.do('pull the chain');
  while (game.state.jobs.length === 0) stage.pass(0.5);
  stage.pass(20);
  const [job] = game.state.jobs;
  const { id } = job!;
  // Beside the door, where one slaps the roof.
  bare.stays = [1.21, 0.35];
  game.dispatch({ type: 'job.claim', job: id, slot: 'belt', action: 'adjust', price: 40 });
  stage.pass(6);
  game.dispatch({ type: 'job.shake', job: id, move: 'clap', on: 'theirs' });
  stage.pass(8);
  stage.do('rub soap on the belt');
  stage.do('start the engine');
  stage.you({ type: 'you.tells', who: 'hayri', across: true });
  stage.pass(8);
  stage.you({ type: 'you.tells', who: 'hayri', across: false });
  stage.pass(3);
  const { plays, person: { things } } = bare.troupe.all.get('hayri')!;
  const looks = new Set<string | null>();
  let fell = false;
  const beside = (when: string): void => {
    const { x, z } = plays.at;
    const far = Math.hypot(x - bare.you.x, z - bare.you.z);
    assert.ok(far < TOGETHER, `${when} he is ${far.toFixed(1)} m away and does ${plays.now.asked?.does}`);
    looks.add(plays.now.asked?.looks ?? null);
  };
  beside('while you say it');
  game.dispatch({ type: 'job.hand', job: id, say: 'new' });
  assert.equal(job!.stage, 'done', 'he believes it');
  for (let i = 0; i < 120 && plays.now.asked?.at !== 'seat'; i++) {
    beside('and until he has paid');
    fell ||= things.where('notes') === 'left';
    stage.pass(0.25);
  }
  assert.equal(plays.now.asked?.at, 'seat');
  assert.ok(fell, 'the first money of the day falls to the floor');
  assert.ok(!looks.has('engine') && !looks.has('car'), `and he has looked at ${[...looks].join(', ')}`);
});
