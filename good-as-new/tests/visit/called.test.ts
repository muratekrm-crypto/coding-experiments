/**
 * Two slaps on the roof, whatever they are at: on the way out for a walk, out in the street, or behind their own car. They come
 * round to your side, and what you have to say isn't said to a hat.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Object3D } from 'three';
import { slice } from '../../src/content/days.ts';
import type { Plan } from '../../src/sim/index.ts';
import { Pointing } from '../../src/world/scenes/shop/visit/pointing.ts';
import type { Shop } from '../../src/world/scenes/shop.ts';
import { Things } from '../../src/world/shop/things.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare } from '../cast/bare.ts';
import { wedding } from '../story/cars.ts';
import { arrived, lab } from '../verbs/lab.ts';

/** The second Monday, without the first one. */
const plan: Plan = { ...slice, days: [{ on: 1, room: 0, scenes: [], visits: [] }, slice.days[1]!] };
/** Metres. Money goes from hand to hand. */
const NEAR = 2.2;
/** Seconds. Eight metres round the nose are eleven for an old man who hurries, and somebody may stand in the way there with five glasses. After 21 one would say it to a hat. */
const COMES = 14;

const l = await lab({ own: true });
l.begin(arrived(), 'bay_front', 0);
l.view.root.updateMatrixWorld(true);
const pointing = new Pointing({
  things: new Things(), room: { small: { find: () => new Object3D() } }, hands: { verbs: l.verbs, get on() { return { view: l.view }; } },
} as unknown as Shop, () => {});

/** Seconds from two slaps to the board: both listen for so long. */
const LISTENS = 2.5;

/** What they are at, seconds after "leave it with me", and who it is: the beekeeper is the smallest, and the others are as they come. */
const MOMENTS = [
  ['still says goodbye', 0.5, [1, 3]], ['sets out', 3, [1, 1]], ['is in the gate', 6, [6, 1]], ['is long gone', 14, [1, 5]],
] as const;

async function called(seed: number, on: Plan, x: number, after: number | null): Promise<{ who: string; took: number; stays: boolean; does: string | undefined }> {
  const stage = new Stage(seed, undefined, on);
  const bare = await Bare.on(stage);
  const { game } = stage;
  stage.begin();
  for (let i = 0; game.state.days.number < 2; i++) stage.do(i < 3 || i % 2 === 0 ? 'pull the chain' : 'wait');
  while (!game.state.jobs.some((one) => one.stage === 'talk')) stage.pass(1);
  stage.pass(12);
  const { id, who } = game.state.jobs.at(-1)!;
  bare.stays = [x, 0.35];
  bare.ahead.set(-Math.sign(x), 0, 0);
  if (after !== null) {
    game.dispatch({ type: 'job.claim', job: id, slot: null, action: 'later', price: 0 });
    stage.pass(after);
    if (!game.state.jobs.at(-1)!.near.includes(who)) game.dispatch({ type: 'job.near', job: id, who, here: true });
  } else stage.pass(4);
  let asked = false;
  /** Whether one would talk to a hat, or through half the shop. Whoever is asked once is asked. */
  const apart = (): boolean => {
    const face = bare.troupe.face(who);
    if (face === null) return true;
    const far = Math.hypot(face.x - bare.you.x, face.z - bare.you.z) > NEAR || pointing.hides(bare.you, face);
    if (far && !asked) stage.you({ type: 'you.tells', who, across: true });
    asked ||= far;
    return far;
  };
  let took = 0;
  for (let far = apart(); took < 40 && (far || took < LISTENS); took += 0.5, far = apart()) stage.pass(0.5);
  stage.you({ type: 'you.tells', who, across: false });
  let stays = true;
  for (let i = 0; i < 8; i++) {
    stage.pass(0.5);
    stays &&= !apart();
  }
  return { who, took, stays, does: bare.troupe.all.get(who)?.plays.now.asked?.does };
}

for (const [n, [side, x]] of ([['your', 1.21], ['the other', -1.21]] as const).entries()) {
  for (const [when, after, seeds] of MOMENTS) {
    test(`from ${side} side of the car, called when somebody ${when}`, async () => {
      const { who, took, stays, does } = await called(seeds[n]!, plan, x, after);
      assert.ok(took <= COMES, `${who} takes ${took} s, and does ${does}`);
      assert.ok(stays, `${who} doesn't stay there, and does ${does}`);
    });
  }
  test(`from ${side} side of the car, called when the bride stands beside it`, async () => {
    const { who, took, stays, does } = await called(5, wedding('rain'), x, null);
    assert.equal(who, 'bride');
    assert.ok(took <= COMES, `she takes ${took} s, and does ${does}`);
    assert.ok(stays, `she doesn't stay there, and does ${does}`);
  });
}
