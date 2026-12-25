/**
 * Two slaps on the roof, whatever they are at: on the way out for a walk, out in the street, or behind their own car. They come
 * round to your side, and what you have to say isn't said to a hat.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MathUtils, Object3D, Vector3 } from 'three';
import { slice } from '../../src/content/days.ts';
import type { Plan } from '../../src/sim/index.ts';
import { TURNS } from '../../src/world/scenes/shop/visit/other.ts';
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
/** Seconds until they stand there, not only until they are near. Eight metres round the nose are that long for an old man who hurries, and somebody may stand in the way there with five glasses. */
const COMES = 16;

const l = await lab({ own: true });
l.begin(arrived(), 'bay_front', 0);
l.view.root.updateMatrixWorld(true);
const pointing = new Pointing({
  things: new Things(), room: { small: { find: () => new Object3D() } }, hands: { verbs: l.verbs, get on() { return { view: l.view }; } },
} as unknown as Shop, () => {});

/** Degrees. Whoever hears what you say about their car shows you their face for as long as the board lies there. */
const ASIDE = 40;
/** Metres that somebody's head moves who only stands there. */
const SWAYS = 0.15;
/** Seconds from two slaps to the board: both listen for so long. */
const LISTENS = 2.5;

/** What they are at, seconds after "leave it with me", and who it is: the beekeeper is the smallest, and the others are as they come. */
const MOMENTS = [
  ['still says goodbye', 0.5, [1, 3]], ['sets out', 3, [1, 1]], ['is in the gate', 6, [6, 1]], ['is long gone', 14, [1, 5]],
] as const;

async function called(seed: number, on: Plan, x: number, after: number | null): Promise<{ who: string; took: number; stays: boolean; off: number; does: string | undefined }> {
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
  /** Whoever hasn't come any farther in half a second stands there. */
  let was = new Vector3(Infinity, 0, 0);
  const walks = (): boolean => {
    const now = bare.troupe.face(who) ?? was;
    const far = Math.hypot(now.x - was.x, now.z - was.z);
    was = now;
    return !(far < SWAYS);
  };
  let took = 0;
  for (let far = apart(), on = walks(); took < 40 && (far || on || took < LISTENS); took += 0.5, far = apart(), on = walks()) stage.pass(0.5);
  stage.you({ type: 'you.tells', who, across: false });
  let [stays, off] = [true, 0];
  for (let i = 0; i < 16; i++) {
    stage.pass(0.5);
    stays &&= !apart();
    const at = bare.troupe.face(who)!;
    // It takes them a moment to turn round.
    if (i >= TURNS * 2) off = Math.max(off, MathUtils.radToDeg(bare.troupe.facing(who)!.setY(0).angleTo(new Vector3(bare.you.x - at.x, 0, bare.you.z - at.z))));
  }
  return { who, took, stays, off, does: bare.troupe.all.get(who)?.plays.now.asked?.does };
}

for (const [n, [side, x]] of ([['your', 1.21], ['the other', -1.21]] as const).entries()) {
  for (const [when, after, seeds] of MOMENTS) {
    test(`from ${side} side of the car, called when somebody ${when}`, async () => {
      const { who, took, stays, off, does } = await called(seeds[n]!, plan, x, after);
      assert.ok(took <= COMES, `${who} takes ${took} s, and does ${does}`);
      assert.ok(stays, `${who} doesn't stay there, and does ${does}`);
      assert.ok(off < ASIDE, `${who} is all ears, but turned away by ${off.toFixed(0)} degrees`);
    });
  }
  test(`from ${side} side of the car, called when the bride stands beside it`, async () => {
    const { who, took, stays, does } = await called(5, wedding('rain'), x, null);
    assert.equal(who, 'bride');
    assert.ok(took <= COMES, `she takes ${took} s, and does ${does}`);
    assert.ok(stays, `she doesn't stay there, and does ${does}`);
  });
}
