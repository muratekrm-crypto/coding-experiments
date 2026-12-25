/** A dress is cloth: it hangs, it is held up, it is got into a car, and nobody's knees come through it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import type { ClipName, Person } from '../../src/world/people/act.ts';
import { dressed } from '../../src/content/people/looks.ts';
import type { Puppet } from '../../src/world/people/puppet.ts';
import { boneAt } from '../puppet/people.ts';
import { Corner, begins } from './cast.ts';

const [COLUMNS, ROWS] = [14, 4];
const ring = (puppet: Puppet, row: number): Vector3[] => Array.from({ length: COLUMNS }, (_, c) => boneAt(puppet, `skirt_${c}_${row}`));
const hem = (puppet: Puppet): Vector3[] => ring(puppet, ROWS);
const mean = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0) / all.length;

async function bride(): Promise<{ corner: Corner; her: Person }> {
  const corner = await Corner.open();
  const her = await corner.comes('bride');
  for (let i = 0; i < 30; i++) corner.pass();
  return { corner, her };
}

/** Seen from above: is it inside of the skirt at its own height? */
function inside(puppet: Puppet, at: Vector3): boolean {
  const around: [number, number][] = [];
  for (let c = 0; c < COLUMNS; c++) {
    const column = Array.from({ length: ROWS }, (_, r) => boneAt(puppet, `skirt_${c}_${r + 1}`));
    const below = column.findIndex(({ y }) => y < at.y);
    // It ends higher up than that: then there is nothing it could come through.
    if (below < 0) return true;
    const [high, low] = [column[Math.max(0, below - 1)] as Vector3, column[below] as Vector3];
    const k = high.y === low.y ? 0 : (high.y - at.y) / (high.y - low.y);
    around.push([high.x + (low.x - high.x) * k, high.z + (low.z - high.z) * k]);
  }
  let within = false;
  for (let i = 0, j = COLUMNS - 1; i < COLUMNS; j = i++) {
    const [[x1, z1], [x2, z2]] = [around[i] as [number, number], around[j] as [number, number]];
    if (z1 > at.z !== z2 > at.z && at.x < ((x2 - x1) * (at.z - z1)) / (z2 - z1) + x1) within = !within;
  }
  return within;
}

test('it moves with every step and a little later than she does, and hangs still when she stands', async () => {
  const { corner, her } = await bride();
  const { puppet } = her;
  const swings: number[] = [];
  her.do('goes', { at: [0, 0, -3] });
  let out = 0;
  for (let i = 0; i < 60; i++) {
    corner.pass();
    const knots = hem(puppet);
    swings.push(mean(knots.map(({ z }) => z)) - boneAt(puppet, 'hips').z);
    for (const { y } of knots) assert.ok(y > 0.005 && y < 0.3, `a piece of the hem is ${(y * 100).toFixed(0)} cm above the floor`);
    for (const joint of ['shin_r', 'shin_l']) if (!inside(puppet, boneAt(puppet, joint))) out++;
  }
  assert.ok(Math.max(...swings) - Math.min(...swings) > 0.06, 'it doesn\'t swing');
  assert.ok(out <= 2, `a knee was outside ${out} times`);
  for (let i = 0; i < 40; i++) corner.pass();
  const before = hem(puppet);
  corner.pass();
  const most = Math.max(...hem(puppet).map((at, c) => at.distanceTo(before[c] as Vector3)));
  assert.ok(most < 0.008, `and still moves ${(most * 1000).toFixed(0)} mm in a pose`);
});

test('held up in both hands it is off the floor, and it is where her fists are', async () => {
  const { corner, her } = await bride();
  const { puppet } = her;
  const lies = Math.min(...hem(puppet).map(({ y }) => y));
  her.do('holds_dress');
  for (let i = 0; i < 40; i++) corner.pass();
  const skirt = puppet.drapes.get('skirt');
  for (const side of ['r', 'l'] as const) {
    assert.equal(skirt?.holds(side), 1);
    const hand = boneAt(puppet, `hand_${side}`);
    const nearest = Math.min(...[1, 2, 3].flatMap((row) => ring(puppet, row).map((at) => at.distanceTo(hand))));
    assert.ok(nearest < 0.14, `the cloth is ${(nearest * 100).toFixed(0)} cm from her fist`);
  }
  const front = hem(puppet).filter(({ z }) => z < puppet.moves.root.z);
  assert.ok(Math.max(...front.map(({ y }) => y)) > lies + 0.25, 'nobody can see her shoes');
});

