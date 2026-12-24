/** What the puppet film relies on: its pictures, poses on twos, wool that grows only on wool, a hand that puts things down. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { Book } from '../../src/world/render/book.ts';
import { Materials } from '../../src/world/render/materials.ts';
import { Models } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { QUALITY } from '../../src/world/render/quality.ts';
import { sharedUniforms } from '../../src/world/render/shared.ts';
import { CRAFTS } from '../../src/world/looks/a/crafts.ts';
import { fibres } from '../../src/world/looks/a/fibres.ts';
import { Puppet } from '../../src/world/looks/a/puppet.ts';
import { Reach } from '../../src/world/looks/a/reach.ts';
import { MARKS_LAYER } from '../../src/world/looks/a/surface.ts';
import { Twos } from '../../src/world/looks/a/twos.ts';

const file = (path: string) => readFileSync(new URL(`../../public/assets/${path}`, import.meta.url));
const book = new Book();
const models = new Models(new Materials(book, sharedUniforms(book), QUALITY.high), book);
const sabri = models.of(await parsePack(new Uint8Array(file('packs/sabri_first.wasm'))));

test('every craft has its picture, and the marks lie where the shader looks for them', () => {
  const { pictures } = JSON.parse(file('looks/a/craft/craft.json').toString()) as { pictures: Record<string, unknown> };
  assert.equal(Object.keys(pictures)[MARKS_LAYER], 'marks');
  for (const [craft, { picture }] of Object.entries(CRAFTS)) assert.ok(picture in pictures, `${craft} wants the picture ${picture}`);
});

test('there are twelve poses in a second, whatever the display does', () => {
  for (const rate of [24, 60, 144]) {
    const twos = new Twos();
    let poses = 0;
    for (let i = 0; i < rate * 10; i++) twos.pass(1 / rate, () => { poses++; });
    assert.ok(Math.abs(poses - 120) <= 1, `${poses} at ${rate} pictures a second`);
  }
});

test('loose hair grows on wool and not on clay', () => {
  const { pack } = sabri;
  const grown = (name: string) => fibres(sabri.geometry(pack.nodes.find((node) => node.name === name)!.mesh!));
  const cap = grown('cap');
  assert.ok(cap !== null && cap.index!.count / 3 > 500);
  assert.ok(cap.hasAttribute('skinIndex'));
  assert.equal(grown('hand.r'), null);
});

test('a puppet puts its glass down where it should, lets go, and has it back as before', () => {
  const model = sabri.make();
  model.position.set(1.9, 0, 0.6);
  const puppet = new Puppet(model, { breath: 1e9 });
  const arm = puppet.arm = new Reach(model, 'r', 'tea');
  const tea = model.find('tea');
  const at = () => { model.updateWorldMatrix(true, true); return tea.getWorldPosition(new Vector3()); };
  const second = () => { for (let i = 0; i < 12; i++) puppet.pass(1 / 12); };
  const before = at();
  arm.goal.copy(before).add(new Vector3(0.1, -0.05, 0.12));
  puppet.cue({ pose: 'reach', to: 1, over: 8 });
  second();
  assert.ok(at().distanceTo(arm.goal) < 0.005, `${at().distanceTo(arm.goal)} m off`);
  arm.release();
  puppet.cue({ pose: 'reach', to: 0, over: 8 });
  second();
  assert.ok(at().distanceTo(arm.goal) < 0.005, 'the glass followed the hand');
  arm.take();
  assert.ok(at().distanceTo(before) < 0.005, 'the glass is not back in the hand');
});
