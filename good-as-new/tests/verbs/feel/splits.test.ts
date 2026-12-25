/**
 * What a hand finds out really splits a trouble from the one it is taken for: once only by what there is to be seen,
 * and once only by what there is to be heard. All fourteen are in tools/hands/splits.ts; here are those that take
 * no engine to run warm, because they would take ten times as long.
 */
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { apart } from '../../../tools/hands/apart.ts';
import { ACTS } from './acts.ts';
import { lab } from './lab.ts';
import type { Lab } from './lab.ts';
import { feel } from './splits.ts';
import type { Eye } from './splits.ts';

let l: Lab;
before(async () => { l = await lab({ loud: true }); });

const RATE = 48_000;
/** What gives it away with the sound off, and by how much one has to beat the other. */
const SEEN: Readonly<Record<string, (eye: Eye) => number>> = {
  'a thumb on the belt': (eye) => eye.most('belt mm'),
  'a push at the pulley': (eye) => 1 / (0.2 + eye.mean('pulley deg')),
  'rocking the fan': (eye) => eye.most('fan mm'),
};

for (const act of ACTS.filter((one) => one.act in SEEN)) {
  test(`${act.act}: ${act.cause}, or ${act.double}?`, () => {
    const [own, again, double] = [feel(l, act, act.cause, 5), feel(l, act, act.cause, 6), feel(l, act, act.double, 5)];
    const seen = [own, again, double].map(({ eye }) => SEEN[act.act]!(eye)) as [number, number, number];
    assert.ok(Math.min(seen[0], seen[1]) > 2 * seen[2], `to be seen: ${seen.map((one) => one.toFixed(2)).join(', ')}`);
    const mono = [own, again, double].map(({ sound: [left, right] }) => left.map((value, i) => (value + right[i]!) / 2)) as [Float32Array, Float32Array, Float32Array];
    const [like, unlike] = [apart(mono[0], mono[1], RATE), apart(mono[0], mono[2], RATE)];
    assert.ok(unlike > 6 && unlike > 1.8 * like, `to be heard: ${unlike.toFixed(1)} dB from its double, ${like.toFixed(1)} from its like`);
  });
}
