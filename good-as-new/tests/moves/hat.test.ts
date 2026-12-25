/** A hat in the hand, and hands that say how somebody feels. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ClipName, Person } from '../../src/world/people/act.ts';
import { boneAt } from '../puppet/people.ts';
import { Corner } from './cast.ts';

async function teacher(): Promise<{ corner: Corner; hayri: Person }> {
  const corner = await Corner.open();
  const hayri = await corner.comes('hayri');
  for (let i = 0; i < 20; i++) corner.pass();
  assert.equal(hayri.things.where('hat'), 'r', 'he comes with his hat in his hand');
  return { corner, hayri };
}

test('what needs both hands is done with the hat on, and afterwards he holds it again', async () => {
  for (const clip of ['notebook', 'laces', 'pays', 'crouches'] as const satisfies readonly ClipName[]) {
    const { corner, hayri } = await teacher();
    hayri.do(clip);
    let worn = 0;
    let [was, apart] = [hayri.things.round('hat')?.middle ?? null, 0];
    for (let i = 0; i < 600 && (hayri.doing.length > 0 || hayri.things.where('hat') === 'worn'); i++) {
      corner.pass();
      if (hayri.things.where('hat') === 'worn') worn++;
      // It doesn't jump from the hand to the head: it was right above it.
      const now = hayri.things.round('hat')?.middle ?? null;
      if (was !== null && now === null) apart = Math.max(apart, was.distanceTo(boneAt(hayri.puppet, 'head')));
      was = now;
    }
    assert.ok(worn > 20, `${clip}: he has had it on for ${worn} poses`);
    assert.ok(apart < 0.3, `${clip}: it was ${(apart * 100).toFixed(0)} cm from his head when he let go of it`);
    assert.equal(hayri.things.where('hat'), 'r', `${clip}: where is his hat?`);
  }
});

test('whoever is called away while he has it on takes it off as soon as he has a hand for it', async () => {
  const { corner, hayri } = await teacher();
  hayri.do('laces');
  for (let i = 0; i < 40; i++) corner.pass();
  assert.equal(hayri.things.where('hat'), 'worn');
  hayri.do('shrugs');
  for (let i = 0; i < 75; i++) corner.pass();
  assert.equal(hayri.things.where('hat'), 'r');
});

test('what one hand can do, the one without a hat does', async () => {
  for (const clip of ['points', 'nose', 'drinks', 'bow_tie', 'map', 'straightens'] as const satisfies readonly ClipName[]) {
    const { corner, hayri } = await teacher();
    const chest = () => boneAt(hayri.puppet, 'hand_r').sub(boneAt(hayri.puppet, 'hips'));
    const [before, left] = [chest(), boneAt(hayri.puppet, 'hand_l')];
    hayri.do(clip);
    let [goes, works] = [0, 0];
    for (let i = 0; i < 70; i++) {
      corner.pass();
      assert.equal(hayri.things.where('hat'), 'r', clip);
      goes = Math.max(goes, chest().distanceTo(before));
      works = Math.max(works, boneAt(hayri.puppet, 'hand_l').distanceTo(left));
    }
    assert.ok(goes < 0.16, `${clip}: the hat goes along, ${(goes * 100).toFixed(0)} cm`);
    assert.ok(works > 0.1, `${clip}: the free hand does nothing, only ${(works * 100).toFixed(0)} cm`);
  }
});

test('hands that live behind a back come out when he is furious or hurt', async () => {
  const corner = await Corner.open();
  const sabri = await corner.comes('sabri');
  // Metres that his hands are behind his hips; he looks to -z.
  const behind = () => {
    for (let i = 0; i < 40; i++) corner.pass();
    const back = sabri.puppet.worldToLocal(boneAt(sabri.puppet, 'hips')).z;
    return Math.min(...(['hand_r', 'hand_l'] as const).map((hand) => sabri.puppet.worldToLocal(boneAt(sabri.puppet, hand)).z - back));
  };
  assert.ok(behind() > 0.08, 'as always');
  for (const feeling of ['furious', 'hurt', 'tired'] as const) {
    sabri.feel(feeling);
    assert.ok(behind() < 0.06, `${feeling}: ${(behind() * 100).toFixed(0)} cm`);
  }
  sabri.feel('calm');
  assert.ok(behind() > 0.08, 'and back again');
});
