/** Round things, round an open door, and politely round each other. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { Person } from '../../src/world/people/act.ts';
import { MARKS } from '../../src/content/places/shop.ts';
import { Ways } from '../../src/world/people/walk.ts';
import { Corner } from './cast.ts';

const mark = (name: keyof typeof MARKS): Vector3 => new Vector3(...MARKS[name].at);
const apart = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Lets everybody walk until `done`, and says how near the middle of anybody came to a thing and to anybody else. */
function walked(corner: Corner, most: number, done: () => boolean): { poses: number; close: number; tight: string[] } {
  const people = [...corner.people.values()];
  const seen = { poses: 0, close: Infinity, tight: [] as string[] };
  for (; seen.poses < most && !done(); seen.poses++) {
    corner.pass();
    people.forEach((person, i) => {
      const { position, moves } = person.puppet;
      if (!moves.sits && moves.drive > 0.3 && !corner.ways.fits(position.x, position.z, 0.17)) seen.tight.push(`${person.name} at ${position.x.toFixed(2)}, ${position.z.toFixed(2)}`);
      for (const other of people.slice(i + 1)) seen.close = Math.min(seen.close, apart(position, other.puppet.position));
      if (corner.solidYou) seen.close = Math.min(seen.close, apart(position, corner.you));
    });
  }
  return seen;
}
const there = (person: Person, at: Vector3) => () => apart(person.puppet.position, at) < 0.12 && person.still;

test('every place of the shop can be reached from the door, and nobody walks through a thing', async () => {
  const corner = await Corner.open();
  const person = await corner.comes('fikret');
  person.place(mark('owner.door'), 0);
  const goals: Vector3[] = [mark('owner.wing'), mark('sabri.wing'), new Vector3(1.4, 0, -6.2), mark('owner.pay'), mark('owner.wait')];
  for (const goal of goals) {
    person.do('goes', { at: [goal.x, 0, goal.z] });
    const { poses, tight } = walked(corner, 700, there(person, goal));
    assert.ok(poses < 700, `he never reached ${goal.x}, ${goal.z}, but stands at ${person.puppet.position.toArray().join(' ')}`);
    assert.deepEqual(tight, []);
  }
});

test('an open door is walked round, and forgotten when it is shut', () => {
  const ways = new Ways({ solids: [], ground: [] });
  const [from, to] = [new Vector3(0, 0, 1.5), new Vector3(0, 0, -1.5)];
  assert.equal(ways.way('he', from, to).length, 1, 'nothing is in the way: straight on');
  ways.block('door', { kind: 'wall', a: [-0.1, 0], b: [1.2, 0] });
  const round = ways.way('he', from, to);
  assert.ok(round.length > 1 && Math.min(...round.map(({ x }) => x)) < -0.3, 'round the end that is nearer');
  ways.block('door', null);
  assert.equal(ways.way('he', from, to).length, 1);
});

test('where there is no way he goes as far as he can and stops', () => {
  const ways = new Ways({ solids: [{ kind: 'box', at: [0, -3], size: [2, 2] }], ground: [] });
  const way = ways.way('he', new Vector3(0, 0, 0), new Vector3(0, 0, -3));
  assert.ok(way.every(({ x, z }) => Number.isFinite(x + z)));
});

test('two who meet in the narrow place beside the car both arrive, and never touch', async () => {
  const corner = await Corner.open();
  const [hayri, fikret] = [await corner.comes('hayri'), await corner.comes('fikret')];
  const [north, south] = [new Vector3(-1.4, 0, -2.6), new Vector3(-1.4, 0, 3.0)];
  hayri.place(south.clone(), 0);
  fikret.place(north.clone(), 180);
  hayri.do('goes', { at: [north.x, 0, north.z] });
  fikret.do('goes', { at: [south.x, 0, south.z] });
  const { poses, close, tight } = walked(corner, 900, () => there(hayri, north)() && there(fikret, south)());
  assert.ok(poses < 900, `hayri is at ${hayri.puppet.position.toArray().map((x) => x.toFixed(2)).join(' ')}, fikret at ${fikret.puppet.position.toArray().map((x) => x.toFixed(2)).join(' ')}`);
  assert.ok(close > 0.36, `they came as near as ${close.toFixed(2)} m`);
  assert.deepEqual(tight, []);
});

test('he stops for you, lets you go first, and goes on when you have gone', async () => {
  const corner = await Corner.open();
  const hayri = await corner.comes('hayri');
  corner.solidYou = true;
  corner.you.set(1.35, 1.6, 2.0);
  const goal = new Vector3(1.3, 0, -1.6);
  hayri.place(new Vector3(1.35, 0, 4.4), 0);
  hayri.do('goes', { at: [goal.x, 0, goal.z] });
  const first = walked(corner, 80, () => false);
  assert.ok(first.close > 0.5, `he came as near as ${first.close.toFixed(2)} m to you`);
  assert.ok(apart(hayri.puppet.position, corner.you) < 2, 'and waits beside the way, not at the door');
  corner.you.set(-1.5, 1.6, -2.4);
  const { poses } = walked(corner, 400, there(hayri, goal));
  assert.ok(poses < 400, 'he goes on');
});

test('whoever waits steps aside when you walk into him', async () => {
  const corner = await Corner.open();
  const hayri = await corner.comes('hayri');
  corner.solidYou = true;
  hayri.place(new Vector3(-1.5, 0, 1.0), 0);
  hayri.waits();
  corner.you.set(-1.5, 1.6, -3);
  for (let i = 0; i < 40; i++) corner.pass();
  const before = hayri.puppet.position.clone();
  corner.you.set(before.x, 1.6, before.z - 0.4);
  for (let i = 0; i < 40; i++) corner.pass();
  assert.ok(apart(hayri.puppet.position, corner.you) > 0.5, `he is ${apart(hayri.puppet.position, corner.you).toFixed(2)} m from you`);
});
