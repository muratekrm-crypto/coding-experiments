/** Sabri, Hayri and Fikret: what their packs have to have, and that each of them says a thing in his own way. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOOKS, wearing } from '../../src/content/people/looks.ts';
import type { Extra, LookName } from '../../src/content/people/looks.ts';
import type { Face, FaceNow } from '../../src/world/people/face.ts';
import type { PuppetOptions } from '../../src/world/people/puppet.ts';
import { oneMouth } from '../../src/world/people/one-mouth.ts';
import { mouldOf, packOf, person } from './people.ts';

const NAMES = Object.keys(LOOKS) as LookName[];
const CARRIED: Readonly<Record<LookName, readonly Extra[]>> = {
  sabri: ['chalk', 'chalk.held', 'tea'], hayri: ['hat.held', 'hat.worn', 'notebook', 'notebook.held', 'pencil.held'], fikret: ['jacket'], bride: ['bouquet', 'veil.held'], bride_father: ['hanky', 'hanky.held'],
};

/** Everything one can see of a face, without the small things it does by itself. */
const seen = ({ brows, knit, lids, under, cheeks, head }: FaceNow): number[] => [...brows, ...knit, ...lids.map((x) => x * 1.5), ...under, ...cheeks, ...head.map((x) => x / 14)];
const apart = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((x, i) => x - (b[i] as number)));

test('what they carry is in their packs, and comes and goes', async () => {
  for (const name of NAMES) {
    const nodes = new Set((await packOf(LOOKS[name].pack)).nodes.map((node) => node.name));
    for (const thing of CARRIED[name]) assert.ok(nodes.has(thing), `${name} has no ${thing}`);
  }
  assert.ok(!wearing()('hat.held') && wearing('hat.held')('hat.held') && wearing()('coat'));
});

test('dressed for any occasion they stay in the budget', async () => {
  for (const [name, on] of [['sabri', ['tea']], ['hayri', ['hat.held', 'notebook.held', 'pencil.held']], ['fikret', ['jacket']]] as const) {
    const puppet = await person({ ...LOOKS[name], wears: wearing(...on) } as PuppetOptions & { pack: string });
    assert.ok(puppet.triangles <= 22_500, `${name}: ${puppet.triangles} triangles`);
    puppet.dispose();
  }
});

test('truth, lie, doubt and attention look different on each of them, and the same feeling different on all three', async () => {
  const faces: Record<string, Record<string, number[]>> = {};
  for (const name of NAMES) {
    const puppet = await person(LOOKS[name] as PuppetOptions & { pack: string });
    faces[name] = {};
    for (const feeling of ['calm', 'listening', 'doubting', 'trusting', 'seeing', 'hurt'] as const) {
      puppet.feel(feeling, 4);
      for (let i = 0; i < 18; i++) puppet.pass(1 / 12);
      faces[name][feeling] = seen((puppet.face as Face).now);
    }
    puppet.dispose();
    const all = Object.entries(faces[name]);
    for (const [i, [one, a]] of all.entries()) for (const [other, b] of all.slice(i + 1)) assert.ok(apart(a, b) > 0.55, `${name}: ${one} and ${other} are ${apart(a, b).toFixed(2)} apart`);
  }
  for (const feeling of ['listening', 'trusting', 'seeing']) {
    for (const [a, b] of [['sabri', 'hayri'], ['sabri', 'fikret'], ['hayri', 'fikret']] as const) {
      assert.ok(apart(faces[a]?.[feeling] ?? [], faces[b]?.[feeling] ?? []) > 0.6, `${feeling}: ${a} and ${b} have the same face`);
    }
  }
});

test('the smile of Hayri arrives after his eyes, and the ears of Sabri before his', async () => {
  const hayri = await person(LOOKS.hayri as PuppetOptions & { pack: string });
  for (let i = 0; i < 20; i++) hayri.pass(1 / 12);
  hayri.feel('trusting');
  for (let i = 0; i < 6; i++) hayri.pass(1 / 12);
  assert.notEqual(hayri.face.now.mouth, 'smile');
  assert.ok(hayri.face.now.under[0] > 0.4, 'the eyes are there');
  for (let i = 0; i < 10; i++) hayri.pass(1 / 12);
  assert.equal(hayri.face.now.mouth, 'smile');

  const sabri = await person(LOOKS.sabri as PuppetOptions & { pack: string });
  for (let i = 0; i < 40; i++) sabri.pass(1 / 12);
  const before = sabri.rig.joint('ear_r').turn.clone();
  sabri.feel('listening');
  for (let i = 0; i < 4; i++) sabri.pass(1 / 12);
  assert.ok(before.angleTo(sabri.rig.joint('ear_r').turn) * (180 / Math.PI) > 6, 'ears are pricked');
  hayri.dispose();
  sabri.dispose();
});

test('on his stool Sabri has one mouth at a time, however much of a pose there is', async () => {
  const model = (await mouldOf('sabri_sits')).make({});
  model.pose('calm');
  oneMouth(model);
  const turned = (kind: string): number => {
    const { w } = model.find(`bone:mouth_${kind}`).quaternion;
    return 2 * Math.acos(Math.min(1, Math.abs(w))) * (180 / Math.PI);
  };
  for (const [much, kind] of [[0, 'closed'], [0.2, 'closed'], [0.35, 'open'], [0.8, 'open'], [0.2, 'closed']] as const) {
    model.pose('speaking', much);
    model.updateMatrixWorld();
    const [closed, open] = [turned('closed'), turned('open')];
    // The shut one was made in its place, the others were made turned away.
    assert.ok(kind === 'closed' ? closed < 1 && open < 1 : closed > 90 && open > 90, `speaking ${much}: ${closed.toFixed(0)}°, ${open.toFixed(0)}°`);
  }
});
