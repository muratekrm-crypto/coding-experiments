import test from 'node:test';
import assert from 'node:assert/strict';
import { Computer } from '../../src/app/computer.ts';

const drawer = (inside: Record<string, unknown> = {}) => ({
  read: (name: string) => inside[name],
  write(name: string, value: unknown) {
    inside[name] = JSON.parse(JSON.stringify(value));
    return true;
  },
});

test('nobody is taken at their first word: the second start tries the fine picture once more', () => {
  const kept = drawer();
  const first = new Computer(kept, 'a');
  assert.equal(first.quality, 'high');
  first.simpler('medium');
  const second = new Computer(kept, 'a');
  assert.equal(second.quality, 'high');
  second.simpler('medium');
  assert.equal(new Computer(kept, 'a').quality, 'medium');
  assert.equal(new Computer(kept, 'b').quality, 'high', 'another version draws other things');
});

test('what turns out differently begins to count from one', () => {
  const kept = drawer();
  new Computer(kept, 'a').simpler('medium');
  new Computer(kept, 'a').simpler('low');
  assert.equal(new Computer(kept, 'a').quality, 'high');
  new Computer(kept, 'a').simpler('low');
  assert.equal(new Computer(kept, 'a').quality, 'low');
});

test('a start that goes down two steps remembers the lower one', () => {
  const kept = drawer();
  for (let day = 0; day < 2; day++) {
    const computer = new Computer(kept, 'a');
    assert.equal(computer.quality, 'high');
    computer.simpler('medium');
    computer.simpler('low');
  }
  assert.equal(new Computer(kept, 'a').quality, 'low');
});

test('what it is sure of holds until it is sure of something else', () => {
  const kept = drawer();
  new Computer(kept, 'a').simpler('medium');
  new Computer(kept, 'a').simpler('medium');
  const third = new Computer(kept, 'a');
  third.simpler('low');
  assert.equal(new Computer(kept, 'a').quality, 'medium');
  new Computer(kept, 'a').simpler('low');
  assert.equal(new Computer(kept, 'a').quality, 'low');
});

test('where simpler pictures are no use, they are tried on two days and never again', () => {
  const kept = drawer();
  for (let day = 0; day < 2; day++) {
    const computer = new Computer(kept, 'a');
    assert.equal(computer.vain, false);
    computer.simpler('medium');
    computer.noUse();
  }
  const third = new Computer(kept, 'a');
  assert.deepEqual([third.quality, third.vain], ['high', true]);
});

test('whatever lies in the drawer, there is a picture to begin with', () => {
  for (const computer of [undefined, null, 7, 'high', [], {}, { build: 'a' }, { build: 'a', simpler: 'ultra', times: 9 }, { build: 'a', simpler: 'low', times: 'x' }]) {
    const { quality, vain } = new Computer(drawer({ computer }), 'a');
    assert.deepEqual([quality, vain], ['high', false], JSON.stringify(computer));
  }
});

test('the display is told by its own beat, not by how busy the page is', () => {
  const computer = new Computer(drawer(), 'a');
  for (let i = 0; i < 20; i++) computer.beat(1 / 60);
  assert.equal(computer.every, 0, 'too few to say');
  for (let i = 0; i < 60; i++) computer.beat(i % 3 === 0 ? 1 / 60 : 0.1);
  assert.ok(Math.abs(computer.every - 1 / 60) < 1e-6);
  const saving = new Computer(drawer(), 'a');
  for (let i = 0; i < 90; i++) saving.beat(i % 4 === 0 ? 0.1 : 1 / 30);
  assert.ok(Math.abs(saving.every - 1 / 30) < 1e-6);
  const slow = new Computer(drawer(), 'a');
  for (let i = 0; i < 90; i++) slow.beat(0.05 + i / 1000);
  assert.equal(slow.every, 0, 'that is no display, that is a slow computer');
});