test('whatever she is called away to, nothing stays pinned to a hand', async () => {
  for (const clip of ['holds_dress', 'steps_over', 'gets_in'] as const satisfies readonly ClipName[]) {
    const corner = await Corner.open();
    const her = await corner.comes('bride');
    begins(her, clip, corner);
    const skirt = her.puppet.drapes.get('skirt');
    for (let i = 0; i < 400 && skirt?.holds('r') !== 1; i++) corner.pass();
    assert.equal(skirt?.holds('r'), 1, `${clip}: she never takes it up`);
    her.do('shrugs');
    for (let i = 0; i < 6; i++) corner.pass();
    assert.deepEqual([skirt?.holds('r'), skirt?.holds('l')], [0, 0], clip);
  }
});

test('she gets in, and when the door is shut all of it is in the car', async () => {
  const corner = await Corner.open();
  const her = await corner.comes('bride');
  begins(her, 'gets_in', corner);
  let left = 0;
  for (let i = 0; i < 700 && her.doing.length > 0; i++) {
    corner.pass();
    left = Math.max(left, her.puppet.drapes.get('skirt')?.spill ?? 0);
  }
  assert.ok(left > 0.9, 'a part of it is still outside when she sits');
  assert.equal(corner.doorNow, 0, 'the door is shut');
  for (const name of ['skirt', 'veil']) assert.equal(her.puppet.drapes.get(name)?.spill, 0);
  for (const row of [1, 2, 3, 4]) for (const { x, y } of ring(her.puppet, row)) {
    assert.ok(x > -0.74 && x < 0.1, `a piece of it is at ${x.toFixed(2)}, and the door is at -0.8`);
    assert.ok(y > 0.25, `a piece of it is ${(y * 100).toFixed(0)} cm above the street`);
  }
});

test('her veil stays behind her face, however far she bends when she laughs', async () => {
  const { corner, her } = await bride();
  her.do('laughs');
  let most = 0;
  for (let i = 0; i < 70; i++) {
    corner.pass();
    const head = her.puppet.bone('head');
    const inverse = head.matrixWorld.clone().invert();
    for (const row of [2, 3, 4]) for (let c = 0; c < 5; c++) {
      const at = boneAt(her.puppet, `veil_${c}_${row}`).applyMatrix4(inverse);
      // Before her eyes, from ear to ear, and between brow and chin.
      if (Math.abs(at.x) < 0.09 && at.y > -0.04 && at.y < 0.2) most = Math.max(most, -at.z);
    }
  }
  assert.ok(most < 0.05, `${(most * 100).toFixed(0)} cm before the middle of her head`);
});

/** The glass of the two doors on her side while they stand open, as z = x·a + y·b + c, and how far out it goes. Measured on the car. */
const PANES = { gets_out: [-0.491, 0.3, -1.152, -1.44], gets_in: [-0.491, 0.3, -1.152, -1.44], gets_out_behind: [-0.565, 0.306, -0.452, -1.3], gets_in_behind: [-0.565, 0.306, -0.452, -1.3] } as const;

test('nobody gets out of a car through the glass of its door', async () => {
  for (const name of ['bride', 'bride_father', 'sabri', 'hayri']) {
    for (const [clip, [a, b, c, edge]] of Object.entries(PANES)) {
      const corner = await Corner.open();
      const who = await corner.comes(name);
      begins(who, clip as ClipName, corner);
      for (let i = 0; i < 200; i++) {
        corner.pass();
        const { x, y, z } = boneAt(who.puppet, 'head').add(new Vector3(0, 0.12, 0));
        if ((clip.endsWith('behind') ? corner.rearNow : corner.doorNow) < 0.98 || x > -0.8 || x < edge || y > 1.5) continue;
        const off = (z - a * x - b * y - c) / Math.hypot(a, b, 1);
        assert.ok(off > 0.15, `${name}, ${clip}: his head is ${(off * 100).toFixed(0)} cm from the glass`);
      }
    }
  }
});

test('a note that is taken off leaves two holes, and a hand that was shaken leaves a black one', async () => {
  const { corner, her } = await bride();
  const { puppet } = her;
  const on = (name: string): boolean => puppet.wears(name);
  assert.ok(on('note_5') && !on('holes_5') && !on('note_6') && !on('holes_6'));
  her.do('unpins');
  for (let i = 0; i < 260 && her.doing.length > 0; i++) corner.pass();
  assert.ok(!on('note_5') && on('holes_5'), 'the last one comes off first');
  assert.ok(on('note_4') && !on('holes_4'), 'and only that');
  puppet.change(dressed({ black: ['r'] }));
  assert.ok(on('glove.r.black') && !on('glove.r') && on('glove.l') && !on('glove.l.black'));
});
