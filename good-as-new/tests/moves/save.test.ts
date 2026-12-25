/** Whoever loads a game finds everybody where they were, in the middle of what they were doing, and it goes on. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { Person, PersonNow } from '../../src/world/people/act.ts';
import { CLIPS } from '../../src/world/people/clips/index.ts';
import type { ClipName } from '../../src/world/people/clips/index.ts';
import { boneAt } from '../puppet/people.ts';
import { Corner, THREE, begins } from './cast.ts';

const BONES = ['head', 'chest', 'hips', 'hand_r', 'hand_l', 'foot_r', 'foot_l'] as const;
/** Centimetres. Which leg he stands on he decides anew, and a foot in the middle of a step is put down. */
const NEAR = 16;
const AROUND = 6;

type Picture = readonly (Vector3 | null)[];
/** Whoever walks may be anywhere in his step. */
const pictureOf = ({ puppet }: Person): Picture => BONES.map((bone) => (bone.startsWith('foot') && puppet.moves.drive > 0.15 ? null : boneAt(puppet, bone)));
/**
 * The bone that is farthest from where it was, and how far, in centimetres. Steps are not taken to
 * the pose again, so he may be half a second earlier or later than he would have been.
 */
function off(film: readonly Picture[], now: Picture): { cm: number; bone: string } {
  let best = { cm: Infinity, bone: '' };
  for (const was of film) {
    let most = { cm: 0, bone: '' };
    now.forEach((at, i) => {
      const before = was[i] ?? null;
      const cm = at === null || before === null ? 0 : at.distanceTo(before) * 100;
      if (cm > most.cm) most = { cm, bone: BONES[i] as string };
    });
    if (most.cm < best.cm) best = most;
  }
  return best;
}
/** The same shop with the same people, out of what a save file says. */
async function loaded(corner: Corner, name: string, person: Person): Promise<{ again: Corner; same: Person }> {
  const now = JSON.parse(JSON.stringify(person.save())) as PersonNow;
  const again = await Corner.open();
  again.opens(corner.door);
  const same = await again.comes(name);
  Object.assign(same.ears, person.ears);
  same.load(now);
  return { again, same };
}

for (const name of [...THREE, 'stranger:9']) {
  test(`a game saved in the middle of anything ${name} does goes on from there`, async () => {
    const wrong: string[] = [];
    for (const clip of (Object.keys(CLIPS) as ClipName[]).filter((c) => c !== 'talks')) {
      for (const seconds of [0.8, 2.2, 6]) {
        const corner = await Corner.open();
        const person = await corner.comes(name);
        begins(person, clip, corner);
        const film: Picture[] = [];
        for (let i = 0; i < seconds * 12; i++) {
          corner.pass();
          if (i > seconds * 12 - AROUND) film.push(pictureOf(person));
        }
        const heard = corner.heard.length;
        const { again, same } = await loaded(corner, name, person);
        assert.equal(again.heard.length, 0, `${clip}: loading a game is not to turn any keys`);
        if (person.doing.join() !== same.doing.join()) wrong.push(`${clip} after ${seconds} s: does ${same.doing.join()} instead of ${person.doing.join()}`);
        const over = person.doing.length === 0;
        let first: Picture = [];
        for (let i = 0; i < 40; i++) {
          corner.pass();
          again.pass();
          // What was just over may still have been on its way home.
          if (i <= (over ? AROUND * 6 : AROUND)) film.push(pictureOf(person));
          if (i === 0) first = pictureOf(same);
        }
        const { cm, bone } = off(film, first);
        if (cm > NEAR) wrong.push(`${clip} after ${seconds} s: ${bone} is ${cm.toFixed(0)} cm from where it was`);
        const later = person.puppet.position.distanceTo(same.puppet.position);
        if (later > 0.25) wrong.push(`${clip} after ${seconds} s: three seconds later he is ${(later * 100).toFixed(0)} cm away from where he would have been`);
        // Whoever pushes tells it with every step.
        const told = [corner.heard.slice(heard), again.heard].map((all) => all.filter(({ what }) => what !== 'pushes').map(({ what, much }) => `${what} ${much.toFixed(1)}`).join());
        if (told[0] !== told[1]) wrong.push(`${clip} after ${seconds} s: tells ${told[1]} instead of ${told[0]}`);
        person.dispose();
        same.dispose();
      }
    }
    assert.deepEqual(wrong, []);
  });
}

test('whoever was waiting goes on waiting, and remembers what he has just done', async () => {
  for (const name of THREE) {
    const corner = await Corner.open();
    const person = await corner.comes(name);
    if (name === 'sabri') person.placeSeated(person.around.seat?.('stool') as never);
    else person.place(new Vector3(1.35, 0, 3.2), 40);
    person.waits();
    for (let i = 0; i < 1500; i++) corner.pass();
    const { again, same } = await loaded(corner, name, person);
    assert.deepEqual(same.save().waits.had, person.save().waits.had);
    const did = new Set<string>();
    for (let i = 0; i < 720; i++) {
      again.pass();
      same.doing.forEach((clip) => did.add(clip));
    }
    assert.ok(did.size >= 2, `${name} does only ${[...did].join()} in the next minute`);
  }
});
