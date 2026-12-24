/** What the puppet film relies on: its pictures, poses on twos, wool that grows only on wool, a hand that puts things down. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { BOOK_WIDTH, Book, CRAFT_ROW } from '../../src/world/render/book.ts';
import { CRAFT_NAMES } from '../../src/world/render/craft.ts';
import { DAYLIGHT } from '../../src/world/render/daylight.ts';
import { Materials } from '../../src/world/render/materials.ts';
import { Models } from '../../src/world/render/model.ts';
import { parsePack } from '../../src/world/render/pack.ts';
import { QUALITY } from '../../src/world/render/quality.ts';
import { sharedUniforms } from '../../src/world/render/shared.ts';
import { CRAFTS } from '../../src/world/looks/crafts.ts';
import { fibres } from '../../src/world/looks/motion/fibres.ts';
import { Puppet } from '../../src/world/looks/motion/puppet.ts';
import { Reach } from '../../src/world/looks/motion/reach.ts';
import { MARKS_LAYER } from '../../src/world/looks/surface.ts';
import { Twos } from '../../src/world/looks/motion/twos.ts';

const file = (path: string) => readFileSync(new URL(`../../public/assets/${path}`, import.meta.url));
const book = new Book();
const models = new Models(new Materials(book, sharedUniforms(book), QUALITY.high), book);
const sabri = models.of(await parsePack(new Uint8Array(file('packs/sabri_first.wasm'))));

const { pictures } = JSON.parse(file('tex/craft/craft.json').toString()) as { pictures: Record<string, { mean: number }> };

test('the marks lie where the shader looks for them, and no picture is there for nothing', () => {
  assert.equal(Object.keys(pictures)[MARKS_LAYER], 'marks');
  const used = new Set(['marks', 'grime', ...Object.values(CRAFTS).map(({ picture }) => picture)]);
  assert.deepEqual(Object.keys(pictures).filter((name) => !used.has(name)), []);
});

test('all pictures together stay below 45 MB on the graphics card', () => {
  const { craft } = QUALITY.high;
  assert.ok((Object.keys(pictures).length * craft ** 2 * 4 * 4) / 3 / 2 ** 20 < 45);
});

test('a surface is on average the colour the palette says', () => {
  const lookedUp = new Book();
  lookedUp.setCrafts(CRAFTS, (picture) => ({ layer: 0, tile: 1, slope: 1, mean: (pictures[picture] as { mean: number }).mean }));
  CRAFT_NAMES.forEach((name, i) => {
    const row = (r: number) => [...lookedUp.data.subarray((r * BOOK_WIDTH + i) * 4, (r * BOOK_WIDTH + i) * 4 + 3)] as [number, number, number];
    const { mean } = pictures[CRAFTS[name].picture] as { mean: number };
    const [low, high] = [row(CRAFT_ROW + 1), row(CRAFT_ROW + 2)];
    const [r, g, b] = low.map((c, k) => c + ((high[k] as number) - c) * mean) as [number, number, number];
    assert.ok(Math.abs(r * 0.2126 + g * 0.7152 + b * 0.0722 - 1) < 1e-4, name);
  });
});

test('no lamp burns by day', () => {
  for (const hour of ['morning', 'noon'] as const) assert.equal(DAYLIGHT[hour].inside.tubes.strength + DAYLIGHT[hour].inside.fire.strength, 0, hour);
  for (const hour of ['evening', 'rain', 'fog', 'snow'] as const) assert.ok(DAYLIGHT[hour].inside.tubes.strength + DAYLIGHT[hour].inside.fire.strength > 0, hour);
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
