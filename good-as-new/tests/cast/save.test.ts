/** Saved in the middle of twenty moments: the same picture, and the same sentence. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SIDES } from '../../src/world/people/puppet-rig.ts';
import { plays, TEMPERS } from '../../tools/story/players.ts';
import { Stage } from '../../tools/story/stage.ts';
import { boneAt } from '../puppet/people.ts';
import { Bare, POSE } from './bare.ts';

const MOMENTS = 20;
/** Seconds between two of them. It doesn't go into anything else that comes round. */
const APART = 61.7;
const BONES = ['head', 'chest', 'hips', 'hand_r', 'hand_l'];
/**
 * Metres. Which leg he stands on he decides anew, steps are taken again, and a hand that was on its way home is
 * home: so he may be where he was a moment before or after. See tests/moves/save.test.ts.
 */
const NEAR = 0.12;
const HANDS = 0.25;
/** Half a step, for whoever is on his way. */
const STEPS = 0.4;
const [BEFORE, AFTER] = [6, 14];

interface Seen {
  readonly at: Readonly<Record<string, readonly Vector3[]>>;
  readonly does: Readonly<Record<string, string>>;
  readonly says: string | null;
}

/** What one would see of them, and what is being said. Whoever drives sits still in a car that doesn't. */
function seen(bare: Bare): Seen {
  const { troupe, stage } = bare;
  const place = new Vector3();
  const all = [...troupe.all];
  const { now } = stage.director.story.mouth;
  return {
    at: Object.fromEntries(all.map(([who, { person: { puppet }, plays: { now: { rides } } }]) => {
      const car = rides ? bare.car(who) : null;
      if (car === null) place.set(0, 0, 0);
      else place.setFromMatrixPosition(car.at);
      return [who, BONES.map((bone) => boneAt(puppet, bone).sub(place))];
    })),
    does: Object.fromEntries(all.map(([who, { person, plays: { now: { stage: doing, rides } } }]) => [who, `${doing} ${person.doing.filter((clip) => clip !== 'goes').join()} ${SIDES.map((side) => person.things.in(side))} ${rides}`])),
    says: now === null ? null : `${now.who}: ${now.bubbles.join(' / ')} ${troupe.all.get(now.who)?.plays.now.says?.bubble}`,
  };
}

/** Whoever isn't where he was, nor where he was about to be. */
const elsewhere = (film: readonly Seen[], now: Seen): string[] => Object.entries(now.at).flatMap(([who, bones]) => {
  const may = (i: number): number => (now.does[who]!.startsWith('goes') ? STEPS : BONES[i]!.startsWith('hand') ? HANDS : NEAR);
  /** One is as far off as he may be. */
  const off = Math.min(...film.map(({ at }) => Math.max(...bones.map((bone, i) => bone.distanceTo(at[who]?.[i] ?? NOWHERE) / may(i)))));
  return off > 1 ? [`${who} (${now.does[who]}) is ${off.toFixed(1)} times as far from where he was as he may be`] : [];
});
const NOWHERE = new Vector3(0, 99, 0);

test('it can be saved in the middle of anything, and goes on from the same pose', async () => {
  const stage = new Stage(7);
  const bare = await Bare.on(stage);
  const kept: { at: number; game: string; bare: ReturnType<Bare['save']>; was: Seen; film: Seen[] }[] = [];
  /** The last few poses. */
  let last: Seen[] = [];
  bare.onPose = () => {
    const { now } = stage.director.story;
    const pose = seen(bare);
    last = [...last, pose].slice(-BEFORE);
    const film = kept.at(-1)?.film;
    if (film !== undefined && film.length < BEFORE + AFTER) film.push(pose);
    if (kept.length < MOMENTS && now > (kept.length + 1) * APART) kept.push({ at: now, game: stage.save(), bare: bare.save(), was: pose, film: [...last] });
  };
  plays(TEMPERS.honest, 7, () => {}, stage);
  assert.equal(kept.length, MOMENTS);
  const wrong: string[] = [];
  const busy = new Set<string>();
  for (const { at, game, bare: before, was, film } of kept) {
    const again = await Bare.on(Stage.load(game));
    again.load(before);
    const now = seen(again);
    const when = `at ${at.toFixed(0)} s`;
    for (const [who, does] of Object.entries(was.does)) if (!film.some((one) => one.does[who] === now.does[who])) wrong.push(`${when} ${who} does "${now.does[who]}" instead of "${does}"`);
    if (now.says !== was.says) wrong.push(`${when} one hears ${now.says} instead of ${was.says}`);
    for (const one of elsewhere(film, now)) wrong.push(`${when} ${one}`);
    for (const doing of Object.values(was.does)) busy.add(doing);
    // Nobody is left behind in the middle of a step.
    for (let i = 0; i < 24; i++) again.troupe.pass(POSE, again.stage.director);
  }
  assert.deepEqual(wrong, []);
  assert.ok(busy.size > 10, `they were only doing ${[...busy].join(' | ')}`);
});

test('whoever pushes a car goes on pushing it, with his hands on it', async () => {
  const stage = new Stage(7);
  const bare = await Bare.on(stage);
  /** Metres from the tail of the car to whoever pushes it. */
  const behind = (shop: Bare): number | null => {
    const one = [...shop.troupe.all.values()].find(({ person }) => person.doing.includes('pushes'));
    const tail = shop.where('car.tail');
    return one === undefined || tail === null ? null : one.person.puppet.position.distanceTo(tail.setY(0));
  };
  const kept: { game: string; bare: ReturnType<Bare['save']> }[] = [];
  let was = Infinity;
  bare.onPose = () => {
    const { z } = bare.where('car.tail') ?? { z: NaN };
    // Close together while it is just beginning to roll: he is somewhere else in it each time when all of it is done again.
    if (behind(bare) === null || z > was - 0.02 * (kept.length + 1) || kept.length === 12) return;
    if (was < Infinity) kept.push({ game: stage.save(), bare: bare.save() });
    was = z;
  };
  plays(TEMPERS.honest, 7, () => {}, stage);
  assert.equal(kept.length, 12, 'somebody pushes a car');
  for (const { game, bare: before } of kept) {
    const again = await Bare.on(Stage.load(game));
    again.load(before);
    const far: number[] = [];
    again.onPose = () => far.push(behind(again) ?? 0);
    for (let i = 0; i < 8; i++) again.stage.onBeat();
    assert.ok(Math.max(...far) < 1.15, `metres behind it: ${far.map((one) => one.toFixed(2)).join(' ')}`);
  }
});
