import { expect, test } from 'vitest';
import { walls } from '../../src/data/index';
import { createSight, isCovered } from '../../src/ui/remarks/sight';

const sight = createSight((room) => room === 'shop');
const shut = () => false;
const openings = walls.all.filter((wall) => wall.x[1] - wall.x[0] > wall.z[1] - wall.z[0]).flatMap((wall) => wall.openings.map((opening) => ({ ...opening, z: (wall.z[0] + wall.z[1]) / 2, middle: (opening.from + opening.to) / 2 })));

test('two people in the same room see each other', () => {
  expect(sight.sees({ x: 2, y: 1.6, z: -1.5 }, { x: 4, y: 1.5, z: -4 }, shut)).toBe(true);
});

test('through a pane, over its sill, but not through the wall beside it', () => {
  const pane = openings.find(({ kind, joins }) => kind === 'window' && joins.includes('shop') && joins.includes('street'));
  if (!pane) throw new Error('The shop has no window');
  const y = (pane.sill + pane.top) / 2;
  expect(sight.sees({ x: pane.middle, y, z: pane.z + 1.5 }, { x: pane.middle, y, z: pane.z - 1.5 }, shut)).toBe(true);
  expect(sight.sees({ x: pane.middle, y: 0.1, z: pane.z + 1.5 }, { x: pane.middle, y: 0.1, z: pane.z - 1.5 }, shut)).toBe(false);
  const wall = walls.all.find((each) => each.openings.some(({ id }) => id === pane.id));
  expect(sight.sees({ x: (wall?.x[0] ?? 0) + 0.05, y, z: pane.z + 1.5 }, { x: (wall?.x[0] ?? 0) + 0.05, y, z: pane.z - 1.5 }, shut)).toBe(false);
});

test('through the door to the street only while it stands open', () => {
  const door = openings.find(({ kind, joins }) => kind === 'door' && joins.includes('street'));
  if (!door) throw new Error('The shop has no door');
  const [eye, at] = [{ x: door.middle, y: 1.6, z: door.z + 1.5 }, { x: door.middle, y: 1.5, z: door.z - 1.5 }];
  expect(sight.sees(eye, at, shut)).toBe(false);
  expect(sight.sees(eye, at, (id) => id === door.id)).toBe(true);
});

test('somebody who stands before a face covers it, somebody shorter or beside it does not', () => {
  const [eye, at] = [{ x: 0, y: 1.6, z: 0 }, { x: 0, y: 1.5, z: -4 }];
  expect(isCovered(eye, at, { x: 0.1, z: -2, eye: 1.6 })).toBe(true);
  expect(isCovered(eye, at, { x: 0.1, z: -2, eye: 1.1 })).toBe(false);
  expect(isCovered(eye, at, { x: 0.4, z: -2, eye: 1.6 })).toBe(false);
  expect(isCovered(eye, at, { x: 0, z: -4.1, eye: 1.6 })).toBe(false);
  expect(isCovered(eye, at, { x: 0, z: 1, eye: 1.6 })).toBe(false);
});
